import MolTools from "./MolTools.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Link2, Redo2, SlidersHorizontal, Sun, Undo2, ZoomIn } from "lucide-react";
import FrsStage from "../scene/FrsStage.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import EnergyProfile from "./EnergyProfile.jsx";
import MechDrawer from "./MechDrawer.jsx";
import Tray from "./Tray.jsx";
import { LearnList, NextBar } from "../../shared-learn-explore/index.js";
import { useScene } from "./hooks.js";
import { Btn } from "./parts.jsx";
import { STAGES } from "../lib/presets.js";
import { reactionsFor, runReaction } from "../lib/lesson.js";
import { STAGE_TEXT, MODEL_NOTE, MODEL_SHORT } from "../data/text.js";
import { KIND_LABEL } from "../lib/scene.js";

// ONE workspace = one Scene (the authoritative state) + the 3D stage.  Two ways to use it (the header switch):
//   EXPLORE  the canvas starts COMPLETELY BLANK on every stage.  The left tray is the only way to add species; bring two compatible species together and the step plays.
//   LEARN    a left list of ONE reaction per button for the current stage.  A button puts ONLY that reaction on the canvas and plays it (the same engine transitions).
const tween = (ms, fn, done, reduced) => { if (reduced || ms <= 0) { fn(1); done?.(); return () => {}; } let raf = 0; let t0 = null; const step = (t) => { if (t0 == null) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(k * k * (3 - 2 * k)); if (k < 1) raf = requestAnimationFrame(step); else done?.(); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); };

export default function Workspace({ scene, view, apiRef, reduced, stage, X, opts, substrateLabel, mode, onStage, onExplore, onBlank, present, energy, onEnergy, startStage, mech, onMech, fine, onFine, trayOpen, onTray, panels, children }) {
  useScene(scene); const [msg, setMsg] = useState(null); const cancel = useRef(() => {}); const learn = mode === "learn";
  view.current.mode = "move"; view.current.depth = false; view.current.reduced = reduced; view.current.uv = stage === "initiation"; view.current.locked = learn;
  useEffect(() => () => cancel.current(), []);
  // ---- Learn: one reaction per button ---------------------------------------------------------------------------------------------------------------------
  const reactions = useMemo(() => (learn ? STAGES.flatMap((st) => reactionsFor(st.id, opts)) : []), [learn, opts.smiles, opts.X, opts.envKey]); // eslint-disable-line react-hooks/exhaustive-deps -- Learn = ONE fixed sequence over every stage: initiation, propagation 1, propagation 2, termination (Next walks it)
  const rxRef = useRef(reactions); rxRef.current = reactions; const [sel, setSel] = useState(-1); const [running, setRunning] = useState(false); const busy = useRef(null); const selRef = useRef(-1); const stageRef = useRef(stage); stageRef.current = stage; const pending = useRef(null);
  const play = useCallback(async (i) => {
    const rx = rxRef.current[i]; if (!rx) return; selRef.current = i; setSel(i); setMsg(null);
    if (rx.stage !== stageRef.current) { pending.current = i; scene.cancelAnim(); onStage(rx.stage); return; } // the next step belongs to another stage: switch to it, then play it (see the effect below)
    if (busy.current) { scene.tween.fast = true; await busy.current; } // a click while one is playing lets it finish at once, then the new one starts
    scene.tween.fast = false; setRunning(true); const p = (async () => { try { await runReaction(scene, rx, { instant: reduced }); } catch (err) { setMsg(String(err?.message ?? err)); } })(); busy.current = p; await p; if (busy.current === p) { busy.current = null; setRunning(false); }
  }, [scene, reduced, onStage]);
  const blankSig = `${mode}|${stage}|${opts.smiles}|${opts.X}|${opts.envKey}`;
  useEffect(() => { scene.cancelAnim(); scene.tween.fast = false; scene.uvAuto = !learn; scene.mechFrame = null; selRef.current = -1; setSel(-1); setMsg(null); onBlank(); }, [blankSig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const i = pending.current; if (i != null && rxRef.current[i]?.stage === stage) { pending.current = null; play(i); } }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  // the tray steps aside while the Mechanism drawer is open (the 3D view needs the room) and comes back, exactly as it was, when the drawer closes
  const autoTray = useRef(false);
  useEffect(() => { if (learn) return; if (mech) { if (trayOpen) { autoTray.current = true; onTray(); } } else if (autoTray.current) { autoTray.current = false; if (!trayOpen) onTray(); } }, [mech, learn]); // eslint-disable-line react-hooks/exhaustive-deps
  const startDone = useRef(false);
  useEffect(() => { if (startDone.current || !startStage || !learn) return; const i = rxRef.current.findIndex((r) => r.stage === startStage); if (i < 0) return; startDone.current = true; play(i); }, [startStage, learn]); // eslint-disable-line react-hooks/exhaustive-deps -- a deck slide opens Learn on the first reaction of the chosen stage
  const learnNote = sel >= 0 ? STAGE_TEXT[stage]?.takeaway : null;
  // ---- Explore: Fine control (collapsed) -------------------------------------------------------------------------------------------------------------------
  const f = scene.frame; const cx0 = f.cxs[0]; const entry = scene.cxs[0]; const kind = cx0?.kind ?? null; const cnt = scene.counters();
  const info = STAGE_TEXT[stage] ?? STAGE_TEXT.initiation; const stageIx = STAGES.findIndex((s) => s.id === stage);
  const run = (to, ms = 900) => { if (!entry) return; cancel.current(); scene.cancelAnim(); const from = entry.xi; if (entry.needsPhoton) { scene.setXi(0, 0.001); return; } cancel.current = tween(ms, (k) => { scene.setXi(0, from + (to - from) * k); }, () => { if (to >= 0.999) scene.endDrag(); }, reduced); };
  const bring = () => { const [a, b] = scene.selection; if (!a || !b) { setMsg("Tap two atoms first: the radical atom (or the atom that reacts) and the atom it reacts with."); return; } const plan = scene.planBring(a, b); if (plan.reason) { setMsg(plan.reason); return; } setMsg(null); cancel.current(); scene.cancelAnim(); cancel.current = tween(800, (k) => scene.applyPlan(plan, k), () => scene.notify(), reduced); };
  const clear = () => { cancel.current(); scene.cancelAnim(); onBlank(); setMsg(null); };
  const keyExtra = useCallback((e) => { if (learn) return false; if (e.key === "[" || e.key === "]") { e.preventDefault(); scene.nudgeXi(0, e.key === "]" ? 0.02 : -0.02); return true; } return false; }, [scene, learn]);
  const uvTarget = scene.uvTargets().length > 0 || scene.cxs.some((e) => e.cx.kind === "fission");
  const blankNow = scene.bodies.size === 0 && scene.cxs.length === 0;
  const rx = learn && sel >= 0 ? reactions[sel] : null;
  const hint = learn ? (msg ?? (rx ? "Only the chosen reaction is on the canvas. Rotate it any time; Replay plays it again." : "Choose a reaction on the left: only its species appear on the canvas.")) : msg ?? scene.hint?.text ?? (entry && !(stage === "initiation" && scene.uv.on) ? "Drag the atom to carry the step forward; let go at the end to complete it. Drag back to undo."
    : stage === "initiation" ? (scene.uv.on ? "UV on: the halogen molecule under the lamp absorbs a photon (conceptual) and its bond splits, one electron to each atom." : scene.events.some((e) => e.kind === "fission") ? "Two halogen radicals (X•) have formed. Switch the UV off, or go on to Propagation 1." : uvTarget ? "Switch the UV on: a photon is absorbed and the halogen bond splits." : "The canvas is blank. Drag Cl₂ or Br₂ from the tray onto it; the UV lamp appears above it.")
    : blankNow ? "The canvas is blank. Drag a tile from the tray onto it; put a radical next to a molecule it reacts with and the step plays." : "Put a radical next to a molecule it reacts with and the step plays. Drag empty space to rotate; scroll or pinch to zoom.");
  const last = scene.events.at(-1);
  const stageChip = (<div className="fr-chip" data-testid="fr-stage-label" aria-live="polite"><b>{info.title}</b> <span>{info.step}</span>{cx0?.ts && <span className="fr-dagger" title="Transition state: not an intermediate">‡ transition state</span>}{cx0 && !cx0.ts && <span className="fr-live">{KIND_LABEL[kind]}: {cx0.stage}</span>}</div>);
  return (
    <div className={"fr-ws has-left" + (learn ? " is-learn" : "") + (trayOpen || learn ? "" : " tray-closed") + (mech ? " has-drawer" : "")} data-testid="fr-workspace" data-mode={mode} data-stage={stage} data-blank={blankNow ? "1" : "0"} data-xi={entry ? entry.xi.toFixed(3) : ""} data-engaged={entry ? "1" : "0"} data-kind={kind ?? ""} data-step={learn ? sel : ""}>
      {!present && (learn ? <LearnList title="The chain" subtitle="all the steps, in order" items={reactions.map((r) => ({ id: r.id, label: r.label, group: STAGES.find((s) => s.id === r.stage)?.label }))} sel={sel} onPick={play} busy={running} note={learnNote} testId="fr-learnpanel" />
        : <Tray scene={scene} api={apiRef} stage={stage} opts={opts} open={trayOpen} onToggle={() => { autoTray.current = false; onTray(); }} onClear={clear} />)}
      <div className="fr-stagewrap">
        {!learn && (<div className="fr-stagebar" role="group" aria-label="Stages">
          <ol className="fr-stepchips">{STAGES.map((s, i) => (<li key={s.id}><button type="button" className={"fr-stepchip" + (s.id === stage ? " is-on" : "")} aria-current={s.id === stage ? "step" : undefined} data-testid={`fr-stage-${s.id}`} onClick={() => { setMsg(null); onStage(s.id); }}><span>{i + 1}</span> {s.label}</button></li>))}</ol>
          {stageChip}
        </div>)}
        <FrsStage scene={scene} view={view} apiRef={apiRef} testId="fr-stage" reduced={reduced} keyExtra={keyExtra} fit={{ radius: 2.5, halfW: 5.6 }}>
          <ArrowLayer scene={scene} apiRef={apiRef} show={!!view.current.arrows} />
          {!learn && !present && <MolTools scene={scene} apiRef={apiRef} />}
          {learn && <div className="fr-chip fr-chip-over">{stageChip}</div>}
          {!learn && blankNow && <p className="fr-blankmsg" data-testid="fr-blankmsg">Blank canvas: drag a tile from the tray</p>}
          {!learn && stage === "initiation" && (uvTarget || scene.uv.on) && (<Btn icon={Sun} on={scene.uv.on} onClick={() => { setMsg(null); scene.setUv(!scene.uv.on); }} label="Ultraviolet light on or off" testId="fr-uv" className="fr-uvbtn">{scene.uv.on ? "UV on" : "UV off"}</Btn>)}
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
        {learn ? <NextBar index={sel} total={reactions.length} busy={running} title={rx?.label} caption={msg ?? rx?.caption} onNext={() => play(Math.min(reactions.length - 1, sel + 1))} onBack={() => play(Math.max(0, sel - 1))} onReplay={() => play(sel)} onFinish={onExplore}
          endHint="That was every step of the chain. Now press Try Explore and run it yourself on the blank canvas." testId="fr-nextbar" /> : null}
        {!learn && (
      <div className="fr-info" data-testid="fr-info">
        {!learn && <p className="fr-hintline" role="status" aria-live="polite" data-testid="fr-hint">{hint}</p>}
        {!present && (<details className="fr-more fr-details" data-testid="fr-details"><summary>Details: equation, species, events</summary><div className="fr-detailbody">
          <span className="fr-eq" data-testid="fr-equation">{info.eq}</span>
          <span><i>Example</i> {substrateLabel}</span>
          <span data-testid="fr-species"><i>On the canvas</i> {scene.species().map((s) => s.display).join("  ·  ") || "empty"}</span>
          <span data-testid="fr-counters"><i>Events</i> initiation {cnt.initiation} · propagation 1 {cnt.propagation1} · propagation 2 {cnt.propagation2} · termination {cnt.termination} · radicals now {cnt.radicals}</span>
          {last && <span data-testid="fr-last-event"><i>Last event</i> {last.reactants.map((r) => r.display).join(" + ")} → {last.products.map((r) => r.display).join(" + ")}</span>}
          <details className="fr-more"><summary>About this step and this model</summary><p className="fr-explain" data-testid="fr-explain">{info.note}</p><p className="fr-fine">{MODEL_NOTE}</p></details>
          <span className="fr-fine" data-testid="fr-model-note">{MODEL_SHORT}</span>
        </div></details>)}
      </div>
)}
        {children}
      </div>
      {mech && <MechDrawer scene={scene} kind="frs" opts={opts} stage={stage} onClose={onMech} follow />}
      <span className="fr-sr" aria-live="polite" data-testid="fr-live">{info.title}. {stageIx + 1} of {STAGES.length}.</span>
    </div>);
}
