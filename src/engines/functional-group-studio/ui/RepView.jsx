import { Trash2 } from "lucide-react";
import FgFormulaSvg from "./FgFormulaSvg.jsx";
import { describe } from "../lib/describe.js";
import { colourMap } from "../lib/view.js";
import { colourOf } from "../data/info.js";

/** 2D representations (displayed / skeletal / condensed) of every molecule on the canvas.  The 3D stage stays mounted underneath: switching representation never resets anything. */
export default function RepView({ items, rep, groups, selKey, onSelect, onAtom, onDelete, selAtoms, tintFor, hideIdentity = false }) {
  return (
    <div className="fg-repview" data-testid="fg-repview" data-rep={rep}>
      {items.map((it) => { const d = describe(it.graph); const hl = groups ? colourMap(it.graph) : null; const tint = tintFor?.(it) ?? null; const on = selKey === it.key;
        return (
          <figure key={it.key} className={"fg-repcard" + (on ? " is-sel" : "")} data-testid={`repcard-${it.key}`} onClick={() => onSelect?.(it.key)}>
            <figcaption><b>{it.title ?? (d.display ?? d.formulaUnicode)}</b><span>{d.formulaUnicode}</span>
              {onDelete && <button type="button" className="fg-iconbtn fg-big44" aria-label="Remove this molecule from the canvas" data-testid={`repcard-delete-${it.key}`} onClick={(e) => { e.stopPropagation(); onDelete(it.key); }}><Trash2 size={20} aria-hidden="true" /></button>}</figcaption>
            {rep === "condensed" ? (
              d.condensed.available ? (<div className="fg-cond" data-testid="condensed" aria-label={`Condensed formula ${d.condensed.plain}`}>{d.condensed.tokens.map((t, i) => { const gr = hl && d.groups.find((g) => t.atoms?.some((a) => g.atoms.includes(a))); return <span key={i} className="fg-ctok" style={gr ? { background: `${colourOf(gr.type)}55`, borderBottom: `3px solid ${colourOf(gr.type)}` } : null}>{t.text}</span>; })}{d.condensed.note && <p className="fg-small">{d.condensed.note}</p>}</div>)
                : (<p className="fg-small" data-testid="condensed-na">A condensed formula is not drawn for this structure: {d.condensed.reason}</p>)
            ) : <FgFormulaSvg graph={it.graph} style={rep} hl={hl} sel={selAtoms?.key === it.key ? new Set(selAtoms.ids) : null} tint={tint} onAtom={onAtom ? (a) => onAtom(a, it.key) : null} testId={`fg-2d-${it.key}`} title={hideIdentity ? `${rep} formula of ${it.title ?? "unknown molecule"}` : `${rep} formula of ${d.name ?? d.formulaUnicode}`} />}
          </figure>); })}
    </div>);
}
