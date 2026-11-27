// INTERNAL BOND ROTATION.  The coordinates of one molecule are NEVER rotated cumulatively: every frame is rebuilt from the REFERENCE
// coordinates, applying each rotor's angle ABOUT THE CURRENT AXIS (rotors in root-outward order), so thousands of rotations cannot drift.
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { D2R, add, cross, dot, norm, qAxisAngle, qRotate, sub, dihedral } from "./vec.js";

/** Atoms on the b-side of the bond a-b (reachable from b without using the bond).  `ring` is true when a is reachable too (bond in a ring). */
export function bondSide(g, a, b) {
  const seen = new Set([b]); const st = [b]; let ring = false;
  while (st.length) { const x = st.pop(); for (const n of neighbours(g, x)) { if (x === b && n.other === a) continue; if (n.other === a) { ring = true; continue; } if (!seen.has(n.other)) { seen.add(n.other); st.push(n.other); } } }
  return { side: seen, ring };
}
/** A single, acyclic bond whose two atoms both carry other substituents can be rotated; also returns the two fragments. */
export function rotorInfo(g, a, b) {
  const bond = neighbours(g, a).find((n) => n.other === b)?.bond; if (!bond || bond.order !== 1) return { ok: false, reason: bond ? "only single bonds rotate freely" : "no such bond" };
  const sb = bondSide(g, a, b); if (sb.ring) return { ok: false, reason: "a ring bond cannot rotate on its own" };
  const sa = bondSide(g, b, a).side; const sizeA = sa.size; const sizeB = sb.side.size;
  if (sizeA < 2 || sizeB < 2) return { ok: false, reason: "one side is a single atom" };
  return { ok: true, bond, sideA: sa, sideB: sb.side, sizeA, sizeB };
}
/** Rotate the atoms in `ids` by `deg` about the line through coords[a] -> coords[b].  Returns a NEW coords object. */
export function rotateFragment(coords, ids, a, b, deg) {
  const out = { ...coords }; const o = coords[a]; const q = qAxisAngle(sub(coords[b], o), deg * D2R);
  for (const id of ids) out[id] = add(o, qRotate(q, sub(coords[id], o)));
  return out;
}
/** Build coordinates from REFERENCE coordinates and an ordered list of rotors [{ a, b, move: Set|Array, deg }]. */
export function applyRotors(ref, rotors) {
  let cur = { ...ref };
  for (const r of rotors) { if (!r.deg) continue; cur = rotateFragment(cur, r.move, r.a, r.b, r.deg); }
  return cur;
}
/** Signed dihedral (deg) of w-a-b-x. */
export const torsionOf = (coords, w, a, b, x) => dihedral(coords[w], coords[a], coords[b], coords[x]);
/** Rotate the b-side fragment so that the torsion w-a-b-x becomes `targetDeg`.  Returns new coords. */
export function setTorsion(coords, g, w, a, b, x, targetDeg) {
  const cur = torsionOf(coords, w, a, b, x); return rotateFragment(coords, bondSide(g, a, b).side, a, b, targetDeg - cur);
}
export { cross, dot, norm };
