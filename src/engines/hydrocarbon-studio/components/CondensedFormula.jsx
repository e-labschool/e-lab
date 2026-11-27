import { useMemo } from "react";
import { condensedFormula } from "../lib/condensed.js";
import { subscript } from "../lib/formulaGenerator.js";
import { OVERLAY_COLOURS as COL, carbonOf } from "./overlays.js";

const SUBS = (n) => (n > 1 ? <sub>{n}</sub> : null);
/** CONDENSED structural formula as selectable groups: each carbon group (CH3, CH2, CH ...) is tied to its carbon, each = / ≡ to its bond. */
export default function CondensedFormula({ graph, naming, hl, onAtom, onBond }) {
  const c = useMemo(() => condensedFormula(graph, naming), [graph, naming]);
  if (!graph.atoms.length) return <p className="hc-empty">Nothing to show yet.</p>;
  if (!c.available) return <p className="hc-note" data-testid="condensed-unavailable">{c.reason}</p>;
  const sel = hl?.atom ? carbonOf(graph, hl.atom) : null; const ov = hl?.overlay; const extra = hl?.atoms;
  const groupStyle = (t) => {
    const ids = t.kind === "ring" ? t.ringAtoms : [t.carbon]; const isSel = ids.includes(sel); const isExtra = extra && ids.some((i) => extra.has(i));
    const par = ov && ids.some((i) => ov.parentAtoms.has(i)); const sub = ov && ids.some((i) => ov.subAtoms.has(i));
    return { background: isSel ? COL.selectSoft : isExtra ? COL.addedSoft : "transparent", boxShadow: isSel ? `inset 0 0 0 1.5px ${COL.select}` : sub ? `inset 0 -4px 0 ${COL.sub}` : par ? `inset 0 -4px 0 ${COL.parent}` : "none" };
  };
  return (
    <div className="hc-condensed" data-testid="condensed-formula" data-plain={c.plain} aria-label={`Condensed structural formula ${c.plain}`} role="img">
      {c.tokens.map((t, i) => {
        if (t.kind === "group") return <span key={i} className="hc-cgrp" data-atom-id={t.carbon} data-testid={`cond-group-${t.carbon}`} style={groupStyle(t)} onClick={() => onAtom?.(t.carbon)} role="button">{t.parts.map((p, j) => <span key={j}>{p.text}{p.sub ? SUBS(p.sub) : null}</span>)}</span>;
        if (t.kind === "ring") return <span key={i} className="hc-cgrp" data-testid="cond-ring" style={groupStyle(t)} onClick={() => onAtom?.(t.ringAtoms[0])} role="button">{[...t.text].map((ch, j) => (/[₀-₉]/.test(ch) ? <sub key={j}>{ch.charCodeAt(0) - 0x2080}</sub> : <span key={j}>{ch}</span>))}</span>;
        if (t.kind === "bond") return <span key={i} className="hc-cbond" data-bond-id={t.bondId} data-testid={`cond-bond-${t.bondId}`} style={{ background: hl?.bond === t.bondId ? COL.selectSoft : ov?.multiBonds.has(t.bondId) ? COL.multiSoft : "transparent", color: ov?.multiBonds.has(t.bondId) ? COL.multi : "inherit" }} onClick={() => onBond?.(t.bondId)} role="button">{t.text}</span>;
        return <span key={i}>{t.text}{t.sub ? SUBS(t.sub) : null}</span>;
      })}
    </div>
  );
}
export { subscript };
