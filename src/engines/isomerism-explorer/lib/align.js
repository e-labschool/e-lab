// SUPERIMPOSITION by a PROPER rotation (never a reflection).  Horn's quaternion method (equivalent to Kabsch): the optimal rotation is the unit
// quaternion belonging to the largest eigenvalue of a symmetric 4x4 matrix, so the resulting 3x3 matrix always has determinant +1.  A reflection
// can therefore never be returned -- which is exactly why a chiral molecule can never be superimposed on its mirror image.
import { qToMatrix, qRotate, centroid, sub, add, dist, det3 } from "./vec.js";

function jacobiN(m) { const n = m.length; const a = m.map((r) => r.slice()); const v = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep += 1) { let off = 0; for (let p = 0; p < n; p += 1) for (let q = p + 1; q < n; q += 1) off += a[p][q] ** 2; if (off < 1e-24) break;
    for (let p = 0; p < n; p += 1) for (let q = p + 1; q < n; q += 1) { if (Math.abs(a[p][q]) < 1e-30) continue; const th = (a[q][q] - a[p][p]) / (2 * a[p][q]); const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)); const c = 1 / Math.sqrt(t * t + 1); const s = t * c;
      for (let k = 0; k < n; k += 1) { const akp = a[k][p]; const akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k += 1) { const apk = a[p][k]; const aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k += 1) { const vkp = v[k][p]; const vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; } } }
  return { values: a.map((r, i) => r[i]), vectors: Array.from({ length: n }, (_, j) => v.map((row) => row[j])) }; }

/** Best rotation + translation taking points P onto Q (same length, same order).  Returns { q: [x,y,z,w], R, cP, cQ, rmsd, det }.
 *  Apply:  q' = R (p - cP) + cQ. */
export function superimpose(P, Q) {
  const cP = centroid(P); const cQ = centroid(Q); let S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < P.length; i += 1) { const p = sub(P[i], cP); const q = sub(Q[i], cQ); for (let a = 0; a < 3; a += 1) for (let b = 0; b < 3; b += 1) S[a][b] += p[a] * q[b]; }
  const [Sxx, Sxy, Sxz] = S[0]; const [Syx, Syy, Syz] = S[1]; const [Szx, Szy, Szz] = S[2];
  const N = [[Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx], [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz], [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy], [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]];
  const { values, vectors } = jacobiN(N); let k = 0; for (let i = 1; i < 4; i += 1) if (values[i] > values[k]) k = i; const [w, x, y, z] = vectors[k]; const l = Math.hypot(w, x, y, z) || 1;
  let q = [x / l, y / l, z / l, w / l]; if (q[3] < 0) q = q.map((v) => -v); const R = qToMatrix(q);
  let ss = 0; for (let i = 0; i < P.length; i += 1) ss += dist(add(qRotate(q, sub(P[i], cP)), cQ), Q[i]) ** 2;
  return { q, R, cP, cQ, rmsd: Math.sqrt(ss / P.length), det: det3(R) };
}
export const applySuperposition = (t, p) => add(qRotate(t.q, sub(p, t.cP)), t.cQ);
