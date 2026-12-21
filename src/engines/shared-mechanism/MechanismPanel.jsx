import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, Maximize2, Minimize2, Play, Pause, RotateCcw } from "lucide-react";
import MechanismFigure from "./MechanismFigure.jsx";
import { arrowInventory, bondChanges, changeText } from "./evidence.js";
import "./mechanismTeaching.css";

// Read-only teaching view. All electron paths in one elementary step trace
// together; no arrow playback changes the authoritative 3D reaction.
export default function MechanismPanel({ frames, live, phase = null, onClose, prefix = "fr", Btn, extra = null, title = "Mechanism", follow = true, testId = "mech-drawer", figureClass }) {
  const [all, setAll] = useState(false);
  const [manual, setManual] = useState(follow ? null : live);
  const [focus, setFocus] = useState(false);
  const [trace, setTrace] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [predict, setPredict] = useState(false);
  const at = useRef(0);
  useEffect(() => { if (follow) setManual(null); }, [live, follow]);
  const n = frames.length; const idx = manual != null ? manual : live; const i = Math.min(Math.max(0, idx), n - 1); const f = frames[i];
  const frameKey = f ? JSON.stringify([f.id,f.equation,f.title,f.note,f.arrows]) : "";
  useEffect(() => { setTrace(null); setPlaying(false); setPredict(false); at.current=0; }, [frameKey,all]);
  useEffect(() => {
    if (!playing) return;
    let raf, start = null; const from = at.current;
    const tick = t => { if (start == null) start=t; const next = Math.min(1,from+(t-start)/1800); at.current=next; setTrace(next); if(next>=1) setPlaying(false); else raf=requestAnimationFrame(tick); };
    raf=requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [playing, frameKey]);
  useEffect(() => { const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [onClose]);
  if(!f) return null;
  const counts=arrowInventory(f);
  const changes=bondChanges(f);
  const canPredict=f.rows.length === 2 && !!changes;
  const play = () => {
    if(playing) { setPlaying(false); return; }
    if(at.current >= 1 || trace == null) at.current=0;
    if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { at.current=1; setTrace(1); return; }
    setTrace(at.current); setPlaying(true);
  };
  const seek = (v) => { setPlaying(false); at.current=v; setTrace(v); };
  const renderFrame = (fr, k) => {
    const hidden = predict && !all && k===i && canPredict;
    return <section key={fr.id} className={`${prefix}-mech-frame` + (k === live ? " is-live" : "")} data-testid={`mech-frame-${fr.id}`} aria-label={fr.title}>
      <header><h4>{fr.title}</h4>{k === live && <span className={`${prefix}-livetag`} data-testid="mech-live-tag">matches the 3D view</span>}</header>
      <MechanismFigure frame={fr} className={figureClass ?? `${prefix}-mech-svg`} phase={k === live ? phase : null} trace={!all && k===i ? trace : null} hideProducts={hidden} />
      {hidden ? <p className="mt-prediction" data-testid="mech-prediction">Predict the products, charge and bond changes from the arrows. Reveal when ready.</p> : <>
        {fr.equation && <p className={`${prefix}-mech-eq`} data-testid="mech-equation">{fr.equation}</p>}
        <p className={`${prefix}-mech-note`}>{fr.note}</p>
        {!all && k===i && changes?.length>0 && <div className="mt-changes" data-testid="mech-bond-changes" aria-label="Bond changes">{changes.map(c=><span key={c.key} data-kind={c.kind}>{changeText(c)}</span>)}</div>}
      </>}
    </section>;
  };
  return (
    <aside className={`${prefix}-drawer mt-drawer`} data-mech-focus={focus ? "1" : "0"} data-testid={testId} role="dialog" aria-label="Mechanism: how to write it">
      <header className={`${prefix}-drawer-head mt-head`}><h3>{title}</h3><span className={`${prefix}-drawer-count`} data-testid="mech-count">{all ? `All ${n} step${n > 1 ? "s" : ""}` : `Step ${i + 1} of ${n}`}</span>
        <button type="button" className="mt-icon" onClick={()=>setFocus(v=>!v)} aria-pressed={focus} aria-label={focus ? "Restore split diagram" : "Expand mechanism diagram"} title={focus ? "Restore split diagram" : "Expand mechanism diagram"} data-testid="mech-focus">{focus ? <Minimize2 size={19}/> : <Maximize2 size={19}/>}</button>
        <button type="button" className={`${prefix}-iconbtn ${prefix}-iconbig mt-icon`} onClick={onClose} aria-label="Close the mechanism" data-testid="mech-close"><X size={20} aria-hidden="true" /></button></header>
      <div className={`${prefix}-drawer-nav mt-nav`} role="group" aria-label="Mechanism steps">
        <Btn icon={ChevronLeft} onClick={() => setManual(Math.max(0, i - 1))} disabled={all || i <= 0} testId="mech-prev" className={`${prefix}-big`} label="Previous step">Previous</Btn>
        <Btn icon={ChevronRight} onClick={() => setManual(Math.min(n - 1, i + 1))} disabled={all || i >= n - 1} testId="mech-next" className={`${prefix}-big`} label="Next step">Next</Btn>
        <Btn on={all} onClick={() => setAll(!all)} testId="mech-all" className={`${prefix}-big`} label="Show all steps at once">All steps</Btn>
        <Btn onClick={() => setManual(follow ? null : live)} disabled={all || i === live} testId="mech-sync" className={`${prefix}-big`} label="Go to the step that matches the 3D view">Match 3D</Btn>
        {!all && canPredict && <Btn on={predict} onClick={()=>setPredict(v=>!v)} testId="mech-predict">{predict ? "Reveal products" : "Predict products"}</Btn>}
      </div>
      {typeof extra === "function" ? extra(f, all) : extra}
      {!all && f.arrows.length>0 && <div className="mt-trace" data-testid="mech-trace-controls">
        <div className="mt-trace-row"><button type="button" className="mt-primary" data-testid="mech-trace-play" onClick={play}>{playing ? <Pause size={16}/> : <Play size={16}/>} {playing ? "Pause" : trace===1 ? "Replay arrows" : "Trace electrons"}</button>
          <button className="mt-icon" type="button" data-testid="mech-trace-reset" aria-label="Reset electron trace" disabled={trace==null} onClick={()=>{setPlaying(false);setTrace(null);at.current=0;}}><RotateCcw size={17}/></button>
          <label className="mt-range"><span>Arrow trace</span><input type="range" min="0" max="1" step=".01" value={trace??0} onChange={e=>seek(Number(e.target.value))} data-testid="mech-trace-slider" aria-label="Electron arrow trace (not reaction time)"/></label>
        </div>
        <div className="mt-key">{counts.half>0 && <span><b>{counts.half}</b> fishhook {counts.half===1?"arrow":"arrows"} · 1 e⁻ each</span>}{counts.full>0 && <span><b>{counts.full}</b> full-headed {counts.full===1?"arrow":"arrows"} · 2 e⁻ each</span>}<span>Arrows in this step trace together.</span></div>
      </div>}
      <div className={`${prefix}-drawer-body` + (all ? "" : " is-single")} data-testid="mech-body">{all ? frames.map((fr, k) => renderFrame(fr, k)) : renderFrame(f, i)}</div>
    </aside>
  );
}
