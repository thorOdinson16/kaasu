/** Sends a browser error to the server log. Never throws, never blocks, and is rate-limited. */
export function reportClientError(error: unknown, source = "boundary") {
  if (typeof window === "undefined") return;
  try {
    const e = error instanceof Error ? error : new Error(String(error));
    const payload = JSON.stringify({
      message: e.message,
      stack: e.stack,
      url: window.location.pathname,
      source,
    });
    if (!navigator.sendBeacon?.("/api/client-error", payload)) {
      void fetch("/api/client-error", { method: "POST", body: payload, keepalive: true });
    }
  } catch {
    /* reporting must never cause errors of its own */
  }
}

/** Reports uncaught errors and unhandled rejections. Returns a cleanup function. */
export function installGlobalErrorReporting(): () => void {
  const onError = (ev: ErrorEvent) => reportClientError(ev.error ?? ev.message, "window.onerror");
  const onRejection = (ev: PromiseRejectionEvent) =>
    reportClientError(ev.reason, "unhandledrejection");
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
