import { useMemo, useRef, useState } from "react";
import { useFrameLoop } from "./hooks.js";
import { createEngine, stepEngine, cubeHalf } from "../scene/metallicScene.js";
import { project } from "../../shared-3d/projection.js";
import { chargeText, getBondingElement } from "../model/elements.js";

const DUR={releasing:3.2,forming:4.8};
/** The same metallic engine as the WebGL view, projected to SVG with exact
 * electron/ion counts. No independent particle motion model. */
export default function MetallicDiagram({metal,atomPos,sitePos,n,lat,stage,runKey,playing,selectedIndex,onSelect,onDone,reduced,plane="oblique",fallback=false}) {
  const eng=useMemo(createEngine,[]);
  const clock=useRef({key:"",p:0,t:0,pending:0,done:false});
  const [,render]=useState(0);
  const key=stage+":"+runKey;
  if(clock.current.key!==key){clock.current={...clock.current,key,p:0,pending:0,done:false};}
  useFrameLoop(dt=>{
    const c=clock.current;
    if(!playing||n===0)return;
    if(!reduced)c.t+=dt;
    if(DUR[stage]&&!c.done){
      c.p=Math.min(1,c.p+dt*(reduced?6:1)/DUR[stage]);
      if(c.p===1){c.done=true;onDone(stage);}
    }
    c.pending+=dt;
    if(c.pending>=1/30){c.pending=0;if(!reduced||DUR[stage])render(x=>x+1);}
  });
  const H=lat?.H??cubeHalf(n);
  const e=stepEngine(eng,{atomPos,sitePos,n,v:metal.valence,stage,p:clock.current.p,time:clock.current.t,H,u:lat?.u??1});
  const scale=129/(H||1);
  const point=(p,i)=>{const [x,y,z]=project([p[i*3],p[i*3+1],p[i*3+2]],plane);return {x:350+x*scale,y:220+y*scale,z,i};};
  const cores=Array.from({length:e.n},(_,i)=>point(e.corePos,i)).sort((a,b)=>a.z-b.z);
  const electrons=Array.from({length:e.nElec},(_,i)=>point(e.elecPos,i)).sort((a,b)=>a.z-b.z);
  const ionized=e.mix>=.99;
  const corners=Array.from({length:8},(_,i)=>project([i&1?H:-H,i&2?H:-H,i&4?H:-H],plane)).map(([x,y])=>[350+x*scale,220+y*scale]);
  const edges=corners.flatMap((p,i)=>[1,2,4].map(bit=>i^bit).filter(j=>j>i).map(j=>[p,corners[j]]));
  return <div className="bv-metal-diagram" data-testid={fallback?"webgl-fallback":"metallic-projection"}><svg viewBox="0 0 700 440" role="img" aria-label={`${n} ${metal.symbol} ${ionized?"positive cores":"atoms"}, ${e.nElec} valence electrons, projected model`} data-testid="metallic-diagram">
    {edges.map(([a,b],i)=><line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#9cb3d0" strokeWidth="1.3" strokeDasharray="5 4"/>)}
    {electrons.filter(p=>p.z<0).map(p=><circle key={p.i} cx={p.x} cy={p.y} r="2.7" fill="#168acf" opacity=".65"/>)}
    {cores.map(p=><g key={p.i} onClick={()=>onSelect?.(p.i)} style={{cursor:stage==="place"?"pointer":"default"}}><circle cx={p.x} cy={p.y} r={Math.max(3,e.coreRadius*scale)} fill={ionized?"#f17276":getBondingElement(metal.symbol).color} stroke={p.i===selectedIndex?"#1f64c9":"#71839b"} strokeWidth={p.i===selectedIndex?3:1}/>{n<=24&&<text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fill="#17243d" fontSize="10" fontWeight="700">{ionized?chargeText(metal.symbol,metal.valence):metal.symbol}</text>}</g>)}
    {electrons.filter(p=>p.z>=0).map(p=><circle key={p.i} cx={p.x} cy={p.y} r="2.7" fill="#0783cb" opacity=".9"/>)}
  </svg><p>{fallback?"3D unavailable · ":""}Projected particle model · Blue dots: valence electrons</p></div>;
}
