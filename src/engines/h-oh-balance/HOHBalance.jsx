import { useMemo, useState, useId } from "react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import "../../lib/acidbase/acidbase-ui.css";
import "./HOHBalance.css";
import { waterState, DROP_CM3, WATER_VOLUME_CM3, MAX_ADDED_CM3 } from "../../lib/acidbase/addition.js";
import { formatScientific, formatPH, formatDelta } from "../../lib/acidbase/format.js";
import { kwAt, pKwAt, KW_TABLE_TEMPS } from "../../lib/acidbase/constants.js";

const CONCS = [0.01, 0.1, 1];
/** Extend the log axis below 10⁻¹⁴ whenever the actual concentration requires it. */
export function logFloor(H, OH) { return Math.min(-14, Math.floor(Math.log10(Math.min(H, OH)))); }

/** Height fraction 0..1 of a concentration on the chosen scale. */
export function barFraction(conc, scale, linMax, floor = -14) {
  if (scale === "log") return Math.min(1, Math.max(0, (Math.log10(conc) - floor) / -floor));
  return Math.min(1, Math.max(0, conc / linMax));
}
const niceMax = (x) => { const e = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-12)))); return [1, 2, 5, 10].map((m) => m * e).find((v) => v >= x) ?? 10 * e; };

function Body() {
  const { isViewport } = useSimulationPresentation();
  const svgId = useId().replace(/:/g, "");
  const [lastDose, setLastDose] = useState(null);
  const [c, setC] = useState(0.1);
  const [drops, setDrops] = useState({ hcl: 0, naoh: 0 });
  const [scale, setScale] = useState("log");
  const [prev, setPrev] = useState(null);
  const [tC, setTC] = useState(25);
  const kw = kwAt(tC); const pKw = pKwAt(tC); const neutralPH = pKw / 2;
  const s = useMemo(() => waterState({ hclDrops: drops.hcl, naohDrops: drops.naoh, c, kw }), [drops, c, kw]);
  const linMax = niceMax(Math.max(s.H, s.OH));
  const floor = logFloor(s.H, s.OH);
  const decades = Array.from({ length: 1 - floor }, (_, i) => -i);
  const total = drops.hcl + drops.naoh;
  const left = Math.max(0, Math.round((MAX_ADDED_CM3 - s.vAdded) / DROP_CM3));

  function add(kind, n) {
    const room = Math.min(n, left); if (room <= 0) return;
    setPrev(s.pH);
    setLastDose(d => ({ kind, n: room, token: (d?.token ?? 0) + 1 }));
    setDrops((d) => ({ ...d, [kind]: d[kind] + room }));
  }
  const reset = () => { setDrops({ hcl: 0, naoh: 0 }); setPrev(null); setLastDose(null); setC(0.1); setScale("log"); setTC(25); };
  const dPH = prev == null ? null : formatDelta(s.pH - prev);
  const cls = drops.hcl === drops.naoh ? "Neutral" : s.pH < neutralPH ? "Acidic" : "Basic";
  const caption = total === 0 ? "Pure water" : `Water + ${drops.hcl ? `${drops.hcl} drop${drops.hcl > 1 ? "s" : ""} HCl` : ""}${drops.hcl && drops.naoh ? " + " : ""}${drops.naoh ? `${drops.naoh} drop${drops.naoh > 1 ? "s" : ""} NaOH` : ""}`;
  const nExcess = s.nH - s.nOH;
  const paired = Math.min(s.nH, s.nOH);
  const maxDose = Math.max(s.nH, s.nOH);
  const excessLabel = nExcess === 0 ? "No stoichiometric excess" : `${formatScientific(Math.abs(nExcess))} mol excess ${nExcess > 0 ? "H⁺" : "OH⁻"}`;
  // A fixed cross-section vessel diagram: liquid height is proportional to total volume.
  const liquidY = 134 - (s.totalCm3 / 200) * 92;
  const msg = total === 0
    ? `Pure water at ${tC} °C: [H⁺] = [OH⁻] = ${formatScientific(s.H, 2)} mol dm⁻³, so pH ${formatPH(s.pH)}${tC === 25 ? " (neutral)" : ` (still neutral: [H⁺] = [OH⁻]; neutral is pH ${formatPH(neutralPH)} here, not 7)`}. Every drop adds the same amount of acid or base.`
    : `${formatScientific(paired)} mol of each added reactive ion neutralise. ${excessLabel}; ${s.totalCm3.toFixed(2)} cm³ of solution. Water equilibrium keeps [H⁺][OH⁻] = Kw = ${formatScientific(kw, 2)}.${dPH ? ` Last addition changed pH by ${dPH}.` : ""}`;
  const bar = (label, conc, colour) => { const f = barFraction(conc, scale, linMax, floor); return (
    <div className="hoh-bar"><div className="hoh-bar-top">{label}</div>
      <div className="hoh-bar-track" role="img" aria-label={`${label} ${formatScientific(conc)} mol per cubic decimetre`}><div className="hoh-bar-fill" data-fraction={f} style={{ height: `${f * 100}%`, background: colour }} /></div>
      <div className="hoh-bar-val">{formatScientific(conc)}</div></div>); };

  return (
    <section className={"ab-root hoh sim-surface-dark" + (isViewport ? " is-viewport" : "")}>
      <div className="hoh-grid">
        <div className="ab-panel hoh-left">
          <h3 className="hoh-h">Reagents + {WATER_VOLUME_CM3} cm{"³"} water, {tC} °C</h3>
          <svg viewBox="0 0 275 166" className="ab-svg hoh-beaker" role="img" aria-label={`${caption}, volume ${s.totalCm3.toFixed(2)} cubic centimetres. Vessel is schematic; solution tint identifies acid or base.`}>
            <defs><linearGradient id={`glass-${svgId}`}><stop stopColor="#cbd5e1" stopOpacity=".13"/><stop offset=".48" stopColor="#cbd5e1" stopOpacity=".02"/><stop offset="1" stopColor="#cbd5e1" stopOpacity=".19"/></linearGradient></defs>
            <path d="M50 23 H210 V133 Q210 144 198 144 H62 Q50 144 50 133 Z" fill={`url(#glass-${svgId})`} />
            <path d={`M54 ${liquidY} H206 V133 Q206 140 198 140 H62 Q54 140 54 133 Z`} fill={cls === "Acidic" ? "#a4483d" : cls === "Basic" ? "#354eac" : "#285d79"} opacity=".82" />
            <path d={`M54 ${liquidY} Q130 ${liquidY+6} 206 ${liquidY}`} stroke="#d5e6fb" strokeWidth="1.5" fill="none"/>
            <path d="M43 23 H50 V133 Q50 144 62 144 H198 Q210 144 210 133 V23 H217" fill="none" stroke="#b8c6da" strokeWidth="2.2" strokeLinecap="round"/>
            {[50,100,150,200].map(v => <g key={v}><line x1="190" x2="205" y1={134-v/200*92} y2={134-v/200*92} stroke="#d6e2f0"/><text x="218" y={138-v/200*92} fontSize="10" fill="#e2e8f0" textAnchor="start">{v}</text></g>)}
            <text x="130" y="159" textAnchor="middle" fontSize="10" fill="#b9c4d4">Volume / cm³ · symbolic tint</text>
            {lastDose && <g key={lastDose.token} data-testid="hoh-dose-animation" className="hoh-dose" style={{"--hoh-drop-distance": `${Math.max(0,liquidY-17)}px`}}><path d="M130 2 Q125 9 125 12 A5 5 0 0 0 135 12 Q135 9 130 2" fill={lastDose.kind === "hcl" ? "#fda58f" : "#a5b8ff"} stroke="#e2e8f0" strokeWidth=".8" /></g>}
          </svg>
          <p className="hoh-cap" data-testid="caption">{caption} ({s.totalCm3.toFixed(2)} cm{"³"})</p>
          <label className="ab-field">Reagent concentration
            <select value={c} onChange={(e) => { setC(Number(e.target.value)); setDrops({ hcl: 0, naoh: 0 }); setPrev(null); setLastDose(null); }} aria-label="Reagent concentration">{CONCS.map((x) => <option key={x} value={x}>{x.toFixed(x < 1 ? 3 : 2)} mol dm{"⁻³"}</option>)}</select></label>
          <label className="ab-field hoh-temp">Temperature: <strong>{tC} °C</strong> ({tC + 273} K)
            <input type="range" min="0" max="100" step="5" value={tC} onChange={(e) => { setTC(Number(e.target.value)); setPrev(null); setLastDose(null); }} aria-label="Temperature in degrees Celsius" aria-valuetext={`${tC} degrees Celsius, K w ${formatScientific(kw, 2)}`} /></label>
          <p className="ab-note">1 drop = {DROP_CM3} cm{"³"} = {formatScientific(c * DROP_CM3 / 1000)} mol</p>
          <div className="hoh-btns">
            <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("hcl", 1)}>+1 drop HCl</button>
            <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("hcl", 10)}>+10 drops HCl</button>
            <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("naoh", 1)}>+1 drop NaOH</button>
            <button type="button" className="sim-btn ab-btn" disabled={left <= 0} onClick={() => add("naoh", 10)}>+10 drops NaOH</button>
          </div>
          {lastDose && <p className="hoh-last" data-testid="hoh-last-dose">Last addition: {lastDose.n} {lastDose.n === 1 ? "drop" : "drops"} {lastDose.kind === "hcl" ? "HCl" : "NaOH"} · ΔpH {dPH}</p>}
          <button type="button" className="sim-btn ab-btn" onClick={reset}>Reset</button>
          {left <= 0 && <p className="ab-note ab-warn">Limit: {MAX_ADDED_CM3} cm{"³"} of reagent ({MAX_ADDED_CM3 / DROP_CM3} drops) added, the beaker is full. Press Reset.</p>}
        </div>
        <div className="ab-panel hoh-mid">
          <div className="ab-row hoh-mid-head"><h3 className="hoh-h">Concentrations ({scale === "log" ? "logarithmic" : "linear"} scale)</h3>
            <div className="ab-btns" role="group" aria-label="Axis scale">
              <button type="button" className="sim-btn ab-btn" aria-pressed={scale === "log"} onClick={() => setScale("log")}>Log</button>
              <button type="button" className="sim-btn ab-btn" aria-pressed={scale === "linear"} onClick={() => setScale("linear")}>Linear</button></div></div>
          <div className="hoh-chart" data-testid="hoh-chart" data-log-floor={floor}>
            <div className="hoh-axis" aria-hidden="true">
              {scale === "log" ? decades.map((d) => <span key={d} style={{ bottom: `${((d - floor) / -floor) * 100}%` }}>10<sup>{d === 0 ? "0" : `−${-d}`}</sup></span>)
                : [0, 0.25, 0.5, 0.75, 1].map((f) => <span key={f} style={{ bottom: `${f * 100}%` }}>{formatScientific(f * linMax, 1).replace(" × 10⁰", "")}</span>)}
            </div>
            <div className="hoh-plot">
              {(scale === "log" ? decades.map((d) => (d - floor) / -floor) : [0, 0.25, 0.5, 0.75, 1]).map((f) => <i key={f} className="hoh-grid-line" style={{ bottom: `${f * 100}%` }} />)}
              <div className="hoh-bars">{bar("[H⁺]", s.H, "#e8836a")}{bar("[OH⁻]", s.OH, "#7f98f2")}</div>
            </div>
          </div>
          <p className="ab-note">{"mol dm⁻³"}. {scale === "log" ? "Each gridline is a factor of 10. Equal heights mean equal concentrations; the log range expands when needed." : `Linear axis to ${formatScientific(linMax, 1)}: compare the actual concentrations on the same linear axis.`}</p>
        </div>
        <div className="ab-panel hoh-right">
          <div className="hoh-ph"><span>pH</span><strong data-testid="ph">{formatPH(s.pH)}</strong><em className={"hoh-" + cls.toLowerCase()}>{cls}</em></div>
          <table className="ab-table"><tbody>
            <tr><th scope="row">pOH</th><td>{formatPH(s.pOH)}</td></tr>
            <tr><th scope="row">[H{"⁺"}][OH{"⁻"}] = K<sub>w</sub></th><td>{formatScientific(s.H * s.OH, 2)}</td></tr>
            <tr><th scope="row">pK<sub>w</sub> (pH + pOH)</th><td data-testid="pkw">{formatPH(pKw)}</td></tr>
            <tr><th scope="row">Neutral pH</th><td>{formatPH(neutralPH)}</td></tr>
            <tr><th scope="row">Volume</th><td>{s.totalCm3.toFixed(2)} cm{"³"}</td></tr>
          </tbody></table>
          <details className="hoh-details"><summary>Why temperature matters</summary><p className="ab-note">pH = {"−"}log{"₁₀"}[H{"⁺"}]. K<sub>w</sub> rises with temperature because ionisation of water is endothermic, so pure hot water has a lower pH but is still neutral. {KW_TABLE_TEMPS.includes(tC) ? "Tabulated value." : "Between table rows: interpolated."} At 25 °C the IB value 1.00 {"×"} 10{"⁻¹⁴"} is used.</p></details>
        </div>
      </div>
      <p className="hoh-msg" aria-live="polite" data-testid="message">{msg}</p>
      <section className="hoh-dose-balance" aria-label="Added reagent mole balance" data-testid="hoh-dose-balance" data-paired={paired} data-excess={nExcess}>
        <div className="hoh-balance-title"><strong>Added reagent mole balance</strong><span>Not equilibrium ion concentrations</span></div>
        <div className="hoh-balance-bars">
          {[["H⁺", s.nH, "#e8836a"],["OH⁻",s.nOH,"#7f98f2"]].map(([label,n,colour]) => <div className="hoh-balance-row" key={label}><span>{label}</span><div className="hoh-balance-track"><span style={{width: `${maxDose ? paired/maxDose*100 : 0}%`,background:"#5eead4"}}/><span style={{width: `${maxDose ? Math.max(0,n-paired)/maxDose*100 : 0}%`,background:colour}}/></div><b>{formatScientific(n)} mol</b></div>)}
        </div>
        <div className="hoh-balance-result"><span>Teal = paired (neutralised)</span><b data-testid="hoh-excess">{excessLabel}</b></div>
      </section>
    </section>
  );
}

export default function HOHBalance({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="H+ - OH- Balance in Water" subtitle="Add HCl or NaOH and watch [H+], [OH-] and pH move together." compact={compact} standalone={standalone}>
      <Body />
    </InteractiveFrame>
  );
}
