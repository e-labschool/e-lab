import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV } from "./nav.js";

export default function SideNav({ cat, inv, sub, onPick, open, setOpen, ready }) {
  const nav = NAV[cat]; const isFurther = !!nav.further?.items.some((i) => i.id === inv); const [further, setFurther] = useState(isFurther); const [pend, setPend] = useState(false);
  useEffect(() => { if (isFurther) setFurther(true); }, [isFurther]); // opening an item inside the group opens it; the button then really toggles it
  if (!open) return (<nav className="iso-nav is-closed" aria-label="Investigations" data-testid="side-nav"><button type="button" className="iso-iconbtn" onClick={() => setOpen(true)} aria-label="Show investigations menu" aria-expanded="false" data-testid="nav-toggle"><PanelLeftOpen size={18} aria-hidden="true" /></button></nav>);
  const item = (it, depth = 0) => {
    const on = it.id === inv; const isReady = ready(it.id);
    return (<li key={it.id}>
      <button type="button" className={"iso-navitem" + (on ? " is-on" : "")} aria-current={on ? "page" : undefined} disabled={!isReady} onClick={() => onPick(it.id, it.subs?.[0]?.id ?? null, !it.subs)} data-testid={`nav-${it.id}`}>
        <span>{it.label}</span>{!isReady && <em className="iso-soon">soon</em>}{it.subs && (on ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />)}</button>
      {on && it.subs && <ul className="iso-subnav" aria-label={`${it.label} topics`}>{it.subs.map((s) => (<li key={s.id}><button type="button" className={"iso-subitem" + (sub === s.id ? " is-on" : "")} aria-current={sub === s.id ? "true" : undefined} onClick={() => onPick(it.id, s.id, true)} data-testid={`nav-${it.id}-${s.id}`}>{s.label}</button></li>))}</ul>}
      {on && it.sub && depth === 0 && <p className="iso-navsub">{it.sub}</p>}
    </li>);
  };
  return (
    <nav className="iso-nav" aria-label="Investigations" data-testid="side-nav">
      <div className="iso-navhead"><span>Investigations</span><button type="button" className="iso-iconbtn" onClick={() => setOpen(false)} aria-label="Hide investigations menu" aria-expanded="true" data-testid="nav-toggle"><PanelLeftClose size={16} aria-hidden="true" /></button></div>
      <ul>{nav.items.map((i) => item(i))}</ul>
      {nav.further && (<div className="iso-further"><button type="button" className="iso-navitem iso-navgroup" aria-expanded={further} onClick={() => setFurther(!further)} data-testid="nav-further">{nav.further.label}{further ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}</button>
        {further && <ul>{nav.further.items.map((i) => item(i))}</ul>}</div>)}
      {nav.pending.length > 0 && (<div className="iso-further"><button type="button" className="iso-navitem iso-navgroup" aria-expanded={pend} onClick={() => setPend(!pend)} data-testid="nav-pending">Further Exploration {pend ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}</button>
        {pend && <div className="iso-pending" data-testid="pending-list"><p>Not yet available in this version:</p><ul>{nav.pending.map((p) => <li key={p}>{p}</li>)}</ul></div>}</div>)}
    </nav>);
}
