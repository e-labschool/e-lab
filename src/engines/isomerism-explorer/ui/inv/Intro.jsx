import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, Link2, Link2Off, RotateCcw, Scan, Table2 } from "lucide-react";
import { buildModel, describe } from "../../lib/model.js";
import { sameConstitution } from "../../lib/canon.js";
import { formulaUnicode } from "../../lib/formula.js";
import { qAxisAngle, qSlerp } from "../../lib/vec.js";
import { addTicker, ease } from "../../lib/clock.js";
import { newPose, dragRotate } from "../../lib/manip.js";
import { fmtBoiling } from "../../data/properties.js";
import { makeDesc } from "../desc.js";
import { Btn, Seg, Toggle, Hint } from "../parts.jsx";
import ConnectivityEvidence from "../ConnectivityEvidence.jsx";
import Workspace from "../Workspace.jsx";
import CompareTable from "../CompareTable.jsx";
import TwinStage from "../TwinStage.jsx";
import { neighbours } from "../../../hydrocarbon-studio/lib/molecularGraph.js";

const SKEL = "#38bdf8";
/** "Start here": butane vs 2-methylpropane (same formula, same compound?), then two identical molecules seen from different orientations. */
export default function Intro({ ctx }) {
  const { reduced, present, hooks } = ctx; const [step, setStep] = useState("compare");
  const [linked, setLinked] = useState(true); const [skeleton, setSkeleton] = useState(false); const [hideH, setHideH] = useState(false); const [compared, setCompared] = useState(false); const [tool, setTool] = useState("view");
  const [revealed, setRevealed] = useState(false); const [matched, setMatched] = useState(false); const [tick, setTick] = useState(0);
  const A = useMemo(() => buildModel("butane"), []); const B = useMemo(() => buildModel("2-methylpropane"), []);
  const descs = useMemo(() => step === "compare" ? [makeDesc("m1", A, newPose([-3.1, 0, 0])), makeDesc("m2", B, newPose([3.1, 0, 0]))]
    : [makeDesc("m1", A, newPose([-3.1, 0, 0], qAxisAngle([0.2, 1, 0.1], 0.5))), makeDesc("m2", A, newPose([3.1, 0, 0], qAxisAngle([0.6, 0.5, 0.62], 2.05)))], [step, A, B]);
  const api = useRef(null); const api2 = useRef(null); const off = useRef(null); const before = useRef(null);
  const invalidate = () => { api.current?.invalidate?.(); api2.current?.invalidate?.(); };
  useEffect(() => { off.current?.(); off.current = null; before.current = null; setMatched(false); setRevealed(false); setCompared(false); return () => { off.current?.(); off.current = null; }; }, [step]);
  useEffect(() => { hooks.current = { descs: () => descs, api: () => api.current, step: () => step, sameCompound: () => sameConstitution(descs[0].graph, descs[1].graph), matched: () => matched }; return () => { hooks.current = null; }; }, [descs, step, matched, hooks]);
  useEffect(() => () => off.current?.(), []);
  const info = descs.map((d) => describe(d.graph));
  const haloAtoms = (d) => { const m = new Map(); if (skeleton) for (const a of d.graph.atoms) if (a.el === "C") m.set(a.id, SKEL); return m; };
  const haloBonds = (d) => { const m = new Map(); if (skeleton) for (const b of d.graph.bonds) if (b.a && d.graph.atoms.find((a) => a.id === b.a).el === "C" && d.graph.atoms.find((a) => a.id === b.b).el === "C") m.set(b.id, SKEL); return m; };
  const styles = useMemo(() => Object.fromEntries(descs.map((d) => [d.key, { atomHalo: haloAtoms(d), bondHalo: haloBonds(d) }])), [descs, skeleton]); // eslint-disable-line react-hooks/exhaustive-deps
  const drag = tool === "rotate" ? { accepts: (p) => descs.some((d) => d.key === p.model), drag: (p, dx, dy, ev, basis) => { const d = descs.find((x) => x.key === p.model); d.pose.quat = dragRotate(d.pose.quat, dx, dy, basis); setMatched(false); }, end() { setTick((t) => t + 1); } } : null;
  const match = () => { off.current?.(); const d = descs[1]; const from = d.pose.quat; const to = matched && before.current ? before.current : descs[0].pose.quat; // toggle rule: a second press turns molecule 2 back to where it was
    if (matched && before.current) { before.current = null; if (reduced) { d.pose.quat = to; invalidate(); setMatched(false); return; } let t = 0; off.current = addTicker((dt) => { t += dt / 1.2; d.pose.quat = qSlerp(from, to, ease(t)); invalidate(); if (t >= 1) { off.current?.(); off.current = null; setMatched(false); } }); return; }
    before.current = [...from]; if (reduced) { d.pose.quat = to; invalidate(); setMatched(true); return; } let t = 0;
    off.current = addTicker((dt) => { t += dt / 1.2; d.pose.quat = qSlerp(from, to, ease(t)); invalidate(); if (t >= 1) { off.current?.(); off.current = null; setMatched(true); } }); };
  const same = step === "orient" ? true : sameConstitution(descs[0].graph, descs[1].graph);
  const rows = step === "compare" ? [
    { label: "Molecular formula", cells: info.map((i) => i.formulaUnicode) },
    { label: "Name", cells: descs.map((d) => buildName(d)), hide: !compared }, { label: "Condensed formula", cells: info.map((i) => i.condensed), hide: !compared },
    { label: "Normal boiling point (1 atm)", cells: [fmtBoiling("butane"), fmtBoiling("2-methylpropane")], hide: !compared },
    { label: "Atoms bonded the same way?", cells: [same ? "Yes" : "No", same ? "Yes" : "No"], hide: !compared },
  ] : [
    { label: "Molecular formula", cells: info.map((i) => i.formulaUnicode) }, { label: "Name", cells: ["Butane", "Butane"], hide: !matched },
    { label: "Orientation", cells: ["Viewed as drawn", matched ? "Same orientation as molecule 1" : "Rotated"] }, { label: "Same compound?", cells: ["—", matched ? "Yes: only the orientation differed" : "—"], hide: !matched },
  ];
  const toolbar = (<>
    <Seg label="Introduction step" value={step} onChange={setStep} testId="intro-step" options={[{ id: "compare", label: "Compare two structures" }, { id: "orient", label: "Same molecule, new view" }]} />
    <Seg label="Mouse mode" value={tool} onChange={setTool} testId="tool" options={[{ id: "view", label: "Orbit camera", title: "Dragging turns the camera" }, { id: "rotate", label: "Rotate molecule", title: "Dragging a molecule turns only that molecule" }]} />
    {step === "compare" && (<><Toggle checked={skeleton} onChange={setSkeleton} testId="skeleton">Highlight carbon skeleton</Toggle><Toggle checked={hideH} onChange={setHideH} testId="hide-h">Hide hydrogens</Toggle>
      <Btn icon={Table2} on={compared} onClick={() => setCompared(!compared)} testId="compare" title={compared ? "Press again to hide the extra rows" : "Show name, condensed formula and connectivity"}>{compared ? "Hide comparison" : "Compare"}</Btn></>)}
    {step === "orient" && (<><Btn icon={Scan} onClick={match} on={matched} testId="match">{matched ? "Undo: restore the earlier view" : "Match orientation"}</Btn><Btn icon={RotateCcw} onClick={() => { off.current?.(); descs[0].pose.quat = qAxisAngle([0.2, 1, 0.1], 0.5); descs[1].pose.quat = qAxisAngle([0.6, 0.5, 0.62], 2.05); setMatched(false); invalidate(); }} testId="scramble">Reset views</Btn></>)}
    <Btn icon={linked ? Link2 : Link2Off} on={linked} onClick={() => setLinked(!linked)} testId="link" title="Linked views turn the camera around both molecules together">{linked ? "Views linked" : "Views separate"}</Btn>
  </>);
  const stage = (<TwinStage descs={descs} linked={linked} styles={styles} apiRefs={[api, api2]} showH={!hideH} reduced={reduced} fitKey={step} drag={drag} captions={step === "compare" && compared ? [buildName(descs[0], true), buildName(descs[1], true)] : ["Molecule 1", "Molecule 2"]} testId="stage" />);
  return (<Workspace present={present} toolbar={toolbar} stage={stage}
    table={<CompareTable cols={[{ key: "m1", head: "Molecule 1" }, { key: "m2", head: "Molecule 2" }]} rows={rows} caption="Comparison of the two molecules" />}
    question={step === "compare" ? "These molecules have the same molecular formula. Are they the same compound?" : "Turn molecule 2 and look at it from every side. Is it a different compound, or the same one seen differently?"}
    revealed={revealed} setRevealed={setRevealed}
    conclusion={step === "compare" ? (<p><b>No: they are different compounds.</b> Both are {formulaUnicode(descs[0].graph)}, but in butane the four carbons form one unbranched chain, while in 2-methylpropane three carbons are all bonded to a central carbon. Rotating either molecule never turns one into the other, because that would need bonds to be broken and remade. Molecules with the same molecular formula but different connectivity are <b>structural isomers</b>.</p>)
      : (<p><b>The same compound.</b> The two models have identical connectivity; one is just turned. A different viewing angle, or turning the whole molecule, never creates a new isomer.</p>)}
    extra={<><ConnectivityEvidence a={descs[0].graph} b={descs[1].graph} revealed={compared || revealed || matched} />{step === "orient" && matched && <Hint testId="matched">Molecule 2 now has the same orientation as molecule 1. It is still shown beside it for comparison.</Hint>}</>} />);
}
function buildName(d, short) { const nm = d.model.entry?.name ?? ""; return short ? nm.charAt(0).toUpperCase() + nm.slice(1) : nm.charAt(0).toUpperCase() + nm.slice(1); }
export { Eye, EyeOff, neighbours };
