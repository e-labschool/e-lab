import { useState } from "react";
import { loadUserScopedValue, saveUserScopedValue } from "../../lib/userScopedStorage.js";

// "Which curriculum am I planning for?" IB, or Cambridge AS & A Level (with AS / A / both). Remembered per teacher.
const KEY = "planner:curriculum";
const OPTIONS = [["ib-dp", "IB DP"], ["cambridge-9701", "AS & A Level"]];
const LEVELS = [["AS", "AS Level"], ["A", "A Level"], ["AS & A", "AS and A"]];
export function useCurriculumPref(initial = null) {
  const [pref, setPref] = useState(() => initial ?? loadUserScopedValue("shared", KEY, { id: "ib-dp", level: "AS & A" }));
  const set = (next) => { setPref(next); saveUserScopedValue("shared", KEY, next); };
  return [pref, set];
}
export default function CurriculumSwitch({ value, onChange, className = "" }) {
  const seg = "min-h-[44px] px-4 text-sm font-semibold";
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} data-testid="curriculum-switch">
      <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="group" aria-label="Curriculum">
        {OPTIONS.map(([k, l]) => <button key={k} type="button" aria-pressed={value.id === k} data-testid={`cur-${k}`} onClick={() => onChange({ ...value, id: k })} className={`${seg} ${value.id === k ? "bg-[#eaf1ff] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{l}</button>)}
      </div>
      {value.id === "cambridge-9701" && (
        <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="group" aria-label="Level">
          {LEVELS.map(([k, l]) => <button key={k} type="button" aria-pressed={value.level === k} data-testid={`level-${k}`} onClick={() => onChange({ ...value, level: k })} className={`${seg} ${value.level === k ? "bg-[#eaf1ff] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{l}</button>)}
        </div>)}
    </div>
  );
}
