import { FormulaText } from "../components/FormulaText.jsx";
import DisplayedFormula from "../components/DisplayedFormula.jsx";
import SkeletalFormula from "../components/SkeletalFormula.jsx";
import CondensedFormula from "../components/CondensedFormula.jsx";

// SPEC section 10: independent checkboxes for six representations, any combination at once, compact Show All, defaults 3D model +
// molecular + condensed + displayed.  All of them are derived from the same graph; the choices are remembered per session.
export const REP_KEYS = [
  { k: "model", label: "3D molecular model" },
  { k: "molecular", label: "Molecular formula" },
  { k: "displayed", label: "Fully displayed formula" },
  { k: "condensed", label: "Condensed structural formula" },
  { k: "skeletal", label: "Skeletal formula" },
  { k: "empirical", label: "Empirical formula" },
];
export const DEFAULT_REPS = Object.freeze({ model: true, molecular: true, displayed: true, condensed: true, skeletal: false, empirical: false });
export const validReps = (v) => !!v && REP_KEYS.every(({ k }) => typeof v[k] === "boolean");
const ALL = Object.freeze(Object.fromEntries(REP_KEYS.map(({ k }) => [k, true])));
const snapshot = (r) => Object.fromEntries(REP_KEYS.map(({ k }) => [k, !!r[k]]));
/** "Show all" is a true toggle: the second press restores exactly the ticks that were set before it (default if unknown). */
const restoreFrom = (r) => (r.prev && validReps(r.prev) ? snapshot(r.prev) : DEFAULT_REPS);
const isAll = (r) => REP_KEYS.every(({ k }) => r[k]);

/** The checkbox group.  `lockModel`: the builder always needs its 3D model, so that box is checked and disabled there. */
export function RepChecks({ reps, setReps, lockModel = false, compact = false }) {
  const eff = lockModel ? { ...reps, model: true } : reps;
  return (
    <fieldset className={"hc-repchecks" + (compact ? " is-compact" : "")} data-testid="rep-checks">
      <legend>Show</legend>
      {REP_KEYS.map(({ k, label }) => (
        <label key={k} className="hc-repcheck" title={k === "model" && lockModel ? "The builder always shows the 3D model" : undefined}>
          <input type="checkbox" checked={!!eff[k]} disabled={k === "model" && lockModel} onChange={(e) => setReps({ ...reps, [k]: e.target.checked })} data-testid={`rep-check-${k}`} />{label}
        </label>
      ))}
      <button type="button" className="hc-btn hc-showall" onClick={() => setReps(isAll(eff) ? restoreFrom(eff) : { ...ALL, prev: snapshot(eff) })} data-testid="rep-show-all">{isAll(eff) ? "Reset to default" : "Show all"}</button>
    </fieldset>
  );
}

/** One compact card per ticked formula; every card highlights the same selection / naming overlay. */
export default function RepCards({ a, graph, hl, reps, onAtom, onBond }) {
  const empty = !graph.atoms.length; const naming = a.naming;
  if (empty) return <section className="hc-card"><p className="hc-empty">Build or choose a molecule to see its formulae here.</p></section>;
  const none = !["molecular", "empirical", "displayed", "condensed", "skeletal"].some((k) => reps[k]);
  return (
    <div className="hc-repcards" data-testid="rep-cards">
      {(reps.molecular || reps.empirical) && (
        <div className="hc-formrow">
          {reps.molecular && <section className="hc-card hc-tile" data-testid="card-molecular"><h4>Molecular formula</h4><p className="hc-big" data-testid="formula-molecular"><FormulaText counts={a.counts} /></p></section>}
          {reps.empirical && <section className="hc-card hc-tile" data-testid="card-empirical"><h4>Empirical formula</h4><p className="hc-big" data-testid="formula-empirical"><FormulaText counts={a.empirical.counts} /></p></section>}
        </div>
      )}
      {reps.displayed && <section className="hc-card hc-repcard" data-testid="card-displayed"><h4>Fully displayed formula</h4><div className="hc-repview" data-testid="view-displayed"><DisplayedFormula graph={graph} naming={naming} hl={hl} onAtom={onAtom} onBond={onBond} /></div></section>}
      {reps.condensed && <section className="hc-card hc-repcard" data-testid="card-condensed"><h4>Condensed structural formula</h4><div className="hc-repview hc-repview-line" data-testid="view-condensed"><CondensedFormula graph={graph} naming={naming} hl={hl} onAtom={onAtom} onBond={onBond} /></div></section>}
      {reps.skeletal && <section className="hc-card hc-repcard" data-testid="card-skeletal"><h4>Skeletal formula</h4><div className="hc-repview" data-testid="view-skeletal"><SkeletalFormula graph={graph} naming={naming} hl={hl} onAtom={onAtom} onBond={onBond} /></div></section>}
      {none && <p className="hc-hint" data-testid="rep-none">No formula is ticked. Tick a representation above to see it here.</p>}
    </div>
  );
}
