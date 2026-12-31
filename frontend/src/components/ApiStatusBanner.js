import { useSyncExternalStore } from "react";
import {
  dismissApiStatus,
  getApiStatus,
  subscribeToApiStatus,
} from "../api/client";

function ApiStatusBanner() {
  const status = useSyncExternalStore(
    subscribeToApiStatus,
    getApiStatus,
    getApiStatus
  );

  if (status.state === "idle") return null;

  return (
    <div
      className={`api-status api-status--${status.state}`}
      role="status"
      aria-live="polite"
    >
      {status.state === "waking" && (
        <span className="api-status__spinner" aria-hidden="true" />
      )}
      <span>{status.message}</span>
      {status.state === "timeout" && (
        <button
          type="button"
          className="api-status__dismiss"
          onClick={dismissApiStatus}
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

export default ApiStatusBanner;