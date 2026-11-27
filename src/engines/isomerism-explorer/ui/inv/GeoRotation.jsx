import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from "lucide-react";
import { alkeneFrame, attemptTau, coordsTwist, CYCLE_SECONDS, pAxes, piOverlap, resistance, TAU_MAX } from "../../lib/twist.js";
import { findRotor, coordsAt } from "../../lib/conformer.js";
import { stepClock } from "../../lib/clock.js";
import { newPose } from "../../lib/manip.js";
import { makeDesc, posedAlias } from "../desc.js";
import { useAttempt } from "../useAttempt.js";
import { Btn, Seg, Toggle, Hint } from "../parts.jsx";
import Workspace from "../Workspace.jsx";
import MolStage from "../../scene/MolStage.jsx";
import { Orbitals } from "../../scene/Overlays.jsx";

// ETHANE vs ETHENE.  One authoritative phase drives both molecules: ethane turns a full 360 degrees about its C-C single bond over the cycle, ethene is
// twisted a small amount about C=C with growing resistance and then returns.  The twist is a CONCEPTUAL visualisation of the rotational barrier, not molecular
// dynamics; the molecule never converts cis to trans.  The p orbitals and the pi overlap are derived from the twisted geometry.
const VIEWS = { free: { id: "free", label: "3D Free" }, side: { id: "side", label: "Side", view: { id: "side", dir: [0, -1, 0.0001], up: [0, 0, 1] } }, end: { id: "end", label: "End-on", view: { id: "end", dir: [-1, 0, 0], up: [0, 1, 0], lock: true } } };
const MESSAGE = "Rotation is restricted because twisting disrupts the π bonding interaction.";
const bar = (v, label, testId) => (<span className="iso-meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} data-testid={testId}><span className="iso-meter-l">{label}</span><span className="iso-meter-b"><i style={{ width: `${Math.round(v * 100)}%` }} /></span></span>);

export default function GeoRotation({ ctx }) {
  const { reduced, present, hooks, layout } = ctx; const rotor = useMemo(() => findRotor("ethane"), []); const F = useMemo(() => alkeneFrame("ethene"), []);
  const dEth = useMemo(() => makeDesc("eth", { graph: rotor.graph, coords: coordsAt(rotor, 60) }), [rotor]); const dEne = useMemo(() => makeDesc("ene", { graph: F.graph, coords: F.ref }), [F]);
  const POS = { x: [[-2.7, 0, 0], [2.7, 0, 0]], z: [[0, 0, -2.4], [0, 0, 2.4]] };
  const cells = useMemo(() => ({ sx: posedAlias(dEth, "sx-eth", newPose(POS.x[0])), sy: posedAlias(dEne, "sx-ene", newPose(POS.x[1])), ex: posedAlias(dEth, "ez-eth", newPose(POS.z[0])), ey: posedAlias(dEne, "ez-ene", newPose(POS.z[1])) }), [dEth, dEne]); // eslint-disable-line react-hooks/exhaustive-deps
  const api1 = useRef(null); const api2 = useRef(null);
  const [view, setView] = useState("free"); const [more, setMore] = useState(false); const [orb, setOrb] = useState(false); const [revealed, setRevealed] = useState(false);
  const [vals, setVals] = useState({ theta: 60, tau: 0, overlap: 1 });
  const apply = (p) => { const theta = (60 + 360 * p) % 360; const tau = attemptTau(p); dEth.coords = coordsAt(rotor, theta); dEne.coords = coordsTwist(F, tau); setVals({ theta, tau, overlap: piOverlap(F, dEne.coords) }); api1.current?.invalidate?.(); api2.current?.invalidate?.(); };
  const A = useAttempt({ seconds: CYCLE_SECONDS, loop: true, apply });
  useEffect(() => { if (reduced) setMore(true); }, [reduced]);
  useEffect(() => { hooks.current = { kind: "rotation", phase: () => A.phaseNow(), mode: () => A.mode, vals: () => vals, start: A.start, pause: A.pause, resume: A.resume, reset: A.reset, setPhase: A.setPhase, setView, view: () => view, setOrb, orbitals: () => orb, eth: () => dEth, ene: () => dEne, frame: () => F, api: () => api1.current, advance: stepClock }; return () => { hooks.current = null; }; });
  const res = resistance(vals.tau); const text = A.shown;
  const orbState = useMemo(() => () => { const ax = pAxes(F, dEne.coords); return { ...ax, overlap: piOverlap(F, dEne.coords) }; }, [F, dEne]);
  const mSide = useMemo(() => [cells.sx, cells.sy], [cells]); const mEnd = useMemo(() => [cells.ex, cells.ey], [cells]);
  const stylesFor = useMemo(() => { const bh = new Map([[F.bond.id, "#38bdf8"]]); const eb = new Map([[rotor.graph.bonds.find((b) => (b.a === rotor.a && b.b === rotor.b) || (b.a === rotor.b && b.b === rotor.a)).id, "#38bdf8"]]); return { "sx-ene": { bondHalo: bh }, "ez-ene": { bondHalo: bh }, "sx-eth": { bondHalo: eb }, "ez-eth": { bondHalo: eb } }; }, [F, rotor]);
  const radius = Math.max(F.extent.radial, rotor.extent.radial) + 0.6; const halfW = (view === "end" ? 2.4 + 1.6 : 2.7 + 1.5) + 0.2;
  const mk = (id, models, vw, fit, scene, tid, cap) => (<div className="iso-twincell" key={id}><MolStage models={models} styles={stylesFor} apiRef={id === "a" ? api1 : api2} testId={tid} radius={radius} halfW={halfW} fitKey={`${fit}`} view={vw} reduced={reduced} animating={A.mode === "running"} scene3d={scene} /><span className="iso-badge">{cap}</span></div>);
  const orbSx = useMemo(() => <Orbitals desc={cells.sy} getState={orbState} show={orb} />, [cells, orbState, orb]); const orbEz = useMemo(() => <Orbitals desc={cells.ey} getState={orbState} show={orb} />, [cells, orbState, orb]);
  const stage = (<div className="iso-stagewrap iso-twin" data-testid="geo-stage">{view === "dual" ? (<>{mk("a", mSide, VIEWS.side.view, "dual-a", orbSx, "stage", "Side view: ethane (left), ethene (right)")}{mk("b", mEnd, VIEWS.end.view, "dual-b", orbEz, "stage-2", "End-on view")}</>)
    : view === "end" ? mk("a", mEnd, VIEWS.end.view, "end", orbEz, "stage", "End-on view: ethane (left), ethene (right)") : mk("a", mSide, VIEWS[view].view, view, orbSx, "stage", view === "side" ? "Side view: ethane (left), ethene (right)" : "3D free view: ethane (left), ethene (right)")}</div>);
  const toolbar = (<>
    <Btn icon={Play} onClick={A.start} disabled={reduced || A.mode !== "idle"} title={reduced ? "Reduced motion is on: use the progress slider under More controls." : undefined} testId="attempt">Attempt rotation</Btn>
    <Btn icon={Pause} onClick={A.pause} disabled={A.mode !== "running"} testId="pause">Pause</Btn>
    <Btn icon={Play} onClick={A.resume} disabled={reduced || A.mode !== "paused"} testId="resume">Resume</Btn>
    <Btn icon={RotateCcw} onClick={A.reset} testId="reset">Reset</Btn>
    <Seg label="Viewing option" value={view} onChange={setView} testId="view" options={[...Object.values(VIEWS).map((v) => ({ id: v.id, label: v.label })), { id: "dual", label: "Dual" }]} />
    <Toggle checked={orb} onChange={setOrb} testId="orbitals">Show orbitals</Toggle>
    <Btn icon={more ? ChevronUp : ChevronDown} onClick={() => setMore(!more)} on={more} testId="more-controls" aria-expanded={more}>More controls</Btn>
    {more && (<div className="iso-more" data-testid="more-panel"><label className="iso-slider">Attempt progress <input type="range" min="0" max="99" step="1" value={Math.round(A.phase * 100)} onChange={(ev) => A.setPhase(Number(ev.target.value) / 100)} aria-valuetext={`${Math.round(A.phase * 100)} percent of one attempt`} data-testid="phase-slider" /><output>{Math.round(A.phase * 100)}%</output></label>
      <Btn icon={RotateCcw} onClick={() => api1.current?.reset?.()} testId="reset-camera">Reset camera</Btn></div>)}
  </>);
  const table = (<div className="iso-table-wrap" data-testid="geo-table"><table className="iso-table"><caption className="iso-sr">Ethane and ethene compared</caption><thead><tr><th scope="col">Property</th><th scope="col">Ethane (C–C single bond)</th><th scope="col">Ethene (C=C double bond)</th></tr></thead>
    <tbody><tr><th scope="row">Rotation about the bond now</th><td data-testid="ethane-angle">{vals.theta.toFixed(0)}° (can continue through 360°)</td><td data-testid="ethene-twist">{vals.tau.toFixed(0)}° twist (the picture stops near {TAU_MAX}° and returns)</td></tr>
      <tr><th scope="row">Bonding</th><td>one σ bond: overlap is the same at every angle</td><td>σ bond plus π bond: π overlap falls as the ends twist</td></tr>
      <tr><th scope="row">Outcome</th><td>conformations: the same molecule</td><td>restricted: cis and trans do not interconvert by rotation</td></tr></tbody></table></div>);
  const extra = (<><span className="iso-meters">{bar(vals.overlap, "π overlap", "pi-meter")}{bar(res, "resistance (qualitative)", "res-meter")}</span>{text ? <Hint testId="restricted-msg">{MESSAGE} <span className="iso-note">This is a conceptual picture of the rotational energy barrier, not a trajectory of real molecular motion.</span></Hint> : <Hint testId="restricted-msg">Press Attempt rotation and compare the two molecules.</Hint>}</>);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question="Why can ethane rotate about its C–C bond, while ethene cannot rotate about its C=C bond?" revealed={revealed} setRevealed={setRevealed}
    conclusion={<p>A single (σ) bond looks the same from every angle, so one end of ethane can turn freely relative to the other (with a small energy cost). A double bond also contains a π bond made by sideways overlap of two p orbitals. Twisting one end reduces that overlap (it falls as cos of the twist angle), so rotation costs a large amount of energy: the groups stay in place and the molecule springs back. That is why cis and trans (and E and Z) isomers are different compounds.</p>} extra={extra} />);
}
