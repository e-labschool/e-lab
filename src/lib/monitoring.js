// Lightweight error reporting.  Does nothing unless VITE_ERROR_ENDPOINT is set to a URL that accepts a JSON POST
// (a small serverless function, or any log service with an HTTP intake).  What is sent: the message, the first lines of the
// stack, the page path (no query string) and the app version.  Never sent: emails, names, answers, tokens or form values.

const MAX_PER_SESSION = 10;

/** Decides whether an error should be sent: caps the number per session and skips repeats. */
export function makeReporter(send, { max = MAX_PER_SESSION } = {}) {
  const seen = new Set(); let count = 0;
  return function report(err, where = "") {
    const message = String(err?.message ?? err ?? "").slice(0, 300);
    if (!message || /ResizeObserver loop|Script error/i.test(message)) return false;
    const key = `${where}|${message}`;
    if (seen.has(key) || count >= max) return false;
    seen.add(key); count += 1;
    send({ message, stack: String(err?.stack ?? "").split("\n").slice(0, 6).join("\n").slice(0, 1200), where: String(where).slice(0, 80), path: typeof location !== "undefined" ? location.pathname : "", version: typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev", at: new Date().toISOString() });
    return true;
  };
}

export function initMonitoring(endpoint = import.meta.env?.VITE_ERROR_ENDPOINT) {
  if (!endpoint || typeof window === "undefined") return null;
  const post = (payload) => {
    try {
      const body = JSON.stringify(payload);
      if (navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" }))) return;
      fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    } catch { /* reporting must never break the app */ }
  };
  const report = makeReporter(post);
  window.addEventListener("error", (e) => report(e.error ?? e.message, "window.error"));
  window.addEventListener("unhandledrejection", (e) => report(e.reason, "unhandledrejection"));
  return report;
}
