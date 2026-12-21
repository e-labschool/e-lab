import { formulaText, formulaUnicode, atomCounts } from "./formula.js";
import { sameConstitution } from "./canon.js";

/** Connectivity and composition are separate criteria; rotations never alter either. */
export function comparisonEvidence(a, b) {
  const ca = atomCounts(a), cb = atomCounts(b);
  const elements = [...new Set([...Object.keys(ca), ...Object.keys(cb)])].sort((x,y) => (x==="C" ? -2 : x==="H" ? -1 : 0)-(y==="C" ? -2 : y==="H" ? -1 : 0) || x.localeCompare(y));
  const sameFormula = formulaText(a) === formulaText(b);
  const sameConnectivity = sameConstitution(a,b);
  return { elements: elements.map(el => ({ el, a:ca[el]??0,b:cb[el]??0 })), formulas: [formulaUnicode(a),formulaUnicode(b)], sameFormula, sameConnectivity };
}
/** Common bounding radius for independently orbited molecules. The pair is viewed at a common scale, not at the width of the original combined scene. */
export function separateFit(descs, space = false) {
  const margin = space ? 1.9 : .65;
  return Math.max(2.0, ...descs.map(d => Math.max(0, ...Object.values(d.coords).map(p => Math.hypot(...p))) + margin));
}
