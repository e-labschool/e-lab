// Privacy-friendly page-view analytics (Plausible).  Off unless VITE_PLAUSIBLE_DOMAIN is set, and off for visitors who send
// Do Not Track.  Plausible uses no cookies and stores no personal data; it counts page views, including route changes.
export function shouldTrack(domain, nav = typeof navigator !== "undefined" ? navigator : {}) {
  if (!domain) return false;
  const dnt = nav.doNotTrack === "1" || nav.doNotTrack === "yes" || (typeof window !== "undefined" && window.doNotTrack === "1");
  return !dnt;
}
export function initAnalytics(domain = import.meta.env?.VITE_PLAUSIBLE_DOMAIN, host = import.meta.env?.VITE_PLAUSIBLE_HOST || "https://plausible.io") {
  if (typeof document === "undefined" || !shouldTrack(domain)) return false;
  const s = document.createElement("script");
  s.defer = true; s.setAttribute("data-domain", domain); s.src = `${host.replace(/\/$/, "")}/js/script.js`;
  document.head.appendChild(s);
  return true;
}
