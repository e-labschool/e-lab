// CONFORMATIONAL ANALYSIS of one rotatable C-C single bond (ethane, butane).  ONE authoritative number, the torsion theta (degrees, 0 <= theta < 360, the
// dihedral W-A-B-X measured exactly as the IUPAC sign convention says), drives every view: the 3D model, the Newman diagram, the dihedral readout, the
// conformation name and the energy-graph marker.  Coordinates are ALWAYS rebuilt from the fixed REFERENCE coordinates (never rotated cumulatively), so
// thousands of spins cannot drift and bond lengths / angles are preserved exactly.
import { buildModel } from "./model.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { bondSide, rotateFragment, torsionOf } from "./rotation.js";
import { D2R, add, cross, dot, norm, qFromTo, qRotate, sub, wrap360, angDiff, qAxisAngle, centroid } from "./vec.js";

/** What each investigation rotates about.  `ref` = the staggered (lowest-energy) conformation the Reset button returns to. */
export const ROTORS = {
  ethane: { id: "ethane", label: "Ethane", molecule: "ethane", pick: "ethane", reset: 60, front: "H", back: "H", refLabel: "H–C–C–H" },
  butane: { id: "butane", label: "Butane", molecule: "butane", pick: "butane", reset: 180, front: "C", back: "C", refLabel: "CH₃–C–C–CH₃" },
};

const heavyNb = (g, id) => neighbours(g, id).filter((n) => g.atoms.find((a) => a.id === n.other).el !== "H").map((n) => n.other);
/** Find the rotation axis and the two reference substituents of a rotor.  The axis bond is the only C-C bond of ethane, the central C2-C3 bond of butane. */
export function findRotor(kind) {
  const R = ROTORS[kind]; const m = buildModel(R.molecule, { align: false, relax: false }); const g = m.graph;
  const cs = g.atoms.filter((a) => a.el === "C").map((a) => a.id);
  let a; let b;
  if (kind === "ethane") [a, b] = cs;
  else { const mids = cs.filter((id) => heavyNb(g, id).length === 2); [a, b] = mids; }
  const pickW = (c, other) => neighbours(g, c).map((n) => n.other).filter((x) => x !== other).sort((p, q) => (g.atoms.find((t) => t.id === p).el === R.front ? 0 : 1) - (g.atoms.find((t) => t.id === q).el === R.front ? 0 : 1) || (p < q ? -1 : 1))[0];
  const w = pickW(a, b); const x = pickW(b, a);
  const side = bondSide(g, a, b).side;
  // re-orient ONCE: bond a->b along +x, centred, reference substituent w in the +y half of the xy plane.  Everything else derives from these fixed coordinates.
  const c0 = m.coords; const ax = norm(sub(c0[b], c0[a])); const q1 = qFromTo(ax, [1, 0, 0]); let p = {}; for (const id of Object.keys(c0)) p[id] = qRotate(q1, sub(c0[id], c0[a]));
  const wv = p[w]; const ang = Math.atan2(wv[2], wv[1]); const q2 = qAxisAngle([1, 0, 0], ang); const ref = {}; for (const id of Object.keys(p)) ref[id] = qRotate(q2, p[id]);
  const mid = [(ref[a][0] + ref[b][0]) / 2, (ref[a][1] + ref[b][1]) / 2, (ref[a][2] + ref[b][2]) / 2]; for (const id of Object.keys(ref)) ref[id] = sub(ref[id], mid); // origin = midpoint of the rotation axis
  const thetaRef = wrap360(torsionOf(ref, w, a, b, x));
  const ids = Object.keys(ref); const extent = { radial: Math.max(...ids.map((id) => Math.hypot(ref[id][1], ref[id][2]))), halfX: Math.max(...ids.map((id) => Math.abs(ref[id][0]))) }; // both invariant under rotation about the axis
  return { kind, R, graph: g, a, b, w, x, side, ref, thetaRef, model: m, extent };
}
/** Coordinates for torsion `theta` (degrees): rebuilt from the reference, never accumulated. */
export function coordsAt(rotor, theta) { return rotateFragment(rotor.ref, rotor.side, rotor.a, rotor.b, theta - rotor.thetaRef); }
/** Measured torsion of a coordinate set in [0, 360). */
export const measuredTorsion = (rotor, coords) => wrap360(torsionOf(coords, rotor.w, rotor.a, rotor.b, rotor.x));

// ---- characteristic conformations ----------------------------------------------------------------
export const SNAPS = {
  ethane: [{ deg: 0, name: "Eclipsed" }, { deg: 60, name: "Staggered" }, { deg: 120, name: "Eclipsed" }, { deg: 180, name: "Staggered" }, { deg: 240, name: "Eclipsed" }, { deg: 300, name: "Staggered" }],
  butane: [{ deg: 0, name: "Fully eclipsed" }, { deg: 60, name: "Gauche" }, { deg: 120, name: "Eclipsed" }, { deg: 180, name: "Anti" }, { deg: 240, name: "Eclipsed" }, { deg: 300, name: "Gauche" }],
};
export const TOL = 3; export const EXACT_TOL = 0.5;
export const SKEW = "Skew (between eclipsed and staggered)";
/** Plain-language definitions shown in the legend (one line per molecule): gauche is a STAGGERED conformation; angles in between are SKEW. */
export const LEGEND = {
  ethane: "Staggered = 60°, 180°, 300° (lowest energy) · Eclipsed = 0°, 120°, 240° · Skew = in between (partly eclipsed).",
  butane: "Gauche = staggered, the two CH₃ groups 60° apart · Anti = 180° · Skew = in between (partly eclipsed).",
};
/** Name of the conformation at `theta`.  Exactly on a characteristic angle (within 0.5 degrees) the plain name; within 3 degrees "Near <name>"; anywhere else the
 *  angle lies between an eclipsed and a staggered conformation and is called SKEW.  (Gauche is NOT "anything between": it is the staggered butane conformation
 *  at 60 / 300 degrees.)  `base` is the characteristic name, `short` a one-word form for the narrow table cell. */
export function conformationName(kind, theta) {
  const t = wrap360(theta); const list = SNAPS[kind];
  let best = list[0]; let bd = 1e9; for (const s of list) { const d = Math.abs(angDiff(t, s.deg)); if (d < bd) { bd = d; best = s; } }
  if (bd <= EXACT_TOL) return { name: best.name, short: best.name, base: best.name, exact: true, near: false, deg: best.deg };
  if (bd <= TOL) return { name: `Near ${best.name.toLowerCase()}`, short: `Near ${best.name.toLowerCase()}`, base: best.name, exact: false, near: true, deg: best.deg };
  const lo = [...list].reverse().find((s) => s.deg <= t) ?? list[list.length - 1]; const hi = list.find((s) => s.deg > t) ?? { ...list[0], deg: 360 };
  return { name: SKEW, short: "Skew", base: "Skew", exact: false, near: false, between: [lo, hi] };
}
/** Next characteristic conformation called `base` ("Gauche", "Anti", "Staggered", "Eclipsed"...) strictly beyond the current angle (wraps round): used by the snap buttons. */
export function nextNamed(kind, theta, base, dir = 1) {
  const t = wrap360(theta); const c = SNAPS[kind].filter((s) => s.name === base || (base === "Eclipsed" && /eclipsed/i.test(s.name))); if (!c.length) return null;
  const sorted = dir > 0 ? c : [...c].reverse(); const hit = dir > 0 ? sorted.find((s) => s.deg > t + 0.5) : sorted.find((s) => s.deg < t - 0.5); return (hit ?? sorted[0]).deg;
}
export const snapIndex = (kind, theta) => { let best = 0; let bd = 1e9; SNAPS[kind].forEach((s, i) => { const d = Math.abs(angDiff(theta, s.deg)); if (d < bd) { bd = d; best = i; } }); return best; };
/** Next / previous characteristic conformation strictly beyond the current angle (wraps round). */
export function stepSnap(kind, theta, dir) {
  const t = wrap360(theta); const list = SNAPS[kind];
  if (dir > 0) return (list.find((s) => s.deg > t + 0.5) ?? list[0]).deg;
  return ([...list].reverse().find((s) => s.deg < t - 0.5) ?? list[list.length - 1]).deg;
}

// ---- QUALITATIVE torsional energy (relative, unitless; NO invented numbers) -----------------------
// Ethane: three-fold cosine, eclipsed maxima (theta = 0, 120, 240), staggered minima.  Butane: a four-term cosine series fitted ONLY to the ordering the
// spec asks for (anti lowest, gauche local minima, methyl-hydrogen eclipsed maxima, methyl-methyl eclipsed highest).  The values 0..1 are plotting heights.
function solve4(A, y) { const n = 4; const M = A.map((r, i) => [...r, y[i]]); for (let i = 0; i < n; i += 1) { let p = i; for (let r = i + 1; r < n; r += 1) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]];
  for (let r = 0; r < n; r += 1) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c += 1) M[r][c] -= f * M[i][c]; } } return M.map((r, i) => r[n] / r[i]); }
const BUTANE_POINTS = [[0, 1], [60, 0.2], [120, 0.62], [180, 0]];
const BUT_C = solve4(BUTANE_POINTS.map(([d]) => [1, Math.cos(d * D2R), Math.cos(2 * d * D2R), Math.cos(3 * d * D2R)]), BUTANE_POINTS.map(([, e]) => e));
export function energyQual(kind, theta) { const t = theta * D2R; if (kind === "ethane") return (1 + Math.cos(3 * t)) / 2; return BUT_C[0] + BUT_C[1] * Math.cos(t) + BUT_C[2] * Math.cos(2 * t) + BUT_C[3] * Math.cos(3 * t); }
export function energyCurve(kind, n = 181) { const out = []; for (let i = 0; i < n; i += 1) { const d = (360 * i) / (n - 1); out.push([d, energyQual(kind, d)]); } return out; }

// ---- Newman projection derived from the 3D coordinates ------------------------------------------
/** Screen position (x right, y up) of every atom seen from the FRONT carbon A looking along A->B (camera on the -x side): right = +z, up = +y. */
export const newmanXY = (p) => [p[2], p[1]];
/** Substituents of front and back carbon with their on-screen angle (math convention, degrees, 0 = right, counter-clockwise positive) and a text label. */
export function newmanData(rotor, coords) {
  const g = rotor.graph; const label = (id) => { const at = g.atoms.find((t) => t.id === id); if (at.el === "H") return "H"; const hs = neighbours(g, id).filter((n) => g.atoms.find((t) => t.id === n.other).el === "H").length; const others = neighbours(g, id).length - hs - 1; return others > 0 ? at.el : `${at.el}${hs ? `H${hs > 1 ? ["", "", "₂", "₃"][hs] : ""}` : ""}`; };
  const ring = (c, other) => neighbours(g, c).map((n) => n.other).filter((id) => id !== other).map((id) => { const d = sub(newmanXY(coords[id]), newmanXY(coords[c])); return { id, label: label(id), deg: wrap360((Math.atan2(d[1], d[0]) * 180) / Math.PI), ref: id === rotor.w || id === rotor.x }; });
  return { front: ring(rotor.a, rotor.b), back: ring(rotor.b, rotor.a) };
}
export { add, cross, dot };
