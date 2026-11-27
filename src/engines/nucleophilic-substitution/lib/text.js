// Names, formulae and equations are DERIVED from the molecular graphs (never typed per example), then checked by the tests against the curated names.
import { components, neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { condensedFormula } from "../../isomerism-explorer/lib/condensed.js";
import { formulaUnicode } from "../../isomerism-explorer/lib/formula.js";
import { superscriptCharge } from "../../../lib/reactions/chem.js";

const SMALL = { H2O: "H₂O", H3O: "H₃O⁺", H4N: "NH₄⁺", H3N: "NH₃", HO: "OH⁻", CN: "CN⁻" };
const sub = (g, ids) => ({ ...g, atoms: g.atoms.filter((a) => ids.includes(a.id)), bonds: g.bonds.filter((b) => ids.includes(b.a) && ids.includes(b.b)) });
/** Text of one connected species of a state graph, e.g. "CH₃OH", "Br⁻", "OH⁻", "NH₄⁺", "CH₃NH₃⁺". */
export function speciesText(g, ids) {
  const s = sub(g, ids); const q = s.atoms.reduce((n, a) => n + (a.charge ?? 0), 0); const hill = formulaUnicode(s).replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (d) => "₀₁₂₃₄₅₆₇₈₉".indexOf(d));
  if (s.atoms.length === 1) return `${s.atoms[0].el}${superscriptCharge(q)}`;
  const key = hill.replace(/\d/g, (d) => d); void key;
  const k = formulaUnicode(s).replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (d) => "₀₁₂₃₄₅₆₇₈₉".indexOf(d)); const small = SMALL[k]; if (small) return small;
  const cat = s.atoms.find((a) => a.el === "C" && a.charge === 1); if (cat) return cationText(s, cat.id);
  let c = condensedFormula(s) ?? formulaUnicode(s); c = c.replace(/^CH₃C\(CH₃\)₂(.+)$/, "(CH₃)₃C$1");
  return `${c}${q > 0 ? "" : ""}${superscriptCharge(q)}`;
}
/** Carbocation text: (CH₃)₃C⁺ when all three groups are methyl, otherwise the molecular formula with the charge (never a guessed condensed structure). */
export function cationText(s, centre) {
  const nb = s.bonds.filter((b) => b.a === centre || b.b === centre).map((b) => (b.a === centre ? b.b : b.a)).map((id) => s.atoms.find((a) => a.id === id));
  const methyl = (a) => a.el === "C" && s.bonds.filter((b) => b.a === a.id || b.b === a.id).length === 4;
  if (nb.length === 3 && nb.every((a) => a.el === "C" && s.bonds.filter((b) => b.a === a.id || b.b === a.id).length === 4 && s.bonds.filter((b) => (b.a === a.id || b.b === a.id)).every((b) => { const o = s.atoms.find((x) => x.id === (b.a === a.id ? b.b : b.a)); return o.id === centre || o.el === "H"; }))) return "(CH₃)₃C⁺";
  void methyl; return `${formulaUnicode(s)}⁺`;
}
/** Species list of a state: array of { ids, text, charge }. */
export function speciesOf(g) { return components(g).map((ids) => ({ ids, text: speciesText(g, ids), charge: sub(g, ids).atoms.reduce((n, a) => n + (a.charge ?? 0), 0), n: 1 })); }
const merge = (list) => { const out = []; for (const s of list) { const f = out.find((x) => x.text === s.text); if (f) f.n += 1; else out.push({ ...s }); } return out; };
const side = (list) => merge(list).map((s) => `${s.n > 1 ? s.n : ""}${s.text}`).join(" + ");
/** "CH₃Br + OH⁻ → CH₃OH + Br⁻" between two states of the system (default: first and last). */
export function equationText(sys, from = 0, to = sys.states.length - 1) { return `${side(speciesOf(sys.states[from]))} → ${side(speciesOf(sys.states[to]))}`; }
export const substrateText = (sys) => speciesText(sys.states[0], sys.graph.atoms.filter((a) => !a.id.startsWith("n") && !a.id.startsWith("m")).map((a) => a.id));
export const productText = (sys, state = sys.states.length - 1) => { const g = sys.states[state]; const ids = components(g).find((c) => c.includes(sys.C)); return speciesText(g, ids); };
export const stageEquation = (sys, stateIndex) => `${side(speciesOf(sys.states[Math.min(stateIndex, sys.states.length - 1)]))}`;
/** TS notation: [Nu···R···X]‡ with its overall charge, built from the real participants (attacking atom written first). */
export function tsNotation(sys, k, charge) {
  const nu = sys.nuc.attackText ?? sys.nuc.formula.replace(/[⁺⁻]/g, ""); const st = sys.steps[k]; const lg = sys.lgEl ?? "X"; const sub0 = substrateText(sys); const r = sub0.endsWith(lg) ? sub0.slice(0, -lg.length) : "C";
  const frag = st.kind === "sn2" ? `${nu}···${r}···${lg}` : st.kind === "ionise" ? `${r}···${lg}` : st.kind === "capture" ? `${nu}···${r}` : "O···H···O";
  return `[${frag}]‡${superscriptCharge(charge)}`;
}
