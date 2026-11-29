import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Link2, RotateCcw, Redo2, SlidersHorizontal, Sun, Undo2, ZoomIn } from "lucide-react";
import FrsStage from "../scene/FrsStage.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import EnergyProfile from "./EnergyProfile.jsx";
import MechDrawer from "./MechDrawer.jsx";
import Tray from "./Tray.jsx";
import { useScene } from "./hooks.js";
import { Btn } from "./parts.jsx";
import { STAGES } from "../lib/presets.js";
import { frsLesson, seek } from "../lib/lesson.js";
import { STAGE_TEXT, MODEL_NOTE, MODEL_SHORT } from "../data/text.js";
import { KIND_LABEL } from "../lib/scene.js";

// ONE workspace = one Scene (the authoritative state) + the 3D stage.  Two ways to use it (the header switch):
//   EXPLORE  a tray of species on the left: drag a tile in, bring compatible species together and the reaction coordinate plays through; or drag the reacting atom yourself.
//   LEARN    a fixed Next / Back sequence that plays the SAME engine transitions with one caption per step.  The 3D view can still be rotated and zoomed.
const tween = (ms, fn, done, reduced) => { if (reduced || ms <= 0) { fn(1); done?.(); return () => {}; } let raf = 0; let t0 = null; const step = (t) => { if (t0 == null) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(k * k * (3 - 2 * k)); if (k < 1) raf = requestAnimationFrame(step); else done?.(); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); };

export default function Workspace({ scene, view, apiRef, reduced, stage, X, opts, substrateLabel, mode, onStage, setStageOnly, onRebuild, present, energy, onEnergy, mech, onMech, fine, onFine, trayOpen, onTray, panels, children }) {
  useScene(scene); const [msg, setMsg] = useState(null); const cancel = useRef(() => {}); const learn = mode === "learn";
  view.current.mode = "move"; view.current.depth = false; view.current.reduced = reduced; view.current.uv = stage === "initiation"; view.current.locked = learn; view.current.guide = learn ? false : view.current.guide;
  useEffect(() => () => cancel.current(), []);
  // ---- Learn player -----------------------------------------------------------------------------------------------------------------------------
  const steps = useMemo(() => frsLesson(opts), [opts.smiles, opts.X, opts.envKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = useRef(-1); const want = useRef(-1); const queued = useRef(null); const busy = useRef(false); const [ix, setIx] = useState(-1); const [running, setRunning] = useState(false);
  const stepsRef = useRef(steps); stepsRef.current = steps;
  const go = useCallback(async (target) => {
    const n = stepsRef.current.length; want.current = Math.max(0, Math.min(n - 1, target));
    if (busy.current) { queued.current = want.current; scene.tween.fast = true; return; }
    busy.current = true; setRunning(true); let t = want.current;
    try { for (;;) { const r = await seek(scene, stepsRef.current, cur.current, t, { animate: !reduced }); cur.current = r; setIx(r); setStageOnly(stepsRef.current[r].stage); if (queued.current == null) break; t = queued.current; queued.current = null; } }
    catch (err) { setMsg(String(err?.message ?? err)); }
    finally { scene.tween.fast = false; busy.current = false; setRunning(false); }
  }, [scene, reduced, setStageOnly]);
  const lessonSig = `${learn}|${opts.smiles}|${opts.X}|${opts.envKey}`;
  useEffect(() => {
    scene.uvAuto = !learn; scene.cancelAnim();
    if (learn) { cur.current = -1; want.current = -1; queued.current = null; scene.tween.fast = false; go(0); }
    else { scene.mechFrame = null; setIx(-1); cur.current = -1; scene.notify(); }
  }, [lessonSig]); // eslint-disable-line react-hooks/exhaustive-deps
  // the tray steps aside while the Mechanism drawer is open (the 3D view needs the room) and comes back, exactly as it was, when the drawer closes
  const autoTray = useRef(false);
  useEffect(() => { if (learn) return; if (mech) { if (trayOpen) { autoTray.current = true; onTray(); } } else if (autoTray.current) { autoTray.current = false; if (!trayOpen) onTray(); } }, [mech, learn]); // eslint-disable-line react-hooks/exhaustive-deps
  const jumpStage = (id) => { setMsg(null); if (learn) { const k = steps.findIndex((s) => s.stage === id); if (k >= 0) go(k); } else onStage(id); };
  // ---- Explore: the old slider route (collapsed under "Fine control") ------------------------------------------------------------------------------
  const f = scene.frame; const cx0 = f.cxs[0]; const entry = scene.cxs[0]; const kind = cx0?.kind ?? null; const cnt = scene.counters();
  const info = STAGE_TEXT[stage] ?? STAGE_TEXT.initiation; const stageIx = STAGES.findIndex((s) => s.id === stage);
  const run = (to, ms = 900) => { if (!entry) return; cancel.current(); scene.cancelAnim(); const from = entry.xi; if (entry.needsPhoton) { scene.setXi(0, 0.001); return; } cancel.current = tween(ms, (k) => { scene.setXi(0, from + (to - from) * k); }, () => { if (to >= 0.999) scene.endDrag(); }, reduced); };
  const bring = () => { const [a, b] = scene.selection; if (!a || !b) { setMsg("Tap two atoms first: the radical atom (or the atom that reacts) and the atom it reacts with."); return; } const plan = scene.planBring(a, b); if (plan.reason) { setMsg(plan.reason); return; } setMsg(null); cancel.current(); scene.cancelAnim(); cancel.current = tween(800, (k) => scene.applyPlan(plan, k), () => scene.notify(), reduced); };
  const clear = () => { cancel.current(); scene.cancelAnim(); const st = scene.stage; scene.reset(); scene.stage = st; scene.notify(); setMsg(null); };
  const keyExtra = useCallback((e) => { if (learn) return false; if (e.key === "[" || e.key === "]") { e.preventDefault(); scene.nudgeXi(0, e.key === "]" ? 0.02 : -0.02); return true; } return false; }, [scene, learn]);
  const uvTarget = scene.uvTargets().length > 0 || scene.cxs.some((e) => e.cx.kind === "fission");
  const caption = learn ? steps[Math.max(0, ix)]?.caption ?? "" : null;
  const hint = learn ? caption : msg ?? scene.hint?.text ?? (entry && !(stage === "initiation" && scene.uv.on) ? "Drag the atom to carry the step forward; let go at the end to complete it. Drag back to undo." : stage === "initiation" ? (scene.uv.on ? "UV on: the halogen molecule under the lamp absorbs a photon (conceptual) and its bond splits, one electron to each atom." : scene.events.some((e) => e.kind === "fission") ? "Two halogen radicals (X•) have formed. Switch the UV off, or go on to Propagation 1." : "Switch the UV on: a photon is absorbed and the halogen bond splits. Drag tiles from the tray to add more molecules.") : "Drag a tile into the 3D space. Put a radical next to a molecule it reacts with and the step plays. Drag empty space to rotate; scroll or pinch to zoom.");
  const last = scene.events.at(-1); const n = steps.length;
  return (
    <div className={"fr-ws" + (learn ? " is-learn" : " has-tray") + (trayOpen || learn ? "" : " tray-closed") + (mech ? " has-drawer" : "")} data-testid="fr-workspace" data-mode={mode} data-stage={stage} data-xi={entry ? entry.xi.toFixed(3) : ""} data-engaged={entry ? "1" : "0"} data-kind={kind ?? ""} data-step={learn ? ix : ""}>
      {!learn && <Tray scene={scene} api={apiRef} stage={stage} opts={opts} open={trayOpen} onToggle={() => { autoTray.current = false; onTray(); }} onClear={clear} onReset={() => { cancel.current(); onRebuild(); setMsg(null); }} />}
      <div className="fr-stagewrap">
        <div className="fr-stagebar" role="group" aria-label="Stages">
          <ol className="fr-stepchips">{STAGES.map((s, i) => (<li key={s.id}><button type="button" className={"fr-stepchip" + (s.id === stage ? " is-on" : "")} aria-current={s.id === stage ? "step" : undefined} data-testid={`fr-stage-${s.id}`} onClick={() => jumpStage(s.id)}><span>{i + 1}</span> {s.label}</button></li>))}</ol>
          <div className="fr-chip" data-testid="fr-stage-label" aria-live="polite"><b>{info.title}</b> <span>{info.step}</span>{cx0?.ts && <span className="fr-dagger" title="Transition state: not an intermediate">‡ transition state</span>}{cx0 && !cx0.ts && <span className="fr-live">{KIND_LABEL[kind]}: {cx0.stage}</span>}</div>
        </div>
        <FrsStage scene={scene} view={view} apiRef={apiRef} testId="fr-stage" reduced={reduced} keyExtra={keyExtra} fit={{ radius: 2.9, halfW: 6.4 }}>
          <ArrowLayer scene={scene} apiRef={apiRef} show={!!view.current.arrows} />
          {!learn && stage === "initiation" && (<Btn icon={Sun} on={scene.uv.on} onClick={() => { setMsg(null); scene.setUv(!scene.uv.on); }} disabled={!scene.uv.on && !uvTarget} label="Ultraviolet light on or off" testId="fr-uv" className="fr-uvbtn">{scene.uv.on ? "UV on" : "UV off"}</Btn>)}
          {energy && !present && <EnergyProfile kind={kind ?? (stage === "prop1" ? "hat" : stage === "prop2" ? "transfer" : stage === "termination" ? "recombine" : "fission")} X={X} xi={entry ? entry.xi : 0} onClose={() => onEnergy(false)} />}
          {panels}
          <button type="button" className="fr-viewreset" onClick={() => apiRef.current?.resetView()} aria-label="Reset the camera view" data-testid="cam-reset"><ZoomIn size={16} aria-hidden="true" /> Reset view</button>
          {!learn && !present && (
            <div className={"fr-fine-wrap" + (fine ? " is-open" : "")}>
              <Btn icon={SlidersHorizontal} on={fine} onClick={onFine} label="Fine control: step the reaction by hand" testId="fine-toggle" className="fr-mini">Fine control</Btn>
              {fine && (
                <div className="fr-ctl" data-testid="fr-controls">
                  <Btn icon={Undo2} onClick={() => { cancel.current(); scene.cancelAnim(); const r = scene.undo(); setMsg(r ? null : "Nothing to undo."); }} disabled={!(scene.history.length > 0 || scene.cxs.length > 0)} label="Back: undo the last move or reaction" testId="fr-undo" className="fr-big">Back</Btn>
                  <Btn icon={ChevronLeft} onClick={() => scene.nudgeXi(0, -0.05)} disabled={!entry || (kind === "fission" && entry.xi <= 0)} label="Step the reaction back" testId="fr-xi-back" className="fr-big fr-icononly" />
                  <label className="fr-slider"><span className="fr-sr">Reaction progress (a controlled visualisation of the step)</span>
                    <input type="range" min={entry ? entry.cx.xiEngage ?? 0 : 0} max={1} step={0.005} disabled={!entry} value={entry ? entry.xi : 0} data-testid="fr-xi" aria-label="Reaction progress (controlled visualisation)" aria-valuetext={cx0 ? cx0.stage : "no reaction in progress"}
                      onChange={(e) => { cancel.current(); scene.cancelAnim(); scene.setXi(0, Number(e.target.value)); }} onPointerUp={() => { scene.endDrag(); }} onKeyUp={() => { scene.endDrag(); }} /></label>
                  <Btn icon={ChevronRight} onClick={() => { scene.nudgeXi(0, 0.05); scene.endDrag(); }} disabled={!entry} label="Step the reaction forward" testId="fr-xi-fwd" className="fr-big fr-icononly" />
                  <Btn icon={Redo2} onClick={() => run(1)} disabled={!entry || entry.needsPhoton} label="Complete this step" testId="fr-complete" className="fr-big">Complete step</Btn>
                  <Btn icon={Link2} onClick={bring} label="Alternative to dragging: bring the two tapped atoms together" testId="fr-bring" className="fr-mini">Bring together ({scene.selection.length}/2)</Btn>
                </div>)}
            </div>)}
        </FrsStage>
      {learn && (
        <div className="fr-learnbar" role="group" aria-label="Learn: step through the mechanism" data-testid="fr-learnbar">
          <Btn icon={ChevronLeft} onClick={() => go(want.current - 1)} disabled={want.current <= 0} label="Back: the previous step" testId="learn-back" className="fr-big">Back</Btn>
          <span className="fr-learncount" data-testid="learn-count" aria-live="polite">Step {Math.max(1, ix + 1)} of {n}{running ? " …" : ""}</span>
          <Btn icon={ChevronRight} onClick={() => go(want.current + 1)} disabled={want.current >= n - 1} label="Next: play the next step" testId="learn-next" className="fr-big fr-next">Next</Btn>
        </div>)}
        {children}
      </div>
      {mech && <MechDrawer scene={scene} kind="frs" opts={opts} stage={stage} onClose={onMech} follow />}
      <div className="fr-info" data-testid="fr-info">
        <p className="fr-hintline" role="status" aria-live="polite" data-testid="fr-hint">{learn && <b className="fr-learnstep">Step {Math.max(1, ix + 1)}.</b>} {hint}</p>
        {!present && (<>
          <span className="fr-eq" data-testid="fr-equation">{info.eq}</span>
          <span><i>Example</i> {substrateLabel}</span>
          <span data-testid="fr-species"><i>In the flask</i> {scene.species().map((s) => s.display).join("  ·  ") || "empty"}</span>
          <span data-testid="fr-counters"><i>Events</i> initiation {cnt.initiation} · propagation 1 {cnt.propagation1} · propagation 2 {cnt.propagation2} · termination {cnt.termination} · radicals now {cnt.radicals}</span>
          {last && <span data-testid="fr-last-event"><i>Last event</i> {last.reactants.map((r) => r.display).join(" + ")} → {last.products.map((r) => r.display).join(" + ")}</span>}
          <details className="fr-more"><summary>About this step and this model</summary><p className="fr-explain" data-testid="fr-explain">{info.note}</p><p className="fr-fine">{MODEL_NOTE}</p></details>
          <span className="fr-fine" data-testid="fr-model-note">{MODEL_SHORT}</span>
        </>)}
      </div>
      <span className="fr-sr" aria-live="polite" data-testid="fr-live">{info.title}. {stageIx + 1} of {STAGES.length}.</span>
    </div>);
}
