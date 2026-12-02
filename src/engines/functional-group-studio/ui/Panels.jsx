import { Minus, Plus, X } from "lucide-react";
import { WHY, colourOf } from "../data/info.js";
import { groupSummary } from "../lib/describe.js";

/** The bottom information line: name | formula | group | class.  No guide lines elsewhere; hints go to the separate message line. */
export function InfoStrip({ d, empty = "Nothing on the canvas yet." }) {
  if (!d) return <div className="fg-info" data-testid="fg-info" role="status" aria-live="polite"><span>{empty}</span></div>;
  return (
    <div className="fg-info" data-testid="fg-info" role="status" aria-live="polite">
      <span data-testid="info-name"><i>Name</i>{d.name ? <b>{d.display ?? d.name}</b> : <span className="fg-noname" title={d.nameNote}>no systematic name generated</span>}</span>
      <span data-testid="info-formula"><i>Formula</i><b>{d.formulaUnicode}</b></span>
      <span data-testid="info-group"><i>Group</i>{groupSummary(d)}</span>
      <span data-testid="info-class"><i>Class</i>{d.compoundClass}</span>
      <span data-testid="info-mass"><i>M</i>{d.mass.toFixed(1)} g/mol</span>
    </div>);
}
export function Stepper({ label, value, onMinus, onPlus, canMinus, canPlus, testId, unit }) {
  return (
    <div className="fg-stepper" role="group" aria-label={label} data-testid={`step-${testId}`}>
      <span className="fg-steplabel">{label}</span>
      <button type="button" className="fg-stepbtn" onClick={onMinus} disabled={!canMinus} aria-label={`${label}: one fewer`} data-testid={`step-${testId}-minus`}><Minus size={20} aria-hidden="true" /></button>
      <output className="fg-stepval" data-testid={`step-${testId}-value`} aria-live="polite">{value}{unit ?? ""}</output>
      <button type="button" className="fg-stepbtn" onClick={onPlus} disabled={!canPlus} aria-label={`${label}: one more`} data-testid={`step-${testId}-plus`}><Plus size={20} aria-hidden="true" /></button>
    </div>);
}
const featureCounts = (fs) => { const m = new Map(); for (const f of fs ?? []) m.set(f.label, (m.get(f.label) ?? 0) + 1); return [...m]; };
const Sec = ({ title, children, testId }) => (<section className="fg-dsec" data-testid={testId}><h4>{title}</h4>{children}</section>);

/** Side details of ONE molecule: groups, classification, naming steps, priority, ester parts, structural features.  A flex sibling of the stage (never an overlay). */
export default function Details({ d, extra = null, onClose, step, setStep, onFocus, focusAtoms, showFeatures, naming = true }) {
  if (!d) return null; const n = d.naming; const steps = n.supported ? n.steps : [];
  return (
    <aside className="fg-details" data-testid="fg-details" aria-label="Details of the molecule">
      <header><b>Details</b><button type="button" className="fg-iconbtn" onClick={onClose} aria-label="Close details" data-testid="details-close"><X size={18} aria-hidden="true" /></button></header>
      <div className="fg-dbody">
        {extra}
        <Sec title="Functional groups" testId="d-groups">
          {d.groups.length ? <ul className="fg-glist">{d.groups.map((g) => (
            <li key={g.id}><button type="button" className="fg-gbtn" onClick={() => onFocus?.(g.atoms)} data-testid={`group-${g.type.replace(/\s+/g, "-")}`}><span className="fg-sw" style={{ background: colourOf(g.type) }} aria-hidden="true" />{g.type}</button>
              <p>{WHY[g.type]?.is}</p>{WHY[g.type]?.notThis && <p className="fg-not"><i>Not to be confused:</i> {WHY[g.type].notThis}</p>}</li>))}</ul>
            : <p>{d.analysis.hydrocarbon ? "No characteristic group: only C–C and C–H single bonds. The homologous series is the classification." : "No group from the recognised list."}</p>}
        </Sec>
        {d.classification.some((c) => c.applicable) || d.classification.some((c) => !c.applicable && c.explanation) ? (
          <Sec title="Classification" testId="d-classification">
            <ul className="fg-clist">{d.classification.map((c, i) => (<li key={i} data-testid={`class-${i}`}>
              <b>{c.applicable ? (c.special ?? c.word ?? c.kind) : "Not applicable"}</b>{" "}<span>{c.group.type}</span><p>{c.explanation}</p></li>))}</ul>
          </Sec>) : null}
        {d.groups.length > 1 && d.analysis.principal?.type && (
          <Sec title="Which group decides the ending?" testId="d-priority">
            <ol className="fg-plist">{[...d.analysis.principal.groups, ...d.analysis.principal.others].map((g) => <li key={g.id} className={d.analysis.principal.groups.includes(g) ? "is-first" : ""}>{g.type}{d.analysis.principal.groups.includes(g) ? " — principal group (decides the ending)" : " — named as a prefix"}</li>)}</ol>
            <p className="fg-small">Priority order used here: carboxylic acid, ester, acyl chloride, amide, nitrile, aldehyde, ketone, alcohol, amine.</p>
          </Sec>)}
        {n.ester && (<Sec title="The two parts of an ester" testId="d-ester">
          <p>The alkyl group comes from the <b>alcohol</b>, the alkanoate part from the <b>acid</b>: <b>{n.ester.alkyl}</b> + <b>{n.ester.acyl}</b>.</p></Sec>)}
        {naming && (<Sec title="Naming, step by step" testId="d-naming">
          {n.supported ? (<>
            <p className="fg-nameans" data-testid="d-name"><b>{n.display}</b></p>
            <div className="fg-stepnav"><button type="button" className="fg-btn fg-mini" disabled={step <= 0} onClick={() => { setStep(step - 1); onFocus?.(steps[step - 1]?.atoms); }} data-testid="naming-back">Back</button>
              <span>step {Math.min(step + 1, steps.length)} of {steps.length}</span>
              <button type="button" className="fg-btn fg-mini" disabled={step >= steps.length - 1} onClick={() => { setStep(step + 1); onFocus?.(steps[step + 1]?.atoms); }} data-testid="naming-next">Next</button></div>
            <ol className="fg-nsteps">{steps.slice(0, step + 1).map((s) => <li key={s.id}><b>{s.title}.</b> {s.text}</li>)}</ol>
            {n.alternates?.length > 0 && <p className="fg-small">Also seen: {n.alternates.join("; ")}.</p>}
          </>) : <p data-testid="d-noname">{d.nameNote}</p>}
        </Sec>)}
        {showFeatures && (<Sec title="Structural features" testId="d-features"><ul className="fg-flist">{featureCounts(d.features).map(([k, n]) => <li key={k}><button type="button" className="fg-gbtn" onClick={() => onFocus?.(d.features.filter((f) => f.label === k).flatMap((f) => f.atoms))}>{k}{n > 1 ? ` × ${n}` : ""}</button></li>)}</ul></Sec>)}
        {focusAtoms && <p className="fg-small">Highlighted atoms belong to the item you chose.</p>}
      </div>
    </aside>);
}
