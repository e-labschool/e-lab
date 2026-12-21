import {useMemo,useRef,useEffect} from "react";
import {sectionPoints} from "../lib/sectionGeometry.js";
export default function OrbitalSection({groups,plane,bound,height}){
 const canvas=useRef(null);
 const selected=useMemo(()=>groups.map(g=>({...g,points:sectionPoints(g.points,plane,bound)})),[groups,plane,bound]);
 const total=groups.reduce((s,g)=>s+g.points.length,0), shown=selected.reduce((s,g)=>s+g.points.length,0);
 useEffect(()=>{
   const el=canvas.current;if(!el)return;
   function draw(){
     const rect=el.getBoundingClientRect();const w=rect.width||540,h=rect.height||420;
     const dpr=Math.min(2,window.devicePixelRatio||1);
     el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);
     const c=el.getContext("2d");if(!c)return;
     c.setTransform(dpr,0,0,dpr,0,0);
     c.fillStyle="#0d182b";c.fillRect(0,0,w,h);
     const pad=28,scale=Math.min(w,h)/2/bound*.88,cx=w/2,cy=h/2;
     c.strokeStyle="#536a8e";c.lineWidth=1;c.setLineDash([4,4]);c.beginPath();c.moveTo(pad,cy);c.lineTo(w-pad,cy);c.moveTo(cx,pad);c.lineTo(cx,h-pad);c.stroke();c.setLineDash([]);
     c.font="12px system-ui";c.fillStyle="#c6dafa";c.fillText(plane[0]+" →",w-pad-18,cy-9);c.fillText(plane[1],cx+8,pad);
     for(const g of selected){
       c.fillStyle=g.color;c.globalAlpha=.67;
       for(const p of g.points){const x=cx+p.x*scale,y=cy-p.y*scale;c.fillRect(x-1,y-1,2,2);}
     }
     c.globalAlpha=1;c.strokeStyle="#e9f2ff";c.beginPath();c.arc(cx,cy,4,0,Math.PI*2);c.stroke();
     c.fillStyle="#c6dafa";c.fillText("Nucleus (not to scale)",cx+9,cy+17);
   }
   draw();const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(draw):null;ro?.observe(el);return ()=>ro?.disconnect();
 },[selected,plane,bound]);
 return <div className="oe-section" data-testid="oe-section" data-total={total} data-shown={shown}><canvas ref={canvas} style={{height}} role="img" aria-label={`${plane.toUpperCase()} orbital slice, ${shown} of ${total} sample positions within a thin slab centred on the nucleus`}/><p><b>{shown.toLocaleString()}</b> / {total.toLocaleString()} detections in the {plane.toUpperCase()} slice. Finite thickness: ±{(bound*.1).toFixed(1)} a₀.</p></div>;
}
