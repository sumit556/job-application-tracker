import { apiRequest, clearToken, setToken } from "./client";

export async function register({ name, email, password, password_confirmation }) {
  const result = await apiRequest("/register", {
    method: "POST",
    body: { name, email, password, password_confirmation },
  });

  setToken(result.token);
  return result;
}

export async function login({ email, password }) {
  const result = await apiRequest("/login", {
    method: "POST",
    body: { email, password },
  });

  setToken(result.token);
  return result;
}

export async function logout() {
  try {
    await apiRequest("/logout", {
      method: "POST",
      waitForWake: false,
      timeoutMs: 5000,
    });
  } finally {
    clearToken();
  }
}

export async function fetchMe() {
  const result = await apiRequest("/me");
  return result.user;
}