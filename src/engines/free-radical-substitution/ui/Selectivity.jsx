import { useMemo, useState } from "react";
import { X as XIcon } from "lucide-react";
import { envsOf } from "../lib/presets.js";

// Hydrogen classification and a product-proportion CALCULATOR.  Counts and classes come from the molecule's graph (automorphism classes).  The relative reactivities are
// the STUDENT'S OWN inputs (default 1 = equal): the simulation gives no measured selectivities, so the shares it shows are only as realistic as what is typed in.
export default function Selectivity({ substrateId, X, onPick, envKey, onClose }) {
  const envs = useMemo(() => envsOf(substrateId, X), [substrateId, X]); const [rel, setRel] = useState({}); const r = envs.map((e) => Math.max(0, Number(rel[e.key] ?? 1)));
  const w = envs.map((e, i) => e.count * r[i]); const tw = w.reduce((a, b) => a + b, 0); const shares = w.map((x) => (tw > 0 ? x / tw : null)); const total = envs.reduce((s, e) => s + e.count, 0);
  return (
    <div className="fr-card fr-selectivity" data-testid="fr-selectivity" role="group" aria-label="Hydrogen environments and product proportions">
      <div className="fr-card-head"><b>Which hydrogen is replaced?</b><button type="button" className="fr-iconbtn" onClick={onClose} aria-label="Close this panel"><XIcon size={16} aria-hidden="true" /></button></div>
      <p className="fr-fine" data-testid="fr-sel-total">{total} hydrogen atoms in {envs.length} different environment{envs.length === 1 ? "" : "s"}.</p>
      <table className="fr-seltable"><thead><tr><th>Hydrogens</th><th>Number</th><th>Product</th><th>Relative reactivity per H (your value)</th><th>Share</th></tr></thead><tbody>
        {envs.map((e, i) => (<tr key={e.key} className={e.key === envKey ? "is-on" : ""} data-testid={`fr-env-${i}`}>
          <th scope="row"><button type="button" className="fr-linkbtn" onClick={() => onPick(e.key)} aria-label={`Use the ${e.label} hydrogens in the 3D scene`}>{e.label}</button></th><td data-testid={`fr-env-count-${i}`}>{e.count}</td><td>{e.productName}</td>
          <td><input type="number" min="0" step="any" value={rel[e.key] ?? 1} aria-label={`Relative reactivity of one ${e.label} hydrogen`} onChange={(ev) => setRel({ ...rel, [e.key]: ev.target.value })} data-testid={`fr-env-rel-${i}`} /></td>
          <td data-testid={`fr-env-share-${i}`}>{shares[i] == null ? "—" : `${(100 * shares[i]).toFixed(0)}%`}</td></tr>))}</tbody></table>
      <p className="fr-fine">Share = (number of hydrogens × relative reactivity) ÷ the same sum over all environments. With every value left at 1 the shares are purely statistical. Real relative reactivities depend on the halogen and the conditions and are not supplied here: enter a value from a source you trust (bromine is generally much more selective than chlorine; the tertiary C–H bond is usually the most reactive).</p>
    </div>);
}
