import { useMemo } from "react";
import { buildSlots } from "../model/geometry.js";
import { classify } from "../model/builder.js";
import { modelAnglesFor } from "../model/presets.js";
import { ELEMENTS } from "../model/elements.js";
import { project, makeProjectionPlane } from "../../shared-3d/projection.js";

// Choose a stable angled camera with maximum minimum screen separation of domain
// centres. Explicit XY/XZ/YZ views still use the exact requested axes.
function teachingPlane(dirs,roles,plane){
  if(plane!=="oblique"||!dirs.length)return plane;
  const positions=dirs.map((v,i)=>v.map(x=>x*(roles[i]==="lp"?103:134)));
  let best=null,score=-Infinity;
  for(let elevation=-60;elevation<=60;elevation+=15)for(let azimuth=0;azimuth<360;azimuth+=15){
    const el=elevation*Math.PI/180,az=azimuth*Math.PI/180;
    const basis=makeProjectionPlane([Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)],[0,0,1]);
    const points=positions.map(d=>project(d,basis));
    const distances=points.flatMap((a,i)=>[Math.hypot(a[0],a[1]),...points.slice(i+1).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1]))]);
    const value=Math.min(...distances);
    if(value>score+.001){score=value;best=basis;}
  }
  return best||plane;
}

/** Fixed, relaxed geometry from the same slots as the 3D engine, not a separate shape table. */
export default function GeometryDiagram({ model, view, plane, selectedId, onSelect, interactive, mini }) {
  const c = classify(model);
  const {domains, basis} = useMemo(() => {
    if (!model.central || !model.domains.length) return {domains:[],basis:plane};
    const {dirs, roles} = buildSlots(c.b, c.l, modelAnglesFor(c.preset));
    const basis=teachingPlane(dirs,roles,plane);
    const bonds = model.domains.filter(d=>d.kind==="bond");
    const lone = model.domains.filter(d=>d.kind==="lp");
    let b=0,l=0;
    const domains = dirs.map((d,i)=>{
      const domain = roles[i]==="bond" ? bonds[b++] : lone[l++];
      return domain && { ...domain, dir:d, point:project(d,basis) };
    }).filter(Boolean).sort((a,b)=>a.point[2]-b.point[2]);
    return {domains,basis};
  },[model, c.b,c.l,c.preset,plane]);
  const atom = (symbol,x,y,r,key,selected,click) => <g key={key} onClick={click} role={click?"button":undefined} tabIndex={click?0:undefined} aria-label={click?`Select ${symbol||"bond"}`:undefined} onKeyDown={click?e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();click();}}:undefined} style={{cursor:click?"pointer":"default"}}><circle cx={x} cy={y} r={r+4} fill="none" stroke={selected?"#e9ad35":"transparent"} strokeWidth="3"/><circle cx={x} cy={y} r={r} fill={ELEMENTS[symbol]?.color??"#a9bacd"} stroke="#788a9e" strokeWidth="1.5"/><text x={x} y={y} fill={ELEMENTS[symbol]?.text??"#12233d"} fontSize={r*.86} textAnchor="middle" dominantBaseline="central" fontWeight="700">{symbol||"?"}</text></g>;
  const showLP = view.mode==="ed" || view.showLP;
  const visible=domains.filter(d=>d.kind==="bond"||showLP);
  const pairs=visible.flatMap((a,i)=>visible.slice(i+1).map(b=>({a,b,angle:Math.acos(Math.max(-1,Math.min(1,a.dir.reduce((v,x,j)=>v+x*b.dir[j],0))))})));
  const min=Math.min(Math.PI,...pairs.map(p=>p.angle));
  const arrows=view.showRepulsion ? pairs.filter(p=>visible.length===2||p.angle<=min*1.4).flatMap(({a,b})=>{
    const type=a.kind==="lp"&&b.kind==="lp"?"ll":a.kind==="lp"||b.kind==="lp"?"lb":"bb";
    return [[a,b],[b,a]].map(([u,w])=>{
      const from=u.dir.map((v,i)=>v*.62+w.dir[i]*.38);
      const n=Math.hypot(...from)||1;
      const away=u.dir.map((v,i)=>v-w.dir[i]);
      const m=Math.hypot(...away)||1;
      const p=project(from.map(v=>v/n*103),basis), d=project(away.map(v=>v/m),basis);
      const L=type==="ll"?24:type==="lb"?20:15;
      return {id:u.id+":"+w.id,x:280+p[0],y:210+p[1],dx:d[0]*L,dy:d[1]*L,color:type==="ll"?"#e75164":type==="lb"?"#e78e25":"#c6a055"};
    });
  }):[];
  if (!model.central) return null;
  const bounds=visible.map(d=>{
    const R=d.kind==="lp"?103:134;
    return [280+d.point[0]*R,210+d.point[1]*R,d.kind==="lp"?44:30];
  });
  const halfW=Math.max(154,...bounds.map(([x,y,r])=>Math.abs(x-280)+r+9));
  const halfH=Math.max(112,...bounds.map(([x,y,r])=>Math.abs(y-210)+r+9));
  const angles=!mini&&view.showAngles&&c.angles?.summary&&c.angles.summary!=="–";
  const labelPadding=angles?26:0;
  const viewBox=`${280-halfW} ${210-halfH} ${halfW*2} ${halfH*2+labelPadding}`;
  return <svg className="vx-projected-svg" viewBox={viewBox} role={interactive?"group":"img"} aria-label={`Relaxed ${c.mg||c.ed||"molecular"} geometry projection. ${c.b} bonding domains and ${c.l} lone pairs.`} data-testid="geometry-diagram">
    {view.mode==="ed" && view.showDomains && domains.filter(d=>d.kind==="bond").map(d=><line key={"domain:"+d.id} x1="280" y1="210" x2={280+d.point[0]*111} y2={210+d.point[1]*111} stroke="#5d9cf1" strokeWidth="32" strokeLinecap="round" opacity=".22"/>)}
    {domains.filter(d=>d.kind==="bond").map(d=>{
      const [dx,dy,z]=d.point; const x=280+dx*134,y=210+dy*134, length=Math.hypot(dx,dy)||1;
      const order=d.order||1;
      return <g key={d.id}>{Array.from({length:order},(_,i)=>{
        const o=(i-(order-1)/2)*7;
        return <line key={i} x1={280-dy/length*o} y1={210+dx/length*o} x2={x-dy/length*o} y2={y+dx/length*o} stroke="currentColor" strokeWidth={order===1?7:3.5} opacity={z<-.25?.62:.9} strokeLinecap="round" strokeDasharray={z<-.25?"7 5":undefined}/>;
      })}</g>;
    })}
    {domains.filter(d=>d.kind==="lp" && showLP).map(d=>{
      const [dx,dy]=d.point; const x=280+dx*103,y=210+dy*103;
      return <g key={d.id} onClick={interactive?()=>onSelect?.(d.id):undefined} role={interactive?"button":undefined} tabIndex={interactive?0:undefined} aria-label={interactive?"Select lone pair":undefined} onKeyDown={interactive?e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect?.(d.id);}}:undefined} style={{cursor:interactive?"pointer":"default"}}><ellipse cx={x} cy={y} rx="39" ry="25" transform={`rotate(${Math.atan2(dy,dx)*180/Math.PI} ${x} ${y})`} fill="#e8aa43" fillOpacity=".33" stroke={selectedId===d.id?"#f6d17a":"#e8aa43"} strokeWidth="2"/><circle cx={x-6} cy={y} r="3.8" fill="currentColor"/><circle cx={x+6} cy={y} r="3.8" fill="currentColor"/></g>;
    })}
    {atom(model.central,280,210,30,"central",selectedId==="central",interactive?()=>onSelect?.("central"):null)}
    {domains.filter(d=>d.kind==="bond").map(d=>atom(d.symbol,280+d.point[0]*134,210+d.point[1]*134,25,d.id,selectedId===d.id,interactive?()=>onSelect?.(d.id):null))}
    {arrows.map(a=>{
      const length=Math.hypot(a.dx,a.dy);if(length<2)return null;
      const ux=a.dx/length,uy=a.dy/length,x1=a.x-a.dx/2,y1=a.y-a.dy/2,x2=a.x+a.dx/2,y2=a.y+a.dy/2;
      return <g key={a.id} stroke={a.color} strokeWidth="2.7" fill="none" strokeLinecap="round" pointerEvents="none"><line x1={x1} y1={y1} x2={x2} y2={y2}/><path d={`M ${x2-ux*6-uy*4} ${y2-uy*6+ux*4} L ${x2} ${y2} L ${x2-ux*6+uy*4} ${y2-uy*6-ux*4}`}/></g>;
    })}
    {angles && <text x="280" y={210+halfH+19} fontSize="15" textAnchor="middle" fill="currentColor">3D model angles: {c.angles.summary}</text>}
  </svg>;
}
