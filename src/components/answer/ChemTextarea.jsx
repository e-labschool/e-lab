import { useRef } from "react";
import { formatChem } from "../../lib/chemFormat.js";

const BTN = "rounded-md border border-[var(--color-line)] px-2 py-1 text-xs font-semibold text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-indigo)]";
const KEYS = ["⇌", "→", "(aq)", "(l)", "(g)", "(s)", "⁺", "⁻", "Δ"];

/** Formatted read-back, so CH3COOH shows as CH₃COOH.  Renders nothing unless something would actually change. */
export function ChemPreview({ text }) {
  const segs = formatChem(text);
  if (!segs.some((s) => s.k)) return null;
  return (
    <p className="mt-1.5 rounded-md bg-[var(--color-paper-raised)] px-3 py-2 text-sm text-[var(--color-ink)]" data-chem-preview aria-label="Formatted preview">
      {segs.map((s, i) => s.k === "sub" ? <sub key={i}>{s.t}</sub> : s.k === "sup" ? <sup key={i}>{s.t}</sup> : <span key={i}>{s.t}</span>)}
    </p>
  );
}

/** Text answer with a row of chemistry keys (⇌ → (aq) (l) (g) (s) ⁺ ⁻ Δ) and a formatted preview. */
export default function ChemTextarea({ value, onChange, onFocusInput, rows = 3, ariaLabel, placeholder, className = "" }) {
  const ref = useRef(null);
  function insert(str) {
    const el = ref.current; if (!el) return;
    const v = el.value; const s = el.selectionStart ?? v.length, e = el.selectionEnd ?? v.length;
    onChange(v.slice(0, s) + str + v.slice(e));
    requestAnimationFrame(() => { el.focus(); const c = s + str.length; el.setSelectionRange(c, c); });
  }
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap gap-1" role="toolbar" aria-label="Chemistry symbols">
        {KEYS.map((k) => <button key={k} type="button" onClick={() => insert(k)} className={BTN} aria-label={`Insert ${k}`}>{k}</button>)}
      </div>
      <textarea ref={ref} rows={rows} value={value ?? ""} onChange={(e) => onChange(e.target.value)} onFocus={(e) => onFocusInput?.(e.target, onChange)}
        aria-label={ariaLabel} placeholder={placeholder}
        className={`w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-indigo)] focus:outline-none focus:ring-2 focus:ring-[var(--color-indigo)]/30 ${className}`} />
      <ChemPreview text={value} />
    </div>
  );
}
