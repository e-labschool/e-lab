import { useEffect, useMemo, useRef, useState } from "react";
import { Compass, RotateCcw } from "lucide-react";
import { addTicker, ease, stepClock } from "../../lib/clock.js";
import { buildModel, displayName } from "../../lib/model.js";
import { ligandBranches, orientAwayRotation, pivotPose, priorityOrder, viewReading, wedgeDash } from "../../lib/optical.js";
import { cipExplain, rsLabel, stereocentres } from "../../lib/stereo.js";
import { dragRotate, newPose, worldCoords } from "../../lib/manip.js";
import { qSlerp } from "../../lib/vec.js";
import { makeDesc } from "../desc.js";
import { Btn, Hint, Seg, Toggle } from "../parts.jsx";
import CompareTable from "../CompareTable.jsx";
import Workspace from "../Workspace.jsx";
import MolStage from "../../scene/MolStage.jsx";

// R / S.  Select the centre, rank the four groups 1 to 4 with CIP feedback, orient group 4 away (a smooth PROPER ROTATION of the actual molecule), then read 1 -> 2 -> 3.
// Group 4 pointing toward the viewer reverses the apparent sense: the guidance says so.  The wedge-and-dash drawing is derived live from the 3D depth and never changes the label.
const EX = [{ id: "CHFClBr-R", label: "Level 1: CHFClBr", lvl: 1 }, { id: "butan-2-ol-S", label: "Level 1: butan-2-ol", lvl: 1 }, { id: "2-chlorobutane-R", label: "Level 2: 2-chlorobutane", lvl: 2 }, { id: "lactic-S", label: "Level 2: lactic acid", lvl: 2 }, { id: "alanine-S", label: "Level 3: alanine", lvl: 3 }, { id: "2-bromobutane-S", label: "Level 3: 2-bromobutane", lvl: 3 }];
const DEFAULT_BASIS = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1] }; // only used where no camera exists (no WebGL): the default view
const COL = ["#ef4444", "#f59e0b", "#22c55e", "#64748b"];
const Zs = { H: 1, C: 6, N: 7, O: 8, F: 9, Cl: 17, Br: 35, I: 53 };
function why(g, centre, hi, lo, lig) { const e = cipExplain(g, centre, hi, lo); const nm = (id) => lig.find((l) => l.id === id).formula; const el = (id) => g.atoms.find((a) => a.id === id).el;
  if (!e.rule) return `${nm(hi)} and ${nm(lo)} cannot be separated by the rules used here.`; if (e.rule === "1a" && e.sphere === 0) return `${nm(hi)} outranks ${nm(lo)}: the atom attached to the centre is ${el(hi)} (atomic number ${Zs[el(hi)]}) against ${el(lo)} (${Zs[el(lo)]}). Higher atomic number wins.`;
  return `${nm(hi)} outranks ${nm(lo)}: the atoms directly attached are the same, so compare the atoms they carry, one sphere further out, and the first difference decides.`; }
export default function OpticalRS({ ctx }) {
  const { reduced, present, hooks } = ctx; const [id, setId] = useState(EX[0].id); const model = useMemo(() => buildModel(id), [id]); const g = model.graph; const centre = useMemo(() => stereocentres(g)[0], [g]); const lig = useMemo(() => ligandBranches(g, centre), [g, centre]);
  const order = useMemo(() => priorityOrder(g, centre), [g, centre]); const desc = useMemo(() => makeDesc("rs", model, newPose()), [model]); const api = useRef(null); const [, setTick] = useState(0); const bump = () => setTick((t) => t + 1);
  const [picked, setPickedS] = useState([]); const pk = useRef([]); const setPicked = (v) => { pk.current = v; setPickedS(v); }; const [msg, setMsg] = useState(null); const [reading, setReading] = useState(null); const [final, setFinal] = useState(null); const [tool, setTool] = useState("rotate"); const [wd, setWd] = useState(true); const [revealed, setRevealed] = useState(false); const [basis, setBasis] = useState(null); const off = useRef(null);
  const reset = () => { off.current?.(); pre.current = null; setOriented(false); desc.pose = newPose(); desc.coords = model.coords; setPicked([]); setMsg(null); setReading(null); setFinal(null); api.current?.invalidate?.(); api.current?.reset?.(); bump(); };
  useEffect(() => { setPicked([]); setMsg(null); setReading(null); setFinal(null); }, [id]);
  useEffect(() => () => off.current?.(), []);
  useEffect(() => { const t = setInterval(() => { const b = api.current?.cameraBasis?.(); if (!b) return; setBasis((o) => (o && [...b.forward, ...b.right].every((v, i) => Math.abs(v - [...o.forward, ...o.right][i]) < 0.004) ? o : b)); }, 120); return () => clearInterval(t); }, []);
  const world = () => worldCoords(desc.coords, desc.pose); const bs = () => api.current?.cameraBasis?.() ?? basis ?? DEFAULT_BASIS;
  const choose = (gid) => { const picked = pk.current; if (!order || picked.includes(gid) || picked.length >= 4) return; const want = order[picked.length];
    if (gid === want) { const next = [...picked, gid]; setPicked(next); setMsg({ ok: true, text: picked.length < 3 ? `Correct: priority ${picked.length + 1}. ${picked.length < 3 ? why(g, centre, gid, order[picked.length + 1], lig) : ""}` : "Correct. Group 4 is the lowest priority." }); }
    else { const wrongRank = order.indexOf(gid); setMsg({ ok: false, text: `Not quite. ${wrongRank > picked.length ? why(g, centre, want, gid, lig) : `That group ranks higher than ${picked.length + 1}: ${why(g, centre, gid, want, lig)}`}` }); } };
  const onAtom = (aid) => { if (lig.some((l) => l.id === aid)) choose(aid); else setMsg({ ok: false, text: "Click one of the four groups bonded to the central carbon (or use the buttons)." }); };
  const pre = useRef(null); const [oriented, setOriented] = useState(false);
  const orient = () => { const b = bs(); if (!b || !order) return; off.current?.();
    if (oriented && pre.current) { const back = pre.current; pre.current = null; setOriented(false); setReading(null); if (reduced) { desc.pose = back; api.current?.invalidate?.(); bump(); return; } const from = { pos: [...desc.pose.pos], quat: [...desc.pose.quat] }; let u = 0; // toggle rule: a second press returns to the exact pose before orienting
      off.current = addTicker((dt) => { u += dt / 1.0; const k = ease(u); desc.pose = { pos: from.pos.map((x, i) => x + (back.pos[i] - x) * k), quat: qSlerp(from.quat, back.quat, Math.min(1, k)) }; api.current?.invalidate?.(); bump(); if (u >= 1) { off.current?.(); off.current = null; desc.pose = back; api.current?.invalidate?.(); bump(); } }); return; }
    setOriented(true); const w = world(); const o = orientAwayRotation(g, w, centre, b.forward); const p0 = { pos: [...desc.pose.pos], quat: [...desc.pose.quat] }; pre.current = p0; const id0 = [0, 0, 0, 1]; setReading(null);
    const fin = (q) => { const p = pivotPose(p0, q, o.pivot); desc.pose = p; api.current?.invalidate?.(); bump(); }; if (reduced) { fin(o.q); return; } let t = 0;
    off.current = addTicker((dt) => { t += dt / 1.4; const k = ease(t); fin(qSlerp(id0, o.q, Math.min(1, k))); if (t >= 1) { off.current?.(); off.current = null; fin(o.q); } }); };
  const view = () => { const b = bs(); return b && order ? viewReading(g, world(), centre, b) : null; };
  const answer = (sense) => { const v = view(); if (!v) return; setReading(sense); if (v.facing === "side") { setMsg({ ok: false, text: "Group 4 is not pointing straight away from you. Press Orient group 4 away, or turn the molecule, then read 1 to 2 to 3 again." }); return; }
    const right = v.apparent === sense; if (!right) { setMsg({ ok: false, text: `Look again at the path 1 to 2 to 3: on screen it runs ${v.apparent}.` }); return; }
    setMsg({ ok: true, text: v.facing === "toward" ? `Correct: it runs ${sense}. But group 4 points TOWARD you, so the real sense is the opposite: reverse your reading.` : `Correct: ${sense} with group 4 away. ${sense === "clockwise" ? "Clockwise is R." : "Anticlockwise is S."}` }); };
  const finish = (l) => { const truth = rsLabel(g, model.coords, centre); setFinal(l); setMsg(l === truth ? { ok: true, text: `Correct: ${truth}. This is computed from the 3D coordinates, so it does not depend on how the model is turned or on the drawing.` } : { ok: false, text: "Not that one. Clockwise with group 4 away is R, anticlockwise is S." }); };
  const drag = useMemo(() => (tool === "rotate" ? { accepts: () => true, drag: (p, dx, dy, ev, b) => { desc.pose = { pos: desc.pose.pos, quat: dragRotate(desc.pose.quat, dx, dy, b) }; setReading(null); bump(); }, end: bump } : null), [tool, desc]);
  const v = view(); const truth = rsLabel(g, model.coords, centre); const stepNo = picked.length < 4 ? 1 : reading && v?.apparent === reading && v.facing === "away" ? 3 : 2;
  const styles = useMemo(() => { const ah = new Map([[centre, "#38bdf8"]]); picked.forEach((p, i) => ah.set(p, COL[i])); if (picked.length < 4 && order) { /* unranked groups stay unmarked */ } return { rs: { atomHalo: ah } }; }, [picked, centre, order]);
  useEffect(() => { hooks.current = { kind: "rs", example: () => id, setExample: setId, choose, orient, answer, finish, picked: () => picked, order: () => order, centre: () => centre, reading: () => view(), label: () => truth, desc: () => desc, api: () => api.current, advance: stepClock, wedge: (b) => wedgeDash(g, world(), centre, b ?? bs()), message: () => msg, step: () => stepNo, setTool, reset }; return () => { hooks.current = null; }; });
  const toolbar = (<>
    <label className="iso-select">Example <select value={id} onChange={(e) => setId(e.target.value)} data-testid="rs-example">{EX.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
    {picked.length < 4 && lig.map((l) => <Btn key={l.id} onClick={() => choose(l.id)} disabled={picked.includes(l.id)} testId={`group-${l.id}`}>{l.formula}{picked.includes(l.id) ? ` (${picked.indexOf(l.id) + 1})` : ""}</Btn>)}
    {picked.length === 4 && (<><Btn icon={Compass} onClick={orient} on={oriented} testId="orient">{oriented ? "Undo: back to the earlier orientation" : "Orient group 4 away"}</Btn><Btn onClick={() => answer("clockwise")} testId="cw">1 → 2 → 3 is clockwise</Btn><Btn onClick={() => answer("anticlockwise")} testId="acw">1 → 2 → 3 is anticlockwise</Btn>
      <Btn onClick={() => finish("R")} testId="is-R">R</Btn><Btn onClick={() => finish("S")} testId="is-S">S</Btn></>)}
    <Seg label="Mouse drag" value={tool} onChange={setTool} testId="tool" options={[{ id: "rotate", label: "Rotate molecule" }, { id: "orbit", label: "Orbit camera" }]} />
    <Toggle checked={wd} onChange={setWd} testId="wedge-toggle">Wedge and dash drawing</Toggle>
    <Btn icon={RotateCcw} onClick={reset} testId="reset">Reset</Btn></>);
  const rad = Math.max(...Object.values(model.coords).map((p) => Math.hypot(...p))) + 0.7;
  const stage = (<div className="iso-stagewrap" data-testid="rs-stage"><MolStage models={[desc]} styles={styles} apiRef={api} testId="stage" radius={rad} halfW={rad + 0.6} fitKey={id} reduced={reduced} drag={drag} onAtom={onAtom} animating={!!off.current} />
    {wd && basis && order && <WedgeDash g={g} world={world()} centre={centre} basis={basis} order={order} lig={lig} label={picked.length === 4 ? truth : null} />}</div>);
  const rows = [{ label: "Group", cells: order ? order.map((x, i) => (picked.includes(x) ? lig.find((l) => l.id === x).formula : "?")) : [] }].map((r) => r);
  const table = (<CompareTable testId="rs-table" caption="CIP priorities of the four groups" cols={[1, 2, 3, 4].map((n) => ({ key: n, head: `Priority ${n}` }))} rows={[{ label: "Group", cells: [0, 1, 2, 3].map((i) => (picked[i] ? <span key={i}><i className="iso-swatch" style={{ background: COL[i] }} aria-hidden="true" /> {lig.find((l) => l.id === picked[i]).formula}</span> : "?")) }, { label: "Configuration", cells: [final ? truth : "—", "", "", ""] }]} />);
  void rows;
  const prompt = ["Step 1: rank the four groups by CIP priority: click the highest-priority group first (or use the buttons), then the next.", "Step 2: turn the molecule (or press Orient group 4 away) so the lowest-priority group points directly away from you, then say whether 1 → 2 → 3 runs clockwise or anticlockwise.", "Step 3: clockwise with group 4 away is R, anticlockwise is S. Choose the configuration."][stepNo - 1];
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question={prompt} revealed={revealed} setRevealed={setRevealed}
    extra={<>{msg ? <Hint testId="rs-msg"><b className={msg.ok ? "iso-ok" : "iso-bad"}>{msg.ok ? "Correct. " : "Check again. "}</b>{msg.text.replace(/^(Correct[:.] ?|Not quite\. )/, "")}</Hint> : <Hint testId="rs-msg">{order ? `${displayName(model, { stereo: false }) ?? ""}: rank the groups on the central carbon.` : "The priorities of this molecule cannot be decided with the rules used here."}</Hint>}
      {picked.length === 4 && v && <Hint testId="rs-view">{v.facing === "away" ? "Group 4 points away from you: read 1 → 2 → 3 directly." : v.facing === "toward" ? "Group 4 points TOWARD you: the sense you see is the reverse of the true one." : "Group 4 is pointing sideways: press Orient group 4 away for a clean reading."}</Hint>}</>}
    conclusion={<p>Rank the four groups by CIP priority (higher atomic number first; if the attached atoms match, compare the atoms they carry). Turn the molecule so that group 4, the lowest priority, points away from you. If 1 → 2 → 3 then runs clockwise the centre is R (rectus), anticlockwise is S (sinister). If group 4 points toward you, the apparent direction is reversed. The label belongs to the 3D arrangement: turning the molecule or changing the drawing never changes R into S.</p>}
  />);
}
function WedgeDash({ g, world, centre, basis, order, lig, label }) {
  const d = wedgeDash(g, world, centre, basis); const S = 36; const rank = (id) => order.indexOf(id) + 1; const nm = (id) => lig.find((l) => l.id === id)?.formula ?? "";
  const mx = Math.max(0.01, ...d.map((p) => Math.hypot(p.x, p.y))); const pt = (p) => [60 + (p.x / mx) * S, 60 - (p.y / mx) * S];
  return (<svg className="iso-wedge" viewBox="-8 -2 136 128" role="img" aria-label={`Wedge and dash drawing of the central carbon, derived from the 3D view. ${d.map((p) => `${nm(p.id)} on a ${p.kind === "plain" ? "plain bond" : p.kind}`).join(", ")}${label ? `. Configuration ${label}` : ""}`} data-testid="wedge-dash">
    {d.map((p) => { const [x, y] = pt(p); const ang = Math.atan2(y - 60, x - 60); const nx = -Math.sin(ang) * 4; const ny = Math.cos(ang) * 4;
      return (<g key={p.id}>{p.kind === "wedge" ? <polygon points={`60,60 ${x + nx},${y + ny} ${x - nx},${y - ny}`} fill="currentColor" /> : p.kind === "dash" ? <line x1="60" y1="60" x2={x} y2={y} stroke="currentColor" strokeWidth="4" strokeDasharray="3 3" /> : <line x1="60" y1="60" x2={x} y2={y} stroke="currentColor" strokeWidth="2.4" />}
        <text x={x + Math.cos(ang) * 9} y={y + Math.sin(ang) * 9 + 3} textAnchor="middle" fontSize="9" fill="currentColor">{nm(p.id)}<tspan fontSize="7" dy="-4"> {rank(p.id)}</tspan></text></g>); })}
    <text x="60" y="121" textAnchor="middle" fontSize="7.5" fill="currentColor">wedge: toward · dash: away{label ? ` · ${label}` : ""}</text></svg>);
}
