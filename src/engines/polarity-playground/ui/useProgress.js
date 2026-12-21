import { useCallback, useEffect, useRef, useState } from "react";
import { createFrameClock } from "../../../lib/frameTime.js";
import { maxDt } from "../scene/Stage.jsx";

/** Teacher-paced 0..1 clock: pause/resume, direct seeking, replay and a reduced-motion endpoint.
 * The ref is updated synchronously before React commits so a previously queued frame cannot overwrite a seek. */
export default function useProgress({ duration = 3, reduced = false, auto = true, resetKey = "" }) {
  const [p,setP]=useState(reduced?1:0), [playing,setPlaying]=useState(auto&&!reduced);
  const pos=useRef(reduced?1:0), running=useRef(auto&&!reduced);
  const set=useCallback(v=>{const n=Math.max(0,Math.min(1,Number(v)));pos.current=n;setP(n);},[]);
  const run=useCallback(v=>{running.current=v;setPlaying(v);},[]);
  const seek=useCallback(v=>{run(false);set(v);},[run,set]);
  useEffect(()=>{run(auto&&!reduced);set(reduced?1:0);},[resetKey,reduced,auto,run,set]);
  useEffect(()=>{
    if(!playing)return;
    const clock=createFrameClock({max:1});let raf=0;
    const tick=now=>{if(!running.current)return;const dt=Math.min(clock.tick(now),maxDt());if(dt>0){set(pos.current+dt/duration);if(pos.current>=1){run(false);return;}}raf=requestAnimationFrame(tick);};
    raf=requestAnimationFrame(tick);return()=>{cancelAnimationFrame(raf);clock.dispose();};
  },[playing,duration,run,set]);
  useEffect(()=>{globalThis.__PP_SET_PROGRESS=seek;return()=>{if(globalThis.__PP_SET_PROGRESS===seek)globalThis.__PP_SET_PROGRESS=undefined;};},[seek]);
  const play=useCallback(()=>{if(reduced){seek(1);return;}if(running.current){run(false);return;}if(pos.current>=1)set(0);run(true);},[reduced,seek,run,set]);
  const reset=useCallback(()=>seek(0),[seek]);
  return {p,playing,play,reset,seek,set};
}
