// DEFAULT VIEW ORIENTATION: principal-axis alignment.  The viewer rotates the whole scene (never the stored coordinates) so that the
// longest axis of the carbon skeleton runs left-right and its flattest direction points at the camera: a zig-zag chain is seen side-on
// and a ring face-on, instead of foreshortened with atoms overlapping.  Deterministic (signs fixed), pure, tested.
import { cross, norm } from "./vec3.js";

function jacobi(m) { // symmetric 3x3 -> eigenvalues and eigenvectors (columns of v)
  const a = m.map((r) => r.slice()); const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 30; sweep += 1) {
    let off = 0; for (let p = 0; p < 3; p += 1) for (let q = p + 1; q < 3; q += 1) off += a[p][q] * a[p][q];
    if (off < 1e-18) break;
    for (let p = 0; p < 3; p += 1) for (let q = p + 1; q < 3; q += 1) {
      if (Math.abs(a[p][q]) < 1e-15) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]); const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)); const c = 1 / Math.sqrt(t * t + 1); const s = t * c;
      for (let k = 0; k < 3; k += 1) { const akp = a[k][p]; const akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 3; k += 1) { const apk = a[p][k]; const aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 3; k += 1) { const vkp = v[k][p]; const vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  return { values: [a[0][0], a[1][1], a[2][2]], vectors: [0, 1, 2].map((j) => [v[0][j], v[1][j], v[2][j]]) };
}

/** Rows e1 (longest), e2, e3 (flattest) of a right-handed rotation, from the carbon skeleton (all atoms if there are fewer than 3 carbons). */
export function principalRotation(graph, coords) {
  let ids = graph.atoms.filter((a) => a.el === "C" && coords[a.id]).map((a) => a.id);
  if (ids.length < 3) ids = graph.atoms.filter((a) => coords[a.id]).map((a) => a.id);
  if (ids.length < 2) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const P = ids.map((i) => coords[i]); const c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length);
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of P) for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) cov[i][j] += (p[i] - c[i]) * (p[j] - c[j]);
  const { values, vectors } = jacobi(cov); const order = [0, 1, 2].sort((x, y) => values[y] - values[x] || x - y);
  let e1 = norm(vectors[order[0]]); let e2 = norm(vectors[order[1]]);
  const flip = (e) => { const k = e.reduce((b, x, i) => (Math.abs(x) > Math.abs(e[b]) + 1e-9 ? i : b), 0); return e[k] < 0 ? e.map((x) => -x) : e; };
  e1 = flip(e1); e2 = flip(e2); const e3 = norm(cross(e1, e2));
  return [e1, e2, e3];
}
export const applyRotation = (R, p) => [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]];
