import { useRef, useState } from "react";
import { answerHint, parseNumericWithUnit } from "../../lib/answerParse.js";

const INPUT = "rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-[var(--color-ink)] focus:border-[var(--color-indigo)] focus:outline-none focus:ring-2 focus:ring-[var(--color-indigo)]/30";

/** Pretty read-back of what the student typed: 1.3e-3 -> 1.3 × 10⁻³. */
export function PrettyNumber({ raw }) {
  const p = parseNumericWithUnit(raw);
  if (!p.ok) return null;
  if (p.form === "scientific") return <span>{p.mantissa.replace("-", "−")} &times; 10<sup>{String(p.exponent).replace("-", "−")}</sup></span>;
  return <span>{p.mantissa.replace("-", "−")}</span>;
}

/**
 * Number box for calculation answers.  Accepts 0.0013, 1.3e-3 and 1.3 × 10⁻³, shows how it was read, checks the
 * significant figures the question asks for, and offers a ×10ⁿ button.  The stored answer is the plain normalised text
 * (e.g. "1.3e-3") when it parses, otherwise exactly what was typed.
 */
export default function NumericAnswer({ id, value, onChange, onFocusInput, sigFigs = null, unit = null, ariaLabel = "Your answer" }) {
  const ref = useRef(null);
  const [text, setText] = useState(value ?? "");
  const commit = (next) => { setText(next); const p = parseNumericWithUnit(next); onChange(p.ok ? p.normalised : next); };
  function insert(str) {
    const el = ref.current; if (!el) return;
    const s = el.selectionStart ?? text.length, e = el.selectionEnd ?? text.length;
    const next = text.slice(0, s) + str + text.slice(e);
    commit(next);
    requestAnimationFrame(() => { el.focus(); const c = s + str.length; el.setSelectionRange(c, c); });
  }
  const hint = answerHint(text, { sigFigs, unit });
  return (
    <div data-numeric-answer>
      <div className="flex flex-wrap items-center gap-2">
        <input id={id} ref={ref} type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={text} aria-label={ariaLabel}
          onChange={(e) => commit(e.target.value)} onFocus={(e) => onFocusInput?.(e.target, commit)}
          placeholder="e.g. 1.3 × 10^-3" className={`w-full max-w-[260px] text-lg ${INPUT}`} />
        {unit && <span className="rounded-md border border-[var(--color-line)] px-3 py-2 text-sm text-[var(--color-ink-soft)]">{unit}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => insert(" × 10^")} className="rounded-md border border-[var(--color-line)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)]">&times; 10<sup>n</sup></button>
        <button type="button" onClick={() => insert("-")} className="rounded-md border border-[var(--color-line)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)]" aria-label="Minus sign">&minus;</button>
        <span className="text-xs text-[var(--color-ink-faint)]">Also accepts 1.3e-3 or 0.0013. {unit ? " The unit shown is optional when typing." : " Include a unit if requested."}</span>
      </div>
      {text.trim() !== "" && parseNumericWithUnit(text).ok && <p className="mt-2 text-sm text-[var(--color-ink-soft)]" data-read-as>Read as: <PrettyNumber raw={text} />{parseNumericWithUnit(text).unit ? " " + parseNumericWithUnit(text).unit : ""}</p>}
      {hint && hint.tone === "warn" && <p role="status" className="mt-2 rounded-md border border-[#EBCFB2] bg-[var(--color-amber-soft)] px-3 py-2 text-sm text-[var(--color-amber)]">{hint.text}</p>}
    </div>
  );
}
