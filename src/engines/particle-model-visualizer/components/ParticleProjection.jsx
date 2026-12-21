import { useEffect, useRef } from "react";
import { DIAMETER } from "../../../lib/particles/particleCore.js";
import { CHAMBER_CORNERS, CHAMBER_EDGES, projectionTransform, TRACK_COLOR, velocityVector } from "./motionPresentation.js";
import { STATE_ACCENT } from "../data/palette.js";

// The 2D renderer uses the same live 3D particle system, not a second model.
// No WebGL dependency; selection, temperature, attractions and playback work
// exactly as in the 3D view. Depth is projected, not flattened in the model.
export default function ParticleProjection({ sys, running, showAttractions, showMotion, trackedId, trace, reducedMotion, onStats, label }) {
  const canvasRef = useRef(null);
  const live = useRef({});
  live.current = { running, showAttractions, showMotion, trackedId, reducedMotion, onStats };
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0, last = performance.now(), statClock = 0, snapClock = 0;
    const draw = (now) => {
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
      const p = live.current;
      if (p.running) {
        if (p.reducedMotion) { snapClock += dt; if (snapClock >= .5) { sys.step(.5); snapClock = 0; } }
        else sys.step(dt);
      }
      const w = Math.max(40, canvas.clientWidth || 480), h = Math.max(40, canvas.clientHeight || 320), dpr = Math.min(2, window.devicePixelRatio || 1);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      const { point, scale } = projectionTransform(w, h);
      const corner = CHAMBER_CORNERS.map(point);
      ctx.beginPath(); [0,1,5,4].forEach((i,k) => k ? ctx.lineTo(corner[i].x, corner[i].y) : ctx.moveTo(corner[i].x, corner[i].y)); ctx.closePath(); ctx.fillStyle = "#1c2941"; ctx.fill();
      const segment = (a,b,color,width=1) => { ctx.beginPath(); ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(); };
      for (const [a,b] of CHAMBER_EDGES) segment(corner[a],corner[b],"#7183a1",1.2);
      if (p.showAttractions) {
        let lines = 0;
        for (let a=0; a<sys.particles.length && lines<90; a++) for (let b=a+1;b<sys.particles.length && lines<90;b++) {
          const A=sys.particles[a], B=sys.particles[b];
          if (Math.hypot(A.x-B.x,A.y-B.y,A.z-B.z) < 1.25*DIAMETER) { segment(point(A),point(B),"#c1cce066"); lines++; }
        }
      }
      const tracked = sys.particles.find(q => q.id === p.trackedId);
      if (p.showMotion && tracked) {
        const pts = trace.sample(tracked,sys.time).map(point);
        for(let i=1;i<pts.length;i++) segment(pts[i-1],pts[i],TRACK_COLOR,2);
      }
      const sorted = sys.particles.map(q => ({ q, ...point(q) })).sort((a,b)=>a.depth-b.depth);
      const r = scale * DIAMETER / 2;
      const fill = STATE_ACCENT[sys.state];
      for (const q of sorted) {
        ctx.beginPath(); ctx.arc(q.x,q.y,r,0,Math.PI*2);
        const shine = ctx.createRadialGradient?.(q.x-r*.3,q.y-r*.3,r*.06,q.x,q.y,r);
        if(shine){shine.addColorStop(0,"#f5f7ff");shine.addColorStop(.35,fill);shine.addColorStop(1,fill);}
        ctx.fillStyle=shine || fill;ctx.fill();ctx.strokeStyle="#ffffff55";ctx.lineWidth=.7;ctx.stroke();
      }
      if(p.showMotion && tracked){
        const a=point(tracked), v=velocityVector(tracked), b=point({x:tracked.x+v.x*v.length,y:tracked.y+v.y*v.length,z:tracked.z+v.z*v.length});
        ctx.beginPath();ctx.arc(a.x,a.y,r+3,0,Math.PI*2);ctx.strokeStyle=TRACK_COLOR;ctx.lineWidth=2;ctx.stroke();
        if(v.length>0 && Math.hypot(b.x-a.x,b.y-a.y)>3) {
          segment(a,b,TRACK_COLOR,2); const angle=Math.atan2(b.y-a.y,b.x-a.x);
          for(const off of [-.5,.5]) segment(b,{x:b.x-8*Math.cos(angle+off),y:b.y-8*Math.sin(angle+off)},TRACK_COLOR,2);
        }
      }
      canvas.dataset.modelTime=sys.time.toFixed(3);canvas.dataset.particleCount=String(sys.particles.length);
      statClock+=dt; if(statClock>.4){statClock=0;p.onStats?.(sys.getStats());}
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(raf);
  }, [sys,trace]);
  return <canvas ref={canvasRef} className="pm-projection-canvas" data-testid="pm-projection" role="img" aria-label={`Orthographic projection of the live 3D model. ${label}`} />;
}
