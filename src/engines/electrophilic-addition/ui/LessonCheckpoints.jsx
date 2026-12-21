import { useState, useRef, useEffect } from "react";
import { lessonAt } from "../lib/lessons.js";
import { KIND_LABEL } from "../lib/scene.js";

// The checkpoints stage the *same* lesson through the existing reaction engine.
// 0, halfway and 1 are conceptual progress positions, not elapsed time.
export default function LessonCheckpoints({ scene, lesson }) {
  const [working,setWorking]=useState(false);
  const [message,setMessage]=useState(null);
  const alive=useRef(true);
  const busy=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const total=lesson.steps.length;
  const engaged=scene.cxs[0];
  const step=Math.min(total-1,scene.events.length);
  const disabled=working||!!scene.playing;
  const start=async (k,xi) => {
    if(busy.current||scene.playing)return;
    busy.current=true;setWorking(true);setMessage(null);
    try{
      const ok=await lessonAt(scene,lesson,k,xi);
      if(!ok&&alive.current)setMessage("Could not open this checkpoint. Replay the lesson to restore its starting state.");
    }catch(err){if(alive.current)setMessage("This checkpoint could not be loaded. Replay the lesson to try again.");}
    finally{busy.current=false;if(alive.current)setWorking(false);}
  };
  return <section className="ea-checkpoints" aria-label="Teacher-paced reaction checkpoints" data-testid="ea-checkpoints">
    <div className="ea-check-row">
      <label className="ea-check-select"><span>Elementary step</span><select disabled={disabled} value={step} onChange={e=>start(Number(e.target.value),0)} data-testid="ea-check-step" aria-label="Elementary step">{lesson.steps.map((s,i)=><option key={i} value={i}>{i+1}. {KIND_LABEL[s.kind]??s.kind}</option>)}</select></label>
      <div className="ea-check-buttons" role="group" aria-label="Reaction progress checkpoints">
        {[["start","Reactants",0],["middle","Bond changes",.5],["end","Products",1]].map(([id,label,xi])=><button type="button" key={id} disabled={disabled} data-testid={`ea-check-${id}`} aria-pressed={!!engaged && Math.abs(engaged.xi-xi)<.001} className="ea-btn" onClick={()=>start(step,xi)}>{label}</button>)}
      </div>
      {engaged && <label className="ea-check-slider"><span>Progress</span><input type="range" min="0" max="1" step=".01" disabled={disabled} value={engaged.xi} data-testid="ea-check-progress" onChange={e=>scene.setXi(0,Number(e.target.value))} aria-label="Conceptual reaction coordinate, not time"/></label>}
    </div>
    <p className="ea-check-note">{message??(disabled?"Reaction playing…":engaged?"Drag the progress slider to inspect the bond changes. Products is the endpoint of this elementary step.":"Choose a checkpoint to inspect any step. Replay plays the whole reaction.")}</p>
  </section>;
}
