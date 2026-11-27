import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, SkipBack, SkipForward, Activity } from "lucide-react";
import { SNAPS, conformationName, energyCurve, energyQual, stepSnap } from "../../lib/conformer.js";
import { stepClock } from "../../lib/clock.js";
import { useRotor } from "../useRotor.js";
import { Btn, Seg, Toggle, Hint } from "../parts.jsx";
import { aliasDesc } from "../desc.js";
import Workspace from "../Workspace.jsx";
import TwinStage from "../TwinStage.jsx";
import EnergyGraph from "../EnergyGraph.jsx";
import NewmanDiagram from "../NewmanDiagram.jsx";

// ETHANE / BUTANE INTERNAL ROTATION.  One authoritative torsion state (useRotor) drives the 3D model in every view, the Newman diagram, the dihedral
// readout, the conformation name, the table and the energy marker.  "Spin" is a controlled educational torsional scan, not molecular dynamics.
const VIEWS = {
  free: { id: "free", label: "3D Free" },
  sawhorse: { id: "sawhorse", label: "Sawhorse", view: { id: "sawhorse", dir: [-0.42, 0.38, 1], up: [0, 1, 0] } },
  newman: { id: "newman", label: "Newman", view: { id: "newman", dir: [-1, 0, 0], up: [0, 1, 0], lock: true } },
};
const SPEEDS = [{ id: 30, label: "Slow" }, { id: 60, label: "Medium" }, { id: 120, label: "Fast" }];
const energyWord = (e) => (e < 0.08 ? "lowest" : e < 0.3 ? "low" : e < 0.7 ? "high" : "highest");
const CONTENT = {
  ethane: {
    title: "Ethane", axis: "the C–C bond", ref: "H–C–C–H",
    question: "Does spinning around the C–C bond change which atoms are bonded to which? Why is one shape more stable than another?",
    tryIt: { text: "Try it: pause ethane in its lowest-energy shape.", done: (n) => n.name === "Staggered" },
    conclusion: <p>Rotation about the C–C single bond changes the <b>shape</b> of ethane but not its connectivity: it is the same molecule in different conformations. The <b>staggered</b> conformations (60°, 180°, 300°) have the lowest energy; the <b>eclipsed</b> ones (0°, 120°, 240°) are higher because the C–H bonds are lined up. The barrier is small, so the bond turns rapidly and the conformations cannot be separated. Rotation about a single bond is not completely free of energy cost.</p>,
  },
  butane: {
    title: "Butane (rotation about C2–C3)", axis: "the central C2–C3 bond", ref: "CH₃–C–C–CH₃",
    question: "Which arrangement of the two methyl groups is the most stable, and which is the least? How many times does it repeat in one full turn?",
    tryIt: { text: "Try it: pause butane with the two methyl groups as far apart as possible.", done: (n) => n.name === "Anti" },
    conclusion: <p>The <b>anti</b> conformation (180°) is lowest in energy: the two CH₃ groups are as far apart as possible. The two <b>gauche</b> conformations (60° and 300°) are local minima, slightly higher. Eclipsed conformations are maxima, and the one with the two CH₃ groups eclipsing (0°) is the highest. All of them are the <b>same molecule</b>; they interconvert by rotation about the central bond and are not separable compounds.</p>,
  },
};
export default function Rotor({ ctx, kind }) {
  const { reduced, present, hooks, layout } = ctx; const C = CONTENT[kind];
  const apiA = useRef(null); const apiB = useRef(null); const apiRefs = useMemo(() => [apiA, apiB], []);
  const R = useRotor(kind, { apiRefs }); const { rotor, desc, angle, mode } = R;
  const [view, setView] = useState("free"); const [more, setMore] = useState(false); const [showGraph, setShowGraph] = useState(false); const [showNewman, setShowNewman] = useState(false); const [hlRef, setHlRef] = useState(true); const [revealed, setRevealed] = useState(false);
  const name = conformationName(kind, angle); const e = energyQual(kind, angle); const curve = useMemo(() => energyCurve(kind), [kind]);
  const bondId = useMemo(() => rotor.graph.bonds.find((b) => (b.a === rotor.a && b.b === rotor.b) || (b.a === rotor.b && b.b === rotor.a)).id, [rotor]);
  const styles = useMemo(() => { const one = { atomHalo: new Map(hlRef ? [[rotor.w, "#f59e0b"], [rotor.x, "#f59e0b"]] : []), bondHalo: new Map([[bondId, "#38bdf8"]]) }; return { rot: one, rot2: one }; }, [rotor, bondId, hlRef]);
  const desc2 = useMemo(() => aliasDesc(desc, "rot2"), [desc]);
  const rr = 0.62; const bpos = rotor.ref[rotor.b];
  const ring = useMemo(() => (<mesh position={bpos} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[rr, 0.022, 10, 72]} /><meshBasicMaterial color="#64748b" /></mesh>), [bpos]);
  const radius = rotor.extent.radial + 0.55; const halfW = rotor.extent.halfX + 0.9;
  useEffect(() => { if (reduced) setMore(true); }, [reduced]);
  useEffect(() => { hooks.current = { kind, angle: () => R.angleNow(), mode: () => mode, desc: () => desc, rotor: () => rotor, view: () => view, setView, spin: R.spin, pause: R.pause, resume: R.resume, reset: R.reset, setAngle: R.setAngle, name: () => conformationName(kind, R.angleNow()).name, api: () => apiA.current, api2: () => apiB.current, graphOn: () => showGraph, advance: stepClock }; return () => { hooks.current = null; }; });
  const snap = (deg) => R.setAngle(deg);
  const spinDisabled = reduced; const spinTitle = reduced ? "Reduced motion is on: use the angle slider, the snap list or the Previous / Next buttons instead." : undefined;
  const linked = view !== "dual"; const fit = `${kind}|${view}`;
  const vwA = view === "dual" ? VIEWS.sawhorse.view : VIEWS[view]?.view; const vwB = VIEWS.newman.view;
  const caption = view === "dual" ? ["Sawhorse (side view)", "Newman (along the bond)"] : [{ free: "3D free view", sawhorse: "Sawhorse view", newman: "Newman view: looking along the bond" }[view]];
  const stage = (<div className={"iso-condstage" + (layout === "narrow" ? " is-narrow" : "")}>
    <div className="iso-condmain">
      <TwinStage descs={linked ? [desc] : [desc, desc2]} linked={linked} styles={styles} apiRefs={[apiA, apiB]} reduced={reduced} fitKey={fit} radius={radius} halfW={halfW} view={vwA} cellViews={[vwA, vwB]} scenes={[view === "newman" ? ring : null, ring]} scene3d={view === "newman" ? ring : null} animating={mode === "spinning"} captions={caption} testId="stage" />
    </div>
    {(showGraph || showNewman) && (<aside className={"iso-condside" + (showGraph && showNewman ? " is-wide" : "")} aria-label="Energy profile and Newman projection">
      {showGraph && <EnergyGraph curve={curve} xMax={360} marker={angle} markerY={e} xTicks={[0, 60, 120, 180, 240, 300, 360]} xLabel="Dihedral angle (°)" onPick={(x) => snap(x)} ariaLabel={`Qualitative torsional energy of ${C.title}. Current dihedral ${angle.toFixed(0)} degrees, ${name.name}.`} activeName={`${angle.toFixed(0)}° ${name.name.toLowerCase()}`}
        points={SNAPS[kind].map((s) => ({ x: s.deg, y: energyQual(kind, s.deg), label: kind === "ethane" ? (s.name === "Eclipsed" ? "E" : "S") : ({ "Fully eclipsed": "Ecl", Gauche: "G", Eclipsed: "Ecl", Anti: "Anti" })[s.name] }))} />}
      {showNewman && <NewmanDiagram rotor={rotor} coords={desc.coords} theta={angle} />}
    </aside>)}
  </div>);
  const toolbar = (<>
    <Btn icon={Play} onClick={R.spin} disabled={spinDisabled || mode === "spinning" || mode === "paused"} title={spinTitle} testId="spin">Spin</Btn>
    <Btn icon={Pause} onClick={R.pause} disabled={mode !== "spinning"} testId="pause">Pause</Btn>
    <Btn icon={Play} onClick={R.resume} disabled={spinDisabled || mode !== "paused"} title={spinTitle} testId="resume">Resume</Btn>
    <Btn icon={RotateCcw} onClick={R.reset} testId="reset" title={`Return to the lowest-energy conformation (${SNAPS[kind].find((s) => s.deg === rotor.R.reset).name.toLowerCase()}, ${rotor.R.reset}°)`}>Reset</Btn>
    <span className="iso-readout" role="status" aria-live="polite" data-testid="readout"><b>{angle.toFixed(1)}°</b> {C.ref} · <span data-testid="conf-name">{name.name}</span></span>
    <Seg label="Viewing option" value={view} onChange={setView} testId="view" options={[...Object.values(VIEWS).map((v) => ({ id: v.id, label: v.label })), { id: "dual", label: "Dual" }]} />
    <Btn icon={more ? ChevronUp : ChevronDown} onClick={() => setMore(!more)} on={more} testId="more-controls" aria-expanded={more}>More controls</Btn>
    <Btn icon={Activity} onClick={() => setShowGraph(!showGraph)} on={showGraph} testId="energy-toggle">{showGraph ? "Hide energy profile" : "Show energy profile"}</Btn>
    {more && (<div className="iso-more" data-testid="more-panel">
      <Seg label="Rotation speed" value={R.speed} onChange={R.setSpeed} testId="speed" options={SPEEDS} />
      <Seg label="Rotation direction (viewed along the bond from the front carbon)" value={R.dir} onChange={R.setDir} testId="direction" options={[{ id: 1, label: "Clockwise" }, { id: -1, label: "Anticlockwise" }]} />
      <label className="iso-slider">Dihedral angle <input type="range" min="0" max="360" step="1" value={Math.round(angle) % 361} onChange={(ev) => R.setAngle(Number(ev.target.value))} aria-valuetext={`${angle.toFixed(0)} degrees, ${name.name}`} data-testid="angle-slider" /><output>{angle.toFixed(0)}°</output></label>
      <label className="iso-select">Snap to <select value="" onChange={(ev) => { if (ev.target.value !== "") snap(Number(ev.target.value)); }} data-testid="snap"><option value="">choose…</option>{SNAPS[kind].map((s) => <option key={s.deg} value={s.deg}>{s.deg}° {s.name}</option>)}</select></label>
      <Btn icon={SkipBack} onClick={() => snap(stepSnap(kind, angle, -1))} testId="prev-conf">Previous conformation</Btn>
      <Btn icon={SkipForward} onClick={() => snap(stepSnap(kind, angle, 1))} testId="next-conf">Next conformation</Btn>
      <Toggle checked={hlRef} onChange={setHlRef} testId="hl-ref">{kind === "butane" ? "Highlight the two methyl groups" : "Highlight the two reference hydrogens"}</Toggle>
      <Toggle checked={showNewman} onChange={setShowNewman} testId="newman-toggle">Show Newman diagram</Toggle>
      <Btn icon={RotateCcw} onClick={() => apiA.current?.reset?.()} testId="reset-camera">Reset camera</Btn>
    </div>)}
  </>);
  const table = (<div className="iso-table-wrap" data-testid="conf-table"><table className="iso-table iso-table-h"><caption className="iso-sr">Characteristic conformations of {C.title}</caption>
    <thead><tr><th scope="row">Dihedral {C.ref}</th>{SNAPS[kind].map((s) => <th scope="col" key={s.deg} className={name.exact && name.deg === s.deg ? "is-current" : ""}>{s.deg}°</th>)}<th scope="col" className="iso-nowcol">Now {angle.toFixed(1)}°</th></tr></thead>
    <tbody><tr><th scope="row">Conformation</th>{SNAPS[kind].map((s) => <td key={s.deg} className={name.exact && name.deg === s.deg ? "is-current" : ""}>{s.name}</td>)}<td className="iso-nowcol">{name.name}</td></tr>
      <tr><th scope="row">Relative energy (qualitative)</th>{SNAPS[kind].map((s) => <td key={s.deg} className={name.exact && name.deg === s.deg ? "is-current" : ""}>{energyWord(energyQual(kind, s.deg))}</td>)}<td className="iso-nowcol">{energyWord(e)}</td></tr>
      <tr><th scope="row">Show in the model</th>{SNAPS[kind].map((s) => <td key={s.deg} className={name.exact && name.deg === s.deg ? "is-current" : ""}><button type="button" className="iso-linkbtn" onClick={() => snap(s.deg)} data-testid={`go-${s.deg}`} aria-label={`Show ${s.name} at ${s.deg} degrees`}>Show</button></td>)}<td className="iso-nowcol" /></tr></tbody></table></div>);
  const done = C.tryIt.done(name);
  const extra = (<Hint testId="try-it">{C.tryIt.text} {done ? <b data-testid="try-done">Done: {name.name.toLowerCase()} at {angle.toFixed(0)}°.</b> : null}{reduced ? " Reduced motion is on, so continuous spinning is off; use the angle slider, snap list or Next." : ""}</Hint>);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question={C.question} revealed={revealed} setRevealed={setRevealed} conclusion={C.conclusion} extra={extra} />);
}
