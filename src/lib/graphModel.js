// Pure maths for the graph answer tool: coordinate mapping, best-fit gradient, triangle read-off, snapping.
export function makeScale({ xMin, xMax, yMin, yMax }, { width, height, left = 60, right = 20, top = 20, bottom = 46 }) {
  const pw = width - left - right, ph = height - top - bottom;
  return {
    px: (x) => left + ((x - xMin) / (xMax - xMin)) * pw,
    py: (y) => top + ph - ((y - yMin) / (yMax - yMin)) * ph,
    toX: (px) => xMin + ((px - left) / pw) * (xMax - xMin),
    toY: (py) => yMin + ((top + ph - py) / ph) * (yMax - yMin),
    plot: { left, top, width: pw, height: ph },
  };
}
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const snap = (v, step) => (step > 0 ? Math.round(v / step) * step : v);
/** Gradient between two points; null when the line is vertical. */
export function gradient(a, b) { const dx = b.x - a.x; return dx === 0 ? null : (b.y - a.y) / dx; }
/** Least-squares best-fit line through points; null with fewer than two distinct x values. */
export function bestFit(points) {
  const n = points.length; if (n < 2) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / n, my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0); if (sxx === 0) return null;
  const m = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  return { m, c: my - m * mx };
}
/** Round to a sensible number of decimals for display on axes (avoids 0.30000000000000004). */
export const tidy = (v) => Number(v.toPrecision(10));
