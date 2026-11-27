// Monotone cubic (Fritsch-Carlson) interpolation through knots: a smooth, never-overshooting curve for reaction-coordinate profiles (bond lengths
// as a function of the reaction coordinate), so a monotone physical quantity stays monotone and can be INVERTED for drag mapping.
export function pchip(xs, ys) {
  const n = xs.length; const h = []; const d = []; for (let i = 0; i < n - 1; i += 1) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
  const m = new Array(n).fill(0); if (n === 2) { m[0] = m[1] = d[0]; } else {
    for (let i = 1; i < n - 1; i += 1) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((h[i - 1] * 2 + h[i]) / d[i - 1] + (h[i] * 2 + h[i - 1]) / d[i]);
    const end = (h0, h1, d0, d1) => { let s = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); if (s * d0 <= 0) s = 0; else if (d0 * d1 <= 0 && Math.abs(s) > 3 * Math.abs(d0)) s = 3 * d0; return s; };
    m[0] = end(h[0], h[1], d[0], d[1]); m[n - 1] = end(h[n - 2], h[n - 3], d[n - 2], d[n - 3]); }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i += 1; const t = (x - xs[i]) / h[i]; const t2 = t * t; const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]; };
}
/** Invert a monotone (increasing OR decreasing) function on [lo, hi] by bisection. */
export function invertMonotone(f, y, lo = 0, hi = 1) {
  const inc = f(hi) >= f(lo); let a = lo; let b = hi; if (inc ? y <= f(lo) : y >= f(lo)) return lo; if (inc ? y >= f(hi) : y <= f(hi)) return hi;
  for (let i = 0; i < 50; i += 1) { const mid = (a + b) / 2; const v = f(mid); if ((v < y) === inc) a = mid; else b = mid; } return (a + b) / 2;
}
export const smoothstep = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
