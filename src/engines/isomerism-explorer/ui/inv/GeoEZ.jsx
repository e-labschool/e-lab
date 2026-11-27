import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { buildModel, displayName } from "../../lib/model.js";
import { cipExplain, doubleBondEnds, ezLabel, sameSide, stereoDoubleBonds } from "../../lib/stereo.js";
import { EZ_EXAMPLES } from "../../data/geometrical.js";
import { stepClock } from "../../lib/clock.js";
import { dragRotate } from "../../lib/manip.js";
import { makeDesc } from "../desc.js";
import { Btn, Hint, Seg } from "../parts.jsx";
import Workspace from "../Workspace.jsx";
import CompareTable from "../CompareTable.jsx";
import TwinStage from "../TwinStage.jsx";

// GUIDED E / Z.  The student picks a double-bonded carbon, compares its two groups with the CIP rules, repeats for the other carbon and then decides whether the
// two higher-priority groups are on the same or opposite sides.  Every answer is checked against the real CIP ranking (lib/stereo.js) and the 3D geometry.
const STEPS = ["carbon1", "prio1", "carbon2", "prio2", "side", "done"];
const SYMB = (g, id) => g.atoms.find((a) => a.id === id).el; const Z = { H: 1, C: 6, N: 7, O: 8, F: 9, Cl: 17, Br: 35, I: 53 };
const sub = (g, id) => { const el = SYMB(g, id); const hs = g.bonds.filter((b) => (b.a === id || b.b === id)).map((b) => (b.a === id ? b.b : b.a)).filter((o) => SYMB(g, o) === "H").length; const heavy = g.bonds.filter((b) => b.a === id || b.b === id).length - hs - 1; return el === "C" && heavy <= 0 ? `C${hs ? `H${hs > 1 ? ["", "", "₂", "₃"][hs] : ""}` : ""}` : el; };
export default function GeoEZ({ ctx }) {
  const { reduced, present, hooks } = ctx; const [exId, setExId] = useState(EZ_EXAMPLES[0].id); const ex = EZ_EXAMPLES.find((e) => e.id === exId);
  const model = useMemo(() => buildModel(ex.model), [ex]); const g = model.graph; const bid = useMemo(() => stereoDoubleBonds(g)[0], [g]); const ends = useMemo(() => doubleBondEnds(g, bid), [g, bid]);
  const desc = useMemo(() => makeDesc("ez", model), [model]); const api = useRef(null);
  const [step, setStep] = useState("carbon1"); const [done, setDone] = useState([]); const [msg, setMsg] = useState(null); const [side, setSide] = useState(null); const [revealed, setRevealed] = useState(false); const [tool, setTool] = useState("orbit"); const [tick, setTick] = useState(0);
  useEffect(() => { setStep("carbon1"); setDone([]); setMsg(null); setSide(null); }, [exId]);
  const explainFor = (e, o) => cipExplain(g, e.carbon, e.subs[0], e.subs[1], o.carbon);
  const [order, setCarbonOrder] = useState([0, 1]); useEffect(() => setCarbonOrder([0, 1]), [exId]);
  const chooseCarbon = (cid) => { const k = ends.findIndex((e) => e.carbon === cid); if (k < 0) { setMsg({ ok: false, text: "Click one of the two carbons joined by the double bond." }); return; }
    if (step === "carbon1") { setCarbonOrder([k, 1 - k]); setStep("prio1"); setMsg(null); } else if (step === "carbon2") { if (k === order[1]) { setStep("prio2"); setMsg(null); } else setMsg({ ok: false, text: "That is the carbon you have already compared: choose the OTHER double-bonded carbon." }); } };
  const active = step === "prio1" ? ends[order[0]] : step === "prio2" ? ends[order[1]] : null;
  const choosePrio = (id) => { if (!active) return; const o = ends.find((e) => e !== active); const ex2 = explainFor(active, o); const right = ex2.higher === id; const other2 = active.subs.find((s) => s !== id);
    const why = ex2.rule === "1a" ? (ex2.sphere === 0 ? `${SYMB(g, ex2.higher)} (atomic number ${ex2.zx > ex2.zy ? ex2.zx : ex2.zy}) outranks ${SYMB(g, ex2.higher === active.subs[0] ? active.subs[1] : active.subs[0])} (atomic number ${ex2.zx > ex2.zy ? ex2.zy : ex2.zx}): the higher atomic number wins at the first atom.` : `The first atoms are the same, so compare the atoms they carry: ${ex2.higher === active.subs[0] ? ex2.x.join(", ") : ex2.y.join(", ")} beats ${ex2.higher === active.subs[0] ? ex2.y.join(", ") : ex2.x.join(", ")} at the first point of difference. Size or mass of the whole group does not decide it.`) : "Decided by mass number (isotopes).";
    if (right) { setDone([...done, { carbon: active.carbon, higher: id, lower: other2, why }]); setMsg({ ok: true, text: `Correct. ${why}` }); setStep(step === "prio1" ? "carbon2" : "side"); } else setMsg({ ok: false, text: `Not quite. ${why}` }); };
  const atoms = ends.flatMap((e) => [e.carbon, ...e.subs]);
  const onAtom = (id) => { if (step === "carbon1" || step === "carbon2") chooseCarbon(id); else if (active && active.subs.includes(id)) choosePrio(id); else if (active) setMsg({ ok: false, text: "Click one of the two highlighted groups on this carbon." }); };
  const higher = (e) => done.find((d) => d.carbon === e.carbon)?.higher;
  const answer = (isSame) => { const h1 = higher(ends[0]); const h2 = higher(ends[1]); const truth = sameSide(desc.coords, g.bonds.find((b) => b.id === bid), h1, h2); setSide(isSame); if (isSame === truth) { setStep("done"); setMsg({ ok: true, text: `Correct: the two higher-priority groups are on the ${truth ? "same side, so this is Z (zusammen)" : "opposite sides, so this is E (entgegen)"}.` }); } else setMsg({ ok: false, text: "Look again from the end of the double bond (or rotate the molecule): are the two highlighted groups on the same side of the C=C axis?" }); };
  const styles = useMemo(() => { const ah = new Map(); if (active) { ah.set(active.carbon, "#38bdf8"); for (const s of active.subs) ah.set(s, "#f59e0b"); } if (step === "carbon1" || step === "carbon2") for (const e of ends) ah.set(e.carbon, "#38bdf8"); for (const d of done) { ah.set(d.higher, "#16a34a"); ah.set(d.lower, "#94a3b8"); } return { ez: { atomHalo: ah, bondHalo: new Map([[bid, "#38bdf8"]]) } }; }, [active, step, done, ends, bid]);
  const drag = useMemo(() => (tool === "rotate" ? { accepts: () => true, drag: (p, dx, dy, ev, basis) => { desc.pose.quat = dragRotate(desc.pose.quat, dx, dy, basis); }, end() { setTick((t) => t + 1); } } : null), [tool, desc]);
  const truthLabel = ezLabel(g, desc.coords, bid); const final = step === "done" ? truthLabel : null;
  useEffect(() => { hooks.current = { kind: "ez", step: () => step, done: () => done, ends: () => ends, example: () => exId, setExample: setExId, onAtom, chooseCarbon, choosePrio, answer, label: () => truthLabel, bond: () => bid, desc: () => desc, api: () => api.current, advance: stepClock, msg: () => msg }; return () => { hooks.current = null; }; });
  const prompt = { carbon1: "Step 1: select one carbon of the C=C double bond (click it in the 3D view or use the buttons).", prio1: "Step 2: compare the two groups on this carbon. Which has the higher CIP priority?", carbon2: "Step 3: now select the other double-bonded carbon.", prio2: "Step 4: compare the two groups on this carbon. Which has the higher priority?", side: "Step 5: are the two higher-priority groups on the same side or on opposite sides of the double bond?", done: `Result: ${final} (${final === "Z" ? "same side" : "opposite sides"}). ${ex.note}` }[step];
  const toolbar = (<>
    <label className="iso-select">Example <select value={exId} onChange={(e) => setExId(e.target.value)} data-testid="example">{EZ_EXAMPLES.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
    {(step === "carbon1" || step === "carbon2") && ends.map((e, i) => <Btn key={e.carbon} onClick={() => chooseCarbon(e.carbon)} disabled={step === "carbon2" && done[0]?.carbon === e.carbon} testId={`carbon-${i}`}>Carbon {i + 1}</Btn>)}
    {active && active.subs.map((s) => <Btn key={s} onClick={() => choosePrio(s)} testId={`prio-${s}`}>{sub(g, s)} is higher</Btn>)}
    {step === "side" && (<><Btn onClick={() => answer(true)} testId="side-same">Same side</Btn><Btn onClick={() => answer(false)} testId="side-opposite">Opposite sides</Btn></>)}
    <Seg label="Mouse drag" value={tool} onChange={setTool} testId="tool" options={[{ id: "orbit", label: "Orbit camera" }, { id: "rotate", label: "Rotate molecule" }]} />
    <Btn icon={RotateCcw} onClick={() => { setStep("carbon1"); setDone([]); setMsg(null); setSide(null); }} testId="ez-restart">Restart</Btn>
  </>);
  const stage = (<TwinStage descs={[desc]} linked styles={styles} apiRefs={[api]} reduced={reduced} fitKey={exId} radius={2.4} halfW={3.6} drag={drag} onAtom={onAtom} captions={[displayName(model, { stereo: step === "done" })]} testId="stage" />);
  const table = (<CompareTable testId="ez-table" caption="CIP comparison for each carbon" cols={[{ key: "c1", head: "First carbon" }, { key: "c2", head: "Second carbon" }]} rows={[
    { label: "Higher priority", cells: [0, 1].map((k) => { const d = done.find((x) => x.carbon === ends[order[k]].carbon); return d ? sub(g, d.higher) : "—"; }) },
    { label: "Lower priority", cells: [0, 1].map((k) => { const d = done.find((x) => x.carbon === ends[order[k]].carbon); return d ? sub(g, d.lower) : "—"; }) },
    { label: "Why (CIP)", cells: [0, 1].map((k) => done.find((x) => x.carbon === ends[order[k]].carbon)?.why ?? "—") },
    { label: "Higher groups on", cells: [side == null || step !== "done" ? "—" : side ? "the same side" : "opposite sides", ""] }, { label: "Configuration", cells: [final ?? "—", ""] }]} />);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question={prompt} revealed={revealed} setRevealed={setRevealed}
    extra={msg ? <Hint testId="ez-msg"><b className={msg.ok ? "iso-ok" : "iso-bad"}>{msg.ok ? "Correct. " : "Check again. "}</b>{msg.text.replace(/^(Correct\. |Not quite\. )/, "")}</Hint> : <Hint testId="ez-msg">Priority comes from atomic number at the first point of difference (CIP rules), not from how big a group looks. Z = higher-priority groups on the same side, E = opposite sides.</Hint>}
    conclusion={<p>To assign E / Z: rank the two groups on each carbon by CIP priority (higher atomic number first; if the first atoms match, compare the atoms they carry; a double bond counts its atom twice). If the two higher-priority groups are on the same side the isomer is <b>Z</b>; on opposite sides it is <b>E</b>. Cis / trans describes where particular groups are, so cis does not always mean Z and trans does not always mean E.</p>} />);
}
