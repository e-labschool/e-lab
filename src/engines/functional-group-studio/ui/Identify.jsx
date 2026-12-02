import { Check, Lightbulb, RotateCcw, ArrowRight } from "lucide-react";
import { TYPES, LEVELS } from "../lib/challenges.js";

const Fb = ({ r }) => r ? (<div className={"fg-fb " + (r.correct ? "is-ok" : "is-bad")} role="status" aria-live="polite" data-testid="fb" data-correct={r.correct ? "1" : "0"}><b>{r.correct ? "Correct." : "Not yet."}</b> {r.feedback}</div>) : null;
export const Seg2 = ({ value, onChange, options, label, testId }) => (
  <div className="fg-seg" role="radiogroup" aria-label={label} data-testid={testId}>{options.map((o) => <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={"fg-segbtn" + (value === o.id ? " is-on" : "")} data-testid={`${testId}-${o.id}`} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>);
export const TypeLevel = ({ type, level, setType, setLevel }) => (<>
  <Seg2 value={type} onChange={setType} options={TYPES} label="Kind of question" testId="ch-type" />
  <Seg2 value={level} onChange={setLevel} options={LEVELS.filter((l) => !(type === "classify" && l.id === "foundation"))} label="Level" testId="ch-level" /></>);

/** The question panel: ONE step per question.  Identify Group / Classify: tap one big button, feedback appears at once.  Name Molecule: type the name, Check, optional Show hint.  A big Next button moves on. */
export default function QuestionPanel({ q, ix, count, score, type, level, st, onPick, onWord, setText, onCheckName, onNext, onReveal, hints, onHint, result }) {
  const done = !!result?.correct; const circled = type === "identify" && level === "advanced";
  const words = ["primary", "secondary", "tertiary"]; const ex = q.examine;
  return (
    <aside className="fg-qpanel" data-testid="fg-question" aria-label="Question">
      <div className="fg-qhead"><b>Question {ix + 1} of {count}</b><span data-testid="score">{score.right} correct of {score.tried} tried</span></div>
      {type === "identify" && (<>
        <p className="fg-qtext" data-testid="q-text">{circled ? "Which group is circled?" : "What functional group is this?"}</p>
        <p className="fg-small">The highlighted atoms are the group. Turn the molecule to see it from every side.</p>
        <div className="fg-choices" role="group" aria-label="Functional group">{q.choices.map((c) => { const bad = st.wrong.includes(c); const good = done && c === q.target.type; return <button key={c} type="button" className={"fg-choice" + (good ? " is-ok" : "") + (bad ? " is-bad" : "")} disabled={done || bad} aria-pressed={good || bad} onClick={() => onPick(c)} data-testid={`pick-${c.replace(/\s+/g, "-")}`}>{c}</button>; })}</div></>)}
      {type === "classify" && ex && (<>
        <p className="fg-qtext" data-testid="q-text">Is this {ex.group} primary, secondary or tertiary?</p>
        <p className="fg-small">The {ex.on} to examine is highlighted in blue, the {ex.group} group in purple.</p>
        <div className="fg-choices" role="group" aria-label="Classification">{words.map((w) => { const bad = st.wrongWords.includes(w); const good = done && w === ex.word; return <button key={w} type="button" className={"fg-choice" + (good ? " is-ok" : "") + (bad ? " is-bad" : "")} disabled={done || bad} aria-pressed={good || bad} onClick={() => onWord(w)} data-testid={`word-${w}`}>{w}</button>; })}</div></>)}
      {type === "name" && (<>
        <p className="fg-qtext" data-testid="q-text">Write the systematic (IUPAC) name of this molecule.</p>
        <label className="fg-field"><span className="fg-sr">Your answer</span><input type="text" value={st.text} disabled={done} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onCheckName(); }} placeholder="e.g. propan-2-ol" data-testid="name-input" autoComplete="off" spellCheck="false" /></label>
        <div className="fg-qrow"><button type="button" className="fg-btn fg-big" onClick={onHint} disabled={hints >= 5 || done} data-testid="hint"><Lightbulb size={18} aria-hidden="true" />Show hint</button>
          <button type="button" className="fg-btn fg-big fg-primary" onClick={onCheckName} disabled={done} data-testid="check"><Check size={18} aria-hidden="true" />Check</button></div></>)}
      {st.hints?.length > 0 && <ol className="fg-hints" data-testid="hints">{st.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>}
      <Fb r={result} />
      {type === "name" && result && !done && onReveal && <div className="fg-qrow"><button type="button" className="fg-btn fg-big" onClick={onReveal} data-testid="reveal"><RotateCcw size={18} aria-hidden="true" />Show the answer</button></div>}
      <button type="button" className={"fg-btn fg-nextbtn" + (done ? " fg-primary" : "")} onClick={onNext} data-testid="next-q"><ArrowRight size={22} aria-hidden="true" />{done ? "Next" : "Skip"}</button>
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
