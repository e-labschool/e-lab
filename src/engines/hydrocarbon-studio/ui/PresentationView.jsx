import { useMemo, useState } from "react";
import { X } from "lucide-react";
import BondEvidence from "./BondEvidence.jsx";
import ModelStage from "./ModelStage.jsx";
import { useOverlay } from "./useGuide.js";
import { REPS } from "./AnalysisPanel.jsx";
import { analyse } from "../lib/analysis.js";
import { FormulaText } from "../components/FormulaText.jsx";
import DisplayedFormula from "../components/DisplayedFormula.jsx";
import SkeletalFormula from "../components/SkeletalFormula.jsx";
import CondensedFormula from "../components/CondensedFormula.jsx";
import { OVERLAY_COLOURS as COL } from "../components/overlays.js";
import { NAMING_UNAVAILABLE } from "../data/verifiedMolecularNames.js";

const LAYERS = [{ k: "parent", label: "Parent chain", c: COL.parent }, { k: "subs", label: "Substituents", c: COL.sub }, { k: "multi", label: "Multiple bond", c: COL.multi }, { k: "numbering", label: "Numbering", c: "#1e293b" }];

/** Presentation Mode: large, clean and high contrast for a classroom projector.  Only controls a teacher needs: representation, highlight layers, rotate, exit. */
export default function PresentationView({ graph, coords, display, setDisplay, rep, setRep, guide, selection, setSelection, onExit, onPrev, onNext, reducedMotion, fitKey, viewerApi }) {
  const [focus, setFocus] = useState(false);
  const a = useMemo(() => analyse(graph), [graph]); const overlay = useOverlay(graph, a.naming, guide);
  const hl = { atom: selection.atom, bond: selection.bond, overlay };
  const pickA = (id) => setSelection({ atom: id, bond: null }); const pickB = (id) => setSelection({ atom: null, bond: id });
  const id = a.identity;
  const steps = a.naming?.supported ? a.naming.steps : [];
  const ix = Math.min(guide.step, Math.max(0, steps.length-1));
  return (
    <div className="hc-present" data-testid="presentation" role="region" aria-label="Presentation Mode">
      <header className="hc-present-head">
        <div><h2 className="hc-present-name" data-testid="present-name">{id.status === "named" ? id.display : id.status === "unsupported" ? "Valid structure" : "Incomplete structure"}</h2>
          {id.status === "unsupported" && <p className="hc-present-sub">{NAMING_UNAVAILABLE}</p>}
          {id.status === "incomplete" && <p className="hc-present-sub">{a.validation.message}</p>}</div>
        {graph.atoms.length > 0 && <div className="hc-present-formula" data-testid="present-formula"><FormulaText counts={a.counts} /></div>}
        {onPrev && <div className="hc-btnrow"><button type="button" className="hc-btn" onClick={onPrev} data-testid="present-prev">Previous</button><button type="button" className="hc-btn" onClick={onNext} data-testid="present-next">Next</button></div>}
        <button type="button" className="hc-btn" aria-pressed={focus} data-testid="model-focus" onClick={() => setFocus(f => !f)}>{focus ? "Show formula & guide" : "Focus on model"}</button>
        <button type="button" className="hc-btn hc-btn-primary" onClick={onExit} data-testid="present-exit"><X size={15} aria-hidden="true" /> Exit Presentation Mode</button>
      </header>
      <div className={"hc-present-body" + (focus ? " hc-present-focus" : "")}>
        <ModelStage graph={graph} coords={coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection} onAtom={pickA} onBond={pickB} onEmpty={() => setSelection({ atom: null, bond: null })} fitKey={fitKey} apiRef={viewerApi} reducedMotion={reducedMotion} caption={false} testId="present-stage" onPresent={onExit} presenting />
        {!focus && <div className="hc-present-side">
          <div role="tablist" aria-label="Representation" className="hc-seg">{REPS.map((r) => <button key={r.id} role="tab" type="button" aria-selected={rep === r.id} className={"hc-segbtn" + (rep === r.id ? " is-on" : "")} onClick={() => setRep(r.id)} data-testid={`present-rep-${r.id}`}>{r.label}</button>)}</div>
          <div className="hc-repview hc-repview-big" data-testid="present-rep-view">
            {!graph.atoms.length ? <p className="hc-empty">Nothing to show.</p> : rep === "displayed" ? <DisplayedFormula graph={graph} naming={a.naming} hl={hl} onAtom={pickA} onBond={pickB} /> : rep === "condensed" ? <CondensedFormula graph={graph} naming={a.naming} hl={hl} onAtom={pickA} onBond={pickB} /> : <SkeletalFormula graph={graph} naming={a.naming} hl={hl} onAtom={pickA} onBond={pickB} />}
          </div>
          {steps.length > 0 && <section className="hc-present-naming">
            <button type="button" className="hc-btn" aria-expanded={guide.open} onClick={guide.open ? guide.close : guide.start} data-testid="present-naming-toggle">{guide.open ? "Hide naming walkthrough" : "Naming walkthrough"}</button>
            {guide.open && <><p className="hc-present-step" data-testid="present-naming-step"><b>{ix+1} / {steps.length} · {steps[ix].title}</b><span>{steps[ix].text}</span></p><div className="hc-btnrow"><button type="button" className="hc-btn" disabled={ix===0} onClick={() => guide.setStep(ix-1)} data-testid="present-naming-back">Back</button><button type="button" className="hc-btn hc-btn-primary" disabled={ix===steps.length-1} onClick={() => guide.setStep(ix+1)} data-testid="present-naming-next">Next naming step</button></div></>}
          </section>}
          {a.naming?.supported && (
            <fieldset className="hc-layers hc-layers-present"><legend>Show on the molecule</legend>
              {LAYERS.map((l) => <label key={l.k} className="hc-layer"><input type="checkbox" checked={!!guide.show[l.k]} onChange={() => guide.toggle(l.k)} data-testid={`present-layer-${l.k}`} /><span className="hc-swatch" style={{ background: l.c }} aria-hidden="true" />{l.label}</label>)}
            </fieldset>
          )}
        </div>}
      </div>
      <BondEvidence graph={graph} display={display} setDisplay={setDisplay} />
    </div>
  );
}
