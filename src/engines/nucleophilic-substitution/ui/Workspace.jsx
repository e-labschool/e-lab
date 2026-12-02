import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, Undo2, ZoomIn } from "lucide-react";
import NucStage from "../scene/NucStage.jsx";
import { MESSAGES } from "../lib/controller.js";
import { equationText, substrateText, productText, tsNotation } from "../lib/text.js";
import { complexCharge, stepIndexAt } from "../lib/geometry.js";
import { Btn } from "./parts.jsx";
import { MoleculeTools } from "../../shared-learn-explore/index.js";
import EnergyProfile from "./EnergyProfile.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import ProductViewer from "./ProductViewer.jsx";
import { Kinetics, Takeaways, Mechanism2D, Orbitals, TryIt, Faces, Stability } from "./InfoCards.jsx";
import { stageHint } from "../data/stageText.js";
import { rsLabel, stereocentres } from "../../isomerism-explorer/lib/stereo.js";
import { localT } from "../lib/geometry.js";

// ONE workspace = one controller (the authoritative state) + one 3D stage + the compact controls that drive THE SAME state: the slider, the stage buttons and
// the drag all change ctl.xi; nothing in here keeps its own copy of the reaction.
export const useCtl = (ctl) => useSyncExternalStore(useCallback((f) => ctl.subscribe(f), [ctl]), () => ctl.version);

export default function Workspace({ ctl, view, stageApi, reduced, testId = "ns", mode = "interact", children, onAtom, present = false, onViewChange, hideInfo = false, showMeasure = true, extraStage, drawer = null, hideNu = false, hintOverride = null, selMol = null, onDeleteMol = null, learn = false }) {
  useCtl(ctl); const sys = ctl.sys; const path = ctl.path; const r = ctl.readout(); const stage = ctl.frame.stage; const [gesture, setGesture] = useState(null);
  view.current.hideNu = hideNu;
  const keyExtra = useCallback((e) => {
    const b = stageApi.current?.basisAt(ctl.worldOf([0, 0, 0])); if (!b) return false;
    if (e.key === "[" || e.key === "]") { e.preventDefault(); ctl.setXi(ctl.xi + (e.key === "]" ? 0.02 : -0.02)); return true; }
    if (e.shiftKey && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) { e.preventDefault(); e.stopPropagation(); ctl.nudgeNu({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" }[e.key], b); return true; }
    if (e.shiftKey && (e.key === "PageUp" || e.key === "PageDown")) { e.preventDefault(); e.stopPropagation(); ctl.nudgeNu(e.key === "PageUp" ? "forward" : "back", b); return true; }
    return false; }, [ctl, stageApi]);
  const targets = useMemo(() => ctl.stageTargets(), [ctl]); const k = stepIndexAt(path, ctl.xi); const ts = stage.ts ? tsNotation(sys, k, complexCharge(sys, path, k)) : null;
  const nuPos = ctl.frame.coords[sys.Nu];
  const [, tickCam] = useState(0); useEffect(() => { if (!selMol) return undefined; const t = setInterval(() => tickCam((n) => n + 1), 250); return () => clearInterval(t); }, [selMol]);
  const molAt = () => { const api = stageApi.current; if (!selMol || !api?.screenOfFrame) return null; const p = selMol === "nu" ? ctl.frame.coords[sys.Nu] : [0, 0, 0]; if (!p) return null; const sc = api.screenOfFrame(p); const box = document.querySelector(`[data-testid="${testId}-stage"]`)?.getBoundingClientRect(); return sc && box ? { x: sc.clientX - box.left, y: Math.max(70, sc.clientY - box.top - 64) } : null; }; // a little above the molecule so the tools do not cover its atoms
  const turnMol = (dx, dy) => { const api = stageApi.current; if (!api?.basisAt) return; const p = selMol === "nu" ? ctl.frame.coords[sys.Nu] : [0, 0, 0]; const b = api.basisAt(ctl.worldOf(p)); if (selMol === "nu") ctl.rotateNu(dx, dy, b); else ctl.rotateSub(dx, dy, b); api.invalidate?.(); };
  const advance = (dir) => ctl.stepStage(dir, { reduced });
  const staged = ctl.engaged || ctl.xi > 0.001 || stage.intermediate; const explain = staged ? stageHint(stage.id) : ""; const message = hintOverride ?? (hideNu ? (sys.mech === "sn1" ? "The substrate is on the canvas alone. Drag the leaving group away to ionise it, or drag a nucleophile tile from the tray onto the canvas." : "The substrate is on the canvas alone. Drag a nucleophile tile from the tray onto the canvas, then bring it to the carbon from the side opposite the leaving group.") : messageFor(ctl));
  const canBack = !!ctl.stageNeighbour(-1); const canNext = !!ctl.stageNeighbour(1); const chiralSn1 = sys.mech === "sn1" && !!ctl.example.chiral;
  return (
    <div className="ns-ws" data-testid={`${testId}-workspace`} data-stage={stage.id} data-xi={ctl.xi.toFixed(3)} data-engaged={ctl.engaged ? "1" : "0"}>
      <div className="ns-stagewrap le-fill" data-le-drop="1">
        <NucStage ctl={ctl} view={view} apiRef={stageApi} testId={`${testId}-stage`} reduced={reduced} onAtom={onAtom} onGesture={setGesture} keyExtra={keyExtra}>
          {!hideNu && <div className="ns-stagebar" role="group" aria-label="Reaction stages: tap one to jump there, or drag" data-testid={`${testId}-stagebar`}>
            <ol className="ns-stepchips">{targets.map((tg, i) => (<li key={tg.id}><button type="button" className={"ns-stepchip" + (i === stage.index ? " is-on" : "") + (tg.ts ? " is-ts" : "")} aria-current={i === stage.index ? "step" : undefined} data-testid={`${testId}-step-${tg.id}`} onClick={() => ctl.tweenTo(tg.xi, { reduced })}><i>{i + 1}</i>{tg.label}{tg.ts ? " ‡" : ""}</button></li>))}</ol>
            <div className={"ns-chip" + (stage.index >= 0 ? " is-quiet" : "")} data-testid={`${testId}-stage-label`} aria-live="polite"><b>{stage.label}</b>{stage.ts && <span className="ns-dagger" title="Transition state: not an intermediate">‡</span>}{stage.intermediate && <span className="ns-tag">intermediate</span>}</div>
          </div>}
          <span className="ns-sr" role="status" data-testid={`${testId}-explain-live`}>{explain}</span>
          <div className="ns-tools" role="group" aria-label="Drag helpers">
            <Btn icon={ZoomIn} onClick={() => stageApi.current?.resetView()} label="Reset the camera view" testId={`${testId}-reset-view`} className="ns-mini">Reset view</Btn>
          </div>
          {gesture?.phase === "start" && <span className="ns-sr" role="status">{gesture.kind === "nu" ? "Moving the nucleophile" : gesture.kind === "sub" ? "Moving the molecule" : "Moving the reaction handle"}</span>}
          {extraStage}
          {selMol && onDeleteMol && !present && !(selMol === "nu" && hideNu) && <MoleculeTools at={molAt()} name={selMol === "nu" ? "nucleophile" : "halogenoalkane"} onRotate={turnMol} onDelete={() => onDeleteMol(selMol)} />}
          {(view.current.lonePairs || view.current.arrows) && <ArrowLayer ctl={ctl} apiRef={stageApi} lonePairs={!!view.current.lonePairs} arrows={!!view.current.arrows} reduced={reduced} />}
          {!present && (view.current.kinetics || view.current.takeaways || view.current.mech2d || view.current.orbitals || view.current.tryit || view.current.faces || view.current.stability) && (<div className="ns-cards">{view.current.tryit && <TryIt ctl={ctl} onClose={() => onViewChange?.({ tryit: false })} />}{view.current.faces && sys.mech === "sn1" && <Faces ctl={ctl} onClose={() => onViewChange?.({ faces: false })} />}{view.current.stability && sys.mech === "sn1" && <Stability onClose={() => onViewChange?.({ stability: false })} />}{view.current.orbitals && <Orbitals ctl={ctl} view={view} onChange={(p) => onViewChange?.(p)} onClose={() => onViewChange?.({ orbitals: false })} />}{view.current.mech2d && <Mechanism2D ctl={ctl} onClose={() => onViewChange?.({ mech2d: false })} />}{view.current.kinetics && <Kinetics ctl={ctl} onClose={() => onViewChange?.({ kinetics: false })} />}{view.current.takeaways && <Takeaways ctl={ctl} onClose={() => onViewChange?.({ takeaways: false })} />}</div>)}
          {view.current.energy && !present && <EnergyProfile ctl={ctl} reduced={reduced} onClose={() => onViewChange?.({ energy: false })} />}
          {drawer}
          {learn && !present && <details className="ns-fine ns-fine-info" data-testid="ns-fine-info"><summary>Details</summary><InfoRow ctl={ctl} view={view} explain={explain} hint={message} hideNu={hideNu} measure={showMeasure && !hideNu && view.current.measure !== false ? r : null} ts={ts} /></details>}
          {!hideNu && (learn
            ? <details className="ns-fine ns-fine-ctl" data-testid="ns-fine"><summary>Fine control</summary>
          <div className="ns-ctl" data-testid={`${testId}-controls`}>
            <Btn icon={ChevronLeft} onClick={() => advance(-1)} disabled={!canBack} label="Back one stage" testId={`${testId}-prev`} className="ns-big">Back one stage</Btn>
            <label className="ns-slider"><span className="ns-sr">Reaction progress (a controlled visualisation of the reaction coordinate)</span>
              <input type="range" min={0} max={path.N} step={0.005} value={ctl.xi} data-testid={`${testId}-xi`} aria-label="Reaction progress (controlled visualisation)" aria-valuetext={`${stage.label}`} onChange={(e) => { ctl.setXi(Number(e.target.value)); }} /></label>
            <Btn icon={ChevronRight} onClick={() => advance(1)} disabled={!canNext} label="Next stage" testId={`${testId}-next`} className="ns-big">Next stage</Btn>
            {ctl.canSave() && <Btn onClick={() => ctl.saveProduct()} label="Save this product to the comparison workspace" testId={`${testId}-save`} className="ns-big">Save product</Btn>}
            {ctl.nuStep > 0 && ctl.xi > ctl.nuStep + 1e-6 && <Btn icon={Undo2} onClick={() => ctl.returnToIntermediate()} label="Return to the carbocation intermediate and attack again" testId={`${testId}-return`} className="ns-big">Intermediate</Btn>}
            <Btn icon={RotateCcw} onClick={() => ctl.reset()} label="Reset the reaction" testId={`${testId}-reset`} className="ns-big ns-reset">Reset</Btn>
          </div>
            </details>
            : (
          <div className="ns-ctl" data-testid={`${testId}-controls`}>
            <Btn icon={ChevronLeft} onClick={() => advance(-1)} disabled={!canBack} label="Back one stage" testId={`${testId}-prev`} className="ns-big">Back one stage</Btn>
            <label className="ns-slider"><span className="ns-sr">Reaction progress (a controlled visualisation of the reaction coordinate)</span>
              <input type="range" min={0} max={path.N} step={0.005} value={ctl.xi} data-testid={`${testId}-xi`} aria-label="Reaction progress (controlled visualisation)" aria-valuetext={`${stage.label}`} onChange={(e) => { ctl.setXi(Number(e.target.value)); }} /></label>
            <Btn icon={ChevronRight} onClick={() => advance(1)} disabled={!canNext} label="Next stage" testId={`${testId}-next`} className="ns-big">Next stage</Btn>
            {ctl.canSave() && <Btn onClick={() => ctl.saveProduct()} label="Save this product to the comparison workspace" testId={`${testId}-save`} className="ns-big">Save product</Btn>}
            {ctl.nuStep > 0 && ctl.xi > ctl.nuStep + 1e-6 && <Btn icon={Undo2} onClick={() => ctl.returnToIntermediate()} label="Return to the carbocation intermediate and attack again" testId={`${testId}-return`} className="ns-big">Intermediate</Btn>}
            <Btn icon={RotateCcw} onClick={() => ctl.reset()} label="Reset the reaction" testId={`${testId}-reset`} className="ns-big ns-reset">Reset</Btn>
          </div>
            ))}
          {!hideNu && chiralSn1 && !present && ctl.xi >= ctl.nuStep - 1e-6 && ctl.xi < ctl.nuStep + 0.2 && (
            <div className="ns-facebar" role="group" aria-label="Face of the planar carbocation that the nucleophile attacks (racemisation investigation)" data-testid={`${testId}-facebar`}>
              <span>Attack face:</span>
              <Btn on={ctl.face > 0} onClick={() => ctl.attackFace(1, { reduced })} testId={`${testId}-face-same`} className="ns-mini" label="Attack the face the leaving group left from">Same face as leaving group</Btn>
              <Btn on={ctl.face < 0} onClick={() => ctl.attackFace(-1, { reduced })} testId={`${testId}-face-opposite`} className="ns-mini" label="Attack the opposite face">Opposite face</Btn>
            </div>)}
        </NucStage>
        {children}
      </div>
      {mode === "steps" && !present && (
        <div className="ns-steps" data-testid={`${testId}-steps`} role="group" aria-label="Mechanism steps">
          <p className="ns-steptext" data-testid={`${testId}-steptext`}>{stageHint(stage.id)}</p>
        </div>)}
      {ctl.saved.length > 0 && !present && <SavedProducts ctl={ctl} testId={testId} />}
      {!hideInfo && !learn && !present && <InfoRow ctl={ctl} view={view} explain={explain} hint={message} hideNu={hideNu} measure={showMeasure && !hideNu && view.current.measure !== false ? r : null} ts={ts} />}
      <span className="ns-sr" aria-live="polite" data-testid={`${testId}-live`}>{stage.label}. {nuPos ? "" : ""}</span>
      <span className="ns-sr" data-nu-pos={nuPos.map((v) => v.toFixed(3)).join(",")} data-substrate-pose={ctl.sub.quat.map((v) => v.toFixed(3)).join(",")} />
    </div>
  );
}
const messageFor = (ctl) => { if (ctl.sys.mech === "sn1" && (ctl.msg === "start" || ctl.msg === "far")) return ctl.xi < ctl.lgStep + 1 - 1e-6 ? "Step 1: drag the leaving group away from the carbon (it leaves with the bonding pair). Then bring the nucleophile to the carbocation: either face can be attacked." : "Now drag the nucleophile to the planar carbocation. No inversion rule applies: either face can be attacked."; return MESSAGES[ctl.msg] || MESSAGES.start; };

/** R/S of the reacting carbon from the LIVE coordinates and the graph of the nearest defined state (never inferred by flipping a letter). */
export function configText(ctl) {
  const sys = ctl.sys; const k = stepIndexAt(ctl.path, ctl.xi); const t = localT(ctl.path, ctl.xi, k);
  if (ctl.path.steps[k].kind === "proton") { const g = sys.states[k]; return stereocentres(g).includes(sys.C) ? `Configuration at C: ${rsLabel(g, ctl.frame.coords, sys.C)}` : null; }
  const g = t <= 0.2 ? sys.states[k] : t >= 0.8 ? sys.states[k + 1] : null; if (!g) return "Configuration at C: not defined here (the carbon is planar or partly bonded)";
  if (g.bonds.filter((b) => b.a === sys.C || b.b === sys.C).length !== 4) return "Configuration at C: not a stereocentre here (three bonds, planar)";
  return stereocentres(g).includes(sys.C) ? `Configuration at C: ${rsLabel(g, ctl.frame.coords, sys.C)}` : "Configuration at C: not a stereocentre (two identical groups)";
}
export function InfoRow({ ctl, view, explain, hint = null, hideNu = false, measure = null, ts = null }) {
  const sys = ctl.sys; const ex = ctl.example; const stage = ctl.frame.stage;
  return (
    <div className="ns-info" data-testid="ns-info">
      {explain ? <p className="ns-explain" data-testid="ns-explain">{explain}</p> : hint ? <p className="ns-explain ns-hintline" role="status" data-testid="ns-hint">{hint}</p> : null}
      <details className="ns-more ns-details" data-testid="ns-details"><summary>Details: geometry, species, equation</summary><div className="ns-detailbody">
      {measure && <span className="ns-measure" data-testid="ns-measure"><i>Geometry</i> Nu–C–X {measure.angle.toFixed(0)}° · Nu···C {measure.rNuC.toFixed(2)} Å · C···X {measure.rCX.toFixed(2)} Å <span>(idealised)</span></span>}
      {ts && <span className="ns-tsnote" data-testid="ns-ts"><i>Transition state</i> {ts} <span>not an intermediate</span></span>}
      <span><i>Substrate</i> {ex.substrateName} <code>{substrateText(sys)}</code></span>
      {hideNu ? <span data-testid="ns-no-nucleophile"><i>Nucleophile</i> none on the canvas yet</span> : (<>
      <span><i>Nucleophile</i> {sys.nuc.name} <code>{sys.nuc.formula}</code></span>
      <span><i>Leaving group</i> {sys.lgName ?? "bromide ion"}</span>
      <span><i>Product</i> {ex.productName} <code>{productText(sys)}</code></span>
      <span className="ns-eq" data-testid="ns-equation">{equationText(sys)}</span></>)}
      {view?.current?.config && <span className="ns-cfg" data-testid="ns-config"><i>Stereochemistry</i> {configText(ctl)}</span>}
      {(ex.steric || view?.current?.steric) && ctl.sys.mech !== "sn1" && <span className="ns-steric" data-testid="ns-steric"><i>Backside accessibility (model)</i><span className="ns-meter" role="meter" aria-valuemin={0} aria-valuemax={1} aria-valuenow={Number(ctl.stericsNow().toFixed(2))} aria-label="Relative backside accessibility from the model"><b style={{ width: `${Math.round(ctl.stericsNow() * 100)}%` }} /></span> {ctl.stericsNow().toFixed(2)}{ex.noPathway ? " · no pathway: the nucleophile cannot reach the carbon" : ""}</span>}
      {sys.mech === "sn1" && <span className="ns-sn1rule" data-testid="ns-sn1-rule"><i>SN1</i> No inversion rule: either face can be attacked; chiral substrates give a mixture.</span>}
      {!hideNu && <span className="ns-st" data-testid="ns-info-stage"><i>Stage</i> {stage.label}</span>}
      </div></details>
    </div>);
}

const FACE_NAME = { "-1": "attacked the opposite face", 1: "attacked the same face the leaving group left from" };
/** Saved SN1 products: each one remembers its attack face and its configuration (computed from coordinates); the relationship of the last two is computed, not assumed. */
export function SavedProducts({ ctl, testId }) {
  const [viewer, setViewer] = useState(false);
  const n = ctl.saved.length; const rel = n >= 2 ? ctl.savedRelation(n - 2, n - 1) : null;
  const relText = { identical: "the same compound: the two products are identical (this substrate has no stereocentre, so the face makes no difference)", enantiomers: "enantiomers: non-superimposable mirror images, formed from the two faces of the planar carbocation", diastereomers: "diastereomers", constitutional: "different compounds" }[rel] ?? null;
  return (
    <div className="ns-saved" data-testid={`${testId}-saved`} role="group" aria-label="Saved products">
      <b>Saved products</b>
      <ul>{ctl.saved.map((r) => <li key={r.n} data-testid={`${testId}-saved-${r.n}`}>Product {r.n}: {FACE_NAME[r.face]}{r.label ? ` · (${r.label})` : " · no stereocentre"}</li>)}</ul>
      {relText && <span data-testid={`${testId}-saved-rel`}>Last two: {relText}.</span>}
      {n >= 2 && <Btn on={viewer} onClick={() => setViewer(!viewer)} testId={`${testId}-saved-compare`} className="ns-mini">Mirror / superimpose</Btn>}
      <Btn onClick={() => { setViewer(false); ctl.clearSaved(); }} testId={`${testId}-saved-clear`} className="ns-mini">Clear</Btn>
      {viewer && n >= 2 && <ProductViewer ctl={ctl} onClose={() => setViewer(false)} />}
    </div>);
}
