import { useId } from "react";
import { useReducedMotion } from "../lib/useReducedMotion.js";
import { useWavePhase } from "../lib/useWavePhase.js";
import { transverseWavePoints,pointsToSvgPath } from "../lib/waveShape.js";
import { WAVE_WIDTH,WAVE_LEFT,WAVE_RIGHT,MARKER_X,TAU,wavelengthPair,soundGeometry } from "../lib/observationGeometry.js";
import { visualCyclesPerSecond } from "../lib/emSpectrum.js";

const MID=145;
export default function WaveObservation({isTransverse,wavelengthNm,wavelengthPx,amplitudeT,paused,cyclesPerSecond,speed,stepSignal,showMeasurements,showPhase,wavelengthLabel}){
  const reduced=useReducedMotion();
  const {phase,cycleCount}=useWavePhase({wavelengthNm,paused:paused||reduced,cyclesPerSecond:(cyclesPerSecond??visualCyclesPerSecond(wavelengthNm))*speed,stepSignal});
  const id=useId().replace(/:/g,"");
  const lambda=wavelengthPx*1.45;
  const amp=amplitudeT*77;
  const [a,b]=wavelengthPair(lambda,phase,isTransverse?"crest":"compression");
  const g=soundGeometry(lambda,amplitudeT,phase);
  const marker=isTransverse?MARKER_X:g.particles[g.index].rest;
  const phaseAt=TAU*marker/lambda-phase;
  const markerValue=Math.sin(phaseAt);
  const cycle=((phaseAt%TAU)+TAU)%TAU;
  const X=marker+(isTransverse?0:g.amplitude*markerValue);
  const Y=MID-(isTransverse?amp*markerValue:0);
  const active=amplitudeT>0;
  const trace=pointsToSvgPath(transverseWavePoints(WAVE_RIGHT-WAVE_LEFT,34*amplitudeT,WAVE_RIGHT-WAVE_LEFT,0,180));
  return <div className="we-visual" data-testid="we-visual" data-phase={phase} data-cycles={cycleCount}>
    <div className="we-stage-heading"><strong>{isTransverse?"Transverse field":"Longitudinal particle motion"}</strong><span>{reduced?"Reduced motion · use Step":paused?"Paused":"Animation running"}</span></div>
    <svg viewBox="0 0 640 270" className="we-wave-svg" role="img" aria-label={isTransverse?"Transverse electric field wave, fixed observation point, wavelength and amplitude":"Sound compression and rarefaction; one tracked particle oscillates along the direction of travel"}>
      <defs><linearGradient id={id+"grad"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#87dcff"/><stop offset="1" stopColor="#5d9afa"/></linearGradient><clipPath id={id+"clip"}><rect x="13" y="44" width="614" height="190" rx="5"/></clipPath></defs>
      {Array.from({length:8},(_,i)=><line key={i} x1={WAVE_LEFT+i*84} x2={WAVE_LEFT+i*84} y1="47" y2="231" stroke="#273a58" strokeWidth=".7"/>)}
      <line x1={WAVE_LEFT} x2={WAVE_RIGHT} y1={MID} y2={MID} stroke="#7188a7" strokeDasharray="4 5"/>
      {isTransverse?<g clipPath={"url(#"+id+"clip)"}><path data-testid="we-wave-path" d={pointsToSvgPath(transverseWavePoints(WAVE_WIDTH,amp,lambda,phase,320))} transform={"translate(0 "+MID+")"} fill="none" stroke={"url(#"+id+"grad)"} strokeWidth="3"/></g>:
      <g clipPath={"url(#"+id+"clip)"}>{g.particles.map((p,i)=><g key={i} data-rest={p.rest} data-actual={p.x}>{[-32,-16,0,16,32].map((dy,j)=><circle key={j} cx={p.x} cy={MID+dy} r={3.1} fill={i===g.index&&j===2?"#ffc16d":"#72c8fb"} opacity={i===g.index&&j===2?1:.83}/>)}</g>)}</g>}
      {showMeasurements&&active&&<g>
        <line x1={a} x2={b} y1="25" y2="25" stroke="#b6a5ff" strokeWidth="1.5" />
        {[a,b].map(x=><line key={x} x1={x} x2={x} y1="20" y2={isTransverse?MID-amp:105} stroke="#b6a5ff" strokeDasharray="3 4"/>)}
        <text x={(a+b)/2} y="15" textAnchor="middle" fontSize="13" fontWeight="700" fill="#d5c9ff">λ = {wavelengthLabel}</text>
        {isTransverse?<><circle cx={a} cy={MID-amp} r="3.5" fill="#c7e6ff"/><circle cx={(a+b)/2} cy={MID+amp} r="3.5" fill="#c7e6ff"/><text x={a+10} y={MID-amp-7} fill="#d8e8ff" fontSize="12">Crest</text><text x={(a+b)/2} y={MID+amp+15} textAnchor="middle" fill="#d8e8ff" fontSize="12">Trough</text><line x1={a} x2={a} y1={MID} y2={MID-amp} stroke="#69e1c5" strokeWidth="2"/><text x={a-8} y={MID-amp/2} textAnchor="end" fill="#69e1c5" fontSize="12">A</text></>:<><text x={a} y="97" textAnchor="middle" fontSize="12" fill="#ffc16d">Compression</text><text x={(a+b)/2} y="211" textAnchor="middle" fontSize="12" fill="#69e1c5">Rarefaction</text></>}
      </g>}
      {!active&&<text x="320" y="70" textAnchor="middle" fontSize="13" fill="#d8e8ff">Zero amplitude · no oscillation{isTransverse?"":" or compression"}</text>}
      <line x1={marker} x2={marker} y1="51" y2="233" stroke="#ffc16d" opacity=".7" strokeDasharray="4 5"/>
      <circle data-testid="we-marker" cx={X} cy={Y} r="5.7" fill="#ffc16d" stroke="#09172c" strokeWidth="1.6"/>
      <text x={marker} y="248" textAnchor="middle" fill="#ffc16d" fontSize="12">{isTransverse?"Fixed field point":"Tracked particle"}</text>
      <path d="M35 250 H130 l-8 -5 m8 5 l-8 5" stroke="#bdd0ea" fill="none" strokeWidth="1.5"/>
      <text x="35" y="264" fontSize="10" fill="#bdd0ea">Wave travels →</text>
    </svg>
    {showPhase&&<div className="we-phase" data-testid="we-phase"><div><strong>Oscillation at the marker</strong><span>One cycle · current settings</span></div><svg viewBox="0 0 640 85" role="img" aria-label="Current oscillation phase, normalized over one cycle">
      <line x1={WAVE_LEFT} x2={WAVE_RIGHT} y1="42.5" y2="42.5" stroke="#7188a7" strokeDasharray="4 4"/>
      <path d={trace} transform={"translate("+WAVE_LEFT+" 42.5)"} stroke="#7cc8ff" strokeWidth="2" fill="none"/>
      <circle cx={WAVE_LEFT+cycle/TAU*(WAVE_RIGHT-WAVE_LEFT)} cy={42.5-34*amplitudeT*markerValue} r="5" fill="#ffc16d"/>
      </svg><div className="we-phase-key"><span>0</span><span>Phase of one cycle</span><span>2π</span></div></div>}
    <div className="we-stage-footer"><span>{isTransverse?"Field oscillation ⟂ propagation":"Particle oscillation ∥ propagation"}</span><span>Display cycles: <b data-testid="we-cycles">{cycleCount}</b></span></div>
  </div>;
}
