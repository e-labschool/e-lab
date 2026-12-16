import { useState } from "react";
import { loadUserScopedValue, saveUserScopedValue } from "../../lib/userScopedStorage.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { readCurricula } from "../../data/curricula.js";

// "Which curriculum am I planning for?" IB, or Cambridge AS & A Level (with AS / A / both). Remembered per teacher.
const KEY = "planner:curriculum";
const OPTIONS = [["ib-dp", "IB DP"], ["cambridge-9701", "AS & A Level"]];
const LEVELS = [["AS", "AS Level"], ["A", "A Level"], ["AS & A", "AS and A"]];
export function useCurriculumPref(initial = null) {
  const [pref, setPref] = useState(() => initial ?? loadUserScopedValue("shared", KEY, { id: "ib-dp", level: "AS & A" }));
  const set = (next) => { setPref(next); saveUserScopedValue("shared", KEY, next); };
  return [pref, set];
}
/** The teacher's chosen default curriculum from their profile (first of the ones picked at sign-up): "ib-dp" or "cambridge-9701". IGCSE/Other have no content yet, so they fall back to IB. */
export function profileDefaultCurriculum(user, profile) {
  const { ids } = readCurricula({ userMetadata: user?.user_metadata, profileCurriculum: profile?.curriculum });
  return ids.includes("cambridge-as-a-level") && !ids.includes("ib-dp") ? "cambridge-9701" : "ib-dp";
}
/** Same remembered choice as the planner (one preference for Teach, Class Planner and Resources, so they stay in sync).
 *  Until the teacher picks one themselves, their profile curriculum is the default. */
export function useTeacherCurriculum() {
  const { user, profile } = useAuth();
  const fallback = { id: profileDefaultCurriculum(user, profile), level: "AS & A" };
  const [pref, setPref] = useState(() => loadUserScopedValue("shared", KEY, fallback));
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
