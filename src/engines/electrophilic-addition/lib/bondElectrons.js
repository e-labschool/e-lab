// The bonds whose TWO bonding electrons are drawn by the shared <BondElectrons/> (shared-3d) in Electrophilic Addition.  They come straight from the curly arrows of the step: an arrow that
// starts on a BOND and ends on an ATOM is a heterolytic fission (H-Br, Br-Br, the C-X bond of the bridge opening, O-H of the proton transfer): the whole pair goes to that atom.
// While a step is engaged the progress t is 1 - the strength of that bond (the same number the 3D bond is drawn with); the bond that broke in the LAST completed step keeps its pair on the
// receiving atom (t = 1).  Returns [{ id, A, B, mode: "heterolytic", to: "a" | "b", t, rA, rB, atoms: [a, b] }] in world coordinates.
import { BALL_R } from "../../isomerism-explorer/scene/MolModel.jsx";

export const breakingBonds = (arrows = []) => arrows.filter((a) => a.from?.type === "bond" && a.to?.type === "atom").map((a) => ({ a: a.from.a, b: a.from.b, to: a.to.atom }));
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function bondElectronBonds(scene) {
  const f = scene.frame; const co = f.coords; const out = []; const R = (id) => BALL_R[scene.attrs(id)?.el] ?? 0.4; const engaged = new Set();
  const add = (id, br, t) => { const A = co[br.a]; const B = co[br.b]; if (!A || !B) return; out.push({ id, A, B, mode: "heterolytic", to: br.to === br.a ? "a" : "b", t, rA: R(br.a), rB: R(br.b), atoms: [br.a, br.b] }); };
  scene.cxs.forEach((e, ci) => { for (const br of breakingBonds(e.plan.arrows)) { const bd = f.bonds.find((x) => key(x.a, x.b) === key(br.a, br.b)); add(`brk${ci}-${br.a}-${br.b}`, br, Math.max(0, Math.min(1, bd ? 1 - bd.p : e.xi))); engaged.add(br.a); engaged.add(br.b); } });
  const last = scene.events.at(-1);
  if (last && !scene.cxs.length) for (const br of breakingBonds(last.arrows)) if (!engaged.has(br.a) && co[br.a] && co[br.b]) add(`done-${last.seq}-${br.a}-${br.b}`, br, 1);
  return out;
}
