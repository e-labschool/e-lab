import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import ParticleChamber, { detectWebGL } from "./components/ParticleChamber.jsx";
import ChamberWalls from "./components/ChamberWalls.jsx";
import ParticleSystem from "./components/ParticleSystem.jsx";
import ParticleProjection from "./components/ParticleProjection.jsx";
import { CORE_BOX, PARTICLE_COUNT, createMotionTrace } from "./components/motionPresentation.js";
import StateSelector from "./components/StateSelector.jsx";
import ControlBar from "./components/ControlBar.jsx";
import PropertiesPanel from "./components/PropertiesPanel.jsx";
import { PALETTE } from "./data/palette.js";
import { useReducedMotion } from "./useReducedMotion.js";
import { MODEL_TB, MODEL_TM, SIGMA_REF, T_MAX, T_MIN, T_REF, autoState, createParticleSystem } from "../../lib/particles/particleCore.js";
import "./particle-model.css";

const FALLBACK_DESCRIPTION =
  "A 3D chamber shows 96 identical particles. In a solid they sit in a close-packed lattice and vibrate; in a liquid they are touching but slide past each other; in a gas they are far apart and collide with each other and the walls. The temperature slider sets their average kinetic energy.";

const STATE_TEXT = {
  solid: "arranged in an ordered, close-packed lattice and vibrating about fixed positions",
  liquid: "close together but disordered, sliding past one another at the bottom of the chamber",
  gas: "far apart, moving rapidly in straight lines and colliding with each other and with the walls",
};

// The mode-agnostic orchestrator, reachable from /interactives directly and embeddable inside a lesson via the "e-Lab Simulation"
// content block. ONE particle set (src/lib/particles/particleCore.js, shared with Explore Matter & States): the same 96 particles are
// in every state; the state selector changes the forces, the temperature slider changes the average kinetic energy (IB S1.1.3), and
// "Let temperature decide" makes the state follow T (illustrative melting / boiling points 273 K and 373 K).
export default function ParticleModelVisualizer({ compact = false, standalone = false }) {
  const [state, setState] = useState("solid");
  const [running, setRunning] = useState(true);
  const [showAttractions, setShowAttractions] = useState(false);
  const [temperature, setTemperature] = useState(T_REF);
  const [follow, setFollow] = useState(false);
  const [stats, setStats] = useState(null);
  const [webglAvailable] = useState(detectWebGL);
  const [view, setView] = useState(() => webglAvailable ? "3d" : "projection");
  const [showMotion, setShowMotion] = useState(false);
  const [trackedId, setTrackedId] = useState(0);
  const [sys] = useState(() => createParticleSystem({ n: PARTICLE_COUNT, dim: 3, seed: 7, box: CORE_BOX, state: "solid", T: T_REF }));
  const [trace] = useState(createMotionTrace);
  const reducedMotion = useReducedMotion();
  const chamberRef = useRef(null);

  const shownState = follow ? autoState(temperature) : state;
  useEffect(() => { sys.setState(shownState); trace.reset(); }, [sys, shownState, trace]);
  useEffect(() => { sys.setTemperature(temperature); }, [sys, temperature]);
  useEffect(() => { trace.reset(); }, [showMotion, trackedId, trace]);
  // Preserve the existing audit hook, not a second physical model.
  useEffect(() => { if (typeof window !== "undefined") window.__particleCore = sys; return () => { if (typeof window !== "undefined" && window.__particleCore === sys) delete window.__particleCore; }; }, [sys]);
  const relKE = stats ? stats.meanKE / (1.5 * SIGMA_REF * SIGMA_REF) : temperature / T_REF;
  const label = `3D chamber with 96 identical particles in the ${shownState} state at ${Math.round(temperature)} kelvin (${Math.round(temperature - 273.15)} degrees Celsius): ${STATE_TEXT[shownState]}.`;

  const onStats = useCallback((s) => setStats(s), []);
  const handleState = (s) => { setFollow(false); setState(s); };
  const handleReset = () => { chamberRef.current?.reset(); sys.setTemperature(T_REF); sys.reset("solid"); trace.reset(); setStats(null); setShowMotion(false); setTrackedId(0); setTemperature(T_REF); setFollow(false); setState("solid"); setRunning(true); setShowAttractions(false); };
  const keBar = useMemo(() => Math.max(0.03, Math.min(1, relKE / (T_MAX / T_REF))), [relKE]);

  const body = (
    <div className="pm-lab rounded-xl border p-3 sm:p-4" data-testid="pm-lab" data-view={view} style={{ borderColor: PALETTE.border, background: PALETTE.bg }}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <StateSelector state={shownState} onChange={handleState} />
        <div className="pm-view-switch" role="group" aria-label="Chamber view">
          <button type="button" aria-pressed={view === "3d"} disabled={!webglAvailable} onClick={() => setView("3d")} data-testid="pm-view-3d" title={webglAvailable ? "Interactive 3D chamber" : "3D WebGL is unavailable on this device"}>3D chamber</button>
          <button type="button" aria-pressed={view === "projection"} onClick={() => setView("projection")} data-testid="pm-view-projection">2D projection</button>
        </div>
      </div>

      <div className="pm-content-grid flex flex-col gap-3 lg:flex-row">
        <div className="sim-particle-stage flex flex-col gap-2.5 lg:w-[67%]">
          <div className="pm-chamber-wrap" style={{ "--pm-default-height": `${compact ? 340 : 460}px` }}>
            {view === "3d" ? (
              <ParticleChamber ref={chamberRef} webglAvailable={webglAvailable} height="var(--pm-chamber-height, var(--pm-default-height))" fallbackDescription={FALLBACK_DESCRIPTION} label={label}>
                <ChamberWalls />
                <ParticleSystem sys={sys} state={shownState} running={running} showAttractions={showAttractions} showMotion={showMotion} trackedId={trackedId} trace={trace} reducedMotion={reducedMotion} onStats={onStats} />
              </ParticleChamber>
            ) : (
              <div className="pm-projection" style={{ height: "var(--pm-chamber-height, var(--pm-default-height))" }}>
                <ParticleProjection sys={sys} running={running} showAttractions={showAttractions} showMotion={showMotion} trackedId={trackedId} trace={trace} reducedMotion={reducedMotion} onStats={onStats} label={label} />
                <span className="pm-stage-note">{webglAvailable ? "2D projection of the same 3D model" : "2D projection • WebGL unavailable"}</span>
              </div>
            )}
            <div className="pm-stage-count">{PARTICLE_COUNT} particles <span>· {running ? "Live" : "Paused"}</span></div>
          </div>
          <div className="pm-motion-bar">
            <button type="button" className="pm-motion-btn" aria-pressed={showMotion} onClick={() => setShowMotion(v => !v)} data-testid="pm-motion-toggle">Track particle</button>
            {showMotion && <>
              <button type="button" className="pm-motion-btn" onClick={() => setTrackedId(id => (id + 1) % PARTICLE_COUNT)} data-testid="pm-next-particle">Next particle</button>
              <span className="pm-motion-legend" data-testid="pm-motion-legend"><span className="pm-motion-dot" /> Particle {trackedId + 1} · Short motion trail and instantaneous velocity direction (illustrative length)</span>
            </>}
          </div>
          <p className="sr-only" role="status" aria-live="polite" data-testid="chamber-status">{label}</p>

          <div className="pm-temp sim-surface-dark" data-testid="temperature-control">
            <div className="pm-temp-top">
              <label htmlFor="pm-temperature" className="pm-temp-label">Temperature</label>
              <output htmlFor="pm-temperature" className="pm-temp-value" data-testid="temperature-value">{Math.round(temperature)} K ({Math.round(temperature - 273.15)} &deg;C)</output>
            </div>
            <input
              id="pm-temperature" type="range" min={T_MIN} max={T_MAX} step={1} value={temperature} className="pm-range"
              onChange={(e) => setTemperature(Number(e.target.value))} data-testid="temperature-slider"
              aria-valuetext={`${Math.round(temperature)} kelvin, ${Math.round(temperature - 273.15)} degrees Celsius`}
              style={{ "--pm-fill": `${((temperature - T_MIN) / (T_MAX - T_MIN)) * 100}%` }}
            />
            <div className="pm-ke" aria-hidden="true"><span className="pm-ke-fill" style={{ width: `${keBar * 100}%` }} /></div>
            <p className="pm-ke-text" data-testid="ke-readout">
              {stats ? "Measured model" : "Target"} average kinetic energy: <b>{relKE.toFixed(2)}&times;</b> the value at 300 K. At thermal equilibrium it is proportional to temperature in kelvin.
            </p>
            <label className="pm-follow">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} data-testid="follow-temperature" />
              Let temperature decide the state (illustrative: solid below {MODEL_TM} K, gas above {MODEL_TB} K)
            </label>
          </div>

          <ControlBar
            running={running}
            onToggleRunning={() => setRunning((r) => !r)}
            showAttractions={showAttractions}
            onToggleAttractions={() => setShowAttractions((v) => !v)}
            onReset={handleReset}
            onRotate={(a, p) => chamberRef.current?.rotate(a, p)}
            onZoom={(f) => chamberRef.current?.zoom(f)}
            cameraAvailable={view === "3d"}
          />
        </div>

        <div className="sim-particle-details lg:w-[33%]">
          <PropertiesPanel state={shownState} />
        </div>
      </div>
    </div>
  );

  return (
    <InteractiveFrame
      title="Particle Model of Solids, Liquids & Gases"
      subtitle="Switch state and change the temperature to see how arrangement, movement and kinetic energy change."
      compact={compact}
      standalone={standalone}
      simulationId="particle-model-visualizer"
    >
      {body}
    </InteractiveFrame>
  );
}
