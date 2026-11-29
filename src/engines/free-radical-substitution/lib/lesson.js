// LEARN MODE: a fixed, ordered sequence.  Every "Next" plays the next stage of the mechanism through the SAME engine transitions as Explore (engage, drag the reaction coordinate,
// commit): nothing is a movie.  "Back" replays the sequence instantly up to the previous step (deterministic: each step starts from the state the previous one left).
import { buildStage, buildFission, addTerminationExtras } from "./presets.js";
import { TS_MODEL } from "../data/chemdata.js";
import { HALOGENS } from "../data/chemdata.js";
import { getSubstrate } from "../data/examples.js";

const nextStageScene = (scene, stage, o) => { const ev = scene.events; const ph = scene.photons; buildStage(scene, stage, o); scene.events = ev; scene.photons = ph; scene.notify(); }; // a clean layout for the stage; the event log (counters) carries over
const atomsOf = (scene, pred) => scene.displayGraph().atoms.filter(pred).map((a) => a.id);
const nearestH = (scene, fromId) => { const co = scene.frame.coords; const g = scene.displayGraph(); let best = null; for (const a of g.atoms) { if (a.el !== "H") continue; const b = scene.bodyOfAtom(a.id); if (!b || b.atoms.length < 3) continue; const d = Math.hypot(...co[a.id].map((v, i) => v - co[fromId][i])); if (!best || d < best.d) best = { id: a.id, d }; } return best?.id; };
async function approach(scene, a, b, inst) { const plan = scene.planBring(a, b); if (plan.reason) throw new Error(plan.reason); await scene.tween.run(900, (k) => scene.applyPlan(plan, k), { instant: inst }); return plan; }
const toXi = (scene, to, ms, inst) => { const e = scene.cxs[0]; const from = e.xi; return scene.tween.run(ms, (k) => scene.setXi(0, from + (to - from) * k), { instant: inst }); };
const finish = async (scene, ms, inst) => { await toXi(scene, 1, ms, inst); scene.endDrag(); };
const isCradical = (scene) => (a) => a.el === "C" && (a.rad ?? 0) > 0;

/** Steps of the substitution lesson.  Each: { id, stage, frame (2D mechanism frame id), caption, run(scene, { instant }) }. */
export function frsLesson({ smiles = "C", X = "Cl", envKey = null } = {}) {
  const H = HALOGENS[X]; const alk = getSubstrate(smiles === "C" ? "methane" : null) && smiles; void alk; const o = { smiles, X, envKey };
  return [
    { id: "start", stage: "initiation", frame: "initiation", caption: `Start: a ${H.name} molecule (${H.molecule}) and an alkane. Nothing reacts without radicals.`, run: async (s) => { buildStage(s, "initiation", o); s.uvAuto = false; } },
    { id: "uv", stage: "initiation", frame: "initiation", caption: `UV light shines on ${H.molecule}: a photon is absorbed and the molecule is excited.`, run: async (s, { instant }) => { s.uvAuto = false; s.setUv(true); const r = s.absorbPhoton(); if (!r.ok) throw new Error(r.reason); s.notify(); await s.tween.run(700, () => {}, { instant }); } },
    { id: "split", stage: "initiation", frame: "initiation", caption: `Homolytic fission: the ${X}–${X} bonding pair splits, one electron to each atom, giving two ${H.radical}s (${X}•).`, run: async (s, { instant }) => { if (!s.cxs.length) { s.setUv(true); s.absorbPhoton(); } await toXi(s, 1, 2400, instant); s.endDrag(); } },
    { id: "prop1-approach", stage: "prop1", frame: "prop1", caption: `Propagation 1: ${X}• meets the alkane along a C–H bond and starts to take the hydrogen atom (transition state ‡).`, run: async (s, { instant }) => { nextStageScene(s, "prop1", o); s.uv = { ...s.uv, on: false }; const x = atomsOf(s, (a) => a.el === X && (a.rad ?? 0) > 0)[0]; const h = nearestH(s, x); await approach(s, x, h, instant); await toXi(s, TS_MODEL.hat[X].at, 1500, instant); } },
    { id: "prop1-done", stage: "prop1", frame: "prop1", caption: `H is transferred: ${H.hx} forms and an alkyl radical (R•) is left, with one unpaired electron on carbon.`, run: async (s, { instant }) => { await finish(s, 1800, instant); } },
    { id: "prop2-approach", stage: "prop2", frame: "prop2", caption: `Propagation 2: R• meets ${H.molecule} and starts to take one ${X} atom (transition state ‡).`, run: async (s, { instant }) => { nextStageScene(s, "prop2", o); const r = atomsOf(s, isCradical(s)).length ? atomsOf(s, (a) => a.el === "C" && (a.rad ?? 0) > 0)[0] : null; const x2 = s.displayGraph().atoms.find((a) => a.el === X && s.bodyOfAtom(a.id)?.atoms.length === 2 && s.bodyOfAtom(a.id).atoms.every((i) => s.attrs(i).el === X)).id; await approach(s, r, x2, instant); await toXi(s, TS_MODEL.transfer[X].at, 1500, instant); } },
    { id: "prop2-done", stage: "prop2", frame: "prop2", caption: `${X}–C forms and a ${X}• is regenerated: it can start Propagation 1 again, so one initiation can lead to many substitutions (a chain).`, run: async (s, { instant }) => { await finish(s, 1800, instant); s.highlight = atomsOf(s, (a) => a.el === X && (a.rad ?? 0) > 0)[0] ?? null; s.highlightUntil = null; s.notify(); } },
    { id: "term-xx", stage: "termination", frame: "term-xx", caption: `Termination 1: two ${X}• meet and form ${H.molecule}: two radicals are removed.`, run: async (s, { instant }) => { nextStageScene(s, "termination", o); addTerminationExtras(s, o); const [a, b] = atomsOf(s, (q) => q.el === X && (q.rad ?? 0) > 0); await approach(s, a, b, instant); await finish(s, 1800, instant); } },
    { id: "term-rx", stage: "termination", frame: "term-rx", caption: `Termination 2: R• and ${X}• meet and form the haloalkane (R–${X}).`, run: async (s, { instant }) => { const a = atomsOf(s, (q) => q.el === "C" && (q.rad ?? 0) > 0)[0]; const b = atomsOf(s, (q) => q.el === X && (q.rad ?? 0) > 0)[0]; await approach(s, a, b, instant); await finish(s, 1800, instant); } },
    { id: "term-rr", stage: "termination", frame: "term-rr", caption: "Termination 3: two R• meet and form a new C–C bond (for methyl radicals, ethane).", run: async (s, { instant }) => { const [a, b] = atomsOf(s, (q) => q.el === "C" && (q.rad ?? 0) > 0); await approach(s, a, b, instant); await finish(s, 1800, instant); } },
  ];
}
/** Bond Fission lesson: homolytic then heterolytic. */
export function fissionLesson({ homolytic = "Cl2", heterolytic = "HCl" } = {}) {
  return [
    { id: "h-bond", stage: "homolytic", frame: "homolytic", caption: "A covalent bond is a shared pair: two electrons, one from each atom (orange and blue).", run: async (s) => { buildFission(s, [{ key: homolytic, mode: "homolytic" }]); } },
    { id: "h-split", stage: "homolytic", frame: "homolytic", caption: "Homolytic fission: the pair splits evenly, one electron to each atom: two neutral radicals (fishhook arrows).", run: async (s, { instant }) => { await toXi(s, 1, 2600, instant); } },
    { id: "he-bond", stage: "heterolytic", frame: "heterolytic", caption: "Now a polar bond (H–Cl): the same shared pair, but the more electronegative atom will take both electrons.", run: async (s) => { buildFission(s, [{ key: heterolytic, mode: "heterolytic" }]); } },
    { id: "he-split", stage: "heterolytic", frame: "heterolytic", caption: "Heterolytic fission: both electrons go to the same atom: a negative and a positive ion (one full-headed arrow).", run: async (s, { instant }) => { await toXi(s, 1, 2600, instant); } },
  ];
}
/** Go to step `target` of `steps` from `current` (-1 = nothing played yet).  One step forward is animated; anything else replays instantly. Resolves to the new index. */
export async function seek(scene, steps, current, target, { animate = true } = {}) {
  target = Math.max(0, Math.min(steps.length - 1, target)); const prevInst = scene.instant; scene.cancelAnim?.();
  try {
    if (target === current + 1 && animate && current >= 0) { scene.instant = false; scene.mechFrame = steps[target].frame; await steps[target].run(scene, { instant: false }); }
    else { scene.instant = true; for (let i = 0; i <= target; i += 1) { scene.mechFrame = steps[i].frame; await steps[i].run(scene, { instant: true }); } }
  } finally { scene.instant = prevInst; }
  scene.mechFrame = steps[target].frame; scene.notify(); return target;
}
