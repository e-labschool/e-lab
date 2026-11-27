// RESTRICTED ROTATION ABOUT A C=C BOND (a conceptual visualisation, NOT molecular dynamics).  The planar alkene is the reference.  An "attempt" twists the
// rear fragment about the double-bond axis by a small angle tau that follows a DECELERATING profile (the more it is twisted the more it resists), holds
// briefly, then returns smoothly: the molecule never converts cis to trans or E to Z.  Coordinates are rebuilt from the reference every time (no drift).
// pi overlap and the p-orbital axes are DERIVED from the twisted geometry (overlap = cosine of the angle between the two p axes).
import { buildModel } from "./model.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { bondSide, rotateFragment } from "./rotation.js";
import { cross, norm, qAxisAngle, qFromTo, qRotate, sub, dot, centroid } from "./vec.js";

export const TAU_MAX = 40; // degrees: the largest twist the visualisation shows; a conceptual limit, not a measured value
export const CYCLE_SECONDS = 3.6;

/** Planar alkene reference: C=C along +x, molecular plane = xy, centred on the bond midpoint.  `id` = library id or SMILES; `bond` optional bond id. */
export function alkeneFrame(id) {
  const m = buildModel(id, { align: false, relax: false }); const g = m.graph; const db = g.bonds.find((b) => b.order === 2 && g.atoms.find((a) => a.id === b.a).el === "C" && g.atoms.find((a) => a.id === b.b).el === "C");
  if (!db) throw new Error("no C=C bond");
  const a = db.a; const b = db.b; const subs = (c, o) => neighbours(g, c).map((n) => n.other).filter((x) => x !== o);
  const c0 = m.coords; const q1 = qFromTo(norm(sub(c0[b], c0[a])), [1, 0, 0]); const p = {}; for (const k of Object.keys(c0)) p[k] = qRotate(q1, sub(c0[k], c0[a]));
  const w = subs(a, b)[0]; const ang = Math.atan2(p[w][2], p[w][1]); const q2 = qAxisAngle([1, 0, 0], ang); const ref = {}; for (const k of Object.keys(p)) ref[k] = qRotate(q2, p[k]);
  const mid = [(ref[a][0] + ref[b][0]) / 2, (ref[a][1] + ref[b][1]) / 2, (ref[a][2] + ref[b][2]) / 2]; for (const k of Object.keys(ref)) ref[k] = sub(ref[k], mid);
  const side = bondSide(g, a, b).side; const sa = subs(a, b); const sb = subs(b, a);
  const normal = (c, ss, C) => { const n = norm(cross(sub(C[ss[0]], C[c]), sub(C[ss[1]], C[c]))); return n; };
  const nA = normal(a, sa, ref); const nB = normal(b, sb, ref); const signA = nA[2] >= 0 ? 1 : -1; const signB = nB[2] >= 0 ? 1 : -1;
  const ids = Object.keys(ref); const extent = { radial: Math.max(...ids.map((k) => Math.hypot(ref[k][1], ref[k][2]))), halfX: Math.max(...ids.map((k) => Math.abs(ref[k][0]))) };
  return { id, graph: g, bond: db, a, b, side, subA: sa, subB: sb, ref, signA, signB, extent, model: m };
}
export const coordsTwist = (F, tau) => rotateFragment(F.ref, F.side, F.a, F.b, tau);
/** p-orbital axis (unit normal of the local trigonal plane) at each sp2 carbon, oriented consistently so that overlap = cos(twist). */
export function pAxes(F, C) { const nA = norm(cross(sub(C[F.subA[0]], C[F.a]), sub(C[F.subA[1]], C[F.a]))).map((v) => v * F.signA); const nB = norm(cross(sub(C[F.subB[0]], C[F.b]), sub(C[F.subB[1]], C[F.b]))).map((v) => v * F.signB); return { a: { pos: C[F.a], axis: nA }, b: { pos: C[F.b], axis: nB } }; }
export const piOverlap = (F, C) => { const ax = pAxes(F, C); return dot(ax.a.axis, ax.b.axis); };
/** Twist (degrees) during one attempt, phase 0..1: rises with DECREASING speed (growing resistance), holds, returns smoothly to 0. */
export function attemptTau(phase) {
  const f = ((phase % 1) + 1) % 1; if (f < 0.45) { const u = f / 0.45; return TAU_MAX * (1 - (1 - u) ** 3); }
  if (f < 0.55) return TAU_MAX; const v = (f - 0.55) / 0.45; const e = v * v * (3 - 2 * v); return TAU_MAX * (1 - e);
}
/** Qualitative resistance 0..1 from the twist (strain grows as 1 - cos tau). */
export const resistance = (tau) => (1 - Math.cos((tau * Math.PI) / 180)) / (1 - Math.cos((TAU_MAX * Math.PI) / 180));
export { centroid };
