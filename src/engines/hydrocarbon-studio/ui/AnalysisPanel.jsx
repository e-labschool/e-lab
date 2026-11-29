import { useMemo } from "react";
import { ChevronLeft, ChevronRight, BookOpen, X } from "lucide-react";
import { analyse } from "../lib/analysis.js";
import { bondAngles, hybridisation, IDEAL_ANGLE } from "../lib/geometryEngine.js";
import { elementOf, hydrogensOn, neighbours } from "../lib/molecularGraph.js";
import RepCards, { RepChecks } from "./RepCards.jsx";
import { OVERLAY_COLOURS as COL } from "../components/overlays.js";
import { NAMING_UNAVAILABLE } from "../data/verifiedMolecularNames.js";

export const REPS = [
  { id: "displayed", label: "Displayed" },
  { id: "condensed", label: "Condensed" },
  { id: "skeletal", label: "Skeletal" },
];
const LAYERS = [
  { k: "parent", label: "Parent chain", colour: COL.parent },
  { k: "subs", label: "Substituents", colour: COL.sub },
  { k: "multi", label: "Multiple bond", colour: COL.multi },
  { k: "numbering", label: "Numbering", colour: "#1e293b" },
];

/** The right-hand column: identity, the tick-box chosen representations (stacked compact cards), the atom inspector and the naming guide.
 *  Everything is derived from ONE graph through analyse(), so the panels cannot disagree with the 3D model. */
export default function AnalysisPanel({ graph, coords, selection, onSelect, reps, setReps, lockModel = false, guide, overlay, compact = false }) {
  const a = useMemo(() => analyse(graph), [graph]);
  const hl = useMemo(() => ({ atom: selection.atom, bond: selection.bond, overlay }), [selection.atom, selection.bond, overlay]);
  const pick = (id) => onSelect?.(id ? { atom: id } : null); const pickBond = (id) => onSelect?.({ bond: id });
  const empty = !graph.atoms.length;
  const guideEl = !compact && !empty ? <NamingGuide a={a} guide={guide} /> : null; const guideFirst = guide.open && !!guideEl;
  return (
    <div className="hc-analysis" data-testid="analysis-panel" data-guide={guideFirst ? "1" : "0"}>
      <Identity a={a} empty={empty} />
      <RepChecks reps={reps} setReps={setReps} lockModel={lockModel} />
      {guideFirst && guideEl}
      <RepCards a={a} graph={graph} hl={hl} reps={reps} onAtom={pick} onBond={pickBond} />
      {!empty && <Inspector graph={graph} coords={coords} selection={selection} />}
      {!guideFirst && guideEl}
    </div>
  );
}

function Identity({ a, empty }) {
  const id = a.identity;
  return (
    <section className="hc-card hc-identity" aria-live="polite" data-testid="identity" data-status={empty ? "empty" : id.status}>
      {empty ? <p className="hc-muted">No molecule yet.</p> : id.status === "named" ? (
        <>
          <h3 className="hc-name" data-testid="identity-name">{id.display}</h3>
          <p className="hc-sub">{a.classification?.label}{id.common ? ` · also called ${id.common}` : ""}{a.classification?.general ? ` · general formula ${a.classification.general}` : ""}</p>
        </>
      ) : id.status === "unsupported" ? (
        <><h3 className="hc-name hc-name-na" data-testid="identity-name">Valid structure</h3><p className="hc-note" data-testid="identity-message">{NAMING_UNAVAILABLE}</p></>
      ) : (
        <><h3 className="hc-name hc-name-na" data-testid="identity-name">Not complete yet</h3><p className="hc-note" data-testid="identity-message">{a.validation.message}</p></>
      )}
      {!empty && <p className="hc-sub hc-facts"><span data-testid="molar-mass">M = {a.molarMass.toFixed(2)} g mol<sup>-1</sup></span> · <span data-testid="bond-counts">{a.bonds.sigma} σ{a.bonds.pi ? ` + ${a.bonds.pi} π` : ""}{a.bonds.hasAromatic ? " (delocalised ring)" : ""}</span></p>}
    </section>
  );
}

function Inspector({ graph, coords, selection }) {
  const id = selection.atom;
  const info = useMemo(() => {
    if (!id) return null; const el = elementOf(graph, id); if (!el) return null;
    if (el === "H") { const c = neighbours(graph, id)[0]?.other; return { el, text: "Hydrogen: one bond (to a carbon). Selecting the carbon shows its geometry.", c }; }
    const hyb = hybridisation(graph, id); const angs = bondAngles(graph, coords, id); const avg = angs.length ? angs.reduce((s, x) => s + x.deg, 0) / angs.length : null;
    const idx = graph.atoms.filter((x) => x.el === "C").findIndex((x) => x.id === id) + 1;
    return { el, hyb, ideal: IDEAL_ANGLE[hyb], avg, nb: neighbours(graph, id).length, h: hydrogensOn(graph, id).length, idx };
  }, [graph, coords, id]);
  if (selection.bond) {
    const b = graph.bonds.find((x) => x.id === selection.bond); if (!b) return null;
    const lbl = b.aromatic ? "aromatic (delocalised, bond order 1.5)" : ["", "single (σ)", "double (σ + π)", "triple (σ + 2π)"][b.order];
    return <section className="hc-card hc-inspect" data-testid="inspector"><h4>Selected bond</h4><p>{elementOf(graph, b.a)}–{elementOf(graph, b.b)} {lbl}</p></section>;
  }
  if (!info) return <section className="hc-card hc-inspect hc-muted" data-testid="inspector"><p>Select an atom or a bond (in the model or in any formula) to inspect it.</p></section>;
  if (info.el === "H") return <section className="hc-card hc-inspect" data-testid="inspector"><h4>Selected: hydrogen</h4><p>{info.text}</p></section>;
  return (
    <section className="hc-card hc-inspect" data-testid="inspector">
      <h4>Selected: carbon{info.idx ? ` (C${info.idx} in build order)` : ""}</h4>
      <p data-testid="inspect-hyb">Hybridisation <strong>{info.hyb}</strong>{info.ideal ? ` · ideal angle ${info.ideal === 109.4712206 ? "109.5" : info.ideal}°` : ""}</p>
      <p>{info.nb} bonded atom{info.nb === 1 ? "" : "s"}{info.h ? `, ${info.h} hydrogen${info.h === 1 ? "" : "s"}` : ""}{info.avg ? ` · mean bond angle in this model ${info.avg.toFixed(1)}°` : ""}</p>
    </section>
  );
}

function NamingGuide({ a, guide }) {
  const n = a.naming; if (!n || !n.supported) return a.identity.status === "unsupported" ? <section className="hc-card" data-testid="guide-unavailable"><p className="hc-note">{NAMING_UNAVAILABLE}</p></section> : null;
  const toggle = <button type="button" className={"hc-btn hc-btn-wide" + (guide.open ? " is-on" : "")} onClick={guide.open ? guide.close : guide.start} aria-pressed={guide.open} data-testid="guide-open"><BookOpen size={15} aria-hidden="true" /> {guide.open ? "Hide naming steps" : "Show naming steps"}</button>;
  if (!guide.open) return toggle;
  const steps = n.steps; const i = Math.min(guide.step, steps.length - 1); const st = steps[i];
  const nonSym = n.numbering && !n.numbering.symmetric && n.numbering.alternative?.order;
  return (
    <>{toggle}
    <section className="hc-card hc-guide" data-testid="naming-guide" aria-label="Naming guide">
      <div className="hc-guide-head"><h4>Naming guide</h4><button type="button" className="hc-iconbtn" onClick={guide.close} aria-label="Close naming guide" data-testid="guide-close"><X size={14} aria-hidden="true" /></button></div>
      <ol className="hc-dots" aria-label="Naming steps">{steps.map((s, k) => <li key={s.id}><button type="button" className={"hc-dot" + (k === i ? " is-on" : k < i ? " is-done" : "")} onClick={() => guide.setStep(k)} aria-label={`Step ${k + 1}: ${s.title}`} aria-current={k === i ? "step" : undefined} data-testid={`guide-dot-${k}`}>{k + 1}</button></li>)}</ol>
      <div className="hc-step" data-testid="guide-step" data-step={st.id}><h5>{i + 1}. {st.title}</h5><p>{st.text}</p></div>
      {i === steps.length - 1 && <p className="hc-final" data-testid="guide-name">{n.display}</p>}
      <div className="hc-guide-nav">
        <button type="button" className="hc-btn" disabled={i === 0} onClick={() => guide.setStep(i - 1)} data-testid="guide-prev"><ChevronLeft size={14} aria-hidden="true" /> Back</button>
        <button type="button" className="hc-btn hc-btn-primary" disabled={i === steps.length - 1} onClick={() => guide.setStep(i + 1)} data-testid="guide-next">Next <ChevronRight size={14} aria-hidden="true" /></button>
      </div>
      <fieldset className="hc-layers"><legend>Highlight on the molecule</legend>
        {LAYERS.map((l) => <label key={l.k} className="hc-layer"><input type="checkbox" checked={!!guide.show[l.k]} onChange={() => guide.toggle(l.k)} data-testid={`layer-${l.k}`} /><span className="hc-swatch" style={{ background: l.colour }} aria-hidden="true" />{l.label}</label>)}
        {nonSym && <label className="hc-layer"><input type="checkbox" checked={guide.flip} onChange={(e) => guide.setFlip(e.target.checked)} data-testid="layer-flip" />Show the other numbering direction (it gives higher locants)</label>}
      </fieldset>
    </section></>
  );
}
