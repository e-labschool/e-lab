// GEOMETRY helpers of Electrophilic Addition (pure JS).  Idealised educational geometry: ideal tetrahedral / trigonal-planar directions, standard bond lengths.
// completeTetra() is the NEW geometric constraint the existing linear atom-transfer pathways do not have: given the bonds of a centre that stay where they are, it places the
// remaining groups on the free tetrahedral slots (pyramidalisation of an alkene carbon on protonation / attack, bridged halonium carbons, ring opening with inversion).
import { add, sub, scale, dot, cross, len, norm, perp } from "../../isomerism-explorer/lib/vec.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
export { add, sub, scale, dot, cross, len, norm, perp };
export const DEG = Math.PI / 180;
export const SIN_T = Math.sqrt(8) / 3; // sin of the tetrahedral angle 109.47 deg (cos = -1/3)
/** Standard bond lengths in angstrom (teaching values from standard tables; NOT computed): see docs/ELECTROPHILIC_ADDITION.md. */
export const BL = Object.freeze({ "C-H": 1.09, "C=C": 1.34, "C-C": 1.52, "C-Cl": 1.77, "Br-C": 1.94, "C-I": 2.14, "C-O": 1.43, "C-O+": 1.50, "H-O": 0.96, "H-O+": 0.98, "Cl-H": 1.27, "Br-H": 1.41, "H-I": 1.61, "Cl-Cl": 1.99, "Br-Br": 2.28 });
export const bl = (a, b) => BL[[a, b].sort().join("-")] ?? 1.5;
const det = (a, b, c) => dot(a, cross(b, c));

/** Unit vector at the tetrahedral angle from `w`, at azimuth phi (radians) about it. */
export function slotAbout(w, phi, e1 = perp(w)) { const e2 = cross(w, e1); return add(scale(w, -1 / 3), scale(add(scale(e1, Math.cos(phi)), scale(e2, Math.sin(phi))), SIN_T)); }

const perms = (n, k) => { const out = []; const rec = (acc, used) => { if (acc.length === k) { out.push(acc); return; } for (let i = 0; i < n; i += 1) if (!used.has(i)) rec([...acc, i], new Set([...used, i])); }; rec([], new Set()); return out; };

/**
 * Directions of the groups of an sp3-like centre.  fixed: unit vectors of the bonds that keep their direction (0..3).  groups: [{ id, v0 }] the groups to place (v0 = their
 * current unit direction, used to keep each group on its own side).  prefer: { id, dir } a group that must take the slot nearest to `dir` (the new bond).
 * Returns { id: unit vector }.  Chirality of three freely placed groups around one fixed bond is preserved (only handedness-preserving assignments are allowed).
 */
export function completeTetra(fixed, groups, prefer = null) {
  const F = fixed.length; const out = {}; const ids = groups.map((g) => g.id);
  if (F === 0) { const d = norm(prefer.dir); for (const g of groups) { if (g.id === prefer.id) { out[g.id] = d; continue; } const pr = sub(g.v0, scale(d, dot(g.v0, d))); const u = len(pr) > 1e-6 ? norm(pr) : perp(d); out[g.id] = add(scale(d, -1 / 3), scale(u, SIN_T)); } return out; }
  if (F >= 3) { const s = norm(scale(fixed.slice(0, 3).reduce((a, b) => add(a, b), [0, 0, 0]), -1)); out[ids[0]] = s; return out; }
  let slots;
  if (F === 2) { const [w1, w2] = fixed; const m = norm(scale(add(w1, w2), -1)); const p = norm(cross(w1, w2)); const psi = 54.7356 * DEG; slots = [add(scale(m, Math.cos(psi)), scale(p, Math.sin(psi))), add(scale(m, Math.cos(psi)), scale(p, -Math.sin(psi)))]; }
  else { slots = null; }
  const assign = (slotSets) => { // choose the best injective assignment of groups to slots
    let best = null;
    for (const slots2 of slotSets) for (const pm of perms(slots2.length, groups.length)) {
      if (prefer) { const gi = ids.indexOf(prefer.id); const want = slots2.reduce((bi, s, i) => (dot(s, prefer.dir) > dot(slots2[bi], prefer.dir) ? i : bi), 0); if (pm[gi] !== want) continue; }
      else if (F === 1 && groups.length === 3) { const a = det(groups[0].v0, groups[1].v0, groups[2].v0); const b = det(slots2[pm[0]], slots2[pm[1]], slots2[pm[2]]); if (a * b < 0) continue; }
      const sc = pm.reduce((s, si, gi) => s + dot(groups[gi].v0, slots2[si]), 0); if (!best || sc > best.sc) best = { sc, pm, slots: slots2 }; }
    return best;
  };
  if (F === 2) { const b = assign([slots]); groups.forEach((g, gi) => { out[g.id] = b.slots[b.pm[gi]]; }); return out; }
  const w = fixed[0]; const e1 = perp(w); const az = (v) => { const pr = sub(v, scale(w, dot(v, w))); return Math.atan2(dot(pr, cross(w, e1)), dot(pr, e1)); };
  const cands = new Set([...groups.map((g) => az(g.v0)), ...(prefer ? [az(prefer.dir)] : [])]); const sets = [...cands].map((phi0) => [0, 1, 2].map((k) => slotAbout(w, phi0 + (k * 2 * Math.PI) / 3, e1)));
  const b = assign(sets); groups.forEach((g, gi) => { out[g.id] = b.slots[b.pm[gi]]; }); return out;
}
/** Unit normal of the plane of an alkene (from the substituents of both carbons), and the C=C axis from Ca to Cb. */
export function alkenePlane(g, X, Ca, Cb) {
  const axis = norm(sub(X[Cb], X[Ca])); let n = [0, 0, 0];
  for (const [c, o, ax] of [[Ca, Cb, axis], [Cb, Ca, scale(axis, -1)]]) { const subs = neighbours(g, c).map((x) => x.other).filter((x) => x !== o); if (subs.length < 2) continue; const d = sub(X[subs[0]], X[subs[1]]); let nn = cross(d, ax); if (dot(nn, n) < 0 && len(n) > 0) nn = scale(nn, -1); n = add(n, nn); }
  if (len(n) < 1e-6) n = perp(axis); return { axis, n: norm(n) };
}
/** Unit normal of the trigonal plane of a centre with three neighbours. */
export function trigonalNormal(g, X, C) { const nb = neighbours(g, C).map((x) => x.other); if (nb.length < 3) return perp(norm(sub(X[nb[0]], X[C]))); return norm(cross(sub(X[nb[1]], X[nb[0]]), sub(X[nb[2]], X[nb[0]]))); }
export const mid = (a, b) => scale(add(a, b), 0.5);
export const centroidOf = (pts) => scale(pts.reduce((m, p) => add(m, p), [0, 0, 0]), 1 / (pts.length || 1));
export const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) / DEG;

/** Unit normal of the plane of a trigonal centre from the positions of its neighbours (renderer helper; no graph needed). */
export function planeNormalOf(nbPts) { if (nbPts.length < 3) return [0, 1, 0]; return norm(cross(sub(nbPts[1], nbPts[0]), sub(nbPts[2], nbPts[0]))); }
