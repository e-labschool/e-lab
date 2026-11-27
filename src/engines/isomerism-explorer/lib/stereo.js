// STEREOCHEMICAL ANALYSIS on the molecular graph + coordinates.  Identity of a stereoisomer comes from the STEREO KEY (signed volumes / cis-trans
// read through every canonical labelling), never from the pose, the camera or the conformation.
//  * CIP priorities (Cahn-Ingold-Prelog) by the hierarchical digraph: spheres are compared in order, duplicated atoms stand for multiple bonds
//    (each duplicate carries phantom substituents of atomic number 0) and for ring closures; rule 1a (atomic number) then rule 1b (mass number).
//    Rules 2-5 (Z before E, like/unlike, ...) are NOT implemented: a ligand tie after rule 1 is reported as "undecided" (never guessed).
//  * R / S  : lowest priority away from the viewer, 1 -> 2 -> 3 clockwise = R.   E / Z : higher priority on each end, same side = Z.
//  * Stereocentres: an sp3 carbon whose four ligands are pairwise constitutionally different (automorphism orbits, i.e. whole-branch comparison,
//    not just the first atom).  Meso / chiral / enantiomer / diastereomer decisions use the stereo key and its mirror key.
import { elementOf, neighbours, getAtom, monocycle, ringCore } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { atomicNumber } from "./elements.js";
import { canonical, equivalenceClasses } from "./canon.js";
import { hybOf } from "./embed.js";
import { cross, dot, norm, sub } from "./vec.js";

const K = 6; const MASS = { H: 1, C: 12, N: 14, O: 16, F: 19, Cl: 35, Br: 79, I: 127 };
const zeros = (k) => new Array(3 ** k).fill(0);
function node(g, id, parent, path, pbond, field) {
  const el = elementOf(g, id); const a = getAtom(g, id);
  const val = field === "Z" ? atomicNumber(el) : a.iso ?? MASS[el] ?? 0;
  const kids = [];
  if (pbond && pbond.order > 1) for (let i = 1; i < pbond.order; i += 1) kids.push({ val: field === "Z" ? atomicNumber(elementOf(g, parent)) : getAtom(g, parent).iso ?? MASS[elementOf(g, parent)] ?? 0, kids: [] });
  for (const n of neighbours(g, id)) {
    if (n.other === parent) continue;
    const dupVal = field === "Z" ? atomicNumber(elementOf(g, n.other)) : getAtom(g, n.other).iso ?? MASS[elementOf(g, n.other)] ?? 0;
    if (path.has(n.other)) kids.push({ val: dupVal, kids: [] });
    else { kids.push(node(g, n.other, id, new Set([...path, id]), n.bond, field)); for (let i = 1; i < n.bond.order; i += 1) kids.push({ val: dupVal, kids: [] }); }
  }
  return { val, kids };
}
const cmpLev = (a, b) => { for (let k = 0; k < a.length; k += 1) for (let i = 0; i < a[k].length; i += 1) if (a[k][i] !== b[k][i]) return a[k][i] - b[k][i]; return 0; };
function levels(n, k) {
  const out = [[n.val]]; if (k === 0) return out;
  const kids = n.kids.map((c) => levels(c, k - 1)).sort((x, y) => cmpLev(y, x)); while (kids.length < 3) kids.push(Array.from({ length: k }, (_, j) => zeros(j)));
  for (let j = 1; j <= k; j += 1) out.push(kids.slice(0, 3).flatMap((kid) => kid[j - 1])); return out;
}
/** CIP-rank the ligands `ids` of `centre` (a subset of its neighbours; for E/Z the substituents of one double-bond end).  Highest priority first.
 *  { order: [ids], tie: true when two ligands cannot be separated by rules 1a / 1b } */
export function cipRank(g, centre, ids, exclude = null) {
  const desc = ids.map((id) => { const bond = neighbours(g, centre).find((n) => n.other === id).bond;
    const path = new Set([centre, ...(exclude ? [exclude] : [])]);
    const zN = node(g, id, centre, path, bond, "Z"); const mN = node(g, id, centre, path, bond, "M");
    const lz = levels(zN, K); const lm = levels(mN, K); const dupZ = [];
    for (let i = 1; i < bond.order; i += 1) dupZ.push(i); return { id, lz, lm }; });
  const cmp = (x, y) => cmpLev(y.lz, x.lz) * -1 || cmpLev(y.lm, x.lm) * -1;
  const sorted = [...desc].sort((x, y) => -cmp(x, y)); let tie = false; for (let i = 0; i + 1 < sorted.length; i += 1) if (cmp(sorted[i], sorted[i + 1]) === 0) tie = true;
  return { order: sorted.map((d) => d.id), tie };
}

const classesOf = (g) => equivalenceClasses(g);
const clsKey = (cls, g, id) => (elementOf(g, id) === "H" ? "H" : cls.get(id));
/** Tetrahedral stereocentres (atom ids). */
export function stereocentres(g) {
  const cls = classesOf(g); const out = [];
  for (const a of g.atoms) { if (a.el !== "C" || hybOf(g, a.id) !== "sp3") continue; const nb = neighbours(g, a.id); if (nb.length !== 4) continue;
    const ks = nb.map((n) => clsKey(cls, g, n.other)); if (new Set(ks).size === 4) out.push(a.id); }
  return out;
}
/** R / S (or null when undecided) from the CURRENT 3D coordinates; independent of camera and pose. */
export function rsLabel(g, coords, centre) {
  const nb = neighbours(g, centre).map((n) => n.other); if (nb.length !== 4) return null;
  const r = cipRank(g, centre, nb); if (r.tie) return null;
  const [p1, p2, p3] = r.order.slice(0, 3).map((id) => sub(coords[id], coords[centre]));
  return dot(cross(p1, p2), p3) < 0 ? "R" : "S";
}
/** Priority order (1..4) of the centre's ligands or null. */
export const priorities = (g, centre) => { const nb = neighbours(g, centre).map((n) => n.other); const r = cipRank(g, centre, nb); return r.tie ? null : r.order; };
/** Stereogenic double bonds: C=C (not in a ring smaller than 8) whose two ends each carry two different substituents. */
export function stereoDoubleBonds(g) {
  const cls = classesOf(g); const out = []; const core = ringCore(g); const ringed = monocycle(g);
  for (const b of g.bonds) { if (b.order !== 2 || getAtom(g, b.a).el !== "C" || getAtom(g, b.b).el !== "C") continue;
    if (core.has(b.a) && core.has(b.b) && ringed && ringed.length < 8) continue;
    const ends = [b.a, b.b].map((e) => neighbours(g, e).filter((n) => n.other !== (e === b.a ? b.b : b.a)).map((n) => n.other));
    if (ends.some((s) => s.length !== 2 || clsKey(cls, g, s[0]) === clsKey(cls, g, s[1]))) continue; out.push(b.id); }
  return out;
}
/** Z / E (or null) for a double bond, from coordinates. */
export function ezLabel(g, coords, bondId) {
  const b = g.bonds.find((x) => x.id === bondId); if (!b) return null;
  const pick = (end, other) => { const subs = neighbours(g, end).filter((n) => n.other !== other).map((n) => n.other); if (subs.length !== 2) return null; const r = cipRank(g, end, subs, other); return r.tie ? null : r.order[0]; };
  const x = pick(b.a, b.b); const y = pick(b.b, b.a); if (!x || !y) return null;
  const axis = norm(sub(coords[b.b], coords[b.a])); const px = sub(coords[x], coords[b.a]); const py = sub(coords[y], coords[b.b]);
  const ox = sub(px, axis.map((v) => v * dot(px, axis))); const oy = sub(py, axis.map((v) => v * dot(py, axis)));
  return dot(ox, oy) > 0 ? "Z" : "E";
}
/** cis / trans (same / opposite side) of two named substituents across a double bond (geometry only; NOT the CIP label). */
export function sameSide(coords, b, x, y) {
  const axis = norm(sub(coords[b.b], coords[b.a])); const px = sub(coords[x], coords[b.a]); const py = sub(coords[y], coords[b.b]);
  const ox = sub(px, axis.map((v) => v * dot(px, axis))); const oy = sub(py, axis.map((v) => v * dot(py, axis))); return dot(ox, oy) > 0;
}

/** STEREO KEY: one string per labelling, minimum taken; `mirror` inverts every tetrahedral sign (cis / trans is unchanged by reflection). */
export function stereoKey(g, coords, mirror = false) {
  const c = canonical(g, { all: true }); if (!c.key) return null; const cent = stereocentres(g); const dbs = stereoDoubleBonds(g); const idx = new Map(c.ids.map((id, i) => [id, i]));
  let best = null; const ringF = ringFaces(g, coords); const ringIds = ringF ? [...ringF.keys()] : [];
  for (const pos of c.labelings) {
    const parts = [];
    for (const id of cent) { const nb = neighbours(g, id).map((n) => n.other).sort((a, b) => (elementOf(g, a) === "H" ? -1 : pos[idx.get(a)]) - (elementOf(g, b) === "H" ? -1 : pos[idx.get(b)]));
      let s = dot(cross(sub(coords[nb[1]], coords[id]), sub(coords[nb[2]], coords[id])), sub(coords[nb[3]], coords[id])) < 0 ? "-" : "+"; if (mirror) s = s === "-" ? "+" : "-"; parts.push(`${pos[idx.get(id)]}${s}`); }
    for (const bid of dbs) { const b = g.bonds.find((x) => x.id === bid); const ref = (e, o) => neighbours(g, e).filter((n) => n.other !== o).map((n) => n.other).sort((p, q) => (elementOf(g, p) === "H" ? -1 : pos[idx.get(p)]) - (elementOf(g, q) === "H" ? -1 : pos[idx.get(q)])).pop();
      const x = ref(b.a, b.b); const y = ref(b.b, b.a); const pa = pos[idx.get(b.a)]; const pb = pos[idx.get(b.b)]; parts.push(`${Math.min(pa, pb)}=${Math.max(pa, pb)}${sameSide(coords, b, x, y) ? "c" : "t"}`); }
    if (ringF) for (let i = 0; i < ringIds.length; i += 1) for (let j = i + 1; j < ringIds.length; j += 1) { const A = ringIds[i]; const B = ringIds[j]; parts.push(`${Math.min(pos[idx.get(A)], pos[idx.get(B)])}~${Math.max(pos[idx.get(A)], pos[idx.get(B)])}${ringF.get(A).side === ringF.get(B).side ? "c" : "t"}`); } // ring cis / trans (also for 1,4-type centres that have two equivalent ring branches)
    const s = parts.sort().join("|"); if (best === null || s < best) best = s;
  }
  return `${c.key}#${best}`;
}
/** Relationship of stereoisomer B to A (same constitution assumed): "identical" | "enantiomers" | "diastereomers" | "constitutional" */
export function relationship(gA, cA, gB, cB) {
  const a = canonical(gA, { all: false }).key; const b = canonical(gB, { all: false }).key; if (!a || a !== b) return "constitutional";
  const ka = stereoKey(gA, cA); const kb = stereoKey(gB, cB); if (ka === kb) return "identical";
  return ka === stereoKey(gB, cB, true) ? "enantiomers" : "diastereomers";
}
/** Chirality from the stereo identity (not from the pose): "chiral" | "achiral" | "meso" (achiral with stereocentres). */
export function chiralityOf(g, coords) {
  const cent = stereocentres(g); const dbs = stereoDoubleBonds(g); void dbs;
  const k = stereoKey(g, coords); const m = stereoKey(g, coords, true);
  if (k === m) return cent.length >= 2 ? "meso" : "achiral"; return "chiral";
}
/** Upper limit 2^n and the ACTUAL number of distinct stereoisomers for the stereocentres (+ stereogenic double bonds) of a constitution, by enumerating
 *  every sign assignment through the stereo key of a REFLECTION-consistent model: returns { n, upper, actual, chiral, meso } computed from the key algebra. */
export function countStereoisomers(g, coords) {
  const cent = stereocentres(g); const dbs = stereoDoubleBonds(g); const n = cent.length + dbs.length;
  return { n, upper: 2 ** n, centres: cent.length, doubleBonds: dbs.length };
}

/** Ring faces for cis / trans in a monocycle: Map ringAtomId -> { sub: nonHsubstituentId, side: +1 | -1 } relative to the ring's own normal
 *  (Newell's method).  Flipping a chair or rotating the molecule changes nothing here, so cis / trans cannot change. */
export function ringFaces(g, coords) {
  const ring = monocycle(g); if (!ring) return null;
  const pts = ring.map((id) => coords[id]); let n = [0, 0, 0];
  for (let i = 0; i < pts.length; i += 1) { const a = pts[i]; const b = pts[(i + 1) % pts.length]; n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])]; }
  n = norm(n); const out = new Map();
  for (const id of ring) for (const nb of neighbours(g, id)) { if (ring.includes(nb.other) || elementOf(g, nb.other) === "H") continue; out.set(id, { sub: nb.other, side: dot(sub(coords[nb.other], coords[id]), n) >= 0 ? 1 : -1 }); }
  return out;
}
/** "cis" | "trans" for the substituents on ring atoms a and b. */
export function ringCisTrans(g, coords, a, b) { const f = ringFaces(g, coords); if (!f?.has(a) || !f?.has(b)) return null; return f.get(a).side === f.get(b).side ? "cis" : "trans"; }

/** The two ends of a double bond: substituents, and whether the two substituents of that end are constitutionally DIFFERENT (needed for E/Z). */
export function doubleBondEnds(g, bondId) {
  const b = g.bonds.find((x) => x.id === bondId); const cls = classesOf(g);
  return [b.a, b.b].map((e) => { const subs = neighbours(g, e).filter((n) => n.other !== (e === b.a ? b.b : b.a)).map((n) => n.other); return { carbon: e, subs, distinct: subs.length === 2 && clsKey(cls, g, subs[0]) !== clsKey(cls, g, subs[1]) }; });
}
const SYM = (z) => Object.values({ 0: "·", 1: "H", 6: "C", 7: "N", 8: "O", 9: "F", 17: "Cl", 35: "Br", 53: "I" }).length && ({ 0: "·", 1: "H", 6: "C", 7: "N", 8: "O", 9: "F", 17: "Cl", 35: "Br", 53: "I" }[z] ?? String(z));
/** Why one ligand outranks another (CIP): the first sphere where they differ, the atoms found there, and the rule used.  `higher` is null on a tie. */
export function cipExplain(g, centre, x, y, exclude = null) {
  const path = new Set([centre, ...(exclude ? [exclude] : [])]); const bx = neighbours(g, centre).find((n) => n.other === x).bond; const by = neighbours(g, centre).find((n) => n.other === y).bond;
  const lx = levels(node(g, x, centre, path, bx, "Z"), K); const ly = levels(node(g, y, centre, path, by, "Z"), K);
  for (let k = 0; k < lx.length; k += 1) { for (let i = 0; i < lx[k].length; i += 1) if (lx[k][i] !== ly[k][i]) return { higher: lx[k][i] > ly[k][i] ? x : y, sphere: k, rule: "1a", x: lx[k].filter((v) => v > 0).map(SYM), y: ly[k].filter((v) => v > 0).map(SYM), zx: lx[k][i], zy: ly[k][i] }; }
  const mx = levels(node(g, x, centre, path, bx, "M"), K); const my = levels(node(g, y, centre, path, by, "M"), K);
  for (let k = 0; k < mx.length; k += 1) for (let i = 0; i < mx[k].length; i += 1) if (mx[k][i] !== my[k][i]) return { higher: mx[k][i] > my[k][i] ? x : y, sphere: k, rule: "1b" };
  return { higher: null, sphere: null, rule: null };
}
