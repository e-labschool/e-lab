// 3-vector, quaternion and 3x3 matrix helpers (plain arrays).  Vector helpers are re-used from Hydrocarbon Studio.
export { add, sub, scale, dot, cross, len, norm, dist, lerp, rotate, perp, angleDeg } from "../../hydrocarbon-studio/lib/vec3.js";
import { add, cross, dot, len, norm, scale, sub } from "../../hydrocarbon-studio/lib/vec3.js";
export const D2R = Math.PI / 180; export const R2D = 180 / Math.PI;
export const centroid = (pts) => { const n = pts.length || 1; return pts.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / n); };
/** Dihedral angle in DEGREES in (-180, 180], IUPAC sign convention (clockwise positive looking along p1->p2). */
export function dihedral(p0, p1, p2, p3) {
  const b0 = sub(p1, p0); const b1 = sub(p2, p1); const b2 = sub(p3, p2); const n1 = cross(b0, b1); const n2 = cross(b1, b2);
  const m1 = cross(n1, norm(b1)); const x = dot(n1, n2); const y = dot(m1, n2); return Math.atan2(-y, x) * R2D; // IUPAC: looking along p1->p2, a clockwise turn of the near bond onto the far bond is positive
}
export const wrap360 = (a) => ((a % 360) + 360) % 360;
/** signed angular difference b - a in (-180, 180] */
export const angDiff = (a, b) => { let d = wrap360(b - a); if (d > 180) d -= 360; return d; };
// --- quaternions [x, y, z, w] ---
export const qIdentity = () => [0, 0, 0, 1];
export const qAxisAngle = (axis, rad) => { const a = norm(axis); const s = Math.sin(rad / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(rad / 2)]; };
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qNorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const qRotate = (q, v) => { const [x, y, z, w] = q; const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + (y * t[2] - z * t[1]), v[1] + w * t[1] + (z * t[0] - x * t[2]), v[2] + w * t[2] + (x * t[1] - y * t[0])]; };
export const qConj = (q) => [-q[0], -q[1], -q[2], q[3]];
/** Shortest-arc quaternion taking unit vector a to unit vector b. */
export function qFromTo(a, b) { const u = norm(a); const v = norm(b); const d = dot(u, v);
  if (d < -0.999999) { const ax = len(cross(u, [1, 0, 0])) > 1e-3 ? norm(cross(u, [1, 0, 0])) : norm(cross(u, [0, 1, 0])); return qAxisAngle(ax, Math.PI); }
  const c = cross(u, v); return qNorm([c[0], c[1], c[2], 1 + d]); }
export function qToMatrix(q) { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; }
export const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
export const mulMV = (m, v) => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
/** Rotate points about the line through `origin` with direction `axis` by `rad` (Rodrigues via quaternion). */
export function rotateAbout(p, origin, axis, rad) { const q = qAxisAngle(axis, rad); return add(origin, qRotate(q, sub(p, origin))); }
export function qSlerp(a, b, t) { let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; let bb = b; if (cos < 0) { cos = -cos; bb = [-b[0], -b[1], -b[2], -b[3]]; }
  if (cos > 0.9995) return qNorm(a.map((v, i) => v + (bb[i] - v) * t)); const th = Math.acos(cos); const s = Math.sin(th); const w1 = Math.sin((1 - t) * th) / s; const w2 = Math.sin(t * th) / s; return a.map((v, i) => v * w1 + bb[i] * w2); }
