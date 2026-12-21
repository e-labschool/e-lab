import { useId, useEffect } from "react";
import { Info } from "lucide-react";
import { atomColour, atomRadius, particleModel } from "../engine/particles.js";
import { getSubstance } from "../engine/substances.js";
import { AVOGADRO_LINE, ANALOGY_NOTE, amountText } from "../engine/labConfig.js";

/** Quantity buttons: ONE compact row of choices (radio semantics, arrow keys move). */
export function Choice({ label, value, options, onChange, format = (v) => String(v), testId, compact }) {
  const id = useId();
  return (
    <div className={"ml-choice" + (compact ? " is-compact" : "")} role="radiogroup" aria-labelledby={id} data-testid={testId}>
      <span className="ml-choice-label" id={id}>{label}</span>
      <div className="ml-choice-row">
        {options.map((o) => {
          const on = Math.abs(o - value) < 1e-9 || o === value;
          return <button key={o} type="button" role="radio" aria-checked={on} className={"ml-pill" + (on ? " is-on" : "")} onClick={() => onChange(o)} data-testid={testId ? `${testId}-${o}` : undefined}>{format(o)}</button>;
        })}
      </div>
    </div>
  );
}
export const molChoice = (props) => <Choice {...props} format={(v) => (props.fmt ? props.fmt(v) : amountText(v))} />;

/** Compact dropdown with a visible label. */
export function Pick({ label, value, options, onChange, testId, wide }) {
  const id = useId();
  return (
    <label className={"ml-pick" + (wide ? " is-wide" : "")} htmlFor={id}>
      <span className="ml-choice-label">{label}</span>
      <select id={id} className="ml-select" value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

/** The ONE place the Avogadro statement and the counting-analogy note are written. */
export function Reference({ inline }) {
  return (
    <div className={"ml-reference" + (inline ? " is-inline" : "")} data-testid="ml-reference">
      <Info size={16} aria-hidden="true" /><span><b>Reference:</b> {AVOGADRO_LINE}</span>
      <span className="ml-reference-note">{ANALOGY_NOTE}</span>
    </div>
  );
}

/** One concise line + an optional expandable "more" area. */
export function Caption({ line, more, testId = "ml-line" }) {
  return (
    <div className="ml-caption">
      <p className="ml-line" data-testid={testId} aria-live="polite">{line}</p>
      {more && <details className="ml-more" data-testid="ml-more"><summary>Details</summary><div className="ml-more-body">{more}</div></details>}
    </div>
  );
}

/** A deterministic representative entity cell, sourced directly from the chemistry model. */
function EntityGlyph({entity,x=0,y=0,scale=3}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {entity.bonds.map((b,i)=><line key={i} x1={entity.atoms[b.a].x} y1={-entity.atoms[b.a].y} x2={entity.atoms[b.b].x} y2={-entity.atoms[b.b].y} stroke="#8791a4" strokeWidth=".24"/>)}
    {entity.atoms.map((a,i)=><circle key={i} cx={a.x} cy={-a.y} r={Math.max(.18,a.r)} fill={atomColour(a.el)} stroke="#65748a" strokeWidth=".075"/>)}
  </g>;
}
function entitySet(id) {
  const s=getSubstance(id), model=particleModel(id);
  return model.mode==="ionic" ? model.entities.flatMap((e,i)=>Array.from({length:s.ions[i].count},()=>e)) : model.entities;
}
function PacketBag({it}) {
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,""), s=getSubstance(it.substanceId), entities=entitySet(it.substanceId), fill=Math.min(1,Math.max(0,it.fraction));
  const h=56*fill, count=fill>0?Math.max(1,Math.round(24*fill)):0, glyphs=Array.from({length:count},()=>entities).flat();
  const cols=Math.min(12,Math.max(1,Math.ceil(Math.sqrt(glyphs.length*60/Math.max(1,h))))), rows=Math.max(1,Math.ceil(glyphs.length/cols));
  return <figure className={"ml-fb-bag"+(it.ghost?" is-ghost":"")} aria-label={`${s.name} packet, ${it.text}`} data-fraction={fill}>
    <svg viewBox="0 0 80 100" aria-hidden="true">
      <defs><linearGradient id={id+"glass"} x1="0" x2="1"><stop stopColor="#eef6ff" stopOpacity=".78"/><stop offset=".45" stopColor="#d6e7f6" stopOpacity=".18"/><stop offset="1" stopColor="#b6cfeb" stopOpacity=".5"/></linearGradient>

      </defs>
      <path d="M9 5 Q6 5 6 10 L6 89 Q6 95 12 95 H68 Q74 95 74 89 V10 Q74 5 70 5Z" fill={`url(#${id}glass)`} stroke="#8197b0" strokeWidth="1.25"/>
      <rect x="10" y={89-h} width="60" height={h} rx={Math.min(2,h/2)} fill="#94b4d6" opacity=".2" data-testid="ml-bag-fill"/>
      {glyphs.map((e,i)=><EntityGlyph key={i} entity={e} x={10+(i%cols+.5)*60/cols} y={89-(Math.floor(i/cols)+.5)*h/rows} scale={Math.min(3.05,27/cols,h/(rows*2.35))}/>)}
      <path d="M9 27 L9 86 Q9 91 15 92" stroke="#fff" strokeOpacity=".62" strokeWidth="1.4" fill="none"/>
      <rect x="7" y="17" width="66" height="2.6" rx="1" fill="#e5313d"/><rect x="7" y="20.5" width="66" height="2.6" rx="1" fill="#2f6ee0"/>
      <text x="40" y="13.4" textAnchor="middle" fontSize="6.6" fontWeight="800" fill="#354b65">{Math.round(fill*100)}%</text>
    </svg>
    <figcaption><b>{it.formula}</b><span>{it.text}</span>{it.tag&&<strong className="ml-fb-tag">{it.tag}</strong>}</figcaption>
  </figure>;
}
/** A solution or gas vessel with exact engine-backed amount/volume labels. The particles are representative, not literal counts. */
function Vessel({v}) {
  const entries=entitySet(v.substanceId), units=Math.max(v.n>0?1:0,Math.min(80,Math.round(v.n*24))), h=v.gas?Math.min(72,Math.max(12,v.volume/48*72)):Math.min(68,Math.max(12,v.volume/500*68));
  const area=v.gas&&!v.released?Math.min(h,Math.max(10,h*.22)):h;
  return <figure className="ml-vessel" data-testid="ml-vessel" data-n={v.n} data-volume={v.volume}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="17" y={88-h} width="66" height={h} fill={v.gas?"#b4d8ed":"#6ebcdd"} opacity={v.gas?".1":".23"}/>
      {Array.from({length:units},(_,i)=>entries.map((e,j)=>{
        const k=i*entries.length+j,len=units*entries.length,cols=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(len*65/Math.max(10,area))))),rows=Math.ceil(len/cols);
        return <EntityGlyph key={k} entity={e} x={21+(k%cols+.5)*58/cols} y={88-(Math.floor(k/cols)+.5)*area/rows} scale={Math.min(2.5,26/cols,area/(rows*2.8))}/>;
      }))}
      {v.gas?<><rect x="14" y="8" width="72" height="82" rx="6" fill="none" stroke="#7190ac" strokeWidth="1.7"/><rect x="16" y={88-area-3} width="68" height="4" rx="1.5" fill="#93a5bb"/><path d={`M50 8 V${88-area-3}`} stroke="#93a5bb" strokeWidth="3"/></>:<path d="M14 10 H86 L80 86 Q79 90 75 90 H25 Q21 90 20 86Z" fill="none" stroke="#7190ac" strokeWidth="1.7"/>}
    </svg><figcaption><b>{v.label}</b><span>{v.readout}</span></figcaption>
  </figure>;
}
/** A real teaching fallback: equal-size packets, proportional fill, correct species, grouped reaction board. */
export function Fallback2D({ items=[], groups, title, note, vessels, balance, driver }) {
  return <div className="ml-fallback" data-testid="ml-fallback" role="group" aria-label={title ?? "Packets (2D view)"}>
    {driver}
    <div className="ml-fallback-display">
      {groups ? <div className="ml-fb-groups">{groups.map((g,i)=><div className="ml-fb-group" key={g.key}><h4>{g.label}</h4><div className="ml-fallback-row">{g.items.map((it,k)=><PacketBag key={k} it={it}/>)}</div>{i===0&&<span className="ml-fb-arrow" aria-hidden="true">→</span>}</div>)}</div> :
      <div className="ml-fallback-row">{items.map((it,i)=><PacketBag key={i} it={it}/>)}{vessels?.map((v,i)=><Vessel key={i} v={v}/>)}</div>}
      {balance&&<div className="ml-fb-balance"><span>Digital balance</span><strong data-testid="ml-2d-balance">{balance} g</strong></div>}
    </div>
    <p className="ml-fallback-note"><b>2D teaching view.</b> {note ?? "Representative particles; fill represents the fraction of one mole, not physical volume."}</p>
  </div>;
}
/** A fallback-only timeline, so an unmounted WebGL scene cannot leave the controls stuck. */
export function FlatDriver({active,onFinish,delay=650}) {
  useEffect(()=>{if(!active)return; const id=setTimeout(onFinish,delay);return()=>clearTimeout(id);},[active,onFinish,delay]);
  return null;
}
export { atomRadius };
