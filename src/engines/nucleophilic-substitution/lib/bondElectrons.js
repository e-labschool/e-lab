// The bonds whose TWO bonding electrons are drawn by the shared <BondElectrons/> (shared-3d) in Nucleophilic Substitution: the C-X bond that breaks in an SN2 step (concerted with the
// attack) or in the SN1 ionisation (the whole pair goes to the leaving group X), and the O-H / N-H bond of the proton-transfer step (the pair stays on the donor).  t = 1 - the strength of
// that bond in the current frame (the number the 3D bond is drawn with); the steps already completed keep their pair on the receiving atom (t = 1); later steps show nothing.
import { BALL_R } from "../../isomerism-explorer/scene/MolModel.jsx";
import { stepIndexAt } from "./geometry.js";

const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const breakOf = (st) => (st.breaking ? { a: st.breaking[0], b: st.breaking[1], to: st.breaking[1] } : st.kind === "proton" && st.donor && st.hydrogen ? { a: st.hydrogen, b: st.donor, to: st.donor } : null);

export function bondElectronBonds(ctl, hide = null) {
  const f = ctl.frame; const sys = ctl.sys; const k = stepIndexAt(ctl.path, ctl.xi); const out = []; const el = new Map(sys.graph.atoms.map((a) => [a.id, a.el])); const R = (id) => BALL_R[el.get(id)] ?? 0.4;
  ctl.path.steps.forEach((st, i) => { const br = breakOf(st); if (!br || i > k) return; if (hide && (hide.has(br.a) || hide.has(br.b))) return; const pa = f.coords[br.a]; const pb = f.coords[br.b]; if (!pa || !pb) return;
    const bd = f.bonds.find((x) => key(x.a, x.b) === key(br.a, br.b)); const t = i < k ? 1 : Math.max(0, Math.min(1, bd ? 1 - bd.p : 1));
    out.push({ id: `brk${i}-${br.a}-${br.b}`, A: ctl.worldOf(pa), B: ctl.worldOf(pb), mode: "heterolytic", to: br.to === br.a ? "a" : "b", t, rA: R(br.a), rB: R(br.b), atoms: [br.a, br.b] }); });
  return out;
}
