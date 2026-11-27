import { formulaParts } from "../lib/formulaGenerator.js";

/** A formula with real sub-scripts: counts {C, H}. */
export function FormulaText({ counts, className = "" }) {
  return <span className={"hc-formula " + className}>{formulaParts(counts).map((p) => <span key={p.el}>{p.el}{p.n > 1 && <sub>{p.n}</sub>}</span>)}</span>;
}
export const hasFormula = (counts) => counts && (counts.C || counts.H);
