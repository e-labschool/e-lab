// Static shell-occupancy diagram. Counts come from the CURRENT projection
// (teacher reveal or student's own boxes), not the eventual answer.
import { useId } from "react";

export function ringGeometry(shells) {
  const n=Math.max(1,shells.length);
  const outer=126, inner=n===1?92:Math.max(24,outer/(n+0.65));
  const gap=n>1?(outer-inner)/(n-1):0;
  return shells.map((count,i)=>{
    const radius=inner+gap*i;
    const dot=Math.max(1.6, Math.min(5.4, count>1?radius*Math.sin(Math.PI/count)*.72:5.4,n>1?gap*.29:5.4));
    return {radius,dot,count};
  });
}

export default function ShellDiagram({shells,protonCount,revealCount,charge=0}) {
  const uid=useId().replace(/:/g,"");
  const visible=typeof revealCount==="number"?shells.slice(0,revealCount):shells;
  const total=visible.reduce((a,b)=>a+b,0);
  return <div className="ec-shell-diagram" data-testid="ec-shell-diagram" data-electrons={total}>
    <svg viewBox="0 0 300 300" className="ec-shell-svg" role="img" aria-label={`Electron shell diagram: ${visible.join(", ")||"no electrons"} electrons in successive shells, ${total} electrons in total`}>
      <defs><radialGradient id={`ec-electron-${uid}`} cx="30%" cy="25%" r="75%"><stop stopColor="#b4daff"/><stop offset=".5" stopColor="#5396f5"/><stop offset="1" stopColor="#1c55a4"/></radialGradient></defs>
      {ringGeometry(visible).map(({radius,dot,count},i)=><g key={i} data-shell={i+1} data-count={count}>
        <circle cx="150" cy="150" r={radius} fill="none" stroke="#7798c3" strokeDasharray="3 4" strokeWidth="1"/>
        {Array.from({length:count},(_,k)=>{const a=k/count*2*Math.PI-Math.PI/2;return <circle key={k} data-ec-electron="true" cx={150+radius*Math.cos(a)} cy={150+radius*Math.sin(a)} r={dot} fill={`url(#ec-electron-${uid})`} stroke="#bfdbfe" strokeWidth=".35"/>;})}
      </g>)}
      <circle cx="150" cy="150" r={visible.length>4?14:18} fill="#173359" stroke="#91bbf3"/>
      <text x="150" y="150" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700" fill="#eaf6ff">{protonCount}+</text>
    </svg>
    <div className="ec-shell-key">{visible.length?visible.map((v,i)=><span key={i}>n={i+1}: <b>{v}</b></span>):<span>No electrons shown</span>}</div>
  </div>;
}
