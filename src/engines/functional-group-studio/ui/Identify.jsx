import { useState } from "react";
import { Check, Lightbulb, RotateCcw, ArrowRight } from "lucide-react";
import { TYPES, LEVELS, GROUP_CHOICES } from "../lib/challenges.js";
import { colourOf } from "../data/info.js";

const Fb = ({ r }) => r ? (<div className={"fg-fb " + (r.correct ? "is-ok" : "is-bad")} role="status" aria-live="polite" data-testid="fb" data-correct={r.correct ? "1" : "0"}><b>{r.correct ? "Correct." : "Not yet."}</b> {r.feedback}</div>) : null;
export const Seg2 = ({ value, onChange, options, label, testId }) => (
  <div className="fg-seg" role="radiogroup" aria-label={label} data-testid={testId}>{options.map((o) => <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={"fg-segbtn" + (value === o.id ? " is-on" : "")} data-testid={`${testId}-${o.id}`} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>);
export const TypeLevel = ({ type, level, setType, setLevel }) => (<>
  <Seg2 value={type} onChange={setType} options={TYPES} label="Kind of question" testId="ch-type" />
  <Seg2 value={level} onChange={setLevel} options={LEVELS.filter((l) => !(type === "classify" && l.id === "foundation"))} label="Level" testId="ch-level" /></>);

/** The question panel for Identify Group / Classify / Name Molecule.  Answers stay hidden until Check is pressed. */
export default function QuestionPanel({ q, ix, count, score, type, st, setSt, onCheck, onNext, onReveal, hints, onHint, onSelectAtoms, selAtoms, lastResult }) {
  const [txt, setTxt] = useState(""); void txt;
  const choices = type === "identify" ? GROUP_CHOICES : null; const done = lastResult?.correct;
  return (
    <aside className="fg-qpanel" data-testid="fg-question" aria-label="Question">
      <div className="fg-qhead"><b>Question {ix + 1} of {count}</b><span data-testid="score">{score.right} correct of {score.tried} tried</span></div>
      {type === "identify" && (<>
        <p className="fg-qtext">{q.meta.all ? "Find every functional group in this molecule." : "Tap the atoms that make up the functional group, then choose its name."}{q.meta.versus ? " Look carefully: it may be easy to confuse." : ""}</p>
        <p className="fg-small" data-testid="sel-count">{selAtoms.length ? `${selAtoms.length} atom${selAtoms.length > 1 ? "s" : ""} selected` : "No atoms selected yet."}{selAtoms.length ? <button type="button" className="fg-link" onClick={() => onSelectAtoms([])} data-testid="sel-clear">clear</button> : null}</p>
        <div className="fg-chips" role="radiogroup" aria-label="Functional group">{choices.map((c) => <button key={c} type="button" role="radio" aria-checked={st.pick === c} className={"fg-chip2" + (st.pick === c ? " is-on" : "")} onClick={() => setSt({ ...st, pick: c })} data-testid={`pick-${c.replace(/\s+/g, "-")}`}>{c}</button>)}</div>
        {st.answers.length > 0 && <ul className="fg-answers" data-testid="answers">{st.answers.map((a, i) => <li key={i}><span className="fg-sw" style={{ background: colourOf(a.type) }} aria-hidden="true" />{a.type} ({a.atoms.length} atoms)</li>)}</ul>}
        <div className="fg-qrow">{q.meta.all && <button type="button" className="fg-btn fg-big" onClick={() => onCheck("add")} disabled={!selAtoms.length || !st.pick} data-testid="add-answer">Add this group</button>}
          <button type="button" className="fg-btn fg-big fg-primary" onClick={() => onCheck("check")} data-testid="check"><Check size={18} aria-hidden="true" />Check</button></div></>)}
      {type === "classify" && (<>
        <p className="fg-qtext">Tap the atom you must examine (the carbon bonded to the functional group, or the nitrogen of an amine or amide), then choose primary, secondary or tertiary.</p>
        <p className="fg-small" data-testid="sel-count">{selAtoms.length ? "Atom selected." : "No atom selected yet."}</p>
        <div className="fg-chips" role="radiogroup" aria-label="Classification">{["primary", "secondary", "tertiary"].map((w) => <button key={w} type="button" role="radio" aria-checked={st.word === w} className={"fg-chip2" + (st.word === w ? " is-on" : "")} onClick={() => setSt({ ...st, word: w })} data-testid={`word-${w}`}>{w}</button>)}</div>
        <div className="fg-qrow"><button type="button" className="fg-btn fg-big fg-primary" onClick={() => onCheck("check")} disabled={!selAtoms.length || !st.word} data-testid="check"><Check size={18} aria-hidden="true" />Check</button></div></>)}
      {type === "name" && (<>
        <p className="fg-qtext">Write the systematic (IUPAC) name of this molecule.</p>
        <label className="fg-field"><span className="fg-sr">Your answer</span><input type="text" value={st.text} onChange={(e) => setSt({ ...st, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") onCheck("check"); }} placeholder="e.g. propan-2-ol" data-testid="name-input" autoComplete="off" spellCheck="false" /></label>
        <div className="fg-qrow"><button type="button" className="fg-btn fg-big" onClick={onHint} disabled={hints >= 5} data-testid="hint"><Lightbulb size={18} aria-hidden="true" />Hint</button>
          <button type="button" className="fg-btn fg-big fg-primary" onClick={() => onCheck("check")} data-testid="check"><Check size={18} aria-hidden="true" />Check</button></div></>)}
      {st.hints?.length > 0 && <ol className="fg-hints" data-testid="hints">{st.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>}
      <Fb r={lastResult} />
      <div className="fg-qrow">{lastResult && !done && onReveal && <button type="button" className="fg-btn fg-big" onClick={onReveal} data-testid="reveal"><RotateCcw size={18} aria-hidden="true" />Show the answer</button>}
        <button type="button" className="fg-btn fg-big" onClick={onNext} data-testid="next-q"><ArrowRight size={18} aria-hidden="true" />{lastResult ? "Next question" : "Skip"}</button></div>
    </aside>);
}
export function BuildChallenge({ q, target, result, onCheck, onNext, onReveal, ix, count, score, revealed, canCheck }) {
  return (
    <div className="fg-buildq" data-testid="fg-buildq">
      <div className="fg-qhead"><b>Question {ix + 1} of {count}</b><span data-testid="score">{score.right} correct of {score.tried} tried</span></div>
      <p className="fg-qtext">Build this molecule on the canvas: <b className="fg-target" data-testid="target-name">{target.name}</b></p>
      <div className="fg-qrow"><button type="button" className="fg-btn fg-big fg-primary" onClick={onCheck} disabled={!canCheck} data-testid="check"><Check size={18} aria-hidden="true" />Check my molecule</button>
        {result && !result.correct && <button type="button" className="fg-btn fg-big" onClick={onReveal} data-testid="reveal">Show the answer</button>}
        <button type="button" className="fg-btn fg-big" onClick={onNext} data-testid="next-q"><ArrowRight size={18} aria-hidden="true" />{result ? "Next question" : "Skip"}</button></div>
      <Fb r={result} />{revealed && <p className="fg-small">The correct molecule is shown on the canvas.</p>}
      <span className="fg-sr">{q.smiles ? "" : ""}</span>
    </div>);
}
