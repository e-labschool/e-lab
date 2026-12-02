// Minimal 3-vector helpers (plain arrays). Pure, no three.js, so geometry is testable under Node.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l < 1e-12 ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l]; };
export const dist = (a, b) => len(sub(a, b));
export const angleDeg = (a, c, b) => { const u = norm(sub(a, c)); const v = norm(sub(b, c)); return (Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) * 180) / Math.PI; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Rotate v about unit axis k by angle t (Rodrigues). */
export const rotate = (v, k, t) => { const c = Math.cos(t); const s = Math.sin(t); return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c))); };
/** A deterministic unit vector perpendicular to v. */
export const perp = (v) => { const a = Math.abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return norm(cross(v, a)); };
export const dihedralDeg = (p0, p1, p2, p3) => {
  const b0 = sub(p0, p1); const b1 = norm(sub(p2, p1)); const b2 = sub(p3, p2);
  const v = sub(b0, scale(b1, dot(b0, b1))); const w = sub(b2, scale(b1, dot(b2, b1)));
  const x = dot(v, w); const y = dot(cross(b1, v), w); return (Math.atan2(y, x) * 180) / Math.PI;
};

/** Spin a whole set of coordinates about its centroid: `yaw` about the vertical axis, `pitch` about the horizontal one (radians).  Pure; the graph is untouched (a pose change, not an edit). */
export const spinCoords = (coords, yaw, pitch) => {
  const ids = Object.keys(coords); if (!ids.length) return coords; const c = ids.reduce((a, id) => add(a, coords[id]), [0, 0, 0]).map((v) => v / ids.length); const out = {};
  for (const id of ids) { let p = sub(coords[id], c); p = rotate(p, [0, 1, 0], yaw); p = rotate(p, [1, 0, 0], pitch); out[id] = add(p, c); } return out;
};
