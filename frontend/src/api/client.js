const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:8000/api"
).replace(/\/$/, "");

const TOKEN_KEY = "job-application-tracker-token";

const WAKE_TIMEOUT_MS = 60000;
const PROBE_INTERVAL_MS = 2000;
const PROBE_ATTEMPT_TIMEOUT_MS = 8000;
const REQUEST_TIMEOUT_MS = 15000;
const READY_TTL_MS = 5 * 60 * 1000;
const BANNER_DELAY_MS = 800;

const WAKE_MESSAGE = "Server is waking up... This can take up to 60 seconds.";
const WAKE_TIMEOUT_MESSAGE =
  "The server did not wake up in time. Please try again.";

const IDLE_STATUS = { state: "idle", message: "" };
const WAKING_STATUS = { state: "waking", message: WAKE_MESSAGE };
const TIMEOUT_STATUS = { state: "timeout", message: WAKE_TIMEOUT_MESSAGE };

class WakeError extends Error {
  constructor(message = "Server is waking up.") {
    super(message);
    this.name = "WakeError";
  }
}

let statusState = IDLE_STATUS;
let readyUntil = 0;
let wakePromise = null;
const listeners = new Set();

function setStatus(nextStatus) {
  statusState = nextStatus;
  listeners.forEach((listener) => listener());
}

export function subscribeToApiStatus(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getApiStatus() {
  return statusState;
}

export function dismissApiStatus() {
  if (statusState.state === "timeout") setStatus(IDLE_STATUS);
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);

export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    throw new WakeError(error?.message || "Network request failed.");
  } finally {
    clearTimeout(timeoutId);
  }
}

function markBackendReady() {
  readyUntil = Date.now() + READY_TTL_MS;
}

async function probeBackend(timeoutMs) {
  const response = await fetchWithTimeout(
    `${API_URL}/me`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    },
    timeoutMs
  );

  const contentType = response.headers?.get?.("content-type") || "";
  const isJson = contentType.toLowerCase().includes("application/json");
  const gatewayUnavailable = [502, 503, 504].includes(response.status);

  if (isJson && !gatewayUnavailable) return;

  throw new WakeError();
}

async function ensureBackendReady() {
  if (Date.now() < readyUntil) return;
  if (wakePromise) return wakePromise;

  wakePromise = (async () => {
    if (statusState.state === "timeout") setStatus(IDLE_STATUS);

    const bannerTimer = setTimeout(() => {
      setStatus(WAKING_STATUS);
    }, BANNER_DELAY_MS);

    const deadline = Date.now() + WAKE_TIMEOUT_MS;

    try {
      while (true) {
        const remaining = deadline - Date.now();

        if (remaining <= 0) {
          const timeoutError = new Error(WAKE_TIMEOUT_MESSAGE);
          timeoutError.isWakeTimeout = true;
          throw timeoutError;
        }

        try {
          await probeBackend(Math.min(PROBE_ATTEMPT_TIMEOUT_MS, remaining));
          markBackendReady();
          setStatus(IDLE_STATUS);
          return;
        } catch (error) {
          if (!(error instanceof WakeError)) throw error;

          const remainingAfterProbe = deadline - Date.now();

          if (remainingAfterProbe <= 0) {
            const timeoutError = new Error(WAKE_TIMEOUT_MESSAGE);
            timeoutError.isWakeTimeout = true;
            throw timeoutError;
          }

          await sleep(Math.min(PROBE_INTERVAL_MS, remainingAfterProbe));
        }
      }
    } catch (error) {
      if (error.isWakeTimeout) {
        setStatus(TIMEOUT_STATUS);
      } else {
        setStatus(IDLE_STATUS);
      }

      throw error;
    } finally {
      clearTimeout(bannerTimer);
      wakePromise = null;
    }
  })();

  return wakePromise;
}

async function sendRequest(path, { method, body, timeoutMs }) {
  const headers = { Accept: "application/json" };
  const token = getToken();

  if (token) headers.Authorization = `Bearer ${token}`;

  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetchWithTimeout(
    `${API_URL}${path}`,
    {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    },
    timeoutMs
  );

  if ([502, 503, 504].includes(response.status)) {
    readyUntil = 0;
    throw new WakeError();
  }

  if (response.status === 204) {
    markBackendReady();
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    markBackendReady();

    const error = new Error(data?.message || "Request failed");
    error.status = response.status;
    error.errors = data?.errors;

    throw error;
  }

  if (data === null) {
    readyUntil = 0;
    throw new WakeError();
  }

  markBackendReady();
  return data;
}

export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    waitForWake = true,
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = {}
) {
  if (!waitForWake) {
    try {
      return await sendRequest(path, { method, body, timeoutMs });
    } catch (error) {
      if (error instanceof WakeError) {
        throw new Error("Could not reach the server. Please try again.");
      }

      throw error;
    }
  }

  await ensureBackendReady();

  try {
    return await sendRequest(path, { method, body, timeoutMs });
  } catch (error) {
    if (!(error instanceof WakeError)) throw error;

    readyUntil = 0;

    if (method.toUpperCase() !== "GET") {
      throw new Error(
        "The server connection was interrupted before your changes were confirmed. Please check the page and try again."
      );
    }

    await ensureBackendReady();

    try {
      return await sendRequest(path, { method, body, timeoutMs });
    } catch (retryError) {
      if (retryError instanceof WakeError) {
        throw new Error(WAKE_TIMEOUT_MESSAGE);
      }

      throw retryError;
    }
  }
}