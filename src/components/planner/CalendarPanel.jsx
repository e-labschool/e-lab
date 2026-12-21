import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { MONTHS, DAYS, monthGrid, parseIso, todayIso, prettyDate } from "../../lib/planner/lessonModel.js";
import LessonLine from "./LessonLine.jsx";

/** The calendar, opened from the Calendar button: a month with a dot on every day that has a lesson. Tap a day to see its lessons or plan one. */
export default function CalendarPanel({ plans, classes, reload, onPlan, onSchedule }) {
  const today = todayIso(); const [cursor, setCursor] = useState(today); const [sel, setSel] = useState(today);
  const { y, m } = parseIso(cursor); const days = monthGrid(y, m);
  const byDate = useMemo(() => { const o = {}; for (const p of plans) if (p.planned_date) (o[p.planned_date] ??= []).push(p); return o; }, [plans]);
  const step = (dir) => { const t = new Date(Date.UTC(y, m + dir, 1)); setCursor(`${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-01`); };
  const nav = "flex h-11 w-11 items-center justify-center rounded-lg border border-[#cfdaec] hover:border-[#2647C4] dark:border-[#2a3750]";
  const list = byDate[sel] ?? [];
  return (
    <div className="mt-5 grid gap-5 rounded-2xl border border-[#d8e1ef] bg-white p-4 dark:border-[#1f2a3d] dark:bg-[#0f1522] md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]" data-testid="calendar-panel">
      <div>
        <div className="flex items-center gap-2"><h2 className="font-display text-lg font-bold text-[var(--color-ink)]" data-testid="cal-title">{MONTHS[m]} {y}</h2><span className="flex-1" />
          <button type="button" className={nav} onClick={() => step(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button><button type="button" className={nav} onClick={() => step(1)} aria-label="Next month"><ChevronRight size={18} /></button></div>
        <div className="mt-3 grid grid-cols-7 gap-1.5 text-center" data-testid="calendar">
          {DAYS.map((d) => <div key={d} className="py-1 text-xs font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">{d.slice(0, 2)}</div>)}
          {days.map((d) => { const { m: dm, d: dd } = parseIso(d); const has = (byDate[d] ?? []).length > 0; const isSel = d === sel;
            return <button key={d} type="button" onClick={() => setSel(d)} aria-pressed={isSel} data-testid="cal-day" data-date={d} data-has={has ? "1" : "0"} aria-label={`${prettyDate(d)}${has ? `, ${byDate[d].length} lesson${byDate[d].length > 1 ? "s" : ""}` : ""}`}
              className={`relative min-h-[44px] rounded-lg text-sm font-semibold ${isSel ? "bg-[#2647C4] text-white" : d === today ? "border border-[#2647C4] text-[var(--color-ink)]" : "bg-[#f3f6fd] text-[var(--color-ink)] dark:bg-[#0b1019]"} ${dm !== m ? "opacity-40" : ""}`}>
              {dd}{has && <span className={`absolute bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full ${isSel ? "bg-white" : "bg-[#2647C4]"}`} />}</button>; })}
        </div>
        <p className="mt-3 text-xs text-[var(--color-ink-faint)]">A dot marks a day with a lesson.</p>
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-ink-faint)]" data-testid="cal-selected">{prettyDate(sel)}</p>
        <ul className="mt-2 flex flex-col gap-2.5">{list.map((p) => <LessonLine key={p.id} plan={p} classes={classes} reload={reload} />)}</ul>
        {onSchedule&&<button type="button" onClick={()=>onSchedule(sel)} data-testid="cal-schedule" className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2647C4] text-sm font-bold text-white"><Plus size={16}/> Schedule a library session</button>}
        <button type="button" onClick={() => onPlan(sel)} data-testid="cal-plan" className="mt-3 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#b9c9e6] text-sm font-bold text-[#1d4fd0] hover:border-[#2647C4] dark:border-[#2a3750] dark:text-[#7ea6ff]"><Plus size={16} /> Plan a lesson for {parseIso(sel).d} {MONTHS[parseIso(sel).m].slice(0, 3)}</button>
      </div>
    </div>
  );
}
