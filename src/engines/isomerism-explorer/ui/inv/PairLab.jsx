import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Crosshair, Pause, Play, RotateCcw, Sparkles, FlipHorizontal2 } from "lucide-react";
import { addTicker, ease, stepClock } from "../../lib/clock.js";
import { dragMove, dragRotate, newPose, rotateAxis, worldCoords, WORLD_AXES } from "../../lib/manip.js";
import { displayName } from "../../lib/model.js";
import { ALIGN_TOL, alignmentFeedback, atomLabel, bestSuperposition, lerpPose, matchConformation, mirrorCoords, mirrorPhi, poseFromFit, posedConformer, reflectPose, rotors, stereoVerdict } from "../../lib/optical.js";
import { rsLabel, stereocentres } from "../../lib/stereo.js";
import { angDiff, sub, wrap360 } from "../../lib/vec.js";
import { fmtBoiling } from "../../data/properties.js";
import { makeDesc } from "../desc.js";
import { Btn, Hint, Seg, Toggle } from "../parts.jsx";
import CompareTable from "../CompareTable.jsx";
import Workspace from "../Workspace.jsx";
import MolStage from "../../scene/MolStage.jsx";
import { MirrorPlane } from "../../scene/Overlays.jsx";

// TWO MOLECULES, three ways of looking at them (spec 11): MIRROR VIEW (original | mirror plane | its mirror image, the image always the true reflection of the
// original), FREE MANIPULATION (each molecule rotated and moved on its own, internal bond rotation per molecule) and OVERLAY VIEW (the molecules may overlap
// freely; the second is semi-transparent; per-atom green / orange halos come from REAL 3D distances over a valid atom correspondence).  Position,
// orientation and conformation are preserved on switching.  The authoritative state is { pose, phi } per molecule; everything shown derives from it.
//   a = { model }                       the original
//   b = { model, mirror: true }          its mirror image (exact reflection), or b = { model } another stereoisomer / molecule of the same constitution
const SPEEDS = [{ id: 30, label: "Slow" }, { id: 60, label: "Medium" }, { id: 120, label: "Fast" }];
const GREEN = "#22c55e"; const ORANGE = "#f59e0b"; const OK_RMS = 0.2;
const MOVES = [{ id: "free", label: "Free" }, { id: "x", label: "Horizontal" }, { id: "y", label: "Vertical" }, { id: "depth", label: "Depth" }];
const nameOf = (m, coords) => (m.entry ? displayName({ ...m, coords }, { stereo: true }) : null);

export default function PairLab({ ctx, a, b, generate = false, toolbarLead = null, extraTable = null, question, conclusion, extra, initialView, label = ["Original", "Mirror image"], testKind = "pair", flipHook = null, markCentres = false, hideHint = false, hideCentreInfo = false, tableOverride = null, children }) {
  const { reduced, present, hooks } = ctx; const mirrorB = !!b.mirror; const gA = a.model.graph; const gB = b.model.graph;
  const refA = a.model.coords; const refB = useMemo(() => (mirrorB ? mirrorCoords(b.model.coords) : b.model.coords), [b, mirrorB]);
  const rotA = useMemo(() => rotors(gA, refA), [gA, refA]); const rotB = useMemo(() => rotors(gB, refB), [gB, refB]);
  const ext = useMemo(() => Math.max(...Object.values(refA).map((p) => Math.hypot(...p))) + 0.5, [refA]); const d = Math.max(2.0, ext * 0.85 + 0.5);
  const S = useRef(null); const api = useRef(null); const [, setTick] = useState(0); const bump = () => setTick((t) => t + 1);
  if (!S.current) S.current = { A: { pose: newPose([generate ? 0 : -d, 0, 0]), phi: {} }, B: { pose: reflectPose(newPose([-d, 0, 0])), phi: {} }, view: initialView ?? (mirrorB ? "mirror" : "free"), generated: !generate, sel: "A", rot: { A: rotA[0]?.id ?? null, B: rotB[0]?.id ?? null }, fb: null, res: null, spin: "idle", speed: 60, anim: null };
  const st = S.current;
  const dA = useMemo(() => makeDesc("A", { graph: gA, coords: refA }, st.A.pose), [gA, refA]); // eslint-disable-line react-hooks/exhaustive-deps
  const dB = useMemo(() => makeDesc("B", { graph: gB, coords: refB }, st.B.pose), [gB, refB]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tool, setTool] = useState("rotate"); const [moveMode, setMoveMode] = useState("free"); const [opacity, setOpacity] = useState(0.55); const [plane, setPlane] = useState(true); const [more, setMore] = useState(false); const [revealed, setRevealed] = useState(false); const [lbl, setLbl] = useState(false); const [cen, setCen] = useState(null); const [bondsOpen, setBondsOpen] = useState(false); const [fitN, setFitN] = useState(0); const refit = () => setFitN((n) => n + 1);
  const centreA = useMemo(() => stereocentres(gA)[0] ?? gA.atoms.find((x) => x.el === "C")?.id, [gA]);

  const refresh = useCallback(() => {
    if (st.view === "mirror" && mirrorB) { if (st.generated && st.A.pose.pos[0] > -d) st.A.pose = { pos: [-d, st.A.pose.pos[1], st.A.pose.pos[2]], quat: st.A.pose.quat }; st.B.pose = reflectPose(st.A.pose); st.B.phi = mirrorPhi(st.A.phi); } // the original always stays on its own side of the mirror plane
    dA.coords = posedConformer(refA, rotA, st.A.phi); dB.coords = posedConformer(refB, rotB, st.B.phi); dA.pose = st.A.pose; dB.pose = st.B.pose;
    st.fb = st.view === "overlay" && st.generated ? alignmentFeedback(gA, worldCoords(dA.coords, dA.pose), gB, worldCoords(dB.coords, dB.pose)) : null;
    api.current?.invalidate?.(); bump();
  }, [dA, dB, refA, refB, rotA, rotB, gA, gB, mirrorB, st, d]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { st.A.phi = {}; st.B.phi = {}; st.res = null; st.rot = { A: rotA[0]?.id ?? null, B: rotB[0]?.id ?? null }; stopSpin(); setCen(null); refresh(); }, [a.model, b.model, mirrorB]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => { st.anim?.(); }, [st]);

  const changed = () => { st.res = null; refresh(); };
  const recentre = () => { const o = st.A.pose.pos; const k = (m) => ({ pos: [m.pose.pos[0] - o[0], m.pose.pos[1] - o[1], m.pose.pos[2] - o[2]], quat: m.pose.quat }); st.B.pose = k(st.B); st.A.pose = k(st.A); }; // keep the overlapped pair in the middle of the stage
  const stopAnim = () => { st.anim?.(); st.anim = null; };
  const cp = (m) => ({ pose: { pos: [...m.pose.pos], quat: [...m.pose.quat] }, phi: { ...m.phi } });
  const snap = () => ({ A: cp(st.A), B: cp(st.B), sel: st.sel, view: st.view });
  /** The canonical mirror layout: the original on the negative side of the mirror plane (x = 0) at distance d, the image its exact reflection.  Orientation and conformation of the original are kept. */
  const canonMirror = () => { st.A.pose = { pos: [-d, 0, 0], quat: st.A.pose.quat }; st.B.pose = reflectPose(st.A.pose); st.B.phi = mirrorPhi(st.A.phi); };
  const setView = (v) => {
    if (v === st.view) return; stopAnim(); stopSpin();
    if (st.view === "mirror" && mirrorB) { st.B.pose = reflectPose(st.A.pose); st.B.phi = mirrorPhi(st.A.phi); } // the image as seen stays exactly where it was
    st.back = snap(); // what a second click on Overlay / Free restores
    if (v === "mirror") { st.sel = "A"; if (mirrorB) canonMirror(); } // entering Mirror View ALWAYS restores the separated layout, whatever happened in the other views
    st.view = v; st.res = null; refresh(); refit(); };
  /** Toggle rule: pressing the active Overlay (or Free) view again returns to the exact view and poses it was entered from. */
  const toggleView = (v) => {
    if (v !== st.view) { setView(v); return; }
    if (!(v === "overlay" || (v === "free" && mirrorB))) return; const b = st.back; if (!b || b.view === v) return;
    stopAnim(); stopSpin(); st.A = b.A; st.B = b.B; st.sel = b.sel; st.view = b.view; st.back = null; st.res = null; refresh(); refit(); };
  const generateImage = () => { if (st.generated) return; st.gen = snap(); st.A.pose = { pos: [st.A.pose.pos[0] - d, st.A.pose.pos[1], st.A.pose.pos[2]], quat: st.A.pose.quat }; st.generated = true; st.view = mirrorB ? "mirror" : st.view; if (mirrorB) canonMirror(); refresh(); refit(); };
  /** Toggle rule: a second press removes the image and returns to the exact state before it was generated. */
  const removeImage = () => { if (!st.generated || !generate) return; stopAnim(); stopSpin(); const g = st.gen; if (g) { st.A = g.A; st.B = g.B; st.sel = g.sel; st.view = g.view; } else { st.A.pose = newPose([0, 0, 0], st.A.pose.quat); } st.generated = false; st.res = null; st.back = null; st.gen = null; refresh(); refit(); };
  const toggleImage = () => (st.generated ? removeImage() : generateImage());
  const reset = () => { stopAnim(); stopSpin(); st.A = { pose: newPose([generate ? 0 : -d, 0, 0]), phi: {} }; st.B = { pose: reflectPose(newPose([-d, 0, 0])), phi: {} }; if (!mirrorB) st.B.pose = newPose([d, 0, 0]); st.res = null; st.sel = "A"; st.generated = !generate; st.view = initialView ?? (mirrorB ? "mirror" : "free"); st.back = null; st.gen = null; refresh(); refit(); };

  // ---- whole-molecule drag (rotate / move) ----
  const drag = useMemo(() => ({ accepts: (p) => (p.model === "A" ? true : st.generated && st.view !== "mirror"),
    drag: (p, dx, dy, ev, basis) => { const m = st[p.model]; st.sel = p.model; if (tool === "rotate") m.pose = { pos: m.pose.pos, quat: dragRotate(m.pose.quat, dx, dy, basis) }; else m.pose = { pos: dragMove(m.pose.pos, dx, dy, basis, moveMode), quat: m.pose.quat }; st.res = null; refresh(); }, end() { bump(); } }), [tool, moveMode, refresh, st]); // eslint-disable-line react-hooks/exhaustive-deps
  const moveAxis = (axis, dist) => { const m = st[st.sel]; const v = [...m.pose.pos]; v["xyz".indexOf(axis)] += dist; m.pose = { pos: v, quat: m.pose.quat }; changed(); };
  const rotateBy = (axis, deg) => { const m = st[st.sel]; m.pose = { pos: m.pose.pos, quat: rotateAxis(m.pose.quat, WORLD_AXES[axis], deg) }; changed(); };
  const alignCentres = () => { const A = worldCoords({ c: dA.coords[centreA] }, dA.pose).c; const q = st.B.pose.quat; const w = worldCoords({ c: dB.coords[centreA] }, { pos: [0, 0, 0], quat: q }).c; st.B.pose = { pos: sub(A, w), quat: q }; if (st.view === "mirror") st.view = "overlay"; recentre(); st.res = null; refresh(); refit(); };

  // ---- internal bond rotation ----
  const list = (m) => (m === "A" ? rotA : rotB); const stopSpin = () => { st.spinOff?.(); st.spinOff = null; st.spin = "idle"; };
  const selRotor = () => list(st.sel).find((r) => r.id === st.rot[st.sel]);
  const setPhi = (v) => { const r = selRotor(); if (!r) return; if (st.spin === "spinning") { st.spinOff?.(); st.spinOff = null; st.spin = "paused"; } const m = st.view === "mirror" ? "A" : st.sel; st[m].phi = { ...st[m].phi, [r.id]: wrap360(v) }; changed(); };
  const spinStart = () => { const r = selRotor(); if (!r) return; st.spinOff?.(); st.spin = "spinning"; const m = st.view === "mirror" ? "A" : st.sel;
    st.spinOff = addTicker((dt) => { st[m].phi = { ...st[m].phi, [r.id]: wrap360((st[m].phi[r.id] ?? 0) + st.speed * dt) }; st.res = null; refresh(); }); bump(); };
  const spinPause = () => { st.spinOff?.(); st.spinOff = null; st.spin = "paused"; bump(); };
  const resetBond = () => { const r = selRotor(); if (!r) return; stopSpin(); const m = st.view === "mirror" ? "A" : st.sel; const p = { ...st[m].phi }; delete p[r.id]; st[m].phi = p; changed(); };
  const onBond = useCallback((bondId, key) => { if (key === "B" && st.view === "mirror") { key = "A"; } const r = list(key).find((x) => x.id === bondId); if (!r) return; st.sel = key; st.rot[key] = bondId; stopSpin(); bump(); }, [st, rotA, rotB]); // eslint-disable-line react-hooks/exhaustive-deps
  const onAtom = useCallback((id) => { if (stereocentres(gA).includes(id)) setCen(id); }, [gA]);
  const selectMol = (m) => { if (st.view === "mirror" && m === "B") return; st.sel = m; bump(); };

  // ---- superimposition attempt (Horn / Kabsch, proper rotation) ----
  const animateTo = (pose, phi, secs = 1.3) => { stopAnim(); const p0 = st.B.pose; const f0 = { ...st.B.phi }; const ids = rotB.map((r) => r.id);
    if (reduced) { st.B.pose = pose; st.B.phi = phi; recentre(); refresh(); refit(); return; } let t = 0;
    st.anim = addTicker((dt) => { t += dt / secs; const k = ease(t); st.B.pose = lerpPose(p0, pose, k); const nphi = {}; for (const id of ids) nphi[id] = wrap360((f0[id] ?? 0) + angDiff(f0[id] ?? 0, phi[id] ?? 0) * k); st.B.phi = nphi; refresh(); if (t >= 1) { st.B.pose = pose; st.B.phi = phi; stopAnim(); recentre(); refresh(); refit(); } }); };
  const trySuper = () => {
    if (!st.generated) return; if (st.view !== "overlay") setView("overlay"); stopSpin(); stopAnim();
    const wA = worldCoords(dA.coords, dA.pose); let fit = bestSuperposition(gA, wA, gB, dB.coords); let phi = { ...st.B.phi }; let how = "rigid";
    if (fit.ok && fit.rmsd > OK_RMS) { const r = matchConformation(gA, wA, gB, refB, rotB, st.B.phi); if (r.fit.ok && r.fit.rmsd < fit.rmsd) { fit = r.fit; phi = r.phi; how = "bonds"; } }
    if (!fit.ok) { st.res = { ok: false, text: "These two molecules have different connectivity, so they cannot be superimposed atom for atom.", how: "none" }; bump(); return; }
    const v = stereoVerdict(gA, dA.coords, gB, dB.coords); const ok = fit.rmsd <= OK_RMS; const bad = Math.round(Math.min(1, fit.rmsd / 1.2) * 100);
    st.res = ok ? { ok: true, how, rmsd: fit.rmsd, verdict: v, text: how === "rigid" ? "Superimposed: every atom of the second model lies on its partner after one rigid rotation and movement (a proper rotation; a reflection is never used)." : "Superimposed after turning the second model about its single bonds into the same shape. Rotating about single bonds changes the conformation, never the configuration, so this is allowed." }
      : { ok: false, how, rmsd: fit.rmsd, verdict: v, text: `Not superimposable: after the best rotation and movement, and after trying rotations about every single bond, the models still differ (RMS deviation ${fit.rmsd.toFixed(2)} Å, mismatch about ${bad}%). ${v.relation === "identical" ? "The stereo analysis says they are the same stereoisomer: this search could not find the matching shape, so rotate bonds by hand." : `The stereo analysis shows why: they are ${v.text}.`}` };
    animateTo(poseFromFit(fit), phi); };

  // ---- derived facts ----
  const wA = worldCoords(dA.coords, dA.pose); void wA;
  const verdict = useMemo(() => stereoVerdict(gA, dA.coords, gB, dB.coords), [gA, gB, dA.coords, dB.coords]); // eslint-disable-line react-hooks/exhaustive-deps
  const cents = stereocentres(gA); const lab = (g, c) => cents.map((id) => rsLabel(g, c, id));
  const fb = st.fb; const view = st.view; const showB = st.generated;
  const styles = useMemo(() => { const out = { A: {}, B: {} };
    if (fb?.ok) { for (const [key, g] of [["A", gA], ["B", gB]]) { const h = new Map(); for (const at of g.atoms) h.set(at.id, fb.aligned.has(at.id) ? GREEN : ORANGE); out[key].atomHalo = h; } }
    if (markCentres && !fb?.ok) for (const [key, g] of [["A", gA], ["B", gB]]) { const h = new Map(); for (const id of stereocentres(g)) h.set(id, id === cen ? "#38bdf8" : "#a78bfa"); out[key].atomHalo = h; }
    out.B.opacity = view === "overlay" ? opacity : 1; const sel = view === "mirror" ? null : st.sel; const bondOf = (m) => (st.rot[m] ? new Map([[st.rot[m], "#38bdf8"]]) : null);
    out.A.bondHalo = bondOf("A"); if (view !== "mirror") out.B.bondHalo = bondOf("B"); else out.B.bondHalo = bondOf("A"); void sel; return out; }, [fb, view, opacity, st.sel, st.rot.A, st.rot.B, gA, gB, cen, markCentres]); // eslint-disable-line react-hooks/exhaustive-deps
  const nameA = nameOf(a.model, dA.coords); const nameB = nameOf(b.model, dB.coords);
  const sep = (k) => Math.max(...[st.A.pose.pos[k], st.B.pose.pos[k]].map(Math.abs)); const halfW = sep(0) + ext * 0.95 + 0.4; const radius = ext * 0.85 + 0.5 + Math.max(sep(1), sep(2)); const models = useMemo(() => (showB ? [dA, dB] : [dA]), [showB, dA, dB]);
  const scene = useMemo(() => (<MirrorPlane show={plane && showB && view === "mirror"} size={[ext * 1.9, ext * 2.4]} />), [plane, showB, view, ext]);
  const rA = rotA.find((r) => r.id === st.rot.A); const rB = rotB.find((r) => r.id === st.rot[st.sel === "B" && view !== "mirror" ? "B" : "A"]);
  const curRotor = view === "mirror" ? rA : st.sel === "A" ? rA : rB; const curPhi = view === "mirror" || st.sel === "A" ? st.A.phi[curRotor?.id] ?? 0 : st.B.phi[curRotor?.id] ?? 0;
  const rotList = view === "mirror" || st.sel === "A" ? rotA : rotB;

  useEffect(() => { hooks.current = { kind: testKind, view: () => st.view, setView, toggleView, generate: generateImage, removeImage, toggleImage, generated: () => st.generated, trySuper, alignCentres, reset, rotateBy, state: () => st, descs: () => ({ A: dA, B: dB }), feedback: () => st.fb, verdict: () => verdict, result: () => st.res, select: selectMol, selectBond: (m, id) => onBond(id, m), rotors: () => ({ A: rotA, B: rotB }),
    openBonds: setBondsOpen, setPhi, spinStart, spinPause, resetBond, setOpacity, opacity: () => opacity, setTool, setMoveMode, selectCentre: setCen, centreSel: () => cen, moveBy: (dx, dy) => { const m = st[st.sel]; m.pose = { pos: dragMove(m.pose.pos, dx, dy, { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], worldPerPixel: 0.01 }, moveMode), quat: m.pose.quat }; changed(); }, moveAxis, setPose: (m, pose) => { st[m].pose = pose; changed(); }, api: () => api.current, advance: stepClock, centre: () => centreA, ...(flipHook ?? {}) }; return () => { hooks.current = null; }; });

  const toolbar = (<>
    {toolbarLead}
    {generate && <Btn icon={FlipHorizontal2} onClick={toggleImage} on={st.generated} testId="generate-mirror" title={st.generated ? "Press again to remove the mirror image and return to the single molecule" : undefined}>{st.generated ? "Hide mirror image" : "Generate mirror image"}</Btn>}
    {showB && (<>
      <Seg label="View mode" value={view} onChange={toggleView} testId="view-mode" options={[...(mirrorB ? [{ id: "mirror", label: "Mirror View" }] : []), { id: "free", label: "Free Manipulation" }, { id: "overlay", label: "Overlay View" }]} />
      <Btn icon={Sparkles} onClick={trySuper} testId="try-super" title="Find the best proper rotation (never a reflection) and, if needed, rotations about single bonds">Try superimposition</Btn></>)}
    <Seg label="Dragging a molecule" value={tool} onChange={setTool} testId="drag-tool" options={[{ id: "rotate", label: "Rotate" }, { id: "move", label: "Move" }]} />
    {tool === "move" && <Seg label="Movement" value={moveMode} onChange={setMoveMode} testId="move-mode" options={MOVES} />}
    {showB && view !== "mirror" && <Seg label="Selected molecule" value={st.sel} onChange={selectMol} testId="sel-mol" options={[{ id: "A", label: label[0] }, { id: "B", label: label[1] }]} />}
    {showB && view !== "mirror" && <Btn icon={Crosshair} onClick={alignCentres} testId="align-centres" title="Move the second molecule so that the two central carbons coincide (no rotation is changed)">Align centres</Btn>}
    <Btn icon={RotateCcw} onClick={reset} testId="reset">Reset</Btn>
    {rotList.length > 0 && <Btn icon={bondsOpen ? ChevronUp : ChevronDown} onClick={() => setBondsOpen(!bondsOpen)} on={bondsOpen} testId="bond-toggle" aria-expanded={bondsOpen}>Bond rotation</Btn>}
    <Btn icon={more ? ChevronUp : ChevronDown} onClick={() => setMore(!more)} on={more} testId="more-controls" aria-expanded={more}>More controls</Btn>
    {more && (<div className="iso-more" data-testid="more-panel">
      {mirrorB && showB && <Toggle checked={plane} onChange={setPlane} testId="show-plane">Show mirror plane</Toggle>}
      <Toggle checked={lbl} onChange={setLbl} testId="labels">Atom labels</Toggle>
      {view === "overlay" && <label className="iso-slider">Second model opacity <input type="range" min="0.2" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} aria-valuetext={`${Math.round(opacity * 100)} percent`} data-testid="opacity" /><output>{Math.round(opacity * 100)}%</output></label>}
      <span className="iso-xyz" role="group" aria-label="Turn the selected molecule about a fixed axis">Turn selected {["x", "y", "z"].map((ax) => (<span key={ax}><Btn onClick={() => rotateBy(ax, -15)} label={`Turn ${ax.toUpperCase()} axis minus 15 degrees`} testId={`rot-${ax}-minus`}>{ax.toUpperCase()}−</Btn><Btn onClick={() => rotateBy(ax, 15)} label={`Turn ${ax.toUpperCase()} axis plus 15 degrees`} testId={`rot-${ax}-plus`}>{ax.toUpperCase()}+</Btn></span>))}</span>
      <span className="iso-xyz" role="group" aria-label="Move the selected molecule along a fixed axis">Move selected {["x", "y", "z"].map((ax) => (<span key={ax}><Btn onClick={() => moveAxis(ax, -0.5)} label={`Move along ${ax.toUpperCase()} axis, negative`} testId={`move-${ax}-minus`}>{ax.toUpperCase()}−</Btn><Btn onClick={() => moveAxis(ax, 0.5)} label={`Move along ${ax.toUpperCase()} axis, positive`} testId={`move-${ax}-plus`}>{ax.toUpperCase()}+</Btn></span>))}</span>
      <Btn icon={RotateCcw} onClick={() => api.current?.reset?.()} testId="reset-camera">Reset camera</Btn>
    </div>)}
    {rotList.length > 0 && bondsOpen && (<div className="iso-bondpanel" data-testid="bond-panel" role="group" aria-label="Rotate about a single bond">
      <span className="iso-bondlead">Bond rotation{view !== "mirror" && showB ? ` (${st.sel === "A" ? label[0] : label[1]})` : ""}: click a bond in the model or choose</span>
      {rotList.map((r) => (<button type="button" key={r.id} className={"iso-chip" + (curRotor?.id === r.id ? " is-on" : "")} aria-pressed={curRotor?.id === r.id} onClick={() => onBond(r.id, view === "mirror" ? "A" : st.sel)} data-testid={`rotor-${r.n}`}>{r.label}</button>))}
      <Btn icon={Play} onClick={spinStart} disabled={reduced || st.spin === "spinning"} testId="bond-spin" title={reduced ? "Reduced motion is on: use the slider" : undefined}>{st.spin === "paused" ? "Resume" : "Spin"}</Btn><Btn icon={Pause} onClick={spinPause} disabled={st.spin !== "spinning"} testId="bond-pause">Pause</Btn>
      <label className="iso-slider">Turn <input type="range" min="0" max="359" step="1" value={Math.round(curPhi)} onChange={(e) => setPhi(Number(e.target.value))} aria-valuetext={`${Math.round(curPhi)} degrees from the starting shape`} data-testid="bond-slider" /><output>{Math.round(curPhi)}°</output></label>
      <Btn onClick={resetBond} testId="bond-reset">Reset selected bond</Btn><Seg label="Spin speed" value={st.speed} onChange={(v) => { st.speed = v; bump(); }} testId="bond-speed" options={SPEEDS} />
    </div>)}
  </>);

  const stage = (<div className="iso-stagewrap" data-testid="pair-stage"><MolStage models={models} styles={styles} apiRef={api} testId="stage" radius={radius} halfW={halfW} fitKey={`${a.model.id ?? "m"}|${b.model.id ?? "m"}|${mirrorB}|${fitN}`} reduced={reduced} drag={drag} onBond={onBond} onAtom={markCentres ? onAtom : undefined} scene3d={scene} labels={lbl} animating={st.spin === "spinning" || !!st.anim} />
    <div className="iso-badges">{showB ? <><span className={"iso-badge" + (view !== "mirror" && st.sel === "A" ? " is-sel" : "")}>{nameA ?? label[0]}</span><span className={"iso-badge" + (view !== "mirror" && st.sel === "B" ? " is-sel" : "")}>{nameB ?? label[1]}</span></> : <span className="iso-badge">{nameA ?? label[0]}</span>}</div></div>);

  const indicator = view === "overlay" && fb?.ok ? (<span className="iso-meter" role="meter" aria-label="Atoms aligned" aria-valuemin={0} aria-valuemax={fb.total} aria-valuenow={fb.count} data-testid="align-meter"><span className="iso-meter-l">Aligned atoms {fb.count} of {fb.total}</span><span className="iso-meter-b"><i style={{ width: `${Math.round((100 * fb.count) / fb.total)}%`, background: fb.all ? GREEN : ORANGE }} /></span></span>) : null;
  const hint = !showB ? <Hint testId="pair-hint">Press Generate mirror image to reflect this molecule in a mirror plane.</Hint>
    : view === "overlay" ? <Hint testId="pair-hint">{fb?.ok ? (fb.all ? `All atoms aligned (within ${ALIGN_TOL} Å): the second model sits exactly on the first.` : `Green halos mark atoms that coincide with their partner, orange halos mark atoms that do not. Drag a molecule onto the other, or press Align centres, then Try superimposition.`) : "These molecules have different connectivity, so no atom-by-atom overlay is possible."}</Hint>
      : view === "mirror" ? <Hint testId="pair-hint">The image on the right is the exact reflection of the original in the mirror plane. Drag the original: the image follows like a real reflection.</Hint>
      : <Hint testId="pair-hint">Drag a molecule to rotate it, or choose Move. Each molecule turns on its own. Click a bond to rotate about it.</Hint>;
  const cenNode = markCentres && !hideCentreInfo && cents.length ? (<p className="iso-hint" data-testid="centre-info" role="status">{cen ? `Selected stereocentre: ${label[0]} ${rsLabel(gA, dA.coords, cen) ?? "?"}${showB ? `, ${label[1]} ${rsLabel(gB, dB.coords, cen) ?? "?"}` : ""}.` : "Click a purple stereocentre in the model (or choose one here) to read its configuration."} {cents.map((id, i) => <button type="button" key={id} className={"iso-chip" + (cen === id ? " is-on" : "")} aria-pressed={cen === id} onClick={() => setCen(id)} data-testid={`centre-btn-${i}`}>Centre {i + 1}</button>)} Configurations: {cents.map((id, i) => `centre ${i + 1} ${rsLabel(gA, dA.coords, id) ?? "?"}${showB ? ` / ${rsLabel(gB, dB.coords, id) ?? "?"}` : ""}`).join("; ")}.</p>) : null;
  const res = st.res; const resNode = res ? <p className={"iso-result " + (res.ok ? "is-ok" : "is-bad")} role="status" data-testid="super-result">{res.text} <span className="iso-note">Limits: one rigid movement plus rotations about single bonds are tried; ring shapes are not changed.</span></p> : null;

  const bpA = a.model.id ? fmtBoiling(a.model.id) : "—"; const bpB = b.mirror ? bpA : b.model.id ? fmtBoiling(b.model.id) : "—";
  const table = showB ? (<CompareTable testId="pair-table" caption={`${label[0]} and ${label[1]} compared`} cols={[{ key: "a", head: label[0] }, { key: "b", head: label[1] }]} rows={[
    { label: "Name", cells: [nameA ?? "—", nameB ?? "—"] },
    { label: "Configuration at each stereocentre", cells: [cents.length ? lab(gA, dA.coords).join(", ") : "no stereocentre", cents.length ? lab(gB, dB.coords).join(", ") : "no stereocentre"] },
    { label: "Chirality", cells: [verdict.aText, verdict.bText] },
    { label: "Second relative to first", cells: ["—", verdict.text] },
    { label: "Superimposed by rotation?", cells: ["—", res ? (res.ok ? (res.how === "bonds" ? "yes, after rotating single bonds" : "yes, rigid motion only") : "no, even with bond rotations") : "not tried yet (press Try superimposition)"] },
    { label: "Boiling point", cells: [bpA, verdict.relation === "enantiomers" ? `${bpB} (enantiomers share it)` : bpB] },
    { label: "Plane-polarised light", cells: [verdict.a === "chiral" ? "rotates it" : "no rotation", verdict.relation === "enantiomers" ? "same angle, opposite direction" : verdict.b === "chiral" ? "rotates it" : "no rotation"] },
    ...(extraTable ?? []) ]} />) : null;
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={tableOverride ?? table} question={question} revealed={revealed} setRevealed={setRevealed} conclusion={conclusion} extra={<>{indicator}{hideHint ? null : hint}{resNode}{cenNode}{extra}</>}>{children}</Workspace>);
}
export { atomLabel };
