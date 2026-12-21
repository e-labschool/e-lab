import { useState,useEffect } from "react";
import { availableDownwardTransitions } from "../lib/transitionMatching.js";
import { wavelengthNmToFrequencyHz, classifyRegion } from "../lib/photonMath.js";
import EnergyLevelDiagram from "./EnergyLevelDiagram.jsx";
import PhotonExchange from "./PhotonExchange.jsx";
import SpectrumDisplay from "./SpectrumDisplay.jsx";
import {useReducedMotion} from "../lib/useReducedMotion.js";

const BALMER_VISIBLE=[3,4,5,6].map(n=>{
 const t=availableDownwardTransitions(n).find(d=>d.toLevel===2);
 return {fromLevel:n,toLevel:2,deltaEv:t.deltaEv,wavelengthNm:t.wavelengthNm,transition:{from:n,to:2}};
});
export default function LinkedView(){
 const [index,setIndex]=useState(0);
 const [phase,setPhase]=useState("ready");
 const [runId,setRunId]=useState(0);
 const reduced=useReducedMotion();
 const selected=BALMER_VISIBLE[index];
 const frequency=wavelengthNmToFrequencyHz(selected.wavelengthNm);
 function choose(i){setIndex(i);setPhase("ready");}
 useEffect(()=>{
  if(phase!=="flight")return;
  const t=setTimeout(()=>setPhase("emitted"),reduced?100:900);
  return ()=>clearTimeout(t);
 },[phase,reduced,runId]);
 return <div className="as-linked-grid" data-testid="as-linked">
   <section className="as-hero">
     <div className="as-level-stage" data-testid="as-linked-level" data-level={phase==="emitted"?2:selected.fromLevel}><EnergyLevelDiagram markerLevel={phase==="emitted"?2:selected.fromLevel} highlightFrom={selected.fromLevel} highlightTo={2}/></div>
     <PhotonExchange energy={selected.deltaEv} emission pending={phase==="flight"} outcome={phase==="emitted"?"emitted":null} runId={runId}/>
   </section>
   <section className="as-energy-controls flex flex-col gap-3">
     <h3 className="text-sm font-bold text-[var(--color-ink)]">Select a Balmer transition</h3>
     <div className="flex flex-wrap gap-1.5">{BALMER_VISIBLE.map((t,i)=><button type="button" key={t.fromLevel} className="as-tool" data-testid={`as-transition-${t.fromLevel}`} aria-pressed={index===i} onClick={()=>choose(i)}>{t.fromLevel} → 2</button>)}</div>
     <p className="text-xs text-[var(--color-ink-soft)]">Select an energy gap here or choose its corresponding spectral line below.</p>
     <div className="rounded-lg border border-[var(--color-line)] p-3">
       <p className="text-xs text-[var(--color-ink-soft)]">Photon energy · E = hf</p><p className="mt-1 text-2xl font-bold text-[var(--color-ink)]" data-testid="as-linked-energy">{selected.deltaEv.toFixed(2)} eV</p>
       <dl className="mt-3 flex flex-col gap-2 text-sm text-[var(--color-ink-soft)]">
        <div className="flex justify-between gap-2"><dt>Wavelength (vacuum)</dt><dd className="font-semibold text-[var(--color-ink)]" data-testid="as-linked-wavelength">{selected.wavelengthNm.toFixed(1)} nm</dd></div>
        <div className="flex justify-between gap-2"><dt>Frequency</dt><dd>{(frequency/1e14).toFixed(2)} × 10¹⁴ Hz</dd></div>
        <div className="flex justify-between gap-2"><dt>Region</dt><dd>{classifyRegion(selected.wavelengthNm)}</dd></div>
       </dl>
     </div>
     <button type="button" data-testid="as-linked-play" disabled={phase==="flight"} className="as-tool" onClick={()=>{setRunId(r=>r+1);setPhase("flight");}}>{phase==="emitted"?"Replay transition":"Release photon"}</button>
     <p className="text-xs text-[var(--color-ink-soft)]" role="status">{phase==="ready"?`Electron at n = ${selected.fromLevel}`:phase==="flight"?"Emitting photon…":"Electron now at n = 2; the released photon has the selected wavelength."}</p>
   </section>
   <section className="as-linked-spectrum rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3">
    <h3 className="text-sm font-bold text-[var(--color-ink)]">Hydrogen emission spectrum</h3>
    <SpectrumDisplay lines={BALMER_VISIBLE} selectedIndex={index} onSelectLine={choose} elementLabel="Hydrogen Balmer" medium="vacuum" barHeight={135}/>
   </section>
 </div>;
}
