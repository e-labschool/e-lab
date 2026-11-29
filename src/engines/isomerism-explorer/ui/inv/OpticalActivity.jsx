import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Pause, Play, Search } from "lucide-react";
import { addTicker, ease, stepClock } from "../../lib/clock.js";
import { PRESETS, SCALE, axesOf, darkestBeta, describe, dialLine, eePercent, excessOf, fractions, intensity, malusAngle, pctFromEE, readingFromBeta, rotationDeg, wrap180 } from "../../lib/polar.js";
import { Btn, Hint, Seg, Toggle } from "../parts.jsx";
import CompareTable from "../CompareTable.jsx";
import Workspace from "../Workspace.jsx";
import PolarStage from "../../scene/PolarStage.jsx";

// OPTICAL ACTIVITY.  A 3D polarimeter.  ONE authoritative state: the composition pct (% of the (+) enantiomer) and the analyser angle beta.  The observed rotation alpha,
// the enantiomeric excess, the brightness at the detector, the dial and the table are all derived from them.  The +/-30 degree scale is ILLUSTRATIVE (a teaching value).
const SHORT = { plus: "Pure (+)", racemic: "Racemic", minus: "Pure (−)", achiral: "Achiral" };
const fmt = (a) => `${a > 0 ? "+" : a < 0 ? "−" : ""}${Math.abs(a).toFixed(1)}°`;
const mkDots = (pct) => { const out = []; let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const N = 36; for (let i = 0; i < N; i += 1) { const r = 0.85 * Math.sqrt(rnd()); const a = rnd() * 6.283; out.push({ p: [(rnd() - 0.5) * 4.6, r * Math.cos(a), r * Math.sin(a)], u: rnd() }); } return out.map((d) => ({ p: d.p, plus: d.u < pct / 100 })); };
export default function OpticalActivity({ ctx }) {
  const { reduced, present, hooks } = ctx; const S = useRef({ pol: 0, alpha: 0, beta: 90, pct: 100, t: 0, waves: true }).current; const api = useRef(null); const [, setTick] = useState(0); const bump = () => setTick((t) => t + 1);
  const [pct, setPctS] = useState(100); const [achiral, setAchiral] = useState(false); const [beta, setBetaS] = useState(90); const [waves, setWaves] = useState(true); const [anim, setAnim] = useState(!reduced); const [mode, setMode] = useState("plus"); const [revealed, setRevealed] = useState(false); const [camView, setCamView] = useState("front"); const off = useRef(null);
  const alpha = achiral ? 0 : rotationDeg(pct); S.alpha = alpha; S.beta = beta; S.pct = pct; S.waves = waves;
  useEffect(() => { if (!anim || reduced) return undefined; const o = addTicker((dt) => { S.t += dt; api.current?.invalidate?.(); }); return o; }, [anim, reduced, S]);
  useEffect(() => { api.current?.invalidate?.(); }, [pct, achiral, beta, waves]);
  useEffect(() => () => off.current?.(), []);
  const stop = () => { off.current?.(); off.current = null; };
  const setPct = (v) => { stop(); setAchiral(false); setPctS(Math.round(v)); setMode(v === 100 ? "plus" : v === 0 ? "minus" : v === 50 ? "racemic" : "mix"); };
  const preset = (id) => { stop(); if (id === "achiral") { setAchiral(true); setMode("achiral"); return; } setAchiral(false); setPctS(PRESETS.find((p) => p.id === id).pct); setMode(id); };
  const setBeta = (v) => { stop(); setBetaS(Math.min(180, Math.max(0, v))); };
  const turnBeta = (d) => { stop(); const b = wrap180(beta + d); S.beta = b; setBetaS(b); };  // arrow buttons / keys: an axis has no arrow head, so 180 is the same as 0
  const dragged = (b) => { stop(); setBetaS(b); };
  const onKey = (e) => { const k = e.key; if (k !== "ArrowLeft" && k !== "ArrowRight" && k !== "ArrowUp" && k !== "ArrowDown") return false; e.preventDefault(); e.stopPropagation(); turnBeta((k === "ArrowLeft" || k === "ArrowDown" ? -1 : 1) * (e.shiftKey ? 5 : 1)); return true; };
  const findDark = () => { stop(); const target = darkestBeta(alpha); if (reduced) { setBetaS(target); return; } const b0 = beta; let t = 0; off.current = addTicker((dt) => { t += dt / 1.6; const k = ease(t); setBetaS(b0 + (target - b0) * k); if (t >= 1) { setBetaS(target); stop(); } }); };
  const dots = useMemo(() => mkDots(achiral ? 50 : pct), [pct, achiral]); const tint = achiral ? "#94a3b8" : pct > 50 ? "#2563eb" : pct < 50 ? "#f97316" : "#a78bfa";
  const I = intensity(beta, alpha); const reading = readingFromBeta(beta); const dark = I < 0.002; const ee = achiral ? 0 : eePercent(pct); const fr = fractions(pct);
  useEffect(() => { hooks.current = { kind: "polarimeter", state: () => ({ pct, achiral, beta, alpha, ee, intensity: I, mode, waves, animating: anim, camView, theta: malusAngle(beta, alpha), axes: axesOf({ alpha, beta }) }), setPct, preset, setBeta, turnBeta, setCamView, findDark, setWaves, setAnim, S: () => S, api: () => api.current, advance: stepClock, stopAnim: stop }; return () => { hooks.current = null; }; });
  const ax = axesOf({ alpha, beta }); const theta = malusAngle(beta, alpha);
  const toolbar = (<>
    <Seg label="Sample" value={mode === "mix" ? "" : mode} onChange={preset} testId="sample" options={PRESETS.map((p) => ({ id: p.id, label: SHORT[p.id], title: p.label }))} />
    <label className="iso-slider">Composition <input type="range" min="0" max="100" step="1" value={pct} disabled={achiral} onChange={(e) => setPct(Number(e.target.value))} aria-valuetext={`${pct} percent plus, ${100 - pct} percent minus`} data-testid="pct" /><output data-testid="pct-out">{achiral ? "n/a" : `${pct}% (+) : ${100 - pct}% (−)`}</output></label>
    <Toggle checked={waves} onChange={setWaves} testId="waves">Show light waves</Toggle>
    <Btn icon={anim ? Pause : Play} onClick={() => setAnim(!anim)} disabled={reduced} on={anim && !reduced} testId="wave-anim" title={reduced ? "Reduced motion is on: the waves stay still" : undefined}>{anim && !reduced ? "Pause waves" : "Play waves"}</Btn>
    <span className="iso-break" aria-hidden="true" />
    <span className="iso-anactl" role="group" aria-label="Turn the analyser"><b>Analyser</b>
      <Btn icon={ChevronLeft} onClick={() => turnBeta(-5)} label="Turn the analyser 5 degrees anticlockwise" testId="beta-minus5" className="iso-sq">5°</Btn><Btn icon={ChevronLeft} onClick={() => turnBeta(-1)} label="Turn the analyser 1 degree anticlockwise" testId="beta-minus1" className="iso-sq">1°</Btn>
      <label className="iso-slider iso-slider-an"><span className="iso-sr">Analyser angle</span><input type="range" min="0" max="180" step="0.5" value={beta} onChange={(e) => setBeta(Number(e.target.value))} aria-valuetext={`${beta.toFixed(1)} degrees from the polariser axis`} data-testid="beta" /><output data-testid="beta-out">{beta.toFixed(1)}°</output></label>
      <Btn icon={ChevronRight} onClick={() => turnBeta(1)} label="Turn the analyser 1 degree clockwise" testId="beta-plus1" className="iso-sq">1°</Btn><Btn icon={ChevronRight} onClick={() => turnBeta(5)} label="Turn the analyser 5 degrees clockwise" testId="beta-plus5" className="iso-sq">5°</Btn></span>
    <Btn icon={Search} onClick={findDark} testId="find-dark">Find the darkest field</Btn>
    <Btn icon={Eye} onClick={() => setCamView(camView === "beam" ? "front" : "beam")} on={camView === "beam"} testId="cam-beam" title="Look straight down the beam, the same view as the end-on circle">Look along the beam</Btn>
  </>);
  const lines = [["pol", ax.pol, "#475569", "Polariser"], ["plane", ax.plane, "#ca8a04", "Light"], ["ana", ax.ana, "#0284c7", "Analyser"]];
  const stage = (<div className="iso-stagewrap iso-polarwrap" data-testid="polar-stage"><PolarStage S={S} dots={dots} tint={tint} apiRef={api} animating={anim && !reduced && waves} onBeta={dragged} onKey={onKey} view={camView}
      labels={{ rot: `Sample: turns the plane ${fmt(alpha)}`, before: "Plane after polariser", after: `Plane after tube ${fmt(ax.plane)}` }} />
    <div className="iso-polarside"><div className="iso-malus" data-testid="malus" role="group" aria-label="Malus's law readout"><b>Malus's law: I = I₀ cos²θ</b>
      <span className="iso-malus-row">θ (light plane to analyser axis) = <b data-testid="malus-theta">{theta.toFixed(1)}°</b></span>
      <span className="iso-malus-i" data-testid="brightness">Brightness at the detector<b>{Math.round(I * 100)}%<small>{dark ? " dark" : I > 0.995 ? " maximum" : ""}</small></b></span>
      <span className="iso-malus-bar" aria-hidden="true"><i style={{ width: `${Math.round(I * 100)}%` }} /></span></div>
    <div className="iso-dialcard" data-testid="dialcard"><span className="iso-dialcap">End-on view, looking at the source</span><svg className="iso-dial" viewBox="-56 -56 112 112" role="img" aria-label={`End-on view looking at the source: polariser axis ${ax.pol.toFixed(0)} degrees, light plane after the tube ${fmt(ax.plane)}, analyser axis ${ax.ana.toFixed(1)} degrees`} data-testid="dial">
      <circle r="52" fill="none" stroke="currentColor" opacity="0.3" />
      {lines.map(([k, a, c]) => { const L = dialLine(a, 48); return <line key={k} data-axis={k} x1={L.x1} y1={L.y1} x2={L.x2} y2={L.y2} stroke={c} strokeWidth={k === "plane" ? 5 : 3} strokeLinecap="round" opacity={k === "pol" ? 0.8 : 1} />; })}
      <circle r="2.5" fill="currentColor" /></svg>
      <ul className="iso-dialkey" aria-hidden="true">{lines.map(([k, a, c, n]) => <li key={k}><i style={{ background: c }} />{n}<b>{k === "ana" ? `${a.toFixed(1)}°` : fmt(a)}</b></li>)}</ul></div></div></div>);
  const rows = [
    { label: "Composition (+ : −)", cells: ["100 : 0", "50 : 50", "0 : 100", achiral ? "not chiral" : `${pct} : ${100 - pct}`] },
    { label: "Enantiomeric excess", cells: ["100%", "0%", "100%", achiral ? "—" : `${ee.toFixed(0)}% ${excessOf(pct)}`.replace(/ none/, "")] },
    { label: "Observed rotation (illustrative)", cells: [fmt(SCALE), fmt(0), fmt(-SCALE), fmt(alpha)] },
    { label: "Effect on the plane", cells: ["clockwise (+)", "none: cancels", "anticlockwise (−)", achiral ? "none: not chiral" : describe(pct).split(":")[0]] }];
  const table = (<CompareTable testId="polar-table" caption="Optical activity of pure enantiomers, a racemic mixture and your sample" cols={[{ key: "p", head: "Pure (+)" }, { key: "r", head: "Racemic" }, { key: "m", head: "Pure (−)" }, { key: "y", head: "Your sample" }]} rows={rows} />);
  const extra = (<>
    <Hint testId="polar-read"><b>{achiral ? "Achiral compound: no rotation. " : pct === 50 ? "Racemic mixture: no net rotation, the rotations of the two enantiomers cancel. " : `${describe(pct).split(":")[0].replace(/^./, (c) => c.toUpperCase())}. `}</b>Observed rotation {fmt(alpha)} (illustrative ±{SCALE}° scale). Enantiomeric excess {ee.toFixed(0)}%{!achiral && ee > 0 ? ` in favour of ${excessOf(pct)}` : ""}. Analyser turned {fmt(reading)} from crossed.{dark ? ` Darkest field: reading ${fmt(reading)}.` : ""}</Hint>
    <p className="iso-note" data-testid="polar-note">The ±{SCALE}° scale is a teaching value, not the specific rotation of any real compound. Real rotations are measured; the sign (+ or −) cannot be predicted from R or S.</p></>);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} extra={extra} question="Which sample turns the plane of the light, and by how much? What happens for a 50 : 50 mixture of the two enantiomers?" revealed={revealed} setRevealed={setRevealed}
    conclusion={<p>Plane-polarised light vibrates in one plane. A chiral substance that contains an excess of one enantiomer turns that plane: the (+) form clockwise, the (−) form anticlockwise by the same amount. A racemic mixture (50 : 50) shows no net rotation because the two rotations cancel, even though every molecule is chiral. An achiral compound has no rotation at all. The observed rotation is proportional to the enantiomeric excess, ee = |%(+) − %(−)|. Whether an enantiomer is (+) or (−) is found by experiment: it is not the same thing as R or S.</p>} />);
}
void pctFromEE;
