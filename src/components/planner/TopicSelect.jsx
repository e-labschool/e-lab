import { SYLLABUS } from "../../lib/planner/syllabus.js";

// One select, grouped by unit, labelled with the syllabus code and title: "R3.4 Electron-pair sharing reactions".
export default function TopicSelect({ value, onChange, id, className = "" }) {
  return (
    <select id={id} data-testid="topic-select" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}
      className={`elab-ui-field elab-ui-filter min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)] ${className}`}>
      <option value="">No topic yet</option>
      {SYLLABUS.sections.flatMap((s) => s.units).map((u) => (
        <optgroup key={u.code} label={`${u.code} ${u.title}`}>
          {u.subtopics.map((st) => <option key={st.code} value={st.code}>{st.code} {st.title}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
