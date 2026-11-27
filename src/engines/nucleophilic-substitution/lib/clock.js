// ONE animation clock for every moving thing (spin, restricted-rotation attempt, ring flip, camera blends, polarimeter wave).  Tickers receive dt in
// SECONDS.  Normal use: a single requestAnimationFrame loop that runs only while at least one ticker is registered ("pause inactive animations").
// Verification / tests: set globalThis.__NUC_MANUAL_CLOCK = true BEFORE mounting and call stepClock(ms) (also exposed as __ISO_TEST.advance) -- nothing
// then depends on real time, so SwiftShader's ~1 fps cannot change an outcome.
const tickers = new Set(); let raf = 0; let last = 0;
const manual = () => globalThis.__NUC_MANUAL_CLOCK === true;
function frame(t) { raf = 0; if (!tickers.size) return; const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; for (const fn of [...tickers]) fn(dt); if (tickers.size && !manual()) raf = requestAnimationFrame(frame); }
export function addTicker(fn) {
  tickers.add(fn);
  if (!manual() && !raf && typeof requestAnimationFrame === "function") { last = typeof performance !== "undefined" ? performance.now() : 0; raf = requestAnimationFrame(frame); }
  return () => { tickers.delete(fn); if (!tickers.size && raf) { cancelAnimationFrame(raf); raf = 0; } };
}
/** Advance every ticker by `ms` milliseconds in steps of at most 1/60 s (used by the manual clock). */
export function stepClock(ms) { let rest = ms / 1000; while (rest > 1e-9) { const dt = Math.min(1 / 60, rest); for (const fn of [...tickers]) fn(dt); rest -= dt; } }
export const tickerCount = () => tickers.size;
/** Smoothstep easing. */
export const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
