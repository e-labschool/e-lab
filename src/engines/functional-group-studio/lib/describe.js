// EVERYTHING the interface says about a molecule is derived here from its graph (one authoritative state): formula, groups, class, classification, name, representations.
import { analyseMolecule, classifyAll } from "../../../lib/functional-groups/index.js";
import { formulaText, formulaUnicode, molarMass, carbonCount } from "./mol.js";
import { nameMolecule, unsupportedMessage } from "./naming.js";
import { condensedFormula } from "./condensed.js";

const cache = new WeakMap();
export function describe(g) {
  let d = cache.get(g); if (d) return d;
  const analysis = analyseMolecule(g); const naming = nameMolecule(g); const classes = classifyAll(g, analysis.groups);
  d = { graph: g, analysis, groups: analysis.groups, features: analysis.features, naming, classification: classes, formula: formulaText(g), formulaUnicode: formulaUnicode(g), mass: molarMass(g), carbons: carbonCount(g),
    name: naming.supported ? naming.name : null, display: naming.supported ? naming.display : null, nameNote: naming.supported ? null : unsupportedMessage(naming), compoundClass: analysis.compoundClass,
    condensed: condensedFormula(g, naming) };
  cache.set(g, d); return d;
}
/** Short text for the "functional group" slot of the info strip. */
export function groupSummary(d) {
  if (!d.groups.length) return d.analysis.hydrocarbon && d.graph.atoms.length ? "none (C–C and C–H single bonds only)" : "none recognised";
  const names = []; for (const gr of d.groups) { const n = gr.type === "aromatic ring" ? "aromatic ring" : gr.type; names.push(n); }
  const count = new Map(); for (const n of names) count.set(n, (count.get(n) ?? 0) + 1);
  return [...count].map(([n, k]) => (k > 1 ? `${k} × ${n}` : n)).join(", ");
}
