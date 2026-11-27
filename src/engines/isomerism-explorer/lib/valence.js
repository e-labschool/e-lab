// VALENCY RULES for the structural editor (neutral closed-shell molecules of C H N O F Cl Br I).  The graph is "valid" only when every atom has
// exactly its valence, the molecule is ONE connected piece and (when a target is given) the molecular formula equals the target.
import { valenceOf } from "./elements.js";
import { bondOrderSum, components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { formulaText } from "./formula.js";
export const remaining = (g, id) => valenceOf(g.atoms.find((a) => a.id === id)?.el) - bondOrderSum(g, id);
/** { status: "valid" | "incomplete" | "overbonded" | "wrong-formula", message, open: [{id, n}], fragments } */
export function validate(g, targetFormula = null) {
  const open = []; let over = null;
  for (const a of g.atoms) { const r = remaining(g, a.id); if (r > 0) open.push({ id: a.id, n: r }); else if (r < 0) over = a.id; }
  const frag = components(g).length;
  if (over) return { status: "overbonded", message: "An atom has more bonds than its valency allows.", open, fragments: frag };
  if (open.length) return { status: "incomplete", message: `Incomplete: ${open.length === 1 ? "1 atom has" : `${open.length} atoms have`} an open bond.`, open, fragments: frag };
  if (frag > 1) return { status: "incomplete", message: `Incomplete: the structure is ${frag} separate pieces, not one molecule.`, open, fragments: frag };
  const f = formulaText(g);
  if (targetFormula && f !== targetFormula) return { status: "wrong-formula", message: `Valid molecule, but its formula is ${f}, not ${targetFormula}.`, open, fragments: 1, formula: f };
  return { status: "valid", message: "Valid molecule: every atom has its full set of bonds.", open, fragments: 1, formula: f };
}
