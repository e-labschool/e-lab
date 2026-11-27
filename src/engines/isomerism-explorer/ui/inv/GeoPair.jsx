import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, ChevronDown, ChevronUp, Pause, Play, RotateCcw } from "lucide-react";
import { alkeneFrame, attemptTau, coordsTwist, CYCLE_SECONDS, pAxes } from "../../lib/twist.js";
import { makeFlip, shapeName } from "../../lib/ringflip.js";
import { buildModel, displayName } from "../../lib/model.js";
import { cipRank, doubleBondEnds, ezLabel, ringCisTrans, ringFaces, sameSide } from "../../lib/stereo.js";
import { addTicker, stepClock } from "../../lib/clock.js";
import { dragRotate, newPose } from "../../lib/manip.js";
import { elementOf } from "../../../hydrocarbon-studio/lib/molecularGraph.js";
import { fmtBoiling } from "../../data/properties.js";
import { CIS_TRANS_PAIRS, RING_PAIRS } from "../../data/geometrical.js";
import { makeDesc } from "../desc.js";
import { useAttempt } from "../useAttempt.js";
import { Btn, Seg, Toggle, Hint } from "../parts.jsx";
import Workspace from "../Workspace.jsx";
import MolStage from "../../scene/MolStage.jsx";
import { PlaneIndicator } from "../../scene/Overlays.jsx";

// CIS / TRANS PAIRS.  kind = "alkene": two stereoisomeric alkenes, each independently rotatable as a whole molecule (pose), with a RESTRICTED attempt to
// rotate about C=C on the selected one.  kind = "ring": cis / trans ring compounds; six-membered rings can flip (coordinated ring change) and the
// cis / trans relationship is read from the geometry again at every step, so it can be seen to stay the same.
const COL = { same: "#7c3aed", up: "#7c3aed", down: "#0f8f86", axial: "#2563eb", equatorial: "#f59e0b" };
const SPEEDS = [{ id: 0.1, label: "Slow" }, { id: 0.2, label: "Medium" }, { id: 0.4, label: "Fast" }];
const heavyOf = (g, id) => g.atoms.find((a) => a.id === id).el !== "H";

export default function GeoPair({ ctx, kind }) {
  const { reduced, present, hooks, layout } = ctx; const pairs = kind === "ring" ? RING_PAIRS : CIS_TRANS_PAIRS;
  const [pid, setPid] = useState(pairs[0].id); const pair = pairs.find((p) => p.id === pid); const [sel, setSel] = useState(0); const [tool, setTool] = useState("orbit"); const [hl, setHl] = useState(kind === "ring" ? "faces" : "subs"); const [plane, setPlane] = useState(false); const [more, setMore] = useState(false); const [revealed, setRevealed] = useState(false); const [tick, setTick] = useState(0);
  const api = useRef(null);
  // ---- models ----
  const six = kind === "ring" && pair.flip; const flips = useMemo(() => (six ? [makeFlip(pair.a), makeFlip(pair.b)] : null), [six, pair]);
  const frames = useMemo(() => (kind === "alkene" ? [alkeneFrame(pair.a), alkeneFrame(pair.b)] : null), [kind, pair]);
  const models = useMemo(() => [pair.a, pair.b].map((id) => buildModel(id)), [pair]);
  const descs = useMemo(() => { const base = frames ? frames.map((F, i) => ({ graph: F.graph, coords: F.ref })) : flips ? flips.map((f) => ({ graph: f.graph, coords: f.coordsAt(0) })) : models.map((m) => ({ graph: m.graph, coords: m.coords }));
    const half = frames ? frames[0].extent.halfX : flips ? flips[0].extent.halfR : Math.max(...Object.values(models[0].coords).map((p) => Math.abs(p[0]))); const dx = half + 0.9;
    return base.map((b, i) => makeDesc(i ? "B" : "A", b, newPose([i ? dx : -dx, 0, 0]))); }, [frames, flips, models]);
  const halfW = useMemo(() => Math.abs(descs[1].pose.pos[0]) + (frames ? frames[0].extent.halfX : flips ? flips[0].extent.halfR : 2.2) + 0.5, [descs, frames, flips]);
  const radius = frames ? frames[0].extent.radial + 0.7 : flips ? flips[0].extent.halfH + 0.8 : 2.6;
  // ---- state: twist attempt (alkene) / flip coordinate (ring) ----
  const [s, setS] = useState(0); const [mode, setMode] = useState("idle"); const [speed, setSpeed] = useState(0.2); const st = useRef({ s: 0, speed: 0.2, dir: 1 }); const off = useRef(null);
  const applyTwist = useCallback((p) => { const tau = attemptTau(p); descs.forEach((d, i) => { d.coords = i === sel ? coordsTwist(frames[i], tau) : frames[i].ref; }); api.current?.invalidate?.(); setTick((t) => t + 1); }, [descs, frames, sel]);
  const A = useAttempt({ seconds: CYCLE_SECONDS, loop: false, apply: kind === "alkene" ? applyTwist : undefined });
  const applyFlip = useCallback((v) => { const c = Math.min(1, Math.max(0, v)); st.current.s = c; descs.forEach((d, i) => { d.coords = flips[i].coordsAt(c); }); setS(c); api.current?.invalidate?.(); }, [descs, flips]);
  const stopFlip = useCallback(() => { off.current?.(); off.current = null; }, []);
  useEffect(() => () => stopFlip(), [stopFlip]);
  useEffect(() => { stopFlip(); setMode("idle"); if (flips) applyFlip(0); if (frames) { A.reset(); descs.forEach((d, i) => { d.coords = frames[i].ref; }); } setSel(0); }, [pid]); // eslint-disable-line react-hooks/exhaustive-deps
  const runFlip = useCallback(() => { stopFlip(); off.current = addTicker((dt) => { const n = st.current.s + st.current.dir * st.current.speed * dt; if (n >= 1 || n <= 0) { applyFlip(n >= 1 ? 1 : 0); stopFlip(); setMode("idle"); } else applyFlip(n); }); }, [applyFlip, stopFlip]);
  const play = () => { st.current.dir = st.current.s > 0.999 ? -1 : 1; setMode("playing"); runFlip(); }; const pauseF = () => { stopFlip(); setMode("paused"); }; const resumeF = () => { setMode("playing"); runFlip(); }; const resetF = () => { stopFlip(); setMode("idle"); st.current.dir = 1; applyFlip(0); };
  const gotoF = (v) => { if (off.current) { stopFlip(); setMode("paused"); } applyFlip(v); };
  const switchConfig = () => { if (kind === "alkene") { A.reset(); descs.forEach((d, i) => { d.coords = frames[i].ref; }); } setSel(sel ? 0 : 1); api.current?.invalidate?.(); };
  // ---- drag whole molecule ----
  const drag = useMemo(() => (tool === "rotate" ? { accepts: (p) => descs.some((d) => d.key === p.model), drag: (p, dx, dy, ev, basis) => { const d = descs.find((x) => x.key === p.model); d.pose.quat = dragRotate(d.pose.quat, dx, dy, basis); }, end() { setTick((t) => t + 1); } } : null), [tool, descs]);
  const resetPose = () => { descs.forEach((d) => { d.pose.quat = [0, 0, 0, 1]; }); api.current?.invalidate?.(); setTick((t) => t + 1); };
  // ---- derived facts (always from the CURRENT geometry) ----
  const info = descs.map((d, i) => { const g = d.graph; const c = d.coords;
    if (kind === "alkene") { const F = frames[i]; const ends = doubleBondEnds(g, F.bond.id); const pick = ends.map((e) => { const subs = e.subs.filter((x) => heavyOf(g, x)); if (subs.length === 2) { const r = cipRank(g, e.carbon, e.subs, e === ends[0] ? ends[1].carbon : ends[0].carbon); return r.tie ? subs[0] : r.order[0]; } return subs[0]; }).filter(Boolean);
      const same = pick.length === 2 ? sameSide(c, F.bond, pick[0], pick[1]) : null; return { name: displayName(models[i], { stereo: true }), ez: ezLabel(g, c, F.bond.id), pick, relation: same == null ? "—" : same ? "same side" : "opposite sides", bp: fmtBoiling(pair[i ? "b" : "a"]) }; }
    const faces = ringFaces(g, c); const rid = [...faces.keys()]; const ct = ringCisTrans(g, c, rid[0], rid[1]); return { name: pair[i ? "b" : "a"], rid, faces, ct, bp: fmtBoiling(pair[i ? "b" : "a"]) }; });
  const flipInfo = flips ? flips.map((f) => ({ now: f.classify(s).filter((c) => c.el !== "H"), a: f.classify(0).filter((c) => c.el !== "H"), b: f.classify(1).filter((c) => c.el !== "H") })) : null;
  // ---- styles ----
  const styles = useMemo(() => { const out = {}; descs.forEach((d, i) => { const ah = new Map(); const bh = new Map(); const g = d.graph;
    if (kind === "alkene") { const F = frames[i]; bh.set(F.bond.id, "#38bdf8"); if (hl === "subs") for (const x of info[i].pick) ah.set(x, "#f59e0b"); }
    else if (hl === "faces") { const faces = ringFaces(g, d.coords); for (const [rid, f] of faces) { const bond = g.bonds.find((b) => (b.a === rid && b.b === f.sub) || (b.b === rid && b.a === f.sub)); if (bond) bh.set(bond.id, f.side > 0 ? COL.up : COL.down); ah.set(f.sub, f.side > 0 ? COL.up : COL.down); } }
    else if (hl === "axeq" && flips) for (const c of flipInfo[i].now) { if (!c.position) continue; const bond = g.bonds.find((b) => (b.a === c.ring && b.b === c.atom) || (b.b === c.ring && b.a === c.atom)); if (bond) bh.set(bond.id, COL[c.position]); }
    out[d.key] = { atomHalo: ah, bondHalo: bh }; }); return out; }, [descs, frames, flips, kind, hl, tick, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const planes = kind === "alkene" ? descs.map((d, i) => <PlaneIndicator key={d.key} desc={d} show={plane} size={[halfW * 0.55, radius * 1.9]} getPlane={() => { const F = frames[i]; const ax = pAxes(F, d.coords); const A0 = d.coords[F.a]; const B0 = d.coords[F.b]; return { centre: [(A0[0] + B0[0]) / 2, (A0[1] + B0[1]) / 2, (A0[2] + B0[2]) / 2], normal: ax.a.axis, u: [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]] }; }} />) : null;
  const scene = useMemo(() => (planes ? <>{planes}</> : null), [plane, descs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (reduced) setMore(true); }, [reduced]);
  useEffect(() => { hooks.current = { kind, pair: () => pid, sel: () => sel, descs: () => descs, info: () => info, flipInfo: () => flipInfo, s: () => st.current.s, mode: () => (kind === "alkene" ? A.mode : mode), attempt: A, play, pauseF, resumeF, resetF, gotoF, switchConfig, setPair: setPid, setSel, setTool, setHl, setPlane, resetPose, api: () => api.current, advance: stepClock, twist: () => attemptTau(A.phaseNow()), plane: () => plane, hl: () => hl }; return () => { hooks.current = null; }; });
  // ---- UI ----
  const names = info.map((x) => x.name); const note = hl === "faces" ? <span className="iso-legend"><i style={{ background: COL.up }} />face 1<i style={{ background: COL.down }} />face 2</span> : hl === "axeq" ? <span className="iso-legend"><i style={{ background: COL.axial }} />axial<i style={{ background: COL.equatorial }} />equatorial</span> : null;
  const stage = (<div className="iso-stagewrap" data-testid="geo-stage"><MolStage models={descs} styles={styles} apiRef={api} testId="stage" radius={radius} halfW={halfW} fitKey={`${kind}|${pid}`} reduced={reduced} drag={drag} animating={mode === "playing" || A.mode === "running"} scene3d={scene} />
    <div className="iso-badges">{descs.map((d, i) => <span key={d.key} className={"iso-badge" + (kind === "alkene" && sel === i ? " is-sel" : "")}>{names[i]}{kind === "alkene" && sel === i ? " (selected)" : ""}</span>)}</div></div>);
  const toolbar = (<>
    <Seg label={kind === "ring" ? "Compound" : "Alkene"} value={pid} onChange={setPid} testId="pair" options={pairs.map((p) => ({ id: p.id, label: p.label }))} />
    {kind === "alkene" && (<><Seg label="Select isomer" value={String(sel)} onChange={(v) => { if (Number(v) !== sel) switchConfig(); }} testId="select-isomer" options={[{ id: "0", label: info[0].ez === "Z" ? "Z (cis)" : "cis" }, { id: "1", label: info[1].ez === "E" ? "E (trans)" : "trans" }].map((o, i) => ({ id: o.id, label: names[i] ? o.label : o.label }))} />
      <Btn icon={ArrowLeftRight} onClick={switchConfig} testId="switch-config">Switch configuration</Btn>
      <Btn icon={Play} onClick={A.start} disabled={reduced || A.mode !== "idle"} testId="attempt" title={reduced ? "Reduced motion is on: use the progress slider under More controls." : undefined}>Attempt rotation about C=C</Btn></>)}
    {six && (<><Btn icon={Play} onClick={play} disabled={reduced || mode === "playing" || mode === "paused"} testId="flip-play">Ring flip</Btn><Btn icon={Pause} onClick={pauseF} disabled={mode !== "playing"} testId="flip-pause">Pause</Btn><Btn icon={Play} onClick={resumeF} disabled={reduced || mode !== "paused"} testId="flip-resume">Resume</Btn><Btn icon={RotateCcw} onClick={resetF} testId="flip-reset">Reset</Btn></>)}
    <Seg label="Mouse drag" value={tool} onChange={setTool} testId="tool" options={[{ id: "orbit", label: "Orbit camera" }, { id: "rotate", label: "Rotate molecule" }]} />
    <Btn icon={more ? ChevronUp : ChevronDown} onClick={() => setMore(!more)} on={more} testId="more-controls" aria-expanded={more}>More controls</Btn>
    {more && (<div className="iso-more" data-testid="more-panel">
      <Seg label="Highlight" value={hl} onChange={setHl} testId="hl" options={kind === "alkene" ? [{ id: "none", label: "None" }, { id: "subs", label: "Substituents" }] : [{ id: "none", label: "None" }, { id: "faces", label: "Same / opposite faces" }, ...(six ? [{ id: "axeq", label: "Axial / equatorial" }] : [])]} />
      {kind === "alkene" && <Toggle checked={plane} onChange={setPlane} testId="plane">Show molecular plane</Toggle>}
      {kind === "alkene" && <label className="iso-slider">Attempt progress <input type="range" min="0" max="99" value={Math.round(A.phase * 100)} onChange={(ev) => A.setPhase(Number(ev.target.value) / 100)} data-testid="phase-slider" aria-valuetext={`${Math.round(A.phase * 100)} percent of one attempt`} /><output>{Math.round(A.phase * 100)}%</output></label>}
      {six && <Seg label="Ring-flip speed" value={speed} onChange={(v) => { st.current.speed = v; setSpeed(v); }} testId="speed" options={SPEEDS} />}
      {six && <label className="iso-slider">Ring-flip position <input type="range" min="0" max="1" step="0.005" value={s} onChange={(ev) => gotoF(Number(ev.target.value))} data-testid="flip-slider" aria-valuetext={`${shapeName(s).name}`} /><output>{Math.round(s * 100)}%</output></label>}
      <Btn icon={RotateCcw} onClick={resetPose} testId="reset-pose">Reset orientation</Btn><Btn icon={RotateCcw} onClick={() => api.current?.reset?.()} testId="reset-camera">Reset camera</Btn>
    </div>)}
  </>);
  const rows = kind === "alkene" ? [
    ["Name", ...info.map((x) => x.name)], ["E / Z (from CIP priorities)", ...info.map((x) => x.ez ?? "—")], ["Highlighted groups are on", ...info.map((x) => x.relation)], ["Same compound?", "no: different stereoisomers", "no: different stereoisomers"], ["Interconvert by rotating the double bond?", "no: needs the π bond to break", "no: needs the π bond to break"], ["Normal boiling point (verified data only)", ...info.map((x) => x.bp)],
  ] : [
    ["Name", ...info.map((x) => x.name)], ["The two CH₃ groups are", ...info.map((x) => (x.ct === "cis" ? "cis: same face of the ring" : "trans: opposite faces"))],
    ...(flipInfo ? [["Chair (start): positions", ...flipInfo.map((f) => f.a.map((c) => c.position).join(" + "))], ["Chair (flipped): positions", ...flipInfo.map((f) => f.b.map((c) => c.position).join(" + "))], ["After the flip it is still", ...info.map((x) => x.ct)]] : [["Rotation about a ring bond", "blocked: the ring would break", "blocked: the ring would break"]]),
    ["Normal boiling point (verified data only)", ...info.map((x) => x.bp)],
  ];
  const table = (<div className="iso-table-wrap" data-testid="geo-table"><table className="iso-table"><caption className="iso-sr">Comparison of the cis and trans isomers</caption><thead><tr><th scope="col">Property</th><th scope="col">{kind === "ring" ? "Isomer 1" : "Isomer 1"}</th><th scope="col">Isomer 2</th></tr></thead><tbody>{rows.map((r) => <tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table></div>);
  const msg = kind === "alkene" && A.shown ? "Rotation is restricted because twisting disrupts the π bonding interaction. The selected molecule springs back; the picture is conceptual, not a real trajectory." : null;
  const extra = (<>{msg ? <Hint testId="restricted-msg">{msg}</Hint> : kind === "alkene" ? <Hint testId="restricted-msg">Drag to look at each molecule from every side (choose Rotate molecule to turn one molecule on its own). Try to rotate about the double bond.</Hint> : <Hint testId="ring-note">{six ? "Press Ring flip and watch: axial and equatorial change places, but cis stays cis and trans stays trans." : "Ring connectivity prevents rotation about a ring bond, so the two groups are locked on the same or opposite faces."}</Hint>}{note}</>);
  const conclusion = kind === "alkene" ? (<p>The two molecules have the same connectivity but their groups sit on the same side (cis) or opposite sides (trans) of the C=C bond. Rotation about the double bond is restricted, so the two forms cannot turn into one another by rotation: they are different compounds with different properties.</p>) : (<p>In a ring the carbon–carbon bonds cannot rotate independently, so substituents stay on the same face (cis) or opposite faces (trans). In cyclohexane the ring flip changes axial to equatorial and back, but up stays up and down stays down: a flip never changes cis into trans.</p>);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question={kind === "ring" ? "Does a ring flip ever turn a cis compound into a trans compound?" : "How do the two isomers differ, and can one turn into the other by rotation?"} revealed={revealed} setRevealed={setRevealed} conclusion={conclusion} extra={extra} />);
}
