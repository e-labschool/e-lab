import { useEffect, useMemo, useState } from "react";
import { markPoints } from "../../lib/markPoints.js";

/** After submitting, the student ticks each mark-scheme point their answer made and sees their own score. Saved on this device. */
export default function SelfMark({ storageKey, markscheme, marks }) {
  const points = useMemo(() => markPoints(markscheme), [markscheme]);
  const [ticked, setTicked] = useState(() => { try { return JSON.parse(localStorage.getItem(`selfmark:${storageKey}`) || "[]"); } catch { return []; } });
  useEffect(() => { try { localStorage.setItem(`selfmark:${storageKey}`, JSON.stringify(ticked)); } catch { /* storage unavailable */ } }, [ticked, storageKey]);
  if (points.length === 0) return null;
  const max = marks ?? points.length;
  const score = Math.min(ticked.length, max);
  const toggle = (i) => setTicked((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]));
  return (
    <div className="mt-3 rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3" data-self-mark>
      <div className="flex items-baseline justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Mark yourself</p><p className="text-sm font-bold text-[var(--color-amber)]">{score} / {max}</p></div>
      <p className="mt-0.5 text-xs text-[var(--color-ink-faint)]">Tick every point your answer made.</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {points.map((p, i) => (
          <li key={i}><label className={`flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-2 text-sm ${ticked.includes(i) ? "border-[var(--color-teal)] bg-[var(--color-teal-soft)]" : "border-[var(--color-line)]"}`}>
            <input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} className="mt-0.5 accent-[var(--color-teal)]" /><span className="text-[var(--color-ink)]">{p}</span></label></li>
        ))}
      </ul>
    </div>
  );
}
