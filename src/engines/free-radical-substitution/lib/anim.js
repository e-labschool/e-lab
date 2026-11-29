// Tiny tween runner shared by the scene (auto-connect, UV split) and the Learn player.  Works in the browser (requestAnimationFrame) and in Node tests (timers).
// `instant` (reduced motion, replay for Back, tests) calls fn(1) at once.  A token lets a user gesture cancel a running animation.
export const ease = (k) => k * k * (3 - 2 * k);
export class Tween {
  constructor() { this.id = 0; this.fast = false; } // fast: every running and later tween jumps to its end at once (a click during a Learn animation skips ahead)
  cancel() { this.id += 1; }
  /** Run fn(eased k in 0..1) over `ms`; resolves true when finished, false when cancelled. */
  run(ms, fn, { instant = false } = {}) {
    const my = (this.id += 1);
    if (instant || ms <= 0 || this.fast) { fn(1); return Promise.resolve(true); }
    return new Promise((resolve) => {
      const raf = typeof globalThis.requestAnimationFrame === "function" ? (f) => globalThis.requestAnimationFrame(f) : (f) => setTimeout(() => f(Date.now()), 16);
      let t0 = null;
      const step = (t) => { if (this.fast && my === this.id) { fn(1); resolve(true); return; } if (my !== this.id) { resolve(false); return; } if (t0 == null) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(ease(k)); if (k < 1) raf(step); else resolve(true); };
      raf(step);
    });
  }
}
export const wait = (ms, instant = false) => (instant ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
