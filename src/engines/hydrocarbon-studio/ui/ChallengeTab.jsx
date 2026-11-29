import { useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Lightbulb, Eye } from "lucide-react";
import BuilderWorkbench from "./BuilderWorkbench.jsx";
import ModelStage from "./ModelStage.jsx";
import RepCards, { RepChecks } from "./RepCards.jsx";
import { useOverlay, NO_LAYERS } from "./useGuide.js";
import { LEVELS, challengeItems } from "../data/challengeBank.js";
import { libraryGraph } from "../data/hydrocarbonLibrary.js";
import { analyse } from "../lib/analysis.js";
import { generateCoords } from "../lib/geometryEngine.js";
import { newWorkspace } from "../lib/builderOps.js";
import { buildHints, checkConstruction, checkName, nameHints } from "../lib/challengeValidator.js";
import { ROOT_OPTIONS, checkGuidedStep, guidedSteps } from "../lib/guidedNaming.js";
import { FormulaText } from "../components/FormulaText.jsx";
import SkeletalFormula from "../components/SkeletalFormula.jsx";

export const freshChallenge = () => ({ level: 1, index: 0, direction: "name", style: "independent", answer: "", hints: 0, tries: 0, feedback: null, reveal: NO_LAYERS, guided: { step: 0, vals: {}, done: [] }, shownAnswer: false, solved: {}, gaveUp: {}, hintsUsed: 0, tried: 0 });
const keyOf = (c, item) => `${c.direction}:${c.level}:${item.id}`;
const TRANSIENT = { answer: "", hints: 0, tries: 0, feedback: null, reveal: NO_LAYERS, guided: { step: 0, vals: {}, done: [] }, shownAnswer: false };

/** Naming Challenge.  Structure -> Name (guided or independent) and Name -> Structure (build it; checked by canonical identity). */
export default function ChallengeTab({ ch, setCh, buildStudio, display, setDisplay, reps, setReps, reducedMotion, viewerApi }) {
  const items = useMemo(() => challengeItems(ch.level), [ch.level]); const item = items[Math.min(ch.index, items.length - 1)];
  const target = useMemo(() => { const graph = libraryGraph(item.id); return { graph, coords: generateCoords(graph), a: analyse(graph) }; }, [item.id]);
  const patch = (o) => setCh((c) => ({ ...c, ...o }));
  const key = keyOf(ch, item); const solved = !!ch.solved[key];
  const levelSolved = items.filter((it) => ch.solved[`${ch.direction}:${ch.level}:${it.id}`]).length;
  const total = Object.values(ch.solved).filter(Boolean).length;
  const [selection, setSelection] = useState({ atom: null, bond: null }); const own = useRef(null); const apiRef = viewerApi ?? own;
  const overlay = useOverlay(target.graph, target.a.naming, { show: ch.reveal, flip: false });
  const resetBuild = () => buildStudio.replace(newWorkspace(buildStudio.ws.mode), "");
  const go = (o) => { patch({ ...TRANSIENT, ...o }); setSelection({ atom: null, bond: null }); if ((o.direction ?? ch.direction) === "build") resetBuild(); };
  const next = () => go({ index: (ch.index + 1) % items.length });
  const prev = () => go({ index: (ch.index - 1 + items.length) % items.length });
  const hintsList = ch.direction === "name" ? nameHints(target.graph) : buildHints(target.graph);
  const showHint = () => {
    const n = Math.min(hintsList.length, ch.hints + 1); const h = hintsList[n - 1];
    patch({ hints: n, hintsUsed: ch.hintsUsed + (n > ch.hints ? 1 : 0), reveal: h?.reveal?.parent ? { ...ch.reveal, parent: true, numbering: !!h.reveal.numbering || ch.reveal.numbering } : ch.reveal });
  };

  const checkIndependent = () => {
    const r = checkName(ch.answer, target.graph);
    patch({ feedback: { ok: r.correct, text: r.feedback }, tries: ch.tries + 1, tried: ch.tried + 1, ...(r.correct ? { solved: { ...ch.solved, [key]: true } } : {}) });
  };
  const checkBuild = () => {
    const r = checkConstruction(buildStudio.ws.graph, target.graph, item.name);
    patch({ feedback: { ok: r.correct, text: r.feedback }, tries: ch.tries + 1, tried: ch.tried + 1, ...(r.correct ? { solved: { ...ch.solved, [key]: true } } : {}) });
  };
  const hintBtn = <button type="button" className="hc-btn" onClick={showHint} disabled={ch.hints >= hintsList.length || solved} data-testid="ch-hint"><Lightbulb size={14} aria-hidden="true" /> {ch.hints ? `Next hint (${ch.hints}/${hintsList.length})` : "Hint"}</button>;
  const canReveal = (ch.tries >= 3 || ch.shownAnswer) && !solved;
  const revealBtn = canReveal && <button type="button" className="hc-btn" onClick={() => patch({ shownAnswer: !ch.shownAnswer })} aria-pressed={!!ch.shownAnswer} data-testid="ch-reveal"><Eye size={14} aria-hidden="true" /> {ch.shownAnswer ? "Hide the answer" : "Show the answer (no credit)"}</button>;
  const hints = ch.hints > 0 && <ol className="hc-hints" data-testid="ch-hints">{hintsList.slice(0, ch.hints).map((h) => <li key={h.level}><b>Hint {h.level}.</b> {h.text}</li>)}</ol>;
  const fb = ch.feedback && <p className={"hc-feedback " + (ch.feedback.ok ? "is-ok" : "is-no")} role="status" data-testid="ch-feedback" data-ok={ch.feedback.ok ? "1" : "0"}>{ch.feedback.text}</p>;
  const answerCard = ch.shownAnswer && <p className="hc-answer" data-testid="ch-answer">The answer is <b>{item.name}</b>. Study how its parts follow from the structure, then try the next question.</p>;
  const nextBtn = (solved || ch.shownAnswer) && <button type="button" className="hc-btn hc-btn-primary" onClick={next} data-testid="ch-next">Next question <ChevronRight size={14} aria-hidden="true" /></button>;

  const header = (
    <div className="hc-chhead" data-testid="ch-head">
      <div className="hc-seg" role="radiogroup" aria-label="Challenge direction">
        <button type="button" role="radio" aria-checked={ch.direction === "name"} className={"hc-segbtn" + (ch.direction === "name" ? " is-on" : "")} onClick={() => ch.direction !== "name" && go({ direction: "name", index: 0 })} data-testid="ch-dir-name">Structure to name</button>
        <button type="button" role="radio" aria-checked={ch.direction === "build"} className={"hc-segbtn" + (ch.direction === "build" ? " is-on" : "")} onClick={() => ch.direction !== "build" && go({ direction: "build", index: 0 })} data-testid="ch-dir-build">Name to structure</button>
      </div>
      <div className="hc-seg" role="radiogroup" aria-label="Level">
        {LEVELS.map((l) => <button key={l.id} type="button" role="radio" aria-checked={ch.level === l.id} className={"hc-segbtn" + (ch.level === l.id ? " is-on" : "")} onClick={() => ch.level !== l.id && go({ level: l.id, index: 0 })} title={l.title} data-testid={`ch-level-${l.id}`}>{l.label}</button>)}
      </div>
      {ch.direction === "name" && (
        <div className="hc-seg" role="radiogroup" aria-label="Support">
          <button type="button" role="radio" aria-checked={ch.style === "guided"} className={"hc-segbtn" + (ch.style === "guided" ? " is-on" : "")} onClick={() => ch.style !== "guided" && go({ style: "guided" })} data-testid="ch-style-guided">Guided</button>
          <button type="button" role="radio" aria-checked={ch.style === "independent"} className={"hc-segbtn" + (ch.style === "independent" ? " is-on" : "")} onClick={() => ch.style !== "independent" && go({ style: "independent" })} data-testid="ch-style-independent">Independent</button>
        </div>
      )}
      <div className="hc-progress" data-testid="ch-progress" aria-live="polite"><span>{LEVELS.find((l) => l.id === ch.level).title}</span> <b>Question {Math.min(ch.index + 1, items.length)} of {items.length}</b> <span>{levelSolved} solved here · {total} in total</span></div>
    </div>
  );

  if (ch.direction === "build") {
    const sa = analyse(buildStudio.ws.graph);
    return (
      <div className="hc-tab hc-tab-challenge hc-ch-build" data-testid="tab-challenge" data-direction="build">
        {header}
        <div className="hc-chbody">
          <BuilderWorkbench studio={buildStudio} display={display} setDisplay={setDisplay} overlay={null} allowLibrary={false} reducedMotion={reducedMotion} viewerApi={viewerApi} testId="ch-workbench" />
          <aside className="hc-chside" aria-label="Challenge">
            <section className="hc-card hc-prompt"><h3>Build this molecule</h3><p className="hc-targetname" data-testid="ch-target">{item.name}</p><p className="hc-sub">Use the builder to construct it, then press Check Answer. Hydrogens are filled in automatically in Smart mode.</p></section>
            <section className="hc-card"><h4>Your structure</h4>
              {buildStudio.ws.graph.atoms.length ? <p data-testid="ch-yourformula"><FormulaText counts={sa.counts} /> · {sa.validation.complete ? "complete" : "not complete yet"}</p> : <p className="hc-muted">Nothing built yet.</p>}</section>
            <div className="hc-btnrow">
              <button type="button" className="hc-btn hc-btn-primary" onClick={checkBuild} disabled={solved} data-testid="ch-check"><Check size={14} aria-hidden="true" /> Check Answer</button>
              {hintBtn}
            </div>
            {fb}{hints}
            {ch.hints >= 4 && !solved && <div className="hc-card" data-testid="ch-skeletal-hint"><h4>Target (skeletal formula)</h4><SkeletalFormula graph={target.graph} naming={target.a.naming} /></div>}
            {revealBtn}{answerCard}{nextBtn}
            <div className="hc-btnrow"><button type="button" className="hc-btn" onClick={prev} data-testid="ch-prev">Previous</button><button type="button" className="hc-btn" onClick={next} data-testid="ch-skip">Skip</button></div>
          </aside>
        </div>
      </div>
    );
  }

  const steps = guidedSteps(target.a.naming); const gi = Math.min(ch.guided.step, Math.max(0, steps.length - 1)); const gs = steps[gi];
  const setVal = (v) => patch({ guided: { ...ch.guided, vals: { ...ch.guided.vals, [gs.id]: v } } });
  const gv = gs ? ch.guided.vals[gs.id] : undefined;
  const checkGuided = () => {
    const r = gs.id === "name" ? checkName(gv ?? "", target.graph) : checkGuidedStep(gs.id, gv, target.a.naming, target.graph);
    const reveal = r.reveal ? { ...ch.reveal, ...Object.fromEntries(Object.entries(r.reveal).filter(([, v]) => v)) } : ch.reveal;
    if (r.correct) {
      const last = gi >= steps.length - 1;
      patch({ feedback: { ok: true, text: r.feedback }, reveal, tries: 0, tried: ch.tried + 1, guided: { ...ch.guided, done: [...ch.guided.done, gs.id], step: last ? gi : gi + 1 }, ...(last ? { solved: { ...ch.solved, [key]: true }, reveal: { parent: true, subs: true, multi: true, numbering: true } } : {}) });
    } else patch({ feedback: { ok: false, text: r.feedback }, tries: ch.tries + 1, tried: ch.tried + 1 });
  };
  return (
    <div className="hc-tab hc-tab-challenge" data-testid="tab-challenge" data-direction="name" data-style={ch.style}>
      {header}
      <div className={"hc-chbody" + (reps.model ? "" : " hc-nomodel")}>
        {reps.model && <div className="hc-stagecol">
          <ModelStage graph={target.graph} coords={target.coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection} onAtom={(id) => setSelection({ atom: id, bond: null })} onBond={(id) => setSelection({ atom: null, bond: id })} onEmpty={() => setSelection({ atom: null, bond: null })} fitKey={item.id} apiRef={apiRef} reducedMotion={reducedMotion} testId="ch-stage" />
        </div>}
        <aside className="hc-chside" aria-label="Challenge">
          <section className="hc-card hc-prompt"><h3>Name this molecule</h3><p className="hc-sub">Give the systematic IUPAC name. Rotate the model or switch the formula below.</p></section>
          <RepChecks reps={reps} setReps={setReps} compact />
          <RepCards a={target.a} graph={target.graph} reps={reps} hl={{ ...selection, overlay }} onAtom={(id) => setSelection({ atom: id, bond: null })} onBond={(id) => setSelection({ atom: null, bond: id })} />
          {ch.style === "independent" ? (
            <section className="hc-card hc-answerbox">
              <label htmlFor="ch-answer" className="hc-lbl">Your answer</label>
              <input id="ch-answer" className="hc-input" type="text" autoComplete="off" spellCheck={false} value={ch.answer} placeholder="e.g. 2-methylbutane" disabled={solved} onChange={(e) => patch({ answer: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !solved) checkIndependent(); }} data-testid="ch-answer-input" />
              <div className="hc-btnrow"><button type="button" className="hc-btn hc-btn-primary" onClick={checkIndependent} disabled={solved} data-testid="ch-check"><Check size={14} aria-hidden="true" /> Check Answer</button>{hintBtn}</div>
            </section>
          ) : (
            <section className="hc-card hc-guided" data-testid="guided" data-step={gs?.id}>
              <ol className="hc-dots" aria-label="Guided steps">{steps.map((s, k) => <li key={s.id}><span className={"hc-dot" + (k === gi ? " is-on" : ch.guided.done.includes(s.id) ? " is-done" : "")} aria-current={k === gi ? "step" : undefined}>{k + 1}</span></li>)}</ol>
              {gs && <><h4 data-testid="guided-title">{gs.title}</h4><p data-testid="guided-prompt">{gs.prompt}</p>
                {!solved && <GuidedInput step={gs.id} value={gv} setValue={setVal} onEnter={checkGuided} />}
                <div className="hc-btnrow"><button type="button" className="hc-btn hc-btn-primary" onClick={checkGuided} disabled={solved} data-testid="ch-check"><Check size={14} aria-hidden="true" /> Check step</button>{hintBtn}</div></>}
            </section>
          )}
          {fb}{hints}{revealBtn}{answerCard}{nextBtn}
          {solved && ch.style === "independent" && <p className="hc-final" data-testid="ch-solved-name">{item.name}</p>}
          <div className="hc-btnrow"><button type="button" className="hc-btn" onClick={prev} data-testid="ch-prev">Previous</button><button type="button" className="hc-btn" onClick={next} data-testid="ch-skip">Skip</button></div>
        </aside>
      </div>
    </div>
  );
}

function GuidedInput({ step, value, setValue, onEnter }) {
  const key = (e) => { if (e.key === "Enter") onEnter(); };
  if (step === "parent") {
    const v = value ?? { type: "", n: "" };
    return (
      <div className="hc-gin">
        <div className="hc-seg" role="radiogroup" aria-label="Parent type">{[["chain", "Chain"], ["ring", "Ring (cyclo-)"], ["benzene", "Benzene ring"]].map(([id, l]) => <button key={id} type="button" role="radio" aria-checked={v.type === id} className={"hc-segbtn" + (v.type === id ? " is-on" : "")} onClick={() => setValue({ ...v, type: id })} data-testid={`g-type-${id}`}>{l}</button>)}</div>
        {v.type !== "benzene" && <label className="hc-lbl">Carbon atoms in the parent
          <select className="hc-select" value={v.n} onChange={(e) => setValue({ ...v, n: e.target.value })} data-testid="g-n"><option value="">Choose...</option>{ROOT_OPTIONS.map((r) => <option key={r.n} value={r.n}>{r.n} ({r.root}-)</option>)}</select></label>}
      </div>
    );
  }
  if (step === "count") return <label className="hc-lbl">Number of substituents<input className="hc-input hc-input-sm" type="number" min="0" max="9" value={value ?? ""} onChange={(e) => setValue(e.target.value)} onKeyDown={key} data-testid="g-count" /></label>;
  if (step === "locants") return <label className="hc-lbl">Locants<input className="hc-input" type="text" autoComplete="off" value={value ?? ""} placeholder="e.g. 2,3" onChange={(e) => setValue(e.target.value)} onKeyDown={key} data-testid="g-locants" /></label>;
  if (step === "multi") {
    const v = value ?? { type: "", locant: "" };
    return (
      <div className="hc-gin">
        <div className="hc-seg" role="radiogroup" aria-label="Multiple bond">{[["none", "None"], ["double", "Double"], ["triple", "Triple"]].map(([id, l]) => <button key={id} type="button" role="radio" aria-checked={v.type === id} className={"hc-segbtn" + (v.type === id ? " is-on" : "")} onClick={() => setValue({ ...v, type: id })} data-testid={`g-multi-${id}`}>{l}</button>)}</div>
        {(v.type === "double" || v.type === "triple") && <label className="hc-lbl">Starts at carbon<input className="hc-input hc-input-sm" type="number" min="1" max="9" value={v.locant} onChange={(e) => setValue({ ...v, locant: e.target.value })} onKeyDown={key} data-testid="g-multi-locant" /></label>}
      </div>
    );
  }
  return <label className="hc-lbl">IUPAC name<input className="hc-input" type="text" autoComplete="off" spellCheck={false} value={value ?? ""} onChange={(e) => setValue(e.target.value)} onKeyDown={key} data-testid="g-name" /></label>;
}
