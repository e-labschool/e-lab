import { useId } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { Electrons, Stream } from "./ui.jsx";
import "./cellTeaching.css";

export function CellFocus({ focus, setFocus }) {
  return <button type="button" className="ec-btn ec-btn--small ec-focusbtn ec13-focus" aria-pressed={focus} onClick={() => setFocus(!focus)} data-testid="cell-focus">{focus ? <Minimize2 size={15}/> : <Maximize2 size={15}/>} {focus ? "Show panels" : "Focus diagram"}</button>;
}
export function CellLens({ value, onChange, status, children, learn }) {
  return <div className="ec13-toolbar">
    {!learn && <div role="group" aria-label="Highlight charge transport" className="ec13-lenses">{[["all","All paths"],["electrons","Electrons"],["ions","Ions"],["products","Products"]].map(([id,label]) => <button key={id} type="button" className="ec-btn ec-btn--small" aria-pressed={value===id} data-testid={"lens-"+id} onClick={() => onChange(id)}>{label}</button>)}</div>}
    <span className="ec13-status" role="status">{status}</span>{children}
  </div>;
}
export function lensReveal(rev, lens, mode) {
  if (mode === "learn") return rev;
  return {...rev, flow: !!rev.flow && ["all","electrons"].includes(lens), ions: !!rev.ions && ["all","ions"].includes(lens), products: ["all","products"].includes(lens), gases: !!rev.gases && ["all","products"].includes(lens)};
}
export function CellReadout({ children }) { return <div className="ec13-readout">{children}</div>; }
export function ChargePath({ d, on, dir=1, n=3, dur=4, color="#ea580c", reduced, r=6, electron=false }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g,"");
  if (!on) return null;
  return <g data-charge-path={electron?"electron":"ion"}>
    <defs><marker id={"ec13-"+id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill={color}/></marker></defs>
    <path d={d} fill="none" stroke={color} strokeWidth="2.3" strokeDasharray="5 5" opacity=".83" markerEnd={dir===1?"url(#ec13-"+id+")":undefined} markerStart={dir===-1?"url(#ec13-"+id+")":undefined}/>
    {!reduced && (electron ? <Electrons {...{d,on,dir,n,dur,color,r,reduced}}/> : <Stream {...{d,on,dir,n,dur,color,r,reduced}}/>)}
  </g>;
}
