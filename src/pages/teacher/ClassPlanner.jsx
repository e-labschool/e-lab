import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, ChevronDown, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { listClassPlans, createClassPlan } from "../../lib/classPlannerService.js";
import { MONTHS, DAYS, monthGrid, weekDays, addDays, todayIso, parseIso, prettyDate } from "../../lib/planner/lessonModel.js";
import MyLessons from "../../components/planner/MyLessons.jsx";
import { ByClass, ClassesDialog } from "../../components/planner/ClassViews.jsx";
import { listTeacherClasses } from "../../lib/teacherClassService.js";
import { listLessonFolders } from "../../lib/lessonFolderService.js";
import Container from "../../components/ui/Container.jsx";
import Button from "../../components/ui/Button.jsx";

// The Class Planner home: a calendar of lessons. Click a day to plan it, click a lesson to open it.
export default function ClassPlanner() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams(); const view = ["lessons", "classes"].includes(params.get("view")) ? params.get("view") : "calendar"; const [classes, setClasses] = useState([]); const [classesOpen, setClassesOpen] = useState(false);
  const [plans, setPlans] = useState([]); const [folders, setFolders] = useState([]); const [loading, setLoading] = useState(true); const [menu, setMenu] = useState(false);
  const reload = async () => { const [p, f, c] = await Promise.all([listClassPlans(), listLessonFolders().catch(() => []), listTeacherClasses().catch(() => [])]); setPlans(p); setFolders(f); setClasses(c); };
  const [mode, setMode] = useState("month"); const [cursor, setCursor] = useState(todayIso()); const [newOn, setNewOn] = useState(null);
  useEffect(() => { reload().finally(() => setLoading(false)); }, []);
  const byDate = useMemo(() => { const m = {}; for (const p of plans) if (p.planned_date) (m[p.planned_date] ??= []).push(p); return m; }, [plans]);
  const undated = plans.filter((p) => !p.planned_date);
  const { y, m } = parseIso(cursor); const today = todayIso();
  const days = mode === "month" ? monthGrid(y, m) : weekDays(cursor);
  const step = (dir) => setCursor(mode === "month" ? (() => { const t = new Date(Date.UTC(y, m + dir, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-01`; })() : addDays(cursor, 7 * dir));
  const title = mode === "month" ? `${MONTHS[m]} ${y}` : `Week of ${prettyDate(weekDays(cursor)[0])}`;
  const nav = "flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-line)] hover:border-[var(--color-ink)]";

  return (
    <Container className="py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[32px] font-bold tracking-tight text-[var(--color-ink)]">Class Planner</h1>
          <p className="mt-1.5 text-[15px] text-[var(--color-ink-soft)]">Pick a day, plan the lesson, add slides, worksheets and labs from the bank.</p>
        </div>
        <div className="relative">
          <Button onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} data-testid="new-lesson"><Plus size={15} /> New lesson <ChevronDown size={15} /></Button>
          {menu && (
            <div role="menu" className="absolute right-0 z-30 mt-1 w-72 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1 shadow-lg" data-testid="new-menu">
              {[["By topic", "Tick topics such as “Theories of acids and bases”", () => navigate("/teacher/class-planner/new?by=topic"), "new-by-topic"],
                ["By syllabus", "Tick codes such as R3.1.1 and R3.1.2", () => navigate("/teacher/class-planner/new?by=syllabus"), "new-by-syllabus"],
                ["Blank lesson", "Start empty and add things yourself", () => setNewOn(today), "new-blank"]].map(([t, d, fn, id]) => (
                <button key={t} role="menuitem" type="button" data-testid={id} onClick={() => { setMenu(false); fn(); }} className="flex min-h-[56px] w-full flex-col justify-center rounded-lg px-3 text-left hover:bg-black/5"><span className="text-sm font-bold text-[var(--color-ink)]">{t}</span><span className="text-xs text-[var(--color-ink-faint)]">{d}</span></button>))}
            </div>)}
        </div>
      </div>

      <div className="mt-4 inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="tablist" aria-label="Planner view">
        {[["calendar", "Calendar"], ["lessons", "Folders"], ["classes", "By class"]].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={view === k} data-testid={`tab-${k}`} onClick={() => setParams(k === "calendar" ? {} : { view: k })} className={`min-h-[44px] px-5 text-sm font-semibold ${view === k ? "bg-[#eaf1ff] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{l}</button>)}
      </div>

      <button type="button" onClick={() => setClassesOpen(true)} className="ml-2 min-h-[44px] rounded-lg border border-[var(--color-line)] px-4 text-sm font-semibold" data-testid="my-classes">My classes</button>
      {view === "lessons" && !loading && <MyLessons plans={plans} folders={folders} reload={reload} />}
      {view === "classes" && !loading && <ByClass plans={plans} classes={classes} />}
      {classesOpen && <ClassesDialog classes={classes} onClose={() => setClassesOpen(false)} onChanged={reload} />}

      {view === "calendar" && <><div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" className={nav} onClick={() => step(-1)} aria-label="Previous"><ChevronLeft size={18} /></button>
        <button type="button" className={nav} onClick={() => step(1)} aria-label="Next"><ChevronRight size={18} /></button>
        <button type="button" className="min-h-[44px] rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold" onClick={() => setCursor(today)}>Today</button>
        <h2 className="ml-2 font-display text-xl font-bold text-[var(--color-ink)]" data-testid="cal-title">{title}</h2>
        <div className="ml-auto inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="group" aria-label="View">
          {["month", "week"].map((v) => <button key={v} type="button" onClick={() => setMode(v)} aria-pressed={mode === v} className={`min-h-[44px] px-4 text-sm font-semibold capitalize ${mode === v ? "bg-[#eaf1ff] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{v}</button>)}
        </div>
      </div>

      {loading ? <div className="mt-12 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-[var(--color-ink-faint)]" /></div> : (
        <div className="mt-3 overflow-hidden rounded-xl border border-[var(--color-line)]" data-testid="calendar" data-mode={mode}>
          <div className="grid grid-cols-7 bg-[var(--color-paper)] text-center text-xs font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">{DAYS.map((d) => <div key={d} className="py-2">{d}</div>)}</div>
          <div className="grid grid-cols-7">
            {days.map((d) => { const { m: dm, d: dd } = parseIso(d); const list = byDate[d] ?? []; const dim = mode === "month" && dm !== m; const weekend = [5, 6].includes(days.indexOf(d) % 7);
              return (
                <div key={d} data-testid="cal-day" data-date={d} className={`flex flex-col gap-1 border-t border-l border-[var(--color-line)] p-1.5 ${mode === "month" ? "min-h-[104px]" : "min-h-[260px]"} ${dim ? "bg-black/[0.03] opacity-60" : weekend ? "bg-black/[0.015]" : ""}`}>
                  <button type="button" onClick={() => setNewOn(d)} aria-label={`Plan a lesson on ${prettyDate(d)}`} className={`flex h-9 min-w-[36px] items-center justify-center self-start rounded-full px-2 text-sm font-bold hover:bg-black/5 ${d === today ? "bg-[#2647C4] text-white hover:bg-[#2647C4]" : "text-[var(--color-ink)]"}`}>{dd}</button>
                  {list.map((p) => (
                    <button key={p.id} type="button" onClick={() => navigate(`/teacher/class-planner/${p.id}`)} data-testid="cal-lesson" className="min-h-[44px] rounded-md border border-[#c3d3f7] bg-[#eaf1ff] px-2 py-1 text-left text-xs font-semibold text-[#14335f] hover:border-[#1d5fd0]">
                      <span className="block truncate">{p.title}</span><span className="block truncate font-normal text-[#4a5f86]">{[p.class_group, p.topic_code].filter(Boolean).join(" · ")}</span>
                    </button>))}
                </div>); })}
          </div>
        </div>)}

      </>}

      {view === "calendar" && undated.length > 0 && (
        <div className="mt-6" data-testid="undated"><h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">Not on the calendar yet</h3>
          <div className="mt-2 flex flex-wrap gap-2">{undated.map((p) => <button key={p.id} type="button" onClick={() => navigate(`/teacher/class-planner/${p.id}`)} className="min-h-[44px] rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold">{p.title}</button>)}</div></div>)}

      {newOn && <NewLessonDialog date={newOn} onClose={() => setNewOn(null)} onCreated={(p) => navigate(`/teacher/class-planner/${p.id}`)} />}
    </Container>
  );
}

function NewLessonDialog({ date, onClose, onCreated }) {
  const [title, setTitle] = useState(""); const [classGroup, setClassGroup] = useState("DP1");
  const [plannedDate, setPlannedDate] = useState(date); const [duration, setDuration] = useState(60); const [busy, setBusy] = useState(false); const [err, setErr] = useState(null);
  async function create(e) {
    e.preventDefault(); setBusy(true); setErr(null);
    try { onCreated(await createClassPlan({ title: title.trim() || `${classGroup || "Class"} lesson`, classGroup, durationMinutes: Number(duration) || 60, plannedDate })); }
    catch (ex) { setErr(ex.message || "Could not create the lesson."); setBusy(false); }
  }
  const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"; const lab = "mb-1 block text-xs font-semibold text-[var(--color-ink-soft)]";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form onSubmit={create} className="w-full max-w-md rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" onClick={(e) => e.stopPropagation()} aria-label="New lesson" data-testid="new-dialog">
        <p className="text-base font-bold text-[var(--color-ink)]">Blank lesson · {prettyDate(plannedDate)}</p>
        <div className="mt-4 flex flex-col gap-3">
          <div><label className={lab} htmlFor="nl-title">Lesson title</label><input id="nl-title" className={inp} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. SN1 or SN2? Predicting the mechanism" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1"><label className={lab} htmlFor="nl-class">Class</label><input id="nl-class" className={inp} value={classGroup} onChange={(e) => setClassGroup(e.target.value)} /></div>
            <div className="col-span-1"><label className={lab} htmlFor="nl-date">Date</label><input id="nl-date" type="date" className={inp} value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} /></div>
            <div className="col-span-1"><label className={lab} htmlFor="nl-dur">Minutes</label><input id="nl-dur" type="number" min={5} step={5} className={inp} value={duration} onChange={(e) => setDuration(e.target.value)} /></div>
          </div>
        </div>
        {err && <p className="mt-3 text-sm text-[var(--color-coral)]">{err}</p>}
        <div className="mt-4 flex gap-3"><Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Plan this lesson"}</Button><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button></div>
      </form>
    </div>
  );
}
