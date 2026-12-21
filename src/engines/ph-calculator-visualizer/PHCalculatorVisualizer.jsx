import { useState } from "react";
import { RotateCcw } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import LinkedScale from "./components/LinkedScale.jsx";
import PhChallenge from "./components/PhChallenge.jsx";
import { DEFAULT_PH, PH_MIN, PH_MAX, concentrationFromPH, hydroxideFromPH, pOHFromPH, clampPH, interpretInput, formatDecimal, formatScientific, formatPH, comparePH } from "./lib/ph.js";
import "./PHCalculator.css";

function Body() {
  const { isViewport } = useSimulationPresentation();
  const [pH, setPH] = useState(DEFAULT_PH);
  const [concText, setConcText] = useState(() => formatDecimal(concentrationFromPH(DEFAULT_PH)));
  const [phText, setPhText] = useState(() => formatPH(DEFAULT_PH));
  const [message, setMessage] = useState(null);
  const [resetKey, setResetKey] = useState(0);
  const [reference, setReference] = useState(null);

  function apply(next) { const c = clampPH(next); setPH(c); setConcText(formatDecimal(concentrationFromPH(c))); setPhText(formatPH(c)); setMessage(null); }
  function commit(kind) {
    const r = interpretInput(kind === "ph" ? phText : concText, kind);
    if (r.ok) apply(r.pH); else setMessage({ field: kind, reason: r.reason }); // the typed text stays visible; nothing is silently changed
  }
  const conc = concentrationFromPH(pH);
  const OH = hydroxideFromPH(pH);
  const tag = Math.abs(pH - 7) < 1e-12 ? "neutral" : pH < 7 ? "acidic" : "basic";
  const comparison = reference == null ? null : comparePH(pH, reference);
  const formatFactor = (v) => v <= 1000 ? formatDecimal(v, 3) : formatScientific(v, 3);
  const ratioLabel = (r) => Math.abs(r - 1) < 1e-12 ? "Unchanged (1×)" : r > 1 ? `${formatFactor(r)}-fold higher` : `${formatFactor(1 / r)}-fold lower`;

  return (
    <div className={"phc" + (isViewport ? " is-viewport" : "")}>
      <section className="phc-main" aria-label="Interactive pH scale">
        <div className="phc-main-head"><div><h3>pH and concentration</h3><span>At 25 °C · ideal concentration model</span></div><span className="phc-current" data-testid="phc-current">pH {formatPH(pH)} · {tag}</span></div>
        <LinkedScale pH={pH} reference={reference} onChange={(p) => apply(Math.round(p * 100) / 100)} />
        <div className="phc-steps" role="group" aria-label="Explore a factor of ten">
          <button type="button" className="sim-btn" disabled={pH - 1 < PH_MIN} onClick={() => apply(pH - 1)} aria-label="Decrease pH by one">−1 pH</button>
          <button type="button" className="sim-btn" onClick={() => apply(7)}>Neutral (7)</button>
          <button type="button" className="sim-btn" disabled={pH + 1 > PH_MAX} onClick={() => apply(pH + 1)} aria-label="Increase pH by one">+1 pH</button>
        </div>
      </section>
      <div className="phc-side">
        <div className="phc-reads" aria-live="polite">
          <div><span>[H{"₃"}O{"⁺"}] / mol dm{"⁻³"}</span><strong>{formatDecimal(conc)}</strong><small>{formatScientific(conc)}</small></div>
          <div><span>pH</span><strong>{formatPH(pH)}</strong><small>{tag}</small></div>
          <div><span>pOH</span><strong>{formatPH(pOHFromPH(pH))}</strong></div>
          <div><span>[OH{"⁻"}] / mol dm{"⁻³"}</span><strong>{formatDecimal(OH)}</strong><small>{formatScientific(OH)}</small></div>
        </div>
        <p className="phc-eq">pH = {"−"}log{"₁₀"}[H{"₃"}O{"⁺"}] {"→"} {formatPH(pH)} = {"−"}log{"₁₀"}({formatScientific(conc)}) {"·"} pH + pOH = 14 (K<sub>w</sub> = 1.00 {"×"} 10{"⁻¹⁴"} at 298 K)</p>
        <div className="phc-inputs">
          <label>Type [H{"₃"}O{"⁺"}]
            <input type="text" inputMode="decimal" value={concText} aria-invalid={message?.field === "conc"} aria-describedby="phc-msg" onChange={(e) => setConcText(e.target.value)} onBlur={() => commit("conc")} onKeyDown={(e) => e.key === "Enter" && commit("conc")} /></label>
          <label>or type pH
            <input type="text" inputMode="decimal" value={phText} aria-invalid={message?.field === "ph"} aria-describedby="phc-msg" onChange={(e) => setPhText(e.target.value)} onBlur={() => commit("ph")} onKeyDown={(e) => e.key === "Enter" && commit("ph")} /></label>
          <button type="button" className="sim-btn phc-reset" onClick={() => { apply(DEFAULT_PH); setReference(null); setResetKey((k) => k + 1); }}><RotateCcw size={13} aria-hidden="true" /> Reset</button>
        </div>
        <p id="phc-msg" className="phc-msg" role={message ? "alert" : undefined}>{message?.reason}</p>
        <section className="phc-compare" aria-label="Compare concentrations">
          <div className="phc-compare-head"><h3>Compare two pH values</h3><button type="button" className="sim-btn" onClick={() => setReference(pH)} data-testid="phc-pin">{reference == null ? "Pin current pH" : "Update reference"}</button>{comparison && <button type="button" className="sim-btn" onClick={() => setReference(null)}>Clear</button>}</div>
          {comparison ? <div data-testid="phc-comparison" data-delta={comparison.delta} data-h-ratio={comparison.hydroniumRatio} data-oh-ratio={comparison.hydroxideRatio}>
            <p className="phc-delta"><span>Reference <b>{formatPH(reference)}</b></span><span>→</span><span>Current <b>{formatPH(pH)}</b></span><span>ΔpH <b>{formatPH(comparison.delta)}</b></span></p>
            <div className="phc-ratios"><div><span>[H₃O⁺]</span><strong>{ratioLabel(comparison.hydroniumRatio)}</strong></div><div><span>[OH⁻]</span><strong>{ratioLabel(comparison.hydroxideRatio)}</strong></div></div>
            <p className="phc-note">Dashed outline = reference. Ratios relative to the pinned value: 10<sup>−ΔpH</sup> and 10<sup>ΔpH</sup>.</p>
          </div> : <p className="phc-note">Pin a value, then move the scale or use ±1 pH to compare relative concentrations.</p>}
        </section>
        <details className="phc-practice"><summary>Practice questions</summary><PhChallenge resetKey={resetKey} onShowOnScale={(p) => apply(Math.round(p * 100) / 100)} /></details>
        <details className="phc-notes"><summary>Precision, limits and keyboard</summary>
        <p className="phc-note">Each step of 1 on the pH scale is a factor of 10 in [H{"₃"}O{"⁺"}]. Convention: pH is given to 2 decimal places, so concentrations to 2 significant figures. The scale runs from pH {PH_MIN} to {PH_MAX}: [H₃O⁺] = 10 mol dm⁻³ corresponds to pH −1 in this ideal model. pH can lie outside 0–14; real pH is based on activity, so concentrated solutions and electrode readings need care.</p>
        <p className="phc-note">Keyboard: focus the scale, then use {"↑↓"} (0.1), Shift+{"↑↓"} or PageUp/PageDown (1), Home and End.</p>
        </details>
      </div>
    </div>
  );
}

export default function PHCalculatorVisualizer({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="pH Calculator & Visualizer" subtitle="Drag the marker to link [H3O+] and pH." compact={compact} standalone={standalone}>
      <Body />
    </InteractiveFrame>
  );
}
