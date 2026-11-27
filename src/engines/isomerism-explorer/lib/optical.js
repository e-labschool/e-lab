// OPTICAL ISOMERISM: pure logic (no React, no three.js).  Everything a student sees about mirror images, superimposition, stereocentres, R/S and counting
// is derived here from real 3D coordinates and from the STEREO IDENTITY of the graph, never from screen overlap.
//   mirror          mathematical reflection of coordinates (a reflection is NOT a rotation: it is what makes enantiomers)
//   superimposition Horn / Kabsch best PROPER rotation (det +1) over every symmetry-equivalent atom correspondence (graph automorphisms and
//                   interchangeable hydrogens); a reflection can never be returned
//   feedback        per-atom distances between two posed molecules for the best correspondence (no fitting): green / orange halos
//   chirality       from stereoKey (lib/stereo.js): a molecule is chiral when its mirror stereo key differs; a failed fit never decides it
//   R / S           CIP priorities (rules 1a, 1b), proper-rotation "orient group 4 away", wedge / dash read from the real depth
import { elementOf, getAtom, hydrogensOn, neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { canonical } from "./canon.js";
import { superimpose } from "./align.js";
import { parseSmiles } from "./smiles.js";
import { embed } from "./embed.js";
import { bondSide, applyRotors, rotorInfo } from "./rotation.js";
import { cipRank, chiralityOf, relationship, rsLabel, stereoKey, stereocentres } from "./stereo.js";
import { add, centroid, cross, dist, dot, qAxisAngle, qMul, qNorm, qRotate, qSlerp, qFromTo, sub } from "./vec.js";
import { principalRotation, applyRotation } from "../../hydrocarbon-studio/lib/viewAlign.js";

// ------------------------------------------------------------------------------------------------ mirror
/** Reflect a point in the plane { x : n . x = d } (n a unit normal).  Default: the plane x = 0. */
export const reflectPoint = (p, n = [1, 0, 0], d = 0) => { const t = 2 * (dot(p, n) - d); return [p[0] - t * n[0], p[1] - t * n[1], p[2] - t * n[2]]; };
export function mirrorCoords(coords, n = [1, 0, 0], d = 0) { const out = {}; for (const id of Object.keys(coords)) out[id] = reflectPoint(coords[id], n, d); return out; }
/** Pose of the mirror image of a molecule posed as { pos, quat } in the plane x = 0 (the image's LOCAL coordinates are mirrorCoords of the original's):
 *  position reflects, the rotation is conjugated by the reflection (x stays, y and z of the quaternion vector part flip). */
export const reflectPose = (pose) => ({ pos: [-pose.pos[0], pose.pos[1], pose.pos[2]], quat: [pose.quat[0], -pose.quat[1], -pose.quat[2], pose.quat[3]] });

// ------------------------------------------------------------------------------------------------ correspondences
const heavyOf = (g) => g.atoms.filter((a) => a.el !== "H").map((a) => a.id);
const hOn = (g, id) => hydrogensOn(g, id);
/** All heavy-atom correspondences A -> B that respect the graph: images of one canonical labelling under every automorphism.  null if constitutions differ. */
export function heavyMaps(gA, gB) {
  const cA = canonical(gA, { all: false }); const cB = canonical(gB, { all: true }); if (!cA.key || cA.key !== cB.key) return null;
  const posA = cA.labelings[0]; const maps = [];
  for (const L of cB.labelings) { const byPos = new Map(); cB.ids.forEach((id, i) => byPos.set(L[i], id)); const m = new Map(); cA.ids.forEach((id, i) => m.set(id, byPos.get(posA[i]))); maps.push(m); }
  return maps;
}
function perms(n) { if (n <= 1) return [[0].slice(0, n)]; const out = []; const rec = (cur, rest) => { if (!rest.length) { out.push(cur); return; } rest.forEach((x, i) => rec([...cur, x], [...rest.slice(0, i), ...rest.slice(i + 1)])); }; rec([], Array.from({ length: n }, (_, i) => i)); return out; }
const PERMS = [null, [[0]], perms(2), perms(3), perms(4)];
/** Hydrogen groups of a mapping: for each heavy pair (a -> b) the lists of H ids. */
function hGroups(gA, gB, map) { const out = []; for (const [a, b] of map) { const ha = hOn(gA, a); const hb = hOn(gB, b); if (ha.length !== hb.length) return null; if (ha.length) out.push({ a, b, ha, hb }); } return out; }
/** Every (heavy map x hydrogen permutation) atom correspondence as an array of [idA, idB] pairs, at most `cap` of them. */
export function* matchings(gA, gB, maps, cap = 6000) {
  let n = 0;
  for (const map of maps) {
    const groups = hGroups(gA, gB, map); if (!groups) continue; const heavy = [...map.entries()];
    const total = groups.reduce((s, g) => s * (PERMS[g.ha.length]?.length ?? 1), 1);
    if (total > cap) { yield { pairs: [...heavy, ...groups.flatMap((g) => g.ha.map((h, i) => [h, g.hb[i]]))], truncated: true }; n += 1; continue; }
    const idx = new Array(groups.length).fill(0); const lim = groups.map((g) => PERMS[g.ha.length]?.length ?? 1);
    for (;;) {
      const pairs = [...heavy]; groups.forEach((g, k) => { const p = PERMS[g.ha.length][idx[k]]; g.ha.forEach((h, i) => pairs.push([h, g.hb[p[i]]])); }); yield { pairs, truncated: false }; n += 1; if (n >= cap) return;
      let k = 0; while (k < groups.length) { idx[k] += 1; if (idx[k] < lim[k]) break; idx[k] = 0; k += 1; } if (k === groups.length) break;
    }
  }
}

// ------------------------------------------------------------------------------------------------ fit and feedback
/** Best proper rotation + translation taking molecule B (coordinates cB) onto molecule A (cA): searches every symmetry correspondence.
 *  Returns { ok, rmsd, det, q, cP, cQ, pairs, maps } where det is ALWAYS +1.  ok = false when the constitutions differ. */
export function bestSuperposition(gA, cA, gB, cB, { cap = 6000, skeleton = false } = {}) {
  const maps = heavyMaps(gA, gB); if (!maps) return { ok: false, reason: "different constitutions" };
  let best = null;
  if (skeleton) { // heavy atoms + the hydrogens as per-parent centroids (cheap; used while searching conformations)
    for (const map of maps) { const P = []; const Q = [];
      for (const [a, b] of map) { P.push(cB[b]); Q.push(cA[a]); const ha = hOn(gA, a); const hb = hOn(gB, b); if (ha.length === 1) { P.push(cB[hb[0]]); Q.push(cA[ha[0]]); } else if (ha.length > 1) { P.push(centroid(hb.map((h) => cB[h]))); Q.push(centroid(ha.map((h) => cA[h]))); } }
      if (P.length < 3) continue; const t = superimpose(P, Q); if (!best || t.rmsd < best.rmsd) best = { ...t, pairs: [...map] }; }
    return best ? { ok: true, ...best, maps: maps.length } : { ok: false, reason: "too few atoms" };
  }
  for (const m of matchings(gA, gB, maps, cap)) { const P = m.pairs.map(([, b]) => cB[b]); const Q = m.pairs.map(([a]) => cA[a]); if (P.length < 3) continue; const t = superimpose(P, Q); if (!best || t.rmsd < best.rmsd - 1e-12) best = { ...t, pairs: m.pairs, truncated: m.truncated }; }
  return best ? { ok: true, ...best, maps: maps.length } : { ok: false, reason: "too few atoms" };
}
/** The pose of B that realises a fit from bestSuperposition (B's world coordinates -> A's): new rotation and position.  A proper rotation only. */
export function posedByFit(poseB, fit) { return { pos: add(fit.cQ, qRotate(fit.q, sub(poseB.pos, fit.cP))), quat: qNorm(qMul(fit.q, poseB.quat)) }; }
/** Interpolated pose between two poses (slerp + lerp), t in 0..1. */
export const lerpPose = (p0, p1, t) => ({ pos: p0.pos.map((v, i) => v + (p1.pos[i] - v) * t), quat: qSlerp(p0.quat, p1.quat, t) });

export const ALIGN_TOL = 0.45; // angstrom: an atom counts as aligned when its partner is closer than this
/** Per-atom alignment of two POSED molecules (world coordinates wA, wB): the best correspondence by total squared distance, no fitting.
 *  { aligned: Set of ids of A and B that match, dev: Map id -> distance to partner, partner: Map, count, total, max, all } */
export function alignmentFeedback(gA, wA, gB, wB, tol = ALIGN_TOL) {
  const maps = heavyMaps(gA, gB); if (!maps) return { ok: false, reason: "different constitutions" };
  let best = null; for (const m of matchings(gA, gB, maps, 2500)) { let s = 0; for (const [a, b] of m.pairs) s += dist(wA[a], wB[b]) ** 2; if (!best || s < best.s) best = { s, pairs: m.pairs }; }
  const dev = new Map(); const partner = new Map(); const aligned = new Set(); let max = 0;
  for (const [a, b] of best.pairs) { const d = dist(wA[a], wB[b]); dev.set(a, d); dev.set(b, d); partner.set(a, b); partner.set(b, a); max = Math.max(max, d); if (d <= tol) { aligned.add(a); aligned.add(b); } }
  const total = best.pairs.length; const count = best.pairs.filter(([a]) => aligned.has(a)).length;
  return { ok: true, aligned, dev, partner, count, total, max, all: count === total, rms: Math.sqrt(best.s / total) };
}

// ------------------------------------------------------------------------------------------------ rotatable bonds (internal rotation)
/** The bonds about which a molecule can turn internally: single, acyclic, between two heavy atoms that each carry something else.  Ordered root-outward from
 *  `root` so that rebuilding from the reference with each rotor in turn is exact.  rotor = { id, a, b, move: Set, label } */
export function rotors(g, ref, root = null) {
  const hv = heavyOf(g); const r0 = root ?? stereocentres(g)[0] ?? hv[0]; const depth = new Map([[r0, 0]]); const q = [r0];
  while (q.length) { const x = q.shift(); for (const n of neighbours(g, x)) if (!depth.has(n.other)) { depth.set(n.other, depth.get(x) + 1); q.push(n.other); } }
  const out = [];
  for (const b of g.bonds) { if (elementOf(g, b.a) === "H" || elementOf(g, b.b) === "H") continue; let [a, c] = depth.get(b.a) <= depth.get(b.b) ? [b.a, b.b] : [b.b, b.a]; if (!rotorInfo(g, a, c).ok) continue;
    out.push({ id: b.id, a, b: c, move: bondSide(g, a, c).side, depth: depth.get(c), label: `${atomLabel(g, a)}–${atomLabel(g, c)}` }); }
  out.sort((x, y) => x.depth - y.depth); return out.map((r, i) => ({ ...r, n: i + 1 }));
}
/** "CH3", "CH", "OH" ...: element and hydrogen count. */
export function atomLabel(g, id) { const el = getAtom(g, id).el; const h = hOn(g, id).length; return h === 0 ? el : h === 1 ? `${el}H` : `${el}H${h}`; }
/** Coordinates of a molecule with torsion offsets (degrees, relative to the reference) about its rotors. */
export function posedConformer(ref, list, phi) { return applyRotors(ref, list.map((r) => ({ a: r.a, b: r.b, move: r.move, deg: phi[r.id] ?? 0 })));
}

/** Search the internal rotations of B (a molecule of the same constitution) that bring it as close as possible to a FIXED A.  Coordinate descent over the
 *  rotor angles (coarse scan then refinement), skeleton fit first and all-atom fit for the hydrogen-only rotors.  The configuration never changes: only
 *  bond rotations are used.  Returns { phi, fit, rmsd }.  If A and B are enantiomers (or otherwise different stereoisomers) the search cannot succeed. */
export function matchConformation(gA, cA, gB, refB, list, phi0 = {}, { passes = 2, tol = 0.12 } = {}) {
  const phi = { ...phi0 }; const coordsOf = (p) => posedConformer(refB, list, p);
  const skel = (p) => { const f = bestSuperposition(gA, cA, gB, coordsOf(p), { skeleton: true }); return f.ok ? f.rmsd : 1e9; };
  const hyd = list.filter((r) => [...r.move].filter((id) => elementOf(gB, id) !== "H").length === 1);
  const full = (p) => { const f = bestSuperposition(gA, cA, gB, coordsOf(p), { cap: 400 }); return f.ok ? f.rmsd : 1e9; };
  const descend = (rs, score, step0) => { let cur = score(phi);
    for (let pass = 0; pass < passes && cur > tol * 0.2; pass += 1) for (const r of rs) {
      let bestA = phi[r.id] ?? 0; let bestS = cur; for (let a = 0; a < 360; a += step0) { const t = { ...phi, [r.id]: a }; const s = score(t); if (s < bestS - 1e-9) { bestS = s; bestA = a; } }
      for (let st = step0 / 2; st >= 1; st /= 2) for (const d of [-st, st]) { const t = { ...phi, [r.id]: (bestA + d + 360) % 360 }; const s = score(t); if (s < bestS - 1e-9) { bestS = s; bestA = (bestA + d + 360) % 360; } }
      phi[r.id] = bestA; cur = bestS; if (cur < tol * 0.2) break; } return cur; };
  const skelRotors = list.filter((r) => !hyd.includes(r)); descend(skelRotors, skel, 20);
  descend(list, full, 20);
  const fit = bestSuperposition(gA, cA, gB, coordsOf(phi)); return { phi, fit, rmsd: fit.rmsd, coords: coordsOf(phi) };
}

// ------------------------------------------------------------------------------------------------ verdict from stereo identity
const CH = { chiral: "chiral", achiral: "achiral", meso: "meso (achiral, with stereocentres)" };
/** What the two molecules ARE (decided from stereo identity, independent of pose and conformation). */
export function stereoVerdict(gA, cA, gB, cB) {
  const rel = relationship(gA, cA, gB, cB); const a = chiralityOf(gA, cA); const b = chiralityOf(gB, cB);
  const text = { identical: "the same stereoisomer (they can be superimposed once their bonds are rotated into matching shapes)", enantiomers: "enantiomers: non-superimposable mirror images, whatever rotations are tried", diastereomers: "diastereomers: stereoisomers that are not mirror images", constitutional: "different constitutions, so not stereoisomers of each other" }[rel];
  return { relation: rel, a, b, aText: CH[a], bText: CH[b], text };
}
export { chiralityOf, relationship, rsLabel };

// ------------------------------------------------------------------------------------------------ stereocentre identification
const ELORDER = ["C", "H"];
function formulaOf(g, set) { const c = {}; for (const id of set) { const el = getAtom(g, id).el; c[el] = (c[el] ?? 0) + 1; }
  const keys = Object.keys(c).sort((x, y) => { const ix = ELORDER.indexOf(x); const iy = ELORDER.indexOf(y); return (ix < 0 ? 9 : ix) - (iy < 0 ? 9 : iy) || x.localeCompare(y); });
  return keys.map((k) => `${k}${c[k] > 1 ? c[k] : ""}`).join(""); }
const NAMES = { H: "hydrogen (H)", CH3: "methyl (CH3)", C2H5: "ethyl (C2H5)", OH: "hydroxyl (OH)", Cl: "chlorine (Cl)", Br: "bromine (Br)", F: "fluorine (F)", I: "iodine (I)", COOH: "carboxyl (COOH)", NH2: "amino (NH2)", C3H7: "propyl-type group (C3H7)", CHO: "aldehyde group (CHO)" };
/** The branch behind each neighbour of `centre` (every atom reached without passing the centre), its formula and a plain-language name.  In a ring the branches join up. */
export function ligandBranches(g, centre) {
  const out = neighbours(g, centre).map((n) => { const seen = new Set([n.other]); const st = [n.other]; let ring = false;
    while (st.length) { const x = st.pop(); for (const m of neighbours(g, x)) { if (m.other === centre) { if (x !== n.other) ring = true; continue; } if (!seen.has(m.other)) { seen.add(m.other); st.push(m.other); } } }
    const formula = organise(g, seen, n.other); return { id: n.other, atoms: seen, ring, formula, name: NAMES[formula] ?? `${formula} group` }; });
  return out;
}
function organise(g, set, first) { // written the way chemists write a group: attached atom first (CH3, OH, COOH, NH2, CHO, C2H5)
  const el = getAtom(g, first).el; if (set.size === 1) return el; const hs = [...set].filter((id) => getAtom(g, id).el === "H").length; const heavy = [...set].filter((id) => getAtom(g, id).el !== "H");
  const cnt = {}; for (const id of heavy) { const e = getAtom(g, id).el; cnt[e] = (cnt[e] ?? 0) + 1; }
  if (el === "C" && heavy.length === 1) return `CH${hs > 1 ? hs : ""}`.replace("CH1", "CH");
  if (el === "C" && cnt.C === 1 && cnt.O === 2 && hs === 1) return "COOH"; if (el === "C" && cnt.C === 1 && cnt.O === 1 && hs === 1) return "CHO";
  if (el === "O" && heavy.length === 1) return hs ? `OH` : "O"; if (el === "N" && heavy.length === 1) return hs === 2 ? "NH2" : `NH${hs}`;
  if (el === "C" && cnt.C === 2 && heavy.length === 2 && hs === 5) return "C2H5"; if (el === "C" && cnt.C === 3 && heavy.length === 3 && hs === 7) return "C3H7";
  return formulaOf(g, set);
}
/** Is `centre` a stereocentre?  Graph-based: four DIFFERENT ligands (compared by their whole branches, not by the first atom).  Explains the answer. */
export function analyseCentre(g, centre) {
  const at = getAtom(g, centre); const nb = neighbours(g, centre);
  if (at.el !== "C") return { id: centre, stereo: false, reason: `This is ${at.el}, not a carbon with four substituents.`, ligands: [] };
  if (nb.length !== 4 || nb.some((n) => n.bond.order !== 1)) return { id: centre, stereo: false, reason: nb.length === 4 ? "A carbon with a double or triple bond is not a tetrahedral stereocentre." : `This carbon has ${nb.length} neighbours, not four different groups in a tetrahedron.`, ligands: ligandBranches(g, centre) };
  const ligands = ligandBranches(g, centre); const is = stereocentres(g).includes(centre);
  if (is) return { id: centre, stereo: true, reason: "All four groups are different, comparing each whole branch (not only the atom attached to the carbon).", ligands };
  const cls = ligands.map((l) => l.formula); const dup = cls.find((f, i) => cls.indexOf(f) !== i);
  const ringNote = ligands.some((l) => l.ring) ? " (the branches are linked through a ring)" : "";
  return { id: centre, stereo: false, reason: dup ? `Two of the four groups are the same (${NAMES[dup] ?? dup}), so swapping them gives the same molecule${ringNote}.` : `Two of the four branches are identical when followed outwards${ringNote}, so this carbon is not a stereocentre.`, ligands };
}
/** Stereocentres of a molecule and what that means for chirality (meso: stereocentres but achiral). */
export function chiralitySummary(g, coords) {
  const centres = stereocentres(g); const ch = chiralityOf(g, coords);
  const text = ch === "chiral" ? "Chiral: the molecule cannot be superimposed on its mirror image." : ch === "meso" ? "Meso: it has stereocentres but is achiral, because an internal mirror plane (or point of symmetry) makes it identical to its mirror image." : centres.length ? "Achiral." : "Achiral: it has no stereocentre and is identical to its mirror image.";
  return { centres, chirality: ch, text };
}

// ------------------------------------------------------------------------------------------------ R / S: orientation, reading, wedge and dash
/** Priorities (ids 1..4) of the ligands of a stereocentre, or null when undecided (rules 1a, 1b only). */
export const priorityOrder = (g, centre) => { const nb = neighbours(g, centre).map((n) => n.other); if (nb.length !== 4) return null; const r = cipRank(g, centre, nb); return r.tie ? null : r.order; };
/** The proper rotation (about the centre, as a quaternion) that turns the lowest-priority group of the POSED molecule to point directly away from the
 *  camera (along `forward`).  Returns { q, pivot } where pivot is the world position of the centre; apply with pivotPose. */
export function orientAwayRotation(g, world, centre, forward) {
  const order = priorityOrder(g, centre); if (!order) return null; const g4 = order[3]; const v = sub(world[g4], world[centre]);
  return { q: qFromTo(v, forward), pivot: world[centre], g4 };
}
/** Rotate a pose by q about a world pivot (the centre stays where it is). */
export const pivotPose = (pose, q, pivot) => ({ pos: add(pivot, qRotate(q, sub(pose.pos, pivot))), quat: qNorm(qMul(q, pose.quat)) });
/** View-dependent reading: positions of the ligands on screen (x right, y up, depth + = away from the camera) given the camera basis. */
export function screenOf(world, centre, id, basis) { const v = sub(world[id], world[centre]); return { x: dot(v, basis.right), y: dot(v, basis.up), depth: dot(v, basis.forward) }; }
/** What a student sees: is group 4 away, and does 1 -> 2 -> 3 run clockwise or anticlockwise on screen?  `suggest` is the R / S label this reading gives
 *  ONLY when group 4 is pointing away; when it is toward the viewer the reading is reversed. */
export function viewReading(g, world, centre, basis) {
  const order = priorityOrder(g, centre); if (!order) return null; const s = order.map((id) => screenOf(world, centre, id, basis)); const [p1, p2, p3, p4] = s;
  const area = (p2.x - p1.x) * (p3.y - p1.y) - (p2.y - p1.y) * (p3.x - p1.x); const apparent = area < 0 ? "clockwise" : "anticlockwise";
  const len = Math.hypot(p4.x, p4.y, p4.depth) || 1; const away = p4.depth / len; const facing = away > 0.85 ? "away" : away < -0.85 ? "toward" : "side";
  const label = facing === "toward" ? (apparent === "clockwise" ? "S" : "R") : apparent === "clockwise" ? "R" : "S";
  return { order, apparent, facing, awayCos: away, reliable: facing !== "side", label, area };
}
/** Wedge-and-dash drawing derived from the real depth: [{ id, x, y, depth, kind: "wedge" | "dash" | "plain" }].  Wedge = toward the viewer. */
export function wedgeDash(g, world, centre, basis, thr = 0.25) {
  return neighbours(g, centre).map((n) => { const s = screenOf(world, centre, n.other, basis); return { id: n.other, x: s.x, y: s.y, depth: s.depth, kind: s.depth < -thr ? "wedge" : s.depth > thr ? "dash" : "plain" }; });
}
/** R / S read from a wedge-dash drawing ALONE (screen x, y and wedge = toward): the textbook rule, with the lowest-priority group on a dash. */
export function rsFromDrawing(order, drawing) {
  const by = new Map(drawing.map((d) => [d.id, d])); const [a, b, c, d] = order.map((id) => by.get(id));
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); const cw = area < 0; const flip = d.kind === "wedge" ? true : false; // group 4 toward the viewer reverses the apparent sense
  if (d.kind === "plain") { const p = (v) => [v.x, v.y, -v.depth]; return dot(cross(p(a), p(b)), p(c)) < 0 ? "R" : "S"; }
  return (cw !== flip) ? "R" : "S";
}

// ------------------------------------------------------------------------------------------------ stereoisomer enumeration and counting
/** Build one stereoisomer of a SMILES by FLIPPING the tetrahedral sign of the stereocentres selected by `flips` (a Set of ordinals 0..n-1).  A change of
 *  configuration, not a rotation.  Returns a model { graph, coords, tetra, ... } with ordinary alignment. */
export function variant(smiles, flips = new Set()) {
  const parsed = parseSmiles(smiles); const cent = stereocentres(parsed.graph); let k = 0;
  for (const id of cent) { const t = parsed.tetra[id]; if (!t) parsed.tetra[id] = { sign: "@", order: neighbours(parsed.graph, id).map((n) => n.other) }; if (flips.has(k)) parsed.tetra[id] = { ...parsed.tetra[id], sign: parsed.tetra[id].sign === "@" ? "@@" : "@" }; k += 1; }
  let coords = embed(parsed, {}); const R = principalRotation(parsed.graph, coords); const o = {}; for (const id of Object.keys(coords)) o[id] = applyRotation(R, coords[id]); coords = o;
  return { smiles, ...parsed, coords, flips: [...flips] };
}
/** Every sign assignment of the stereocentres, deduplicated through the stereo key.  { n, upper: 2^n, actual, chiral, meso, achiral, list } where each entry has
 *  the R / S label of every centre (in order of centre id), its chirality, the index of its enantiomer (or null) and a model. */
export function enumerateStereo(smiles) {
  const base = parseSmiles(smiles); const cent = stereocentres(base.graph); const n = cent.length; const seen = new Map(); const list = [];
  for (let mask = 0; mask < 2 ** n; mask += 1) { const flips = new Set(); for (let i = 0; i < n; i += 1) if (mask & (1 << i)) flips.add(i);
    const m = variant(smiles, flips); const key = stereoKey(m.graph, m.coords); if (seen.has(key)) continue; seen.set(key, list.length);
    list.push({ mask, key, model: m, labels: cent.map((c) => rsLabel(m.graph, m.coords, c)), chirality: chiralityOf(m.graph, m.coords), mirrorKey: stereoKey(m.graph, m.coords, true) }); }
  for (const e of list) { const j = list.findIndex((o) => o.key === e.mirrorKey); e.enantiomer = e.chirality === "chiral" && j >= 0 ? j : null; }
  return { n, centres: cent, upper: 2 ** n, actual: list.length, chiral: list.filter((e) => e.chirality === "chiral").length, meso: list.filter((e) => e.chirality === "meso").length, achiral: list.filter((e) => e.chirality === "achiral").length, list };
}
/** Descriptor string of a list entry, e.g. "(2R,3S)" (locants are the order of the stereocentres in the structure). */
export const descriptor = (labels, locants = null) => `(${labels.map((l, i) => `${locants?.[i] ?? i + 1}${l ?? "?"}`).join(",")})`;

// ------------------------------------------------------------------------------------------------ chiral builder
export const SUBSTITUENTS = [
  { id: "H", label: "H", smi: "[H]" }, { id: "CH3", label: "CH₃", smi: "C" }, { id: "C2H5", label: "C₂H₅", smi: "CC" }, { id: "OH", label: "OH", smi: "O" }, { id: "Cl", label: "Cl", smi: "Cl" },
  { id: "Br", label: "Br", smi: "Br" }, { id: "F", label: "F", smi: "F" }, { id: "COOH", label: "COOH", smi: "C(=O)O" }, { id: "NH2", label: "NH₂", smi: "N" },
];
/** SMILES of a central carbon with four substituents in SLOT order and a tetrahedral sense ("@" or "@@"): looking from slot 1, slots 2, 3, 4 run anticlockwise for "@". */
export function builderSmiles(slots, sign = "@") { const s = slots.map((id) => SUBSTITUENTS.find((x) => x.id === id).smi); return `[C${sign}](${s[0]})(${s[1]})(${s[2]})${s[3]}`; }
/** Exchange two substituents of a built centre: a CHANGE OF CONFIGURATION (the other enantiomer when all four differ).  Pure data operation. */
export const swapSlots = (slots, i, j) => { const o = [...slots]; [o[i], o[j]] = [o[j], o[i]]; return o; };
export { dist, add, sub, centroid, qAxisAngle };

/** The pose that puts a fit's local coordinates onto the target: world = cQ + q (p - cP) = q p + (cQ - q cP). */
export const poseFromFit = (fit) => ({ pos: sub(fit.cQ, qRotate(fit.q, fit.cP)), quat: [...fit.q] });
/** Torsion offsets of a MIRRORED copy that correspond to the offsets `phi` of the original (a reflection reverses the sense of every rotation). */
export const mirrorPhi = (phi) => { const o = {}; for (const k of Object.keys(phi)) o[k] = (360 - (phi[k] % 360)) % 360; return o; };
