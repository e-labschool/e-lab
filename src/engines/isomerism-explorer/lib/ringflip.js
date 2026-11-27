// CYCLOHEXANE CONFORMATIONS AND THE RING FLIP.  Ring carbons come from Cremer-Pople puckering coordinates (equal bond lengths at every step); each
// exocyclic group (H, CH3 ...) is carried RIGIDLY in the local frame of its ring carbon, so up stays up, down stays down, bond lengths inside a group never
// change and the cis / trans relationship cannot change during the flip.  Axial and equatorial labels are DERIVED each frame from the bond direction
// relative to the ring's mean-plane normal; they swap during the flip although nothing was reconnected.
// Flip coordinate s in [0, 1]:  chair -> half-chair -> twist-boat -> boat -> twist-boat -> half-chair -> chair (flipped).
import { buildModel } from "./model.js";
import { neighbours, monocycle } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { ringCP, PUCKER } from "./embed.js";
import { superimpose } from "./align.js";
import { add, cross, dot, norm, scale, sub, centroid } from "./vec.js";

export const STATIONS = [
  { s: 0, id: "chair", name: "Chair", energy: 0 },
  { s: 0.169, id: "half-chair", name: "Half-chair", energy: 1, note: "a transition-state-like shape on the way from the chair; not a stable, isolable conformation" },
  { s: 0.3, id: "twist-boat", name: "Twist-boat", energy: 0.38 },
  { s: 0.5, id: "boat", name: "Boat", energy: 0.46 },
  { s: 0.7, id: "twist-boat-2", name: "Twist-boat", energy: 0.38 },
  { s: 0.831, id: "half-chair-2", name: "Half-chair", energy: 1, note: "a transition-state-like shape on the way to the flipped chair" },
  { s: 1, id: "chair-flipped", name: "Chair (flipped)", energy: 0 },
];
/** CP coordinates of the flip path at s: theta 0 -> 90 (phi 30, twist-boat side), phi 30 -> 90 through the boat at 60, theta 90 -> 180. */
export function pathAt(s) {
  const t = Math.min(1, Math.max(0, s));
  if (t <= 0.3) return { theta: (t / 0.3) * 90, phi: 30 };
  if (t <= 0.7) return { theta: 90, phi: 30 + ((t - 0.3) / 0.4) * 60 };
  return { theta: 90 + ((t - 0.7) / 0.3) * 90, phi: 90 };
}
/** Name of the shape at s (within 0.012 of a station) or a qualified intermediate. */
export function shapeName(s) {
  const t = Math.min(1, Math.max(0, s));
  for (const st of STATIONS) if (Math.abs(st.s - t) <= 0.012) return { name: st.name, exact: true, station: st };
  const hi = STATIONS.find((st) => st.s > t); const lo = [...STATIONS].reverse().find((st) => st.s < t);
  return { name: "Intermediate shape", exact: false, between: [lo, hi] };
}
/** Qualitative relative energy (unitless, 0 = chair): monotone Hermite interpolation with zero slope at every station, so the chair and twist-boat are
 *  minima, the boat a local maximum between the two twist-boats and the half-chair the highest point. Plotting height only; no numbers are claimed. */
export function flipEnergy(s) {
  const t = Math.min(1, Math.max(0, s)); let i = STATIONS.findIndex((st) => st.s >= t); if (i <= 0) i = 1;
  const a = STATIONS[i - 1]; const b = STATIONS[i]; const u = (t - a.s) / (b.s - a.s); const h = u * u * (3 - 2 * u); return a.energy + (b.energy - a.energy) * h;
}
const ringNormal = (pts) => { const c = centroid(pts); let n = [0, 0, 0]; for (let j = 0; j < pts.length; j += 1) n = add(n, cross(sub(pts[j], c), sub(pts[(j + 1) % pts.length], c))); return norm(n); };
const frameAt = (ring, j, P) => { const n = ring.length; const p = P[ring[j]]; const up = norm(sub(P[ring[(j + n - 1) % n]], p)); const un = norm(sub(P[ring[(j + 1) % n]], p)); const b = norm(scale(add(up, un), -1)); const c = norm(cross(up, un)); return [b, c, cross(b, c)]; };
const toLocal = (F, v) => [dot(F[0], v), dot(F[1], v), dot(F[2], v)];
const fromLocal = (F, l) => add(add(scale(F[0], l[0]), scale(F[1], l[1])), scale(F[2], l[2]));
const swapY = (c) => [c[0], c[2], -c[1]]; // ring normal -> +y (chairs are seen from the side)

/** Prepare a flip for a cyclohexane-type model id.  Returns { graph, ring, coordsAt(s), classify(s), normalAt(s), ... }. */
export function makeFlip(modelId) {
  const m = buildModel(modelId, { align: false, relax: false }); const g = m.graph; const ring = monocycle(g);
  if (!ring || ring.length !== 6) throw new Error("ring flip needs a six-membered ring");
  const L = ring.reduce((sum, id, i) => { const q = m.coords[ring[(i + 1) % 6]]; return sum + Math.hypot(...sub(q, m.coords[id])); }, 0) / 6;
  const cp = (theta, phi) => ringCP(6, L, theta, phi, 0.57).map(swapY);
  const ringSet = new Set(ring); const embedRing = ring.map((id) => m.coords[id]);
  // is the embedded ring the chair (theta 0) or the flipped chair (theta 180)?  Compare after a PROPER-rotation fit.
  const r0 = superimpose(cp(0, 0), embedRing).rmsd; const r1 = superimpose(cp(180, 0), embedRing).rmsd; const flipped = r1 < r0;
  const ringPos = (s) => { const { theta, phi } = pathAt(s); const pts = cp(flipped ? 180 - theta : theta, phi); const c = centroid(pts); const out = {}; ring.forEach((id, j) => { out[id] = sub(pts[j], c); }); return out; };
  // exocyclic subtrees and their local coordinates in the frame of their ring carbon (fixed once, from the embedded structure)
  const groups = ring.map((rid, j) => { const roots = neighbours(g, rid).map((n) => n.other).filter((x) => !ringSet.has(x)); const members = []; for (const r of roots) { const seen = new Set([rid, r]); const st = [r]; const list = [r]; while (st.length) { const x = st.pop(); for (const nb of neighbours(g, x)) if (!seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); list.push(nb.other); } } members.push({ root: r, atoms: list }); } return { rid, j, members }; });
  const refPos = ringPos(0); const refAll = { ...m.coords }; // embedded coordinates (centroid frame of the whole molecule)
  // local coordinates need the embedded ring frames, so build them from the EMBEDDED ring (rigid-motion invariant)
  const embF = ring.map((_, j) => frameAt(ring, j, m.coords));
  const local = {}; groups.forEach((gr) => gr.members.forEach((mem) => mem.atoms.forEach((id) => { local[id] = toLocal(embF[gr.j], sub(refAll[id], m.coords[gr.rid])); })));
  const coordsAt = (s) => { const P = ringPos(s); const out = { ...P }; ring.forEach((_, j) => { const F = frameAt(ring, j, P); const gr = groups[j]; for (const mem of gr.members) for (const id of mem.atoms) out[id] = add(P[gr.rid], fromLocal(F, local[id])); }); return out; };
  const normalAt = (s) => ringNormal(ring.map((id) => ringPos(s)[id]));
  /** Every exocyclic bond ring-carbon -> first atom: face (up / down), and (only in a chair-like shape) axial / equatorial. */
  const classify = (s) => { const C = coordsAt(s); const nrm = ringNormal(ring.map((id) => C[id])); const { theta } = pathAt(s); const chairLike = theta < 18 || theta > 162; const out = [];
    for (const gr of groups) for (const mem of gr.members) { const d = norm(sub(C[mem.root], C[gr.rid])); const cosv = dot(d, nrm); out.push({ ring: gr.rid, atom: mem.root, el: g.atoms.find((a) => a.id === mem.root).el, face: cosv > 0 ? "up" : "down", position: chairLike ? (Math.abs(cosv) > 0.65 ? "axial" : "equatorial") : null, cos: cosv }); }
    return out; };
  let hy = 0; let hr = 0; for (let i = 0; i <= 40; i += 1) { const C = coordsAt(i / 40); for (const id of Object.keys(C)) { hy = Math.max(hy, Math.abs(C[id][1])); hr = Math.max(hr, Math.hypot(C[id][0], C[id][2])); } }
  return { id: modelId, model: m, graph: g, ring, flipped, coordsAt, classify, normalAt, groups, L, extent: { halfH: hy, halfR: hr } };
}
export { PUCKER };
