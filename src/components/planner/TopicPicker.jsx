import { useMemo, useState } from "react";
import { allStatements, findSubtopic, findUnit, syllabusById, sectionsForLevel, displayCode } from "../../lib/planner/syllabus.js";
import { THEMES } from "../../data/curricula/dp-chemistry/themes.js";
import { stateOf, toggle, toggleMany, stateOfMany, removeCode } from "../../lib/planner/topicSelection.js";

// Tick-box tree shared by the teacher planner and the admin upload page.
//   By topic    : big topic > smaller group (e.g. "Theories of acids and bases") — ticks that group's statements
//   By syllabus : Structure / Reactivity > unit > topic > statement, shown with the guide's codes
// `value` is a list of codes (units, topics or statements, packed); `onChange` gets the new list.
const STATEMENT = Object.fromEntries(allStatements().map((s) => [s.code, s]));
const Box = ({ state, label, onClick, testid, className = "" }) => (
  <button type="button" role="checkbox" aria-checked={state === "on" ? true : state === "part" ? "mixed" : false} aria-label={label} data-testid={testid} onClick={onClick}
    className={`flex min-h-[44px] min-w-[44px] items-center justify-center ${className}`}>
    <span className={`flex h-5 w-5 items-center justify-center rounded border text-xs font-bold leading-none ${state === "off" ? "border-[var(--color-line)] bg-[var(--color-paper)]" : "border-[var(--color-accent,#0f766e)] bg-[var(--color-accent,#0f766e)] text-white"}`}>
      {state === "on" ? "✓" : state === "part" ? "–" : ""}
    </span>
  </button>
);
const Hl = () => <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800">HL</span>;
const Caret = ({ open, onClick, label }) => (
  <button type="button" aria-expanded={open} aria-label={label} onClick={onClick} className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--color-muted)]">{open ? "▾" : "▸"}</button>
);

export default function TopicPicker({ value = [], onChange, initialMode = "topic", syllabusId = "ib-dp", level = null, className = "" }) {
  const syl = syllabusById(syllabusId); const cambridge = syllabusId !== "ib-dp";
  const [mode, setMode] = useState(initialMode);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState({});
  const flip = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const needle = q.trim().toLowerCase();
  const hit = (...txt) => !needle || txt.some((t) => String(t ?? "").toLowerCase().includes(needle));
  const isOpen = (k) => !!needle || !!open[k];

  const stmtRow = (code, extra) => { const s = STATEMENT[code]; if (!s) return null; return (
    <li key={code} className="flex items-start gap-1 pl-2" data-testid={`row-${code}`}>
      <Box state={stateOf(value, code)} label={`${displayCode(code)} ${s.text}`} testid={`tick-${code}`} onClick={() => onChange(toggle(value, code))} />
      <div className="py-3 text-sm text-[var(--color-ink)]"><span className="mr-1 font-mono text-xs text-[var(--color-muted)]">{displayCode(code)}</span>{s.text}{s.ahl && <Hl />}{extra}</div>
    </li>); };

  const themes = useMemo(() => {
    if (!cambridge) return THEMES;   // IB: the hand-made groups ("Theories of acids and bases")
    const allowed = sectionsForLevel(level); // Cambridge: each topic is a big topic, each sub-topic a group
    return syl.sections.filter((sec) => allowed.includes(sec.label)).flatMap((sec) => sec.units.map((u) => ({ id: u.code, title: `${displayCode(u.code)} ${u.title}`, section: sec.label, clusters: u.subtopics.map((t) => ({ title: `${displayCode(t.code)} ${t.title}`, codes: t.statements.map((x) => x.code) })) })));
  }, [cambridge, level, syl]);
  const topicView = useMemo(() => themes.map((th) => ({ ...th, clusters: th.clusters.filter((c) => hit(th.title, c.title, ...c.codes.map((k) => STATEMENT[k]?.text), ...c.codes.map(displayCode))) })).filter((th) => th.clusters.length), [needle, themes]);
  const syllabusView = useMemo(() => { const allowed = cambridge ? sectionsForLevel(level) : null; return syl.sections.filter((sec) => !allowed || allowed.includes(sec.label)).map((sec) => ({ ...sec, units: sec.units.map((u) => ({ ...u, subtopics: u.subtopics.filter((t) => hit(displayCode(u.code), u.title, displayCode(t.code), t.title, ...t.statements.flatMap((s) => [displayCode(s.code), s.text]))) })).filter((u) => u.subtopics.length) })).filter((s) => s.units.length); }, [needle, syl, cambridge, level]);

  const chips = value.map((c) => { const st = STATEMENT[c]; const t = findSubtopic(c); const u = findUnit(c); return { code: c, label: st ? displayCode(c) : t ? `${displayCode(c)} ${t.title}` : u ? `${displayCode(c)} ${u.title} (all)` : c }; });

  return (
    <div className={className} data-testid="topic-picker">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex rounded-md border border-[var(--color-line)] p-0.5">
          {[["topic", "By topic"], ["syllabus", "By syllabus"]].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={mode === k} data-testid={`mode-${k}`} onClick={() => setMode(k)} className={`min-h-[44px] rounded px-3 text-sm ${mode === k ? "bg-[var(--color-ink)] text-white" : "text-[var(--color-ink)]"}`}>{l}</button>
          ))}
        </div>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a topic, code or word" aria-label="Search the syllabus" data-testid="picker-search"
          className="elab-ui-field elab-ui-filter min-h-[44px] min-w-[200px] flex-1 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm" />
      </div>

      {chips.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1" data-testid="picker-chips" aria-label="Selected">
          {chips.map((c) => (
            <span key={c.code} className="inline-flex items-center gap-1 rounded-full bg-teal-50 py-0.5 pl-3 pr-1 text-xs text-teal-900">{c.label}
              <button type="button" aria-label={`Remove ${c.code}`} data-testid={`chip-x-${c.code}`} onClick={() => onChange(removeCode(value, c.code))} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-teal-100">×</button>
            </span>
          ))}
          <button type="button" onClick={() => onChange([])} className="px-2 text-xs text-[var(--color-muted)] underline" data-testid="picker-clear">Clear</button>
        </div>
      )}

      <ul className="max-h-[60vh] overflow-auto rounded-md border border-[var(--color-line)] bg-[var(--color-paper)]" data-testid={`tree-${mode}`}>
        {mode === "topic" && topicView.map((th) => {
          const all = th.clusters.flatMap((c) => c.codes);
          return (
            <li key={th.id} className="border-b border-[var(--color-line)] last:border-b-0">
              <div className="flex items-center">
                <Caret open={isOpen(th.id)} onClick={() => flip(th.id)} label={`${isOpen(th.id) ? "Collapse" : "Expand"} ${th.title}`} />
                <Box state={stateOfMany(value, all)} label={th.title} testid={`tick-theme-${th.id}`} onClick={() => onChange(toggleMany(value, all))} />
                <span className="text-sm font-medium text-[var(--color-ink)]">{th.title}</span><span className="ml-2 text-xs text-[var(--color-muted)]">{th.section}</span>
              </div>
              {isOpen(th.id) && <ul className="pb-1 pl-8">{th.clusters.map((c, i) => { const k = `${th.id}:${i}`; return (
                <li key={k}>
                  <div className="flex items-center">
                    <Caret open={isOpen(k)} onClick={() => flip(k)} label={`${isOpen(k) ? "Collapse" : "Expand"} ${c.title}`} />
                    <Box state={stateOfMany(value, c.codes)} label={c.title} testid={`tick-cluster-${c.codes[0]}`} onClick={() => onChange(toggleMany(value, c.codes))} />
                    <span className="text-sm text-[var(--color-ink)]">{c.title}</span><span className="ml-2 text-xs text-[var(--color-muted)]">{c.codes.length} {c.codes.length === 1 ? "statement" : "statements"}</span>
                  </div>
                  {isOpen(k) && <ul className="pl-8">{c.codes.map((code) => stmtRow(code))}{(c.also ?? []).map((code) => stmtRow(code, <span className="ml-1 text-xs text-[var(--color-muted)]">(also under another group)</span>))}</ul>}
                </li>); })}</ul>}
            </li>);
        })}
        {mode === "syllabus" && syllabusView.map((sec) => (
          <li key={sec.label}>
            <div className="bg-[var(--color-surface,#f5f5f4)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">{sec.label}</div>
            <ul>{sec.units.map((u) => (
              <li key={u.code} className="border-b border-[var(--color-line)]">
                <div className="flex items-center">
                  <Caret open={isOpen(u.code)} onClick={() => flip(u.code)} label={`${isOpen(u.code) ? "Collapse" : "Expand"} ${u.code}`} />
                  <Box state={stateOf(value, u.code)} label={`${displayCode(u.code)} ${u.title}`} testid={`tick-${u.code}`} onClick={() => onChange(toggle(value, u.code))} />
                  <span className="text-sm font-medium"><span className="mr-1 font-mono text-xs text-[var(--color-muted)]">{displayCode(u.code)}</span>{u.title}</span>
                </div>
                {isOpen(u.code) && <ul className="pl-8">{u.subtopics.map((t) => (
                  <li key={t.code}>
                    <div className="flex items-center">
                      <Caret open={isOpen(t.code)} onClick={() => flip(t.code)} label={`${isOpen(t.code) ? "Collapse" : "Expand"} ${t.code}`} />
                      <Box state={stateOf(value, t.code)} label={`${displayCode(t.code)} ${t.title}`} testid={`tick-${t.code}`} onClick={() => onChange(toggle(value, t.code))} />
                      <span className="text-sm"><span className="mr-1 font-mono text-xs text-[var(--color-muted)]">{displayCode(t.code)}</span>{t.title}</span>
                    </div>
                    {isOpen(t.code) && <ul className="pl-8">{t.statements.map((s) => stmtRow(s.code))}</ul>}
                  </li>))}</ul>}
              </li>))}</ul>
          </li>))}
        {((mode === "topic" && !topicView.length) || (mode === "syllabus" && !syllabusView.length)) && <li className="p-4 text-sm text-[var(--color-muted)]">Nothing matches “{q}”.</li>}
      </ul>
    </div>
  );
}
