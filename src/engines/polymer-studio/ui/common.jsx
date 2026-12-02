import { useCallback, useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import Diagram from "./Diagram.jsx";

// Four ways to look at the SAME structure.  Space-filling is a style of the 3D view (Options), not a fifth button.
export const REPS = [{ id: "3d", label: "3D" }, { id: "displayed", label: "Displayed" }, { id: "skeletal", label: "Skeletal" }, { id: "condensed", label: "Condensed" }];
export const REP_OK = (v) => REPS.some((r) => r.id === v);
export const is3d = (rep) => rep === "3d";
/** A single animation clock t in [0, 1].  `play()` runs it; `set(t)` scrubs it (Fine control); reduced motion jumps to the end. */
export function useAnim(reduced, duration = 3200) {
  const [s, setS] = useState({ t: 0, playing: false }); const raf = useRef(0); const t0 = useRef(0); const base = useRef(0); const done = useRef(null);
  const stop = useCallback(() => { cancelAnimationFrame(raf.current); raf.current = 0; setS((x) => ({ ...x, playing: false })); }, []);
  const set = useCallback((t) => { cancelAnimationFrame(raf.current); raf.current = 0; setS({ t: Math.max(0, Math.min(1, t)), playing: false }); }, []);
  const play = useCallback((from = 0, onDone = null) => {
    cancelAnimationFrame(raf.current); done.current = onDone; if (reduced) { setS({ t: 1, playing: false }); onDone?.(); return; }
    base.current = from; t0.current = performance.now(); setS({ t: from, playing: true });
    const step = (now) => { const t = Math.min(1, base.current + (now - t0.current) / (duration * (1 - base.current) || 1)); setS({ t, playing: t < 1 }); if (t < 1) raf.current = requestAnimationFrame(step); else { raf.current = 0; const d = done.current; done.current = null; d?.(); } };
    raf.current = requestAnimationFrame(step);
  }, [reduced, duration]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { ...s, play, set, stop };
}
/** An analysis stand-in for a molecule without a chain backbone (a free monomer): one block, drawn as a tree. */
export const pseudoAn = (graph, entry) => ({ segs: [{ i: 0, atoms: graph.atoms.map((a) => a.id), entry, exit: entry, ring: false }], bridges: [], interior: [], terminal: [] });

/** 2D representations (displayed / skeletal / condensed) of the items on the canvas.  The 3D stage stays mounted underneath: switching representation never resets anything.
 *  An item may carry the repeating-unit brackets (it.brackets, it.tint, it.unitText) when "Show repeating unit" is on, or it.monomers (cards of the monomers found). */
export function RepPanel({ items, rep, selKey, onSelect, onDelete, onAtom }) {
  return (
    <div className="ps-repview" data-testid="ps-repview" data-rep={rep}>
      {items.map((it) => { const on = selKey === it.key;
        return (<figure key={it.key} className={"ps-repcard" + (on ? " is-sel" : "") + (it.found ? " is-found" : "")} data-testid={`repcard-${it.key}`} onClick={() => onSelect?.(it.key)}>
          <figcaption><b>{it.title}</b><span>{it.sub}</span>{onDelete && !it.found && <button type="button" className="ps-iconbtn ps-big44" aria-label="Remove this molecule from the canvas" data-testid={`repcard-delete-${it.key}`} onClick={(e) => { e.stopPropagation(); onDelete(it.key); }}><Trash2 size={20} aria-hidden="true" /></button>}</figcaption>
          {rep === "condensed" ? <div className="ps-cond" data-testid="condensed">{it.condensed ?? "—"}</div>
            : <Diagram graph={it.graph} an={it.an} style={rep === "displayed" ? "displayed" : "skeletal"} brackets={it.brackets ?? []} tint={it.tint ?? null} onAtom={onAtom ? (a) => onAtom(a, it.key) : null} testId={`ps-2d-${it.key}`} title={`${rep} formula of ${it.title}`} />}
          {it.unitText && <p className="ps-unitline" data-testid="unit-text">{it.unitText}</p>}
          {it.note && <p className="ps-small" data-testid="rep-note">{it.note}</p>}
        </figure>); })}
    </div>);
}
export const Chip = ({ children, tone = "info", testId }) => <span className={`ps-chip is-${tone}`} data-testid={testId}>{children}</span>;
