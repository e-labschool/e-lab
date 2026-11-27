import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ChevronDown, ChevronUp, Pause, Play, RotateCcw } from "lucide-react";
import { STATIONS, flipEnergy, makeFlip, shapeName } from "../../lib/ringflip.js";
import { addTicker, stepClock } from "../../lib/clock.js";
import { makeDesc } from "../desc.js";
import { Btn, Seg, Hint } from "../parts.jsx";
import Workspace from "../Workspace.jsx";
import TwinStage from "../TwinStage.jsx";
import EnergyGraph from "../EnergyGraph.jsx";
import { EXAMPLES } from "../../data/examples.js";

// CYCLOHEXANE: conformations and the ring flip.  ONE authoritative state: the flip coordinate s (0 = chair ... 1 = flipped chair).  Every shape, every
// label and the energy marker are derived from s; the ring flip is a coordinated change of ring geometry (lib/ringflip.js), not a rotation of the molecule.
const MOLS = [{ id: "cyclohexane", label: "Cyclohexane" }, { id: "methylcyclohexane", label: "Methylcyclohexane" }, { id: "cis-1,4-dimethylcyclohexane", label: "cis-1,4-dimethyl" }, { id: "trans-1,4-dimethylcyclohexane", label: "trans-1,4-dimethyl" }, { id: "cis-1,2-dimethylcyclohexane", label: "cis-1,2-dimethyl" }, { id: "trans-1,2-dimethylcyclohexane", label: "trans-1,2-dimethyl" }];
const SHAPES = [{ id: "chair", label: "Chair", s: 0 }, { id: "half-chair", label: "Half-chair", s: 0.169 }, { id: "twist-boat", label: "Twist-boat", s: 0.3 }, { id: "boat", label: "Boat", s: 0.5 }, { id: "chair-flipped", label: "Chair (flipped)", s: 1 }];
const VIEWS = { free: { id: "free", label: "3D Free" }, side: { id: "side", label: "Side", view: { id: "side", dir: [0, 0.08, 1], up: [0, 1, 0] } }, top: { id: "top", label: "Top", view: { id: "top", dir: [0, 1, 0.001], up: [0, 0, -1] } } };
const SPEEDS = [{ id: 0.1, label: "Slow" }, { id: 0.2, label: "Medium" }, { id: 0.4, label: "Fast" }];
const COL = { axial: "#2563eb", equatorial: "#f59e0b", up: "#7c3aed", down: "#0f8f86" };
const posWord = (p) => p ?? "—";

export default function Cyclohexane({ ctx }) {
  const { reduced, present, hooks, layout } = ctx; const api = useRef(null); const apiRefs = useMemo(() => [api], []);
  const [molId, setMolId] = useState("cyclohexane"); const flip = useMemo(() => makeFlip(molId), [molId]);
  const [s, setS] = useState(0); const [mode, setMode] = useState("idle"); const [speed, setSpeed] = useState(0.2); const [view, setView] = useState("free"); const [hl, setHl] = useState("none"); const [more, setMore] = useState(false); const [showGraph, setShowGraph] = useState(true); const [revealed, setRevealed] = useState(false);
  const st = useRef({ s: 0, speed: 0.2, dir: 1 }); const off = useRef(null);
  const desc = useMemo(() => makeDesc("ring", { graph: flip.graph, coords: flip.coordsAt(0) }), [flip]);
  const apply = useCallback((v) => { const c = Math.min(1, Math.max(0, v)); st.current.s = c; desc.coords = flip.coordsAt(c); setS(c); api.current?.invalidate?.(); }, [desc, flip]);
  const stop = useCallback(() => { off.current?.(); off.current = null; }, []);
  useEffect(() => { stop(); setMode("idle"); apply(0); }, [flip]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stop(), [stop]);
  const run = useCallback(() => { stop(); off.current = addTicker((dt) => { const n = st.current.s + st.current.dir * st.current.speed * dt; if (n >= 1 || n <= 0) { apply(n >= 1 ? 1 : 0); stop(); setMode("idle"); } else apply(n); }); }, [apply, stop]);
  const play = () => { st.current.dir = st.current.s > 0.999 ? -1 : 1; setMode("playing"); run(); };
  const pause = () => { stop(); setMode("paused"); }; const resume = () => { setMode("playing"); run(); };
  const reset = () => { stop(); setMode("idle"); st.current.dir = 1; apply(0); };
  const goto = (v) => { if (off.current) { stop(); setMode("paused"); } apply(v); };
  useEffect(() => { if (reduced) setMore(true); }, [reduced]);
  const shape = shapeName(s); const cls = useMemo(() => flip.classify(s), [flip, s]); const clsA = useMemo(() => flip.classify(0), [flip]); const clsB = useMemo(() => flip.classify(1), [flip]);
  const subs = cls.filter((c) => c.el !== "H"); const subA = clsA.filter((c) => c.el !== "H"); const subB = clsB.filter((c) => c.el !== "H");
  const bondOf = useCallback((c) => flip.graph.bonds.find((b) => (b.a === c.ring && b.b === c.atom) || (b.b === c.ring && b.a === c.atom))?.id, [flip]);
  const styles = useMemo(() => { const m = new Map(); if (hl !== "none") for (const c of cls) { const col = hl === "axeq" ? (c.position ? COL[c.position] : null) : COL[c.face]; if (col) m.set(bondOf(c), col); } return { ring: { bondHalo: m } }; }, [hl, cls, bondOf]);
  const axCount = (list) => list.filter((c) => c.position === "axial").length;
  const nA = axCount(subA); const nB = axCount(subB);
  const stability = !subs.length ? null : nA === nB ? "The two chair forms have the same number of axial substituents, so they are similar in stability." : `The chair with fewer axial substituents (${Math.min(nA, nB)} rather than ${Math.max(nA, nB)}) is usually the more stable one.`;
  useEffect(() => { hooks.current = { kind: "cyclohexane", s: () => st.current.s, mode: () => mode, desc: () => desc, flip: () => flip, setMol: setMolId, play, pause, resume, reset, goto, view: () => view, setView, name: () => shapeName(st.current.s).name, classify: () => flip.classify(st.current.s), api: () => api.current, advance: stepClock }; return () => { hooks.current = null; }; });
  const radius = flip.extent.halfH + 0.7; const fitW = flip.extent.halfR + 0.9; const vw = VIEWS[view]?.view;
  const curve = useMemo(() => Array.from({ length: 201 }, (_, i) => [i / 200, flipEnergy(i / 200)]), []);
  const stage = (<div className={"iso-condstage" + (layout === "narrow" ? " is-narrow" : "")}>
    <div className="iso-condmain"><TwinStage descs={[desc]} linked styles={styles} apiRefs={[api]} reduced={reduced} fitKey={`${molId}|${view}`} radius={radius} halfW={fitW} view={vw} animating={mode === "playing"} captions={[`${shape.name}${shape.exact ? "" : ` (s = ${s.toFixed(2)})`}`]} testId="stage" /></div>
    {showGraph && (<aside className="iso-condside" aria-label="Energy profile of the ring flip"><EnergyGraph curve={curve} xMax={1} marker={s} markerY={flipEnergy(s)} xTicks={[]} xLabel="Ring-flip coordinate (chair to flipped chair)" onPick={goto} ariaLabel={`Qualitative energy along the ring flip. Now: ${shape.name}.`} activeName={shape.name}
      points={[{ x: 0, y: 0, label: "Chair" }, { x: 0.169, y: 1, label: "Half-chair" }, { x: 0.3, y: 0.38, label: "Twist" }, { x: 0.5, y: 0.46, label: "Boat" }, { x: 0.7, y: 0.38, label: "Twist" }, { x: 0.831, y: 1, label: "Half" }, { x: 1, y: 0, label: "Chair" }]} /></aside>)}
  </div>);
  const toolbar = (<>
    <label className="iso-select">Molecule <select value={molId} onChange={(ev) => setMolId(ev.target.value)} data-testid="mol">{MOLS.map((m) => <option key={m.id} value={m.id} data-testid={`mol-${m.id}`}>{m.label}</option>)}</select></label>
    <Seg label="Conformation" value={shape.exact ? SHAPES.find((x) => Math.abs(x.s - s) < 0.02)?.id ?? "" : ""} onChange={(id) => goto(SHAPES.find((x) => x.id === id).s)} testId="shape" options={SHAPES.map((x) => ({ id: x.id, label: x.label }))} />
    <Btn icon={Play} onClick={play} disabled={reduced || mode === "playing" || mode === "paused"} title={reduced ? "Reduced motion is on: step through the conformations or use the slider." : undefined} testId="flip-play">Ring flip</Btn>
    <Btn icon={Pause} onClick={pause} disabled={mode !== "playing"} testId="flip-pause">Pause</Btn>
    <Btn icon={Play} onClick={resume} disabled={reduced || mode !== "paused"} testId="flip-resume">Resume</Btn>
    <Btn icon={RotateCcw} onClick={reset} testId="flip-reset">Reset</Btn>
    <span className="iso-sr" role="status" aria-live="polite" data-testid="readout"><span data-testid="conf-name">{shape.name}</span></span>
    <Btn icon={more ? ChevronUp : ChevronDown} onClick={() => setMore(!more)} on={more} testId="more-controls" aria-expanded={more}>More controls</Btn>
    <Btn icon={Activity} onClick={() => setShowGraph(!showGraph)} on={showGraph} testId="energy-toggle">{showGraph ? "Hide energy profile" : "Show energy profile"}</Btn>
    {more && (<div className="iso-more" data-testid="more-panel">
      <Seg label="Viewing option" value={view} onChange={setView} testId="view" options={Object.values(VIEWS).map((v) => ({ id: v.id, label: v.label }))} />
      <Seg label="Ring-flip speed" value={speed} onChange={(v) => { st.current.speed = v; setSpeed(v); }} testId="speed" options={SPEEDS} />
      <label className="iso-slider">Ring-flip position <input type="range" min="0" max="1" step="0.005" value={s} onChange={(ev) => goto(Number(ev.target.value))} aria-valuetext={`${shape.name}, ${Math.round(s * 100)} percent of the way`} data-testid="flip-slider" /><output>{Math.round(s * 100)}%</output></label>
      <Seg label="Highlight" value={hl} onChange={setHl} testId="hl" options={[{ id: "none", label: "No highlight" }, { id: "axeq", label: "Axial / equatorial" }, { id: "updown", label: "Up / down" }]} />
      <Btn icon={RotateCcw} onClick={() => api.current?.reset?.()} testId="reset-camera">Reset camera</Btn>
    </div>)}
  </>);
  const note = (hl === "axeq" ? <span className="iso-legend"><i style={{ background: COL.axial }} />axial <i style={{ background: COL.equatorial }} />equatorial {shape.exact && (s === 0 || s === 1) ? "" : "(only labelled in a chair shape)"}</span> : hl === "updown" ? <span className="iso-legend"><i style={{ background: COL.up }} />up <i style={{ background: COL.down }} />down</span> : null);
  const table = subs.length ? (<div className="iso-table-wrap" data-testid="ring-table"><table className="iso-table"><caption className="iso-sr">Substituent positions in {EXAMPLES[molId].name}</caption>
    <thead><tr><th scope="col">Substituent on ring carbon</th><th scope="col">Face</th><th scope="col">Now ({shape.name.toLowerCase()})</th><th scope="col">Chair</th><th scope="col">Chair (flipped)</th></tr></thead>
    <tbody>{subs.map((c, i) => (<tr key={c.atom}><th scope="row">{c.el === "C" ? "methyl" : c.el} {i + 1}</th><td data-testid={`face-${i}`}>{c.face}</td><td data-testid={`pos-${i}`}>{posWord(c.position)}</td><td>{subA[i].position}</td><td>{subB[i].position}</td></tr>))}</tbody></table>
    <p className="iso-gcap">{stability} Up stays up and down stays down during the flip; only axial and equatorial swap.</p></div>)
    : (<div className="iso-table-wrap" data-testid="ring-table"><table className="iso-table"><caption className="iso-sr">Cyclohexane conformations</caption><thead><tr><th scope="col">Shape</th><th scope="col">Relative energy (qualitative)</th><th scope="col">Comment</th></tr></thead>
      <tbody>{[["Chair", "lowest", "Staggered bonds all round the ring; the usual shape."], ["Twist-boat", "higher", "A local minimum, but not the shape the molecule normally has."], ["Boat", "higher still", "The saddle between two twist-boats; flagpole hydrogens crowd."], ["Half-chair", "highest", "Transition-state-like: not a stable conformation you could isolate."]].map(([n, e, t]) => (<tr key={n} className={shape.name === n ? "is-current" : ""}><th scope="row">{n}</th><td>{e}</td><td>{t}</td></tr>))}</tbody></table></div>);
  const conclusion = (<p>A six-membered ring can change shape without breaking any bond. The <b>chair</b> is the lowest-energy conformation; the <b>twist-boat</b> and <b>boat</b> are higher and the <b>half-chair</b> is a high-energy stage on the way. During the <b>ring flip</b> every axial position becomes equatorial and every equatorial position becomes axial, while up stays up and down stays down, so a cis compound stays cis and a trans compound stays trans. A bulky group such as CH₃ prefers the equatorial position because it crowds the axial hydrogens on the same side of the ring when it is axial.</p>);
  const extra = (<><Hint testId="try-it">Try it: select methylcyclohexane, switch on Axial / equatorial, then press Ring flip and watch the methyl group. {subs[0]?.position ? <b data-testid="try-state">Right now it is {subs[0].position}.</b> : null}</Hint>{note}</>);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question="Which atoms or groups change position during the ring flip, and which relationships stay the same?" revealed={revealed} setRevealed={setRevealed} conclusion={conclusion} extra={extra} />);
}
export { STATIONS };
