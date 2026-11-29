import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Hammer } from "lucide-react";
import { CATEGORIES, LIBRARY, categoryById, libraryEntry, neighbourInList } from "../data/hydrocarbonLibrary.js";

/** Learn tab (left): browse the molecular library by category, step along a homologous series and open the molecule in the builder. */
export const MINE = "__mine";
export default function LibraryPanel({ id, onPick, onEdit, hasMine, collapsible = false }) {
  const [open, setOpen] = useState(false); const expanded = !collapsible || open;
  const mine = id === MINE; const cur = libraryEntry(mine ? "butane" : id); const cat = categoryById(cur?.category ?? "alkane"); const list = LIBRARY.filter((m) => m.category === cat.id);
  const prev = neighbourInList(mine ? "butane" : id, -1); const next = neighbourInList(mine ? "butane" : id, 1);
  return (
    <aside className="hc-lib" aria-label="Molecule library" data-testid="library" data-collapsed={expanded ? "0" : "1"}>
      {collapsible && <button type="button" className="hc-btn hc-libtoggle" aria-expanded={expanded} onClick={() => setOpen(!open)} data-testid="library-toggle"><span>Molecule library: <b>{mine ? "Your construction" : cur?.name}</b></span><ChevronDown size={15} aria-hidden="true" className={expanded ? "is-flipped" : ""} /></button>}
      {expanded && <>
      <div className="hc-cats" role="group" aria-label="Hydrocarbon family">
        {CATEGORIES.map((c) => <button key={c.id} type="button" className={"hc-chip" + (!mine && c.id === cat.id ? " is-on" : "")} aria-pressed={!mine && c.id === cat.id} onClick={() => { if (mine || c.id !== cat.id) onPick(LIBRARY.find((m) => m.category === c.id).id); }} data-testid={`cat-${c.id}`}>{c.label}</button>)}
      </div>
      {hasMine && <button type="button" className={"hc-libitem hc-libmine" + (mine ? " is-on" : "")} onClick={() => onPick(MINE)} aria-current={mine ? "true" : undefined} data-testid="lib-mine">Your construction (copy)</button>}
      <p className="hc-blurb" data-testid="cat-blurb">{mine ? "A copy of the molecule from Explore & Build. The builder keeps your original." : cat.blurb}{!mine && cat.general ? <> General formula <strong>{cat.general}</strong>.</> : null}</p>
      <ul className="hc-liblist" aria-label={`${cat.label}`}>
        {list.map((m) => <li key={m.id}><button type="button" className={"hc-libitem" + (m.id === id ? " is-on" : "")} aria-current={m.id === id ? "true" : undefined} onClick={() => onPick(m.id)} data-testid={`lib-${m.id}`}>{m.name}</button></li>)}
      </ul>
      </>}
      <div className="hc-libnav">
        <button type="button" className="hc-btn" onClick={() => onPick(prev.id)} disabled={mine} data-testid="lib-prev" aria-label={`Previous molecule: ${prev?.name}`}><ChevronLeft size={14} aria-hidden="true" /> Previous</button>
        <button type="button" className="hc-btn" onClick={() => onPick(next.id)} disabled={mine} data-testid="lib-next" aria-label={`Next molecule: ${next?.name}`}>Next <ChevronRight size={14} aria-hidden="true" /></button>
      </div>
      <button type="button" className="hc-btn hc-btn-primary hc-btn-wide" onClick={onEdit} data-testid="edit-in-builder"><Hammer size={15} aria-hidden="true" /> Edit in Builder</button>
    </aside>
  );
}
