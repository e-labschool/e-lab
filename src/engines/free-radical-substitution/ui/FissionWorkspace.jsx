import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Link2, RotateCcw, Scissors, SlidersHorizontal, ZoomIn } from "lucide-react";
import FrsStage from "../scene/FrsStage.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import MechDrawer from "./MechDrawer.jsx";
import { useScene } from "./hooks.js";
import { Btn } from "./parts.jsx";
import { buildFission } from "../lib/presets.js";
import { fissionLesson, seek } from "../lib/lesson.js";
import { FISSION_TEXT, COMPARE_TABLE, MISCONCEPTION_CARDS, MODEL_NOTE, MODEL_SHORT } from "../data/text.js";

// BOND FISSION tab.  EXPLORE: one bond with its TWO electrons drawn at the midpoint in two colours; Break the bond (and Rejoin) or drag an atom away.  Homolytic: the two
// electrons separate, one to each atom.  Heterolytic: both go to the same atom and charges appear.  Compare shows both at once.  LEARN: homolytic then heterolytic, Next / Back.
const EXPLORE_HINT = { homolytic: ["The bond is a shared pair: two electrons, one orange and one blue. Press Break the bond, or drag an atom away.", "Each atom keeps one of the two electrons: two neutral radicals.", "Homolytic fission: one electron went to each atom."], heterolytic: ["The bond is a shared pair: two electrons. Press Break the bond, or drag an atom away.", "Both electrons are moving to the same atom.", "Heterolytic fission: both electrons are on one atom, so it is a negative ion and the other atom is a positive ion."], compare: ["Two bonds, two electrons each. Press Break the bond to split both, or drag an atom.", "Left: one electron to each atom. Right: both electrons to the same atom.", "Compare the two ends: radicals on the left, ions on the right."] };

export default function FissionWorkspace({ scene, view, apiRef, reduced, fmode, molecule, present, mode, mech, onMech, fine, onFine }) {
  useScene(scene); const learn = mode === "learn"; const [link, setLink] = useState(true); const [, bump] = useState(0); const cancel = useRef(() => {});
  const items = fmode === "compare" ? [{ key: molecule.homolytic, mode: "homolytic" }, { key: molecule.second, mode: "heterolytic" }] : [{ key: molecule[fmode], mode: fmode }];
  const sig = JSON.stringify(items); const built = useRef("");
  view.current.mode = "move"; view.current.depth = false; view.current.reduced = reduced; view.current.guide = false; view.current.uv = false; view.current.locked = learn;
  // ---- Learn player --------------------------------------------------------------------------------------------------------------------------------
  const steps = useMemo(() => fissionLesson({ homolytic: molecule.homolytic, heterolytic: molecule.second }), [molecule.homolytic, molecule.second]);
  const stepsRef = useRef(steps); stepsRef.current = steps; const cur = useRef(-1); const want = useRef(-1); const queued = useRef(null); const busy = useRef(false); const [ix, setIx] = useState(-1); const [running, setRunning] = useState(false);
  const go = useCallback(async (target) => {
    const n = stepsRef.current.length; want.current = Math.max(0, Math.min(n - 1, target)); if (busy.current) { queued.current = want.current; scene.tween.fast = true; return; }
    busy.current = true; setRunning(true); let t = want.current;
    try { for (;;) { const r = await seek(scene, stepsRef.current, cur.current, t, { animate: !reduced }); cur.current = r; setIx(r); if (queued.current == null) break; t = queued.current; queued.current = null; } } finally { scene.tween.fast = false; busy.current = false; setRunning(false); }
  }, [scene, reduced]);
  const key = `${learn}|${learn ? `${molecule.homolytic}|${molecule.second}` : sig}`;
  useEffect(() => {
    scene.cancelAnim(); cancel.current();
    if (learn) { cur.current = -1; want.current = -1; queued.current = null; scene.tween.fast = false; built.current = ""; go(0); }
    else { scene.mechFrame = null; setIx(-1); cur.current = -1; built.current = sig; buildFission(scene, items); }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // ---- Explore: break / rejoin ----------------------------------------------------------------------------------------------------------------------
  const xs = scene.cxs.map((e) => e.xi); const broken = scene.cxs.length > 0 && scene.cxs.every((e) => e.xi >= 0.999); const started = xs.some((x) => x > 0.001);
  const setAll = (v) => { scene.cxs.forEach((_, i) => scene.setXi(i, v)); }; const setOne = (i, v) => { if (link && scene.cxs.length > 1) setAll(v); else scene.setXi(i, v); };
  const play = (to) => { cancel.current(); scene.cancelAnim(); const from = xs[0] ?? 0; const froms = xs.slice(); scene.tween.run(reduced ? 0 : 1900, (k) => scene.cxs.forEach((_, i) => scene.setXi(i, froms[i] + (to - froms[i]) * k)), { instant: false }); void from; };
  const text = fmode === "compare" ? null : FISSION_TEXT[fmode]; const prods = scene.species().map((s) => s.display).join("  ·  ");
  const phase = !started ? 0 : broken ? 2 : 1; const hintE = EXPLORE_HINT[fmode][phase];
  const lessonText = learn ? steps[Math.max(0, ix)]?.caption : null; const hint = learn ? lessonText : hintE; const n = steps.length;
  const lessonMode = learn ? steps[Math.max(0, ix)]?.stage : fmode; const title = learn ? (lessonMode === "heterolytic" ? FISSION_TEXT.heterolytic.title : FISSION_TEXT.homolytic.title) : text ? text.title : "Homolytic and heterolytic fission";
  const example = learn ? (lessonMode === "heterolytic" ? FISSION_TEXT.heterolytic.example : FISSION_TEXT.homolytic.example) : text ? text.example : "Cl₂ → 2Cl•   ·   HCl → H⁺ + Cl⁻";
  return (
    <div className={"fr-ws fr-fission" + (learn ? " is-learn" : "") + (mech ? " has-drawer" : "")} data-testid="fr-fission" data-fmode={fmode} data-mode={mode} data-step={learn ? ix : ""} data-broken={broken ? "1" : "0"}>
      <div className="fr-stagewrap">
        <div className="fr-stagebar"><div className="fr-chip" data-testid="fr-stage-label"><b>{title}</b> <span>{example}</span></div></div>
        <FrsStage scene={scene} view={view} apiRef={apiRef} testId="fr-stage" reduced={reduced} fit={{ radius: 1.35, halfW: !learn && fmode === "compare" ? 7.6 : 3.1 }}>
          <div className="fr-elegend" data-testid="fr-elegend" aria-label="The two bonding electrons are drawn in two colours"><span className="fr-edot e0" /><span className="fr-edot e1" /> the two bonding electrons</div>
          <ArrowLayer scene={scene} apiRef={apiRef} show={!!view.current.arrows} />
          <button type="button" className="fr-viewreset" onClick={() => apiRef.current?.resetView()} aria-label="Reset the camera view" data-testid="cam-reset"><ZoomIn size={16} aria-hidden="true" /> Reset view</button>
          {!learn && !present && fine && (
            <div className="fr-ctl fr-fine-open" data-testid="fr-controls">
              {scene.cxs.map((e, i) => (
                <label className="fr-slider" key={e.cx.atoms.join()}><span className="fr-sr">Bond breaking progress {i + 1}</span>
                  <input type="range" min={0} max={1} step={0.005} value={xs[i]} data-testid={`fr-xi-${i}`} aria-label={fmode === "compare" ? `Bond breaking, ${i === 0 ? "homolytic" : "heterolytic"} example` : "Bond breaking progress"} onChange={(ev) => { cancel.current(); scene.cancelAnim(); setOne(i, Number(ev.target.value)); }} /></label>))}
              {fmode === "compare" && <Btn icon={Link2} on={link} onClick={() => setLink(!link)} label="Link: one slider moves both examples" testId="fr-link" className="fr-big">Link</Btn>}
              <Btn icon={RotateCcw} onClick={() => { cancel.current(); scene.cancelAnim(); built.current = sig; buildFission(scene, items); bump((k) => k + 1); }} label="Reset the bond" testId="fr-reset" className="fr-big fr-reset">Reset</Btn>
            </div>)}
        </FrsStage>
      {!learn && !present && (
        <div className="fr-learnbar fr-breakbar" role="group" aria-label="Break the bond">
          <Btn icon={Scissors} on={broken} onClick={() => play(broken ? 0 : 1)} disabled={scene.cxs.length === 0} label={broken ? "Rejoin the bond" : "Break the bond"} testId="fr-break" className="fr-big fr-next">{broken ? "Rejoin the bond" : "Break the bond"}</Btn>
          <Btn icon={SlidersHorizontal} on={fine} onClick={onFine} label="Fine control: break the bond a little at a time" testId="fine-toggle" className="fr-mini">Fine control</Btn>
        </div>)}
      {learn && (
        <div className="fr-learnbar" role="group" aria-label="Learn: step through bond fission" data-testid="fr-learnbar">
          <Btn icon={ChevronLeft} onClick={() => go(want.current - 1)} disabled={want.current <= 0} label="Back: the previous step" testId="learn-back" className="fr-big">Back</Btn>
          <span className="fr-learncount" data-testid="learn-count" aria-live="polite">Step {Math.max(1, ix + 1)} of {n}{running ? " …" : ""}</span>
          <Btn icon={ChevronRight} onClick={() => go(want.current + 1)} disabled={want.current >= n - 1} label="Next: play the next step" testId="learn-next" className="fr-big fr-next">Next</Btn>
        </div>)}
      </div>
      {mech && <MechDrawer scene={scene} kind="fission" opts={{ homolytic: molecule.homolytic, heterolytic: molecule.second }} fmode={learn ? lessonMode : fmode} onClose={onMech} follow />}
      <div className="fr-info" data-testid="fr-info">
        <p className="fr-hintline" role="status" aria-live="polite" data-testid="fr-hint">{learn && <b className="fr-learnstep">Step {Math.max(1, ix + 1)}.</b>} {hint}</p>
        {!present && (<>
          {text && !learn ? <p className="fr-explain" data-testid="fr-explain">{text.text}</p> : !learn && (
            <details className="fr-more"><summary>Homolytic and heterolytic side by side: the comparison table</summary><table className="fr-cmptable" data-testid="fr-cmptable"><thead><tr><th /><th>Homolytic</th><th>Heterolytic</th></tr></thead><tbody>{COMPARE_TABLE.map((r) => (<tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>))}</tbody></table></details>)}
          {learn && <p className="fr-explain" data-testid="fr-explain">{(lessonMode === "heterolytic" ? FISSION_TEXT.heterolytic : FISSION_TEXT.homolytic).text}</p>}
          <span data-testid="fr-species"><i>Species now</i> {prods}</span>
          <details className="fr-more"><summary>More about bond fission and this model</summary><p className="fr-fine">{FISSION_TEXT.note}</p><p className="fr-fine">{MODEL_NOTE}</p></details>
          <span className="fr-fine" data-testid="fr-model-note">{MODEL_SHORT}</span>
          <details className="fr-misc"><summary>Common misconceptions</summary><ul>{MISCONCEPTION_CARDS.map((m) => <li key={m[0]}><b>{m[0]}.</b> {m[1]}</li>)}</ul></details>
        </>)}
      </div>
    </div>);
}
