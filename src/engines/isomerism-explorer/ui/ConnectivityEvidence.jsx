import { useMemo } from "react";
import { comparisonEvidence } from "../lib/comparisonEvidence.js";

/** A concise formula-to-connectivity result derived from the two actual graphs; no stereo claims are inferred from the connectivity alone. */
export default function ConnectivityEvidence({ a, b, revealed }) {
  const e = useMemo(() => comparisonEvidence(a,b), [a,b]);
  return <section className="iso-evidence" data-testid="connectivity-evidence" aria-label="Compare formula and connectivity">
    <div className="iso-evidence-counts" aria-label="Atom counts of molecule 1 and 2">
      <small>1 : 2</small>{e.elements.map(({el,a,b}) => <span key={el}><b>{el}</b> <span>{a}</span><span>:</span><span>{b}</span></span>)}
    </div>
    <div className="iso-evidence-summary">
      <strong data-testid="evidence-formula">{e.sameFormula ? "Same molecular formula" : "Different molecular formulae"}</strong>
      {revealed ? <span data-testid="evidence-connectivity">{e.sameConnectivity ? "Same connectivity (stereochemistry may differ)" : "Different connectivity"}</span> : <span>Do the atoms connect in the same way?</span>}
      {revealed && e.sameFormula && !e.sameConnectivity && <b data-testid="evidence-result">Structural isomers</b>}
    </div>
  </section>;
}
