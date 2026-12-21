import { useEffect, useRef } from "react";
import { MOLECULES, ELEM } from "../model/molecules.js";
import { qRot, norm, len } from "../model/vec.js";
import { computeInteractions, interactionLines, P_MIN_VISIBLE } from "../model/imf.js";

/** Same interaction model as the 3D scene, projected onto x/y. Real values remain available in the strip below. */
export default function StaticView({ molsRef, ariaLabel, opts, simRef, onSummary, onSelect, interactive }) {
  const list = molsRef.current ?? [], S=simRef.current;
  const fx=S.fx??{gain:opts.force==="ldf"?1:0, fixedDir:null, induced:true, attract:true};
  const entries=list.map(m=>({uid:m.uid,mol:MOLECULES[m.id],pose:m}));
  const inter=computeInteractions(entries,{force:opts.force,t:S.t,fluctuation:{gain:fx.gain,fixedDir:fx.fixedDir},exaggeration:opts.exaggeration});
  const focus=inter.pairs.reduce((best,p)=>!best||p.r<best.r?p:best,null);
  const summaryKey=focus?`${focus.i}|${focus.j}|${focus.r.toFixed(1)}|${focus.kind}|${Math.round(focus.strength*100)}|${focus.applicable}|${Math.round(focus.hbStrength*100)}|${list.length}`:`n${list.length}`;
  const last=useRef("");
  useEffect(()=>{S.inter=inter;if(last.current!==summaryKey){last.current=summaryKey;onSummary?.({focus,n:list.length,inter});}},[summaryKey,inter,focus,list.length,onSummary,S]);
  if (!list.length) return <p className="imf-empty-diagram">Add molecules to explore their interactions.</p>;
  const items = list.map((m) => { const mol = MOLECULES[m.id]; return { m, mol, atoms: mol.atoms.map((a) => { const p = qRot(m.quat, a.p); return { el: a.el, q:a.q, x: m.pos[0] + p[0], y: -(m.pos[1] + p[1]), z: m.pos[2] + p[2] }; }) }; });
  const all = items.flatMap((i) => i.atoms); const pad = 2.2;
  const x0 = Math.min(...all.map((a) => a.x)) - pad; const x1 = Math.max(...all.map((a) => a.x)) + pad; const y0 = Math.min(...all.map((a) => a.y)) - pad; const y1 = Math.max(...all.map((a) => a.y)) + pad;
  const showPerm=S.fx?!!fx.perm:opts.showDelta,showDyn=S.fx?!!fx.dyn:opts.showDelta;
  const lines=fx.attract===false?[]:interactionLines(entries,inter,opts.force);
  const charge=(x,y,q,key)=> <text key={key} x={x} y={y} textAnchor="middle" fontSize=".42" fontWeight="800" fill={q>0?"#2974dc":"#d22e72"} stroke="var(--imf-diagram-halo,#f4f7ff)" strokeWidth=".055" paintOrder="stroke">δ{q>0?"+":"−"}</text>;
  return (
    <svg className="imf-static2d" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={ariaLabel ?? "Side view of the molecules"} data-testid="imf-static-view">
      {lines.map((l,i)=><line key={i} data-testid="imf-projected-force" data-kind={l.kind} x1={l.a[0]} y1={-l.a[1]} x2={l.b[0]} y2={-l.b[1]} stroke={l.kind==="repel"?"#e45468":l.kind==="hbond"?"#11a7a0":"#7b73da"} strokeWidth={.09+.12*l.strength} strokeDasharray=".19 .14" strokeLinecap="round"/>)}
      {items.map(({ m, mol, atoms },idx) => {
        const st=inter.mols[idx], dynamic=showDyn&&!mol.polar&&len(st.p)>=P_MIN_VISIBLE&&(fx.induced!==false||st.source), dir=dynamic?norm(st.p):[0,0,0], rad=mol.radius*.75;
        return <g key={m.uid} data-molecule={m.id} data-selected={opts.selectedUid===m.uid?"1":"0"} onClick={interactive?()=>onSelect?.(m.uid):undefined} style={{cursor:interactive?"pointer":"default"}}>
          {opts.selectedUid===m.uid&&<circle cx={m.pos[0]} cy={-m.pos[1]} r={mol.radius+.26} fill="none" stroke="#7493ee" strokeWidth=".085" strokeDasharray=".16 .1"/>}
          {dynamic&&<ellipse cx={m.pos[0]+st.shift[0]} cy={-m.pos[1]-st.shift[1]} rx={mol.radius+.2} ry={mol.radius*.82+.2} fill="#9275dd" fillOpacity=".14" stroke="#9275dd" strokeOpacity=".6" strokeWidth=".07"/>}
          {mol.bonds.map(([i, j], k) => <line key={k} x1={atoms[i].x} y1={atoms[i].y} x2={atoms[j].x} y2={atoms[j].y} stroke="#91a1bc" strokeWidth="0.16" strokeLinecap="round" />)}
          {[...atoms.keys()].sort((a, b) => atoms[a].z - atoms[b].z).map((i) => { const a = atoms[i]; const r = ELEM[a.el].ball * 1.15; return (
            <g key={i}><circle data-atom={a.el} cx={a.x} cy={a.y} r={r} fill={ELEM[a.el].color} stroke="#69768a" strokeWidth="0.05" />{r > 0.25 && <text x={a.x} y={a.y} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(0.25, r * 0.95)} fontWeight="800" fill={ELEM[a.el].text}>{a.el}</text>}{showPerm&&Math.abs(a.q)>.02&&charge(a.x,a.y-r-.18,a.q,"q")}</g>
          ); })}
          {dynamic&&[-1,1].map(q=>charge(m.pos[0]+st.shift[0]+q*dir[0]*rad,-m.pos[1]-st.shift[1]-q*dir[1]*rad-.35,q,q))}
          <text x={m.pos[0]} y={-m.pos[1] + mol.radius + 0.82} textAnchor="middle" fontSize="0.54" fill="currentColor" fontWeight="700">{mol.label}</text>
        </g>;
      })}
    </svg>
  );
}
