// Rigid-body helpers (pure): Horn's quaternion superposition and smooth rigid interpolation, used so that a product keeps the orientation of the molecule it grew from.
import { qRotate, qSlerp, qNorm, qConj, qMul } from "../../isomerism-explorer/lib/vec.js";

function jacobi4(M) { // eigen-decomposition of a symmetric 4x4 matrix: { values, vectors (columns) }
  const A = M.map((r) => [...r]); const V = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 60; sweep += 1) {
    let off = 0; for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) off += A[i][j] * A[i][j]; if (off < 1e-20) break;
    for (let p = 0; p < 3; p += 1) for (let q = p + 1; q < 4; q += 1) { if (Math.abs(A[p][q]) < 1e-30) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]); const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)); const c = 1 / Math.sqrt(t * t + 1); const s = t * c;
      for (let k = 0; k < 4; k += 1) { const akp = A[k][p]; const akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 4; k += 1) { const apk = A[p][k]; const aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 4; k += 1) { const vkp = V[k][p]; const vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; } }
  }
  return { values: [0, 1, 2, 3].map((i) => A[i][i]), vectors: V };
}
const cen = (P) => { const n = P.length || 1; return [0, 1, 2].map((i) => P.reduce((s, p) => s + p[i], 0) / n); };
/** Best rigid motion taking points A onto B (same length): { q: [x,y,z,w], ca, cb }  with  b ~ cb + R(q) (a - ca). */
export function superpose(A, B) {
  const ca = cen(A); const cb = cen(B); if (A.length < 2) return { q: [0, 0, 0, 1], ca, cb };
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < A.length; i += 1) for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) S[r][c] += (A[i][r] - ca[r]) * (B[i][c] - cb[c]);
  const [Sxx, Sxy, Sxz, Syx, Syy, Syz, Szx, Szy, Szz] = [S[0][0], S[0][1], S[0][2], S[1][0], S[1][1], S[1][2], S[2][0], S[2][1], S[2][2]];
  const N = [[Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx], [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz], [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy], [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]];
  const { values, vectors } = jacobi4(N); let best = 0; for (let i = 1; i < 4; i += 1) if (values[i] > values[best]) best = i;
  const w = vectors[0][best]; const x = vectors[1][best]; const y = vectors[2][best]; const z = vectors[3][best];
  return { q: qNorm([x, y, z, w]), ca, cb };
}
export const applyRigid = (m, p) => { const r = qRotate(m.q, [p[0] - m.ca[0], p[1] - m.ca[1], p[2] - m.ca[2]]); return [m.cb[0] + r[0], m.cb[1] + r[1], m.cb[2] + r[2]]; };
/** Rigid motion at fraction t (0 = identity about ca, 1 = the full motion). */
export const rigidAt = (m, t) => ({ q: qSlerp([0, 0, 0, 1], m.q, t), ca: m.ca, cb: [m.ca[0] + (m.cb[0] - m.ca[0]) * t, m.ca[1] + (m.cb[1] - m.ca[1]) * t, m.ca[2] + (m.cb[2] - m.ca[2]) * t] });
export const rms = (A, B) => Math.sqrt(A.reduce((s, a, i) => s + (a[0] - B[i][0]) ** 2 + (a[1] - B[i][1]) ** 2 + (a[2] - B[i][2]) ** 2, 0) / (A.length || 1));
export { qConj, qMul };
