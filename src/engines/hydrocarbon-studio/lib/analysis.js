// ONE derived "analysis" of a graph: counts, formulas, validation, canonical identity, name, bond counts.  Memoised per graph object.
// Everything a panel shows about a molecule comes from here, so the panels cannot disagree with each other.
import { atomCounts, bondCounts, empiricalFormula, molarMass, molecularFormula } from "./formulaGenerator.js";
import { validateMolecule } from "./valencyValidator.js";
import { canonicalKey } from "./molecularIdentity.js";
import { nameMolecule, displayName } from "./nomenclatureEngine.js";
import { verifiedEntryForKey, NAMING_UNAVAILABLE } from "../data/verifiedMolecularNames.js";
import { categoryById } from "../data/hydrocarbonLibrary.js";

const memo = new WeakMap();
export function analyse(graph) {
  const hit = memo.get(graph); if (hit) return hit;
  const validation = validateMolecule(graph); const counts = atomCounts(graph);
  const res = { validation, counts, formula: molecularFormula(graph), empirical: empiricalFormula(graph), molarMass: molarMass(graph), bonds: bondCounts(graph), key: null, naming: null, identity: { status: validation.status, name: null, display: null, message: validation.message } };
  if (validation.complete) {
    res.key = canonicalKey(graph); res.naming = nameMolecule(graph);
    const verified = verifiedEntryForKey(res.key);
    if (verified) res.identity = { status: "named", source: "verified", name: verified.name.toLowerCase(), display: verified.name, libraryId: verified.id, common: verified.common ?? null, category: verified.category, message: null };
    else if (res.naming.supported) res.identity = { status: "named", source: "derived", name: res.naming.name, display: res.naming.display, libraryId: null, common: null, category: classify(graph), message: null };
    else res.identity = { status: "unsupported", source: null, name: null, display: null, libraryId: null, message: NAMING_UNAVAILABLE, reason: res.naming.reason };
    res.classification = classifyText(graph);
  }
  memo.set(graph, res); return res;
}
/** Category id of a complete structure (alkane / alkene / alkyne / cycloalkane / aromatic) or null when mixed. */
export function classify(g) {
  const arom = g.bonds.some((b) => b.aromatic); if (arom) return "aromatic";
  const dbl = g.bonds.filter((b) => b.order === 2).length; const tri = g.bonds.filter((b) => b.order === 3).length;
  const rings = g.bonds.filter((b) => g.atoms.find((a) => a.id === b.a).el === "C" && g.atoms.find((a) => a.id === b.b).el === "C").length - g.atoms.filter((a) => a.el === "C").length + 1;
  if (rings > 0 && !dbl && !tri) return "cycloalkane";
  if (rings > 0) return null; if (dbl && !tri) return dbl === 1 ? "alkene" : null; if (tri && !dbl) return tri === 1 ? "alkyne" : null; if (!dbl && !tri) return "alkane"; return null;
}
export function classifyText(g) {
  const id = classify(g); const c = id ? categoryById(id) : null;
  const unsat = g.bonds.some((b) => b.aromatic || b.order > 1);
  return { id, label: c ? (id === "alkane" ? "Alkane" : id === "alkene" ? "Alkene" : id === "alkyne" ? "Alkyne" : id === "cycloalkane" ? "Cycloalkane" : "Aromatic hydrocarbon") : "Hydrocarbon", general: c?.general ?? null, saturated: !unsat, saturation: unsat ? "Unsaturated" : "Saturated" };
}
export { displayName };
