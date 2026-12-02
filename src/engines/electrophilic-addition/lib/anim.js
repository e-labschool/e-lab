// Tiny tween runner + manual clock (tests set globalThis.__EA_MANUAL_CLOCK = true and call stepClock) -- same contract as the other reaction simulations.
export const ease = (k) => k * k * (3 - 2 * k);
const tickers = new Set(); let raf = 0; let last = 0; const manual = () => globalThis.__EA_MANUAL_CLOCK === true;
function frame(t) { raf = 0; if (!tickers.size) return; const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; for (const fn of [...tickers]) fn(dt); if (tickers.size && !manual()) raf = requestAnimationFrame(frame); }
export function addTicker(fn) { tickers.add(fn); if (!manual() && !raf && typeof requestAnimationFrame === "function") { last = typeof performance !== "undefined" ? performance.now() : 0; raf = requestAnimationFrame(frame); } return () => { tickers.delete(fn); if (!tickers.size && raf) { cancelAnimationFrame(raf); raf = 0; } }; }
export function stepClock(ms) { let rest = ms / 1000; while (rest > 1e-9) { const dt = Math.min(1 / 60, rest); for (const fn of [...tickers]) fn(dt); rest -= dt; } }
export class Tween {
  constructor() { this.id = 0; this.fast = false; }
  cancel() { this.id += 1; }
  /** Run fn(eased k in 0..1) over `ms`; resolves true when finished, false when cancelled.  `instant` / `fast` jump to the end at once. */
  run(ms, fn, { instant = false } = {}) {
    const my = (this.id += 1); if (instant || ms <= 0 || this.fast) { fn(1); return Promise.resolve(true); }
    return new Promise((resolve) => { const raf = typeof globalThis.requestAnimationFrame === "function" ? (f) => globalThis.requestAnimationFrame(f) : (f) => setTimeout(() => f(Date.now()), 16); let t0 = null;
      const step = (t) => { if (this.fast && my === this.id) { fn(1); resolve(true); return; } if (my !== this.id) { resolve(false); return; } if (t0 == null) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(ease(k)); if (k < 1) raf(step); else resolve(true); }; raf(step); });
  }
}
export const wait = (ms, instant = false) => (instant ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
