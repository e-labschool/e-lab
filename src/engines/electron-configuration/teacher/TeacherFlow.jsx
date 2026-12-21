import { useEffect, useMemo, useState } from "react";
import { useSimulationPresentation } from "../../../components/interactive-shell/SimulationPresentation.js";
import { configurationReveal, valenceKeysFor } from "../logic/revealConfiguration.js";
import { useReducedMotion } from "../logic/useReducedMotion.js";
import RevealSequencer from "./RevealSequencer.jsx";
import TeacherControls from "./TeacherControls.jsx";
import OrbitalBoxDiagram from "../components/OrbitalBoxDiagram.jsx";
import ShellDiagram from "../components/ShellDiagram.jsx";

const DEFAULT_DISPLAY = { showConfigText:true, showOrbitalBoxes:true, showShellDiagram:true, showLabels:true, highlightValence:false };

// One count projects onto every view. "By subshell" is a step size, not a
// second chemistry model. The playback depicts notation, not real dynamics.
export default function TeacherFlow({ config }) {
  const total=config.electrons;
  const {isViewport}=useSimulationPresentation();
  const reduced=useReducedMotion();
  const [count,setCount]=useState(total);
  const [stepSize,setStepSize]=useState("electron");
  const [playing,setPlaying]=useState(false);
  const [display,setDisplay]=useState(DEFAULT_DISPLAY);
  const view=useMemo(()=>configurationReveal(config,count),[config,count]);
  const valenceKeys=useMemo(()=>valenceKeysFor(config),[config]);
  const complete=count===total;
  const next=()=>setCount(i=>stepSize==="electron"?Math.min(total,i+1):(view.boundaries.find(n=>n>i)??total));
  const prev=()=>setCount(i=>stepSize==="electron"?Math.max(0,i-1):([...view.boundaries].reverse().find(n=>n<i)??0));
  useEffect(()=>{
    if(!playing||complete||reduced) return;
    const t=setTimeout(()=>setCount(i=>stepSize==="electron"?Math.min(total,i+1):(view.boundaries.find(n=>n>i)??total)),480);
    return ()=>clearTimeout(t);
  },[playing,complete,reduced,count,stepSize,total,view.boundaries]);
  useEffect(()=>{ if(complete||reduced)setPlaying(false); },[complete,reduced]);

  return (
    <div className={`ec-teacher ${isViewport?"ec-teacher--viewport":""}`} data-testid="ec-teacher">
      <div className="ec-reveal-bar">
        <RevealSequencer revealIndex={count} total={total} onStepForward={()=>{setPlaying(false);next();}} onStepBackward={()=>{setPlaying(false);prev();}} onReset={()=>{setPlaying(false);setCount(0);}}
          playing={playing} onPlay={()=>{if(complete)setCount(0);setPlaying(p=>!p);}} reducedMotion={reduced} onAll={()=>{setPlaying(false);setCount(total);}} />
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-ink-soft)]">Step by
          <select data-testid="ec-step-size" aria-label="Reveal step size" value={stepSize} onChange={e=>{setPlaying(false);setStepSize(e.target.value);}} className="rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1.5 text-[var(--color-ink)]">
            <option value="electron">Electron</option><option value="subshell">Subshell</option>
          </select>
        </label>
        <label className="ec-seek"><span className="sr-only">Seek electron count</span><input data-testid="ec-reveal-seek" aria-label="Seek electron count" type="range" min="0" max={total} value={count} disabled={!total} onChange={e=>{setPlaying(false);setCount(Number(e.target.value));}} className="w-full accent-[var(--color-indigo)]"/></label>
        <details className="ec-view-settings"><summary className="cursor-pointer rounded-md border border-[var(--color-line)] px-2.5 py-2 text-xs font-semibold text-[var(--color-ink)]">Display options</summary><TeacherControls display={display} onChangeDisplay={setDisplay}/></details>
      </div>
      {display.showConfigText && <div className="ec-config-text" aria-live="polite">
        <span className="text-xs font-semibold text-[var(--color-ink-soft)]">Configuration shown</span>
        <p className="font-[var(--font-mono)] text-[var(--color-ink)]" data-testid="ec-partial-config">{view.text}</p>
      </div>}
      <div className="ec-teacher-visuals" data-both={display.showOrbitalBoxes&&display.showShellDiagram ? "true":"false"}>
        {display.showOrbitalBoxes && <section className="ec-visual-panel">
          <h3>Orbital boxes</h3>
          <div className="ec-orbitals-scroll">
            <OrbitalBoxDiagram orbitals={view.rows} showLabels={display.showLabels} valenceKeys={valenceKeys} highlightValence={display.highlightValence} activeKey={view.current ? `${view.current.n}-${view.current.l}`:null} />
          </div>
          {display.highlightValence && <p className="text-xs text-[var(--color-ink-soft)]">{config.valence.note}</p>}
        </section>}
        {display.showShellDiagram && <section className="ec-visual-panel">
          <h3>Electron shells</h3>
          <div className="ec-shell-main"><ShellDiagram shells={view.shells} protonCount={config.element.atomicNumber} charge={config.charge}/></div>
          <p className="text-xs text-center text-[var(--color-ink-soft)]">Schematic shell model; not electron orbits.</p>
        </section>}
        {!display.showShellDiagram&&!display.showOrbitalBoxes && <p className="text-sm text-[var(--color-ink-soft)]">Choose a visual from Display options.</p>}
      </div>
      {complete && display.showConfigText && <div className="ec-complete" data-testid="ec-teacher-summary">
        <p className="font-semibold text-[var(--color-ink)]">{config.shorthandString ? `Shorthand: ${config.shorthandString} · ` : ""}Written by shell: {config.configurationString||"No electrons"}</p>
        {config.notes.map((n,i)=><p key={i}>{n}</p>)}
      </div>}
    </div>
  );
}
