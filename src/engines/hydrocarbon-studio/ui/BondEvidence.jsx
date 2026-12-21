import { useMemo } from "react";
import { analyse } from "../lib/analysis.js";

/** Count the atoms and bonded pairs in exactly the graph being visualised. */
export default function BondEvidence({ graph, display, setDisplay }) {
  const a = useMemo(() => analyse(graph), [graph]);
  if (!graph.atoms.length) return null;
  const total = a.counts.C + a.counts.H;
  const b = a.bonds;
  return <div className="hc-evidence" data-testid="bond-evidence" role="group" aria-label="Current model composition and bonding">
    <div className="hc-evidence-composition">
      <div className="hc-evidence-label"><span>Carbon <b data-testid="evidence-carbon">{a.counts.C}</b></span><span>Hydrogen <b data-testid="evidence-hydrogen">{a.counts.H}</b></span></div>
      <div className="hc-composition-bar" aria-hidden="true"><span style={{width: `${100*a.counts.C/total}%`}}/><span style={{width: `${100*a.counts.H/total}%`}}/></div>
    </div>
    <div className="hc-evidence-bonds">
      <span><b data-testid="evidence-sigma">{b.sigma}</b> σ</span>
      <span><b data-testid="evidence-pi">{b.pi}</b> {b.hasAromatic ? "localized π" : "π"}</span>
      {b.hasAromatic && <span title="Aromatic π electrons are delocalised over the ring, not counted as localized double bonds"><b data-testid="evidence-aromatic">{b.delocalisedPiElectrons}</b> delocalised π e⁻</span>}
    </div>
    <button type="button" className="hc-btn hc-evidence-h" aria-pressed={!display.showH} onClick={() => setDisplay({...display,showH:!display.showH})} data-testid="evidence-hydrogens">{display.showH ? "Show carbon skeleton" : "Show hydrogens"}</button>
  </div>;
}
