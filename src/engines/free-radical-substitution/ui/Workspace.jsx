import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Crosshair, Link2, Move3d, Redo2, RotateCcw, Undo2, Sun, ZoomIn, Zap } from "lucide-react";
import FrsStage from "../scene/FrsStage.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import EnergyProfile from "./EnergyProfile.jsx";
import { useScene } from "./hooks.js";
import { Btn, Seg } from "./parts.jsx";
import { STAGES } from "../lib/presets.js";
import { STAGE_TEXT, MODEL_NOTE } from "../data/text.js";
import { KIND_LABEL } from "../lib/scene.js";

// ONE workspace = one Scene (the authoritative state) + the 3D stage + controls that drive THE SAME scene: dragging, the slider, the buttons.
const tween = (ms, fn, done, reduced) => { if (reduced || ms <= 0) { fn(1); done?.(); return () => {}; } let raf = 0; let t0 = null; const step = (t) => { if (t0 == null) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(k * k * (3 - 2 * k)); if (k < 1) raf = requestAnimationFrame(step); else done?.(); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); };

export default function Workspace({ scene, view, apiRef, reduced, stage, X, substrateLabel, onStage, onRebuild, onContinue, panels, canContinue, present, energy, onEnergy, children }) {
  useScene(scene); const [mode, setMode] = useState("move"); const [depth, setDepth] = useState(false); const [msg, setMsg] = useState(null); const cancel = useRef(() => {});
  view.current.mode = mode; view.current.depth = depth; view.current.reduced = reduced; view.current.uv = stage === "initiation";
  useEffect(() => () => cancel.current(), []);
  const f = scene.frame; const cx0 = f.cxs[0]; const entry = scene.cxs[0]; const info = STAGE_TEXT[stage] ?? STAGE_TEXT.initiation; const kind = cx0?.kind ?? null; const cnt = scene.counters();
  const run = (to, ms = 900) => { if (!entry) return; cancel.current(); const from = entry.xi; if (entry.needsPhoton) { scene.setXi(0, 0.001); return; } cancel.current = tween(ms, (k) => { scene.setXi(0, from + (to - from) * k); }, () => { if (to >= 0.999) scene.endDrag(); }, reduced); };
  const bring = () => { const [a, b] = scene.selection; if (!a || !b) { setMsg("Tap two atoms first: the radical atom (or the atom that reacts) and the atom it reacts with."); return; } const plan = scene.planBring(a, b); if (plan.reason) { setMsg(plan.reason); return; } setMsg(null); cancel.current(); cancel.current = tween(800, (k) => scene.applyPlan(plan, k), () => scene.notify(), reduced); };
  const photon = () => { const r = scene.absorbPhoton(); setMsg(r.ok ? null : r.reason); };
  const canBack = scene.history.length > 0 || scene.cxs.length > 0; const sel = scene.selection; const hint = msg ?? scene.hint?.text ?? (entry ? "Drag the slider (or the atom) to carry the step forward; release at the end to complete it." : info.step + ".");
  const stageIx = STAGES.findIndex((s) => s.id === stage);
  const keyExtra = useCallback((e) => { if (e.key === "[" || e.key === "]") { e.preventDefault(); scene.nudgeXi(0, e.key === "]" ? 0.02 : -0.02); return true; } return false; }, [scene]);
  const uvStage = stage === "initiation"; const excited = scene.cxs.some((e) => e.excited);
  return (
    <div className="fr-ws" data-testid="fr-workspace" data-stage={stage} data-xi={entry ? entry.xi.toFixed(3) : ""} data-engaged={entry ? "1" : "0"} data-kind={kind ?? ""}>
      <div className="fr-stagewrap">
        <FrsStage scene={scene} view={view} apiRef={apiRef} testId="fr-stage" reduced={reduced} keyExtra={keyExtra}>
          <div className="fr-stagebar" role="group" aria-label="Stages: choose one">
            <ol className="fr-stepchips">{STAGES.map((s, i) => (<li key={s.id}><button type="button" className={"fr-stepchip" + (s.id === stage ? " is-on" : "")} aria-current={s.id === stage ? "step" : undefined} data-testid={`fr-stage-${s.id}`} onClick={() => { setMsg(null); onStage(s.id); }}><span>{i + 1}</span> {s.label}</button></li>))}</ol>
            <div className="fr-chip" data-testid="fr-stage-label" aria-live="polite"><b>{info.title}</b> <span>{info.step}</span>{cx0?.ts && <span className="fr-dagger" title="Transition state: not an intermediate">‡ transition state</span>}{cx0 && !cx0.ts && <span className="fr-live">{KIND_LABEL[kind]}: {cx0.stage}</span>}</div>
          </div>
          <p className="fr-hint" role="status" data-testid="fr-hint"><span>{hint}</span></p>
          <ArrowLayer scene={scene} apiRef={apiRef} show={!!view.current.arrows} />
          <div className="fr-tools" role="group" aria-label="Drag helpers">
            <Seg value={mode} onChange={setMode} label="Drag mode" testId="fr-mode" options={[{ id: "move", label: "Move" }, { id: "spin", label: "Spin" }]} />
            <Btn icon={Crosshair} on={depth} onClick={() => setDepth(!depth)} label="Depth: drag towards or away from you" testId="fr-depth" className="fr-mini">Depth</Btn>
            <Btn icon={ZoomIn} onClick={() => apiRef.current?.resetView()} label="Reset the camera" testId="fr-reset-view" className="fr-mini">View</Btn>
          </div>
          {uvStage && (
            <div className="fr-uvbar" role="group" aria-label="Ultraviolet light" data-testid="fr-uvbar">
              <Btn icon={Sun} on={scene.uv.on} onClick={() => scene.setUv(!scene.uv.on)} label="Ultraviolet light on or off" testId="fr-uv" className="fr-big">UV light</Btn>
              <Btn icon={Zap} onClick={photon} disabled={!scene.uv.on} label="One photon is absorbed by the halogen molecule in the beam" testId="fr-photon" className="fr-big">Absorb a photon</Btn>
              <span className="fr-fine">Photons: {scene.photons}</span>
            </div>)}
          {energy && !present && <EnergyProfile kind={kind ?? (stage === "prop1" ? "hat" : stage === "prop2" ? "transfer" : stage === "termination" ? "recombine" : "fission")} X={X} xi={entry ? entry.xi : 0} onClose={() => onEnergy(false)} />}
          {panels}
          <div className="fr-ctl" data-testid="fr-controls">
            <Btn icon={Undo2} onClick={() => { cancel.current(); const r = scene.undo(); if (!r) setMsg("Nothing to undo."); else setMsg(null); }} disabled={!canBack} label="Back: undo the last move or reaction" testId="fr-undo" className="fr-big">Back</Btn>
            <Btn icon={Link2} onClick={bring} label="Bring the two selected atoms together, ready to react" testId="fr-bring" className="fr-big">Bring together{sel.length ? ` (${sel.length}/2)` : ""}</Btn>
            <Btn icon={ChevronLeft} onClick={() => scene.nudgeXi(0, -0.05)} disabled={!entry || kind === "fission" && entry.xi <= 0} label="Step the reaction back" testId="fr-xi-back" className="fr-big fr-icononly" />
            <label className="fr-slider"><span className="fr-sr">Reaction progress (a controlled visualisation of the step)</span>
              <input type="range" min={entry ? entry.cx.xiEngage ?? 0 : 0} max={1} step={0.005} disabled={!entry} value={entry ? entry.xi : 0} data-testid="fr-xi" aria-label="Reaction progress (controlled visualisation)" aria-valuetext={cx0 ? cx0.stage : "no reaction in progress"}
                onChange={(e) => { cancel.current(); scene.setXi(0, Number(e.target.value)); }} onPointerUp={() => { scene.endDrag(); }} onKeyUp={() => { scene.endDrag(); }} /></label>
            <Btn icon={ChevronRight} onClick={() => { scene.nudgeXi(0, 0.05); scene.endDrag(); }} disabled={!entry} label="Step the reaction forward" testId="fr-xi-fwd" className="fr-big fr-icononly" />
            <Btn icon={Redo2} onClick={() => run(1)} disabled={!entry || (entry.needsPhoton)} label="Complete this step" testId="fr-complete" className="fr-big">Complete step</Btn>
            {canContinue && <Btn onClick={onContinue} label="Continue the chain: bring in the next molecules" testId="fr-continue" className="fr-big">Continue Chain</Btn>}
            <Btn icon={RotateCcw} onClick={() => { cancel.current(); onRebuild(); setMsg(null); }} label="Reset this stage" testId="fr-reset" className="fr-big fr-reset">Reset</Btn>
          </div>
        </FrsStage>
        {children}
      </div>
      {!present && (
        <div className="fr-info" data-testid="fr-info">
          <p className="fr-explain" data-testid="fr-explain">{info.note}</p>
          <span><i>Example</i> {substrateLabel}</span>
          <span className="fr-eq" data-testid="fr-equation">{info.eq}</span>
          <span data-testid="fr-species"><i>In the flask</i> {scene.species().map((s) => s.display).join("  ·  ")}</span>
          <span data-testid="fr-counters"><i>Events</i> initiation {cnt.initiation} · propagation 1 {cnt.propagation1} · propagation 2 {cnt.propagation2} · termination {cnt.termination} · radicals now {cnt.radicals}</span>
          {scene.events.length > 0 && <span data-testid="fr-last-event"><i>Last event</i> {scene.events.at(-1).reactants.map((r) => r.display).join(" + ")} → {scene.events.at(-1).products.map((r) => r.display).join(" + ")}</span>}
          <span className="fr-fine" data-testid="fr-model-note">{MODEL_NOTE}</span>
        </div>)}
      <span className="fr-sr" aria-live="polite" data-testid="fr-live">{info.title}. {stageIx + 1} of {STAGES.length}.</span>
    </div>);
}
