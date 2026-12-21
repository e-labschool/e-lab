import { useMemo } from "react";
import { project } from "../../shared-3d/projection.js";
import { sliceOrbital } from "../scene/orbitalSlice.js";

/** Parallel angular cross-sections through atom centres, with their centres projected
 * into the same plane. The three-dimensional scene remains the primary model. */
export default function OrbitalDiagram({ view, plane, interactive, onOrbitalClick, onAtomClick }) {
  const drawn=useMemo(()=>{
    const atoms=view.atoms.map(a=>({...a, centre:project(a.pos,plane), shapes:a.orbitals.map(s=>({...s, paths:sliceOrbital(s,a.quat,plane)}))}));
    const x=atoms.flatMap(a=>[a.centre[0]-Math.max(.35,...a.shapes.map(s=>s.R)),a.centre[0]+Math.max(.35,...a.shapes.map(s=>s.R))]);
    const y=atoms.flatMap(a=>[a.centre[1]-Math.max(.35,...a.shapes.map(s=>s.R)),a.centre[1]+Math.max(.35,...a.shapes.map(s=>s.R))]);
    const minX=Math.min(-.5,...x),maxX=Math.max(.5,...x),minY=Math.min(-.5,...y),maxY=Math.max(.5,...y);
    const width=maxX-minX,height=maxY-minY;
    const scale=Math.min(660/width,360/height);
    return {atoms, scale, cx:(minX+maxX)/2,cy:(minY+maxY)/2};
  },[view.atoms,plane]);
  const xy = p => [360+(p[0]-drawn.cx)*drawn.scale,200+(p[1]-drawn.cy)*drawn.scale];
  return <svg viewBox="0 0 720 400" className="hy-orbital-diagram" role={interactive?"group":"img"} aria-label="Orbital cross-sections showing angular shape and wavefunction phase" data-testid="orbital-diagram">
    {drawn.atoms.map(a=>{
      const [x,y]=xy(a.centre);
      return <g key={a.id} transform={`translate(${x} ${y})`}>
        {a.shapes.map(s=><g key={s.key} transform={`scale(${drawn.scale})`} opacity={Math.min(.92,s.opacity+.08)} onClick={interactive?()=>onOrbitalClick?.(a.id,s.id):undefined} role={interactive?"button":undefined} tabIndex={interactive?0:undefined} aria-label={interactive?`Select ${a.id} ${s.id} orbital`:undefined} onKeyDown={interactive?e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onOrbitalClick?.(a.id,s.id);}}:undefined} style={{cursor:interactive?"pointer":"default"}}><title>{`${s.id} · ${s.electrons} electron${s.electrons===1?"":"s"}`}</title>{["neg","pos"].map(phase=><path key={phase} d={s.paths[phase]} fill={`var(--hy-${s.palette}-${view.showPhase===false?"pos":phase})`} stroke={s.selected?"var(--hy-sel)":"none"} strokeWidth={s.selected ? .015 : 0}/>)}</g>)}
      </g>;
    })}
    {view.regions?.filter(r=>r.alpha>0).map(r=>{
      const [x,y]=xy(project(r.center,plane));
      return <g key={r.id} pointerEvents="none"><circle cx={x} cy={y} r="12" fill="none" stroke={r.type==="pi"?"var(--hy-pi)":"var(--hy-sigma)"} strokeDasharray="3 2" strokeWidth="2.5"/><text x={x} y={y} dominantBaseline="central" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--hy-ink)">{r.type==="pi"?"π":"σ"}</text></g>;
    })}
    {drawn.atoms.map(a=>{
      const [x,y]=xy(a.centre);
      return <g key={a.id} onClick={interactive?()=>onAtomClick?.(a.id):undefined} role={interactive?"button":undefined} tabIndex={interactive?0:undefined} aria-label={interactive?`Select atom ${a.id}`:undefined} onKeyDown={interactive?e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onAtomClick?.(a.id);}}:undefined} style={{cursor:interactive?"pointer":"default"}}><circle cx={x} cy={y} r="11" fill="var(--hy-diagram-label)" stroke="var(--hy-nuc)" strokeWidth="1.4"/><text x={x} y={y} dominantBaseline="central" textAnchor="middle" fontWeight="700" fontSize="11" fill="var(--hy-ink)">{a.symbol}</text></g>;
    })}
  </svg>;
}
