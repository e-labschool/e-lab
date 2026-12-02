// LEARN MODE: ONE REACTION PER BUTTON.  A button puts ONLY that reaction's species on the canvas and plays it through the SAME engine transitions as Explore (approach, reaction
// coordinate, commit); nothing is a movie.  The buttons for a stage come from the engine's own mechanism frames (only supported reactions exist), in a fixed order.
import { buildReaction, buildFission } from "./presets.js";
import { frsFrames, fissionFrames } from "./mechanism2d.js";
import { HALOGENS } from "../data/chemdata.js";

const atomsOf = (scene, pred) => scene.displayGraph().atoms.filter(pred).map((a) => a.id);
const nearestH = (scene, fromId) => { const co = scene.frame.coords; const g = scene.displayGraph(); let best = null; for (const a of g.atoms) { if (a.el !== "H") continue; const b = scene.bodyOfAtom(a.id); if (!b || b.atoms.length < 3) continue; const d = Math.hypot(...co[a.id].map((v, i) => v - co[fromId][i])); if (!best || d < best.d) best = { id: a.id, d }; } return best?.id; };
async function approach(scene, a, b, inst) { const plan = scene.planBring(a, b); if (plan.reason) throw new Error(plan.reason); await scene.tween.run(900, (k) => scene.applyPlan(plan, k), { instant: inst }); return plan; }
const toOne = async (scene, ms, inst) => { const e = scene.cxs[0]; if (!e) throw new Error("the reaction did not engage"); const from = e.xi; await scene.tween.run(ms, (k) => scene.setXi(0, from + (1 - from) * k), { instant: inst }); scene.endDrag(); };
const isRadC = (a) => a.el === "C" && (a.rad ?? 0) > 0;

/** The reactions of one stage: [{ id, stage, frame, label, caption, build(scene), run(scene, { instant }) }]. */
export function reactionsFor(stage, { smiles = "C", X = "Cl", envKey = null } = {}) {
  const o = { smiles, X, envKey }; const H = HALOGENS[X]; const fr = Object.fromEntries(frsFrames(o).map((f) => [f.id, f])); const mk = (id, frame, label, caption, run) => ({ id, stage, frame, label, caption, build: (s) => buildReaction(s, id, o), run });
  const play = (pair) => async (s, { instant } = {}) => { const [a, b] = pair(s); await approach(s, a, b, instant); await toOne(s, 3000, instant); };
  if (stage === "initiation") return [mk("init", "initiation", `${H.molecule} + UV → 2 ${X}•`, `UV splits the ${X}–${X} bond evenly: one bonding electron to each atom, two ${H.radical}s.`, async (s, { instant } = {}) => {
    s.uvAuto = false; s.setUv(true); const r = s.absorbPhoton(); if (!r.ok) throw new Error(r.reason); s.notify(); await s.tween.run(700, () => {}, { instant }); await toOne(s, 2600, instant); })];
  if (stage === "prop1") return [mk("prop1", "prop1", `${X}• + ${fr.prop1.equation.split(" → ")[0].split(" + ")[0]} → ${fr.prop1.equation.split(" → ")[1]}`, `The ${H.radical} takes a hydrogen atom; the other C–H electron stays on carbon as R•.`,
    play((s) => { const x = atomsOf(s, (a) => a.el === X && (a.rad ?? 0) > 0)[0]; return [x, nearestH(s, x)]; }))];
  if (stage === "prop2") return [mk("prop2", "prop2", fr.prop2.equation, `The alkyl radical takes one ${X} atom: C–${X} forms and a ${H.radical} is regenerated.`,
    play((s) => { const c = atomsOf(s, isRadC)[0]; const x = atomsOf(s, (a) => a.el === X && s.bodyOfAtom(a.id)?.atoms.length === 2)[0]; return [c, x]; }))];
  if (stage === "termination") return [
    mk("term-xx", "term-xx", fr["term-xx"].equation, `The two unpaired electrons pair up to make one ${X}–${X} bond: two radicals removed.`, play((s) => atomsOf(s, (a) => a.el === X && (a.rad ?? 0) > 0))),
    mk("term-rx", "term-rx", fr["term-rx"].equation, `The two unpaired electrons pair up to make the C–${X} bond of the haloalkane: two radicals removed.`, play((s) => [atomsOf(s, isRadC)[0], atomsOf(s, (a) => a.el === X && (a.rad ?? 0) > 0)[0]])),
    mk("term-rr", "term-rr", fr["term-rr"].equation, "The two unpaired electrons pair up to make a new C–C bond: two radicals removed.", play((s) => atomsOf(s, isRadC)))];
  return [];
}
/** Bond Fission Learn: two buttons, each plays alone. */
export function fissionReactions({ homolytic = "Cl2", heterolytic = "HCl" } = {}) {
  const fr = Object.fromEntries(fissionFrames({ homolytic, heterolytic }).map((f) => [f.id, f])); const mk = (mode, key, label, caption) => ({ id: mode, stage: mode, frame: mode, label, caption, build: (s) => buildFission(s, [{ key, mode }]), run: async (s, { instant } = {}) => { const e = s.cxs[0]; await s.tween.run(2600, (k) => s.setXi(0, k), { instant }); void e; } });
  const eq = (f) => f.equation.replace(/ \+ /, " + ");
  return [mk("homolytic", homolytic, `${eq(fr.homolytic)} (homolytic)`, "The shared pair (one orange, one blue electron) splits evenly, one to each atom: two radicals (two fishhook arrows)."),
    mk("heterolytic", heterolytic, `${eq(fr.heterolytic)} (heterolytic)`, "In a polar bond both electrons go to the same atom: a negative and a positive ion (one full-headed arrow).")];
}
/** Put one reaction alone on a fresh canvas and play it.  Resolves when it has finished (or was skipped). */
export async function runReaction(scene, rx, { instant = false } = {}) {
  scene.cancelAnim(); scene.uvAuto = false; rx.build(scene); scene.mechFrame = rx.frame; scene.notify(); const prev = scene.instant; scene.instant = instant;
  try { await rx.run(scene, { instant }); } finally { scene.instant = prev; scene.notify(); }
}
