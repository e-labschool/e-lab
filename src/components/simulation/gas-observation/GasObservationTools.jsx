import { Crosshair, Timer, Zap } from "lucide-react";
import { motionRate, nextMotionRate } from "./motion.js";
import "./gas-observation.css";

// Shared view controls: always reachable even when the main controls are
// hidden in presentation Focus mode. Existing settings use the same state.
export default function GasObservationTools({ display, onDisplay, reducedMotion }) {
  const rate = motionRate(display.motionRate);
  return (
    <div className="gas-observe" data-testid="gas-observation" role="group" aria-label="Particle observation">
      <div className="gas-observe-actions">
        <button type="button" aria-pressed={!!display.observeParticle} onClick={() => onDisplay({ observeParticle: !display.observeParticle })} data-testid="gas-track" title="Follow one particle's path and direction">
          <Crosshair size={14} aria-hidden="true" /> Track particle
        </button>
        <button type="button" onClick={() => onDisplay({ motionRate: nextMotionRate(rate) })} data-testid="gas-speed" aria-label={`Animation speed ${rate} times. Change speed`} title="Change animation speed, not the gas temperature">
          <Timer size={14} aria-hidden="true" /> {rate}× speed
        </button>
        <button type="button" aria-pressed={!!display.collisions && !reducedMotion} disabled={reducedMotion} title={reducedMotion ? "Flashes disabled by reduced-motion preference" : "Highlight particle and wall collisions"} onClick={() => onDisplay({ collisions: !display.collisions })} data-testid="gas-flashes">
          <Zap size={14} aria-hidden="true" /> Collisions
        </button>
      </div>
      {(display.observeParticle || (display.collisions && !reducedMotion) || rate !== 1) && (
        <div className="gas-observe-key" data-testid="gas-observation-key">
          {display.observeParticle && <span><i className="gas-observe-ring" />Tracked particle · arrow = direction of motion</span>}
          {display.collisions && !reducedMotion && <><span><i className="gas-observe-wall" />Wall collision</span><span><i className="gas-observe-pair" />Particle collision</span></>}
          {rate !== 1 && <span>Slow motion only — gas values unchanged</span>}
        </div>
      )}
    </div>
  );
}
