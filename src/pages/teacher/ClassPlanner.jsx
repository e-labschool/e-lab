import "../../styles/teacher-workspace.css";
import LoadingState from "../../components/ui/LoadingState.jsx";
import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, ChevronDown, Loader2, Play, CalendarDays, PencilLine, CalendarPlus } from "lucide-react";
import { listClassPlans, createClassPlan } from "../../lib/classPlannerService.js";
import { todayIso, prettyDate } from "../../lib/planner/lessonModel.js";
import { groupUpcoming, planCodes, codeLabel } from "../../lib/planner/lessonLibrary.js";
import MyLessons from "../../components/planner/MyLessons.jsx";
import LessonLine, { plainBtn } from "../../components/planner/LessonLine.jsx";
import CalendarPanel from "../../components/planner/CalendarPanel.jsx";
import { ByClass, ClassesDialog } from "../../components/planner/ClassViews.jsx";
import { listTeacherClasses } from "../../lib/teacherClassService.js";
import { listLessonFolders } from "../../lib/lessonFolderService.js";
import Container from "../../components/ui/Container.jsx";
import Button from "../../components/ui/Button.jsx";

// Class Planner home. Two big doors: "Plan a lesson" (build one) and "Ready to teach" (open a planned one in class).
// The list below is the planned lessons: Coming up / By class / Folders. The calendar is a button, not the default.
const VIEWS = [["upcoming", "Coming up"], ["classes", "By class"], ["lessons", "Folders"]];
export default function ClassPlanner() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams(); const raw = params.get("view"); const view = raw === "lessons" || raw === "classes" ? raw : "upcoming";
  const [classes, setClasses] = useState([]); const [classesOpen, setClassesOpen] = useState(false); const [calOpen, setCalOpen] = useState(false); const [flash, setFlash] = useState("");
  const [plans, setPlans] = useState([]); const [folders, setFolders] = useState([]); const [loading, setLoading] = useState(true); const [menu, setMenu] = useState(false); const [newOn, setNewOn] = useState(null);
  const listRef = useRef(null);
  const newMenuRef = useRef(null);
  useEffect(() => {
    if (!menu) return;
    const outside=e=>{if(!newMenuRef.current?.contains(e.target))setMenu(false);};
    const escape=e=>{if(e.key==="Escape"){setMenu(false);newMenuRef.current?.querySelector("button")?.focus();}};
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
  },[menu]);
  const [loadError,setLoadError]=useState(""); const [query,setQuery]=useState(""); const [retry,setRetry]=useState(0);
  const reload = async () => { const [p, f, c] = await Promise.all([listClassPlans(), listLessonFolders().catch(() => []), listTeacherClasses().catch(() => [])]); setPlans(p); setFolders(f); setClasses(c); };
  useEffect(() => { setLoading(true); setLoadError(""); reload().catch(()=>setLoadError("Could not load your planner. Please try again.")).finally(() => setLoading(false)); }, [retry]);
  const today = todayIso(); const groups = useMemo(() => groupUpcoming(plans, today), [plans, today]);
  const readyCount = plans.length - groups.earlier.length;
  const q=query.trim().toLowerCase();
  const filteredGroups=useMemo(()=>groupUpcoming(plans.filter(p=>!q||[p.title,p.class_group,p.planned_date,planCodes(p).map(c=>c+" "+codeLabel(c)).join(" ")].join(" ").toLowerCase().includes(q)),today),[plans,q,today]);
  const say = (m) => { setFlash(m); setTimeout(() => setFlash(""), 3500); };
  const go = (k) => setParams(k === "upcoming" ? {} : { view: k });
  const Group = ({ label, list, id, done }) => list.length === 0 ? null : (
    <section className="mt-6" data-testid={`group-${id}`}><h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">{label}{id === "today" && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-[#2647C4]" />}</h3>
      <ul className="mt-2 flex flex-col gap-2.5">{list.map((p) => <LessonLine key={p.id} plan={p} classes={classes} reload={reload} done={done} folders={folders} onFlash={say} />)}</ul></section>);

  return (
    <div className="tw-planner min-h-[80vh]" data-testid="planner-home">
    <Container className="py-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="elab-ui-page-title font-display text-[32px] font-bold tracking-tight text-[var(--color-ink)]">Class Planner</h1>
          <p className="mt-1.5 text-[15px] text-[var(--color-ink-soft)]">Plan your lessons ahead, then open them in class.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={()=>navigate("/teacher/class-planner/library"+(params.get("class")?"?class="+encodeURIComponent(params.get("class")+(params.get("section")?" · "+params.get("section"):"")):""))} data-testid="planner-schedule-session" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#2647C4] px-4 text-sm font-bold text-white"><CalendarPlus size={17}/> Schedule a session</button>
          <button type="button" className={`${plainBtn} ${calOpen ? "!border-[#2647C4] !bg-[#e3ecff] !text-[#1d4fd0] dark:!bg-[#1b2b4a] dark:!text-[#8db4ff]" : ""}`} onClick={() => setCalOpen((v) => !v)} aria-expanded={calOpen} data-testid="calendar-toggle"><CalendarDays size={16} /> Calendar <ChevronDown size={14} className={calOpen ? "rotate-180" : ""} /></button>
          <button type="button" className={plainBtn} onClick={() => setClassesOpen(true)} data-testid="my-classes">My classes</button>
        </div>
      </div>

      {!(view === "classes" && params.get("class")) && <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div ref={newMenuRef} className="relative">
          <button type="button" onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} data-testid="new-lesson" className="flex min-h-[96px] w-full items-center gap-4 rounded-2xl bg-[#2647C4] p-5 text-left text-white shadow-sm hover:bg-[#1f3ba5]">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20"><PencilLine size={26} /></span>
            <span><span className="block text-[22px] font-extrabold">Plan a lesson</span><span className="mt-0.5 block text-sm opacity-85">Pick topics, add slides, worksheets and labs. Save it to a day, class and folder.</span></span>
            <ChevronDown size={18} className="ml-auto shrink-0" />
          </button>
          {menu && (
            <div role="menu" className="elab-ui-menu absolute left-0 right-0 z-30 mt-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1 shadow-lg" data-testid="new-menu">
              {[["From Teaching Decks", "Schedule an existing session for a class and date", () => navigate("/teacher/class-planner/library"), "new-from-library"], ["By topic", "Tick topics such as “Theories of acids and bases”", () => navigate("/teacher/class-planner/new?by=topic"), "new-by-topic"],
                ["By syllabus", "Tick codes such as R3.1.1 and R3.1.2", () => navigate("/teacher/class-planner/new?by=syllabus"), "new-by-syllabus"],
                ["Blank lesson", "Start empty and add things yourself", () => setNewOn(today), "new-blank"]].map(([t, d, fn, id]) => (
                <button key={t} role="menuitem" type="button" data-testid={id} onClick={() => { setMenu(false); fn(); }} className="flex min-h-[56px] w-full flex-col justify-center rounded-lg px-3 text-left hover:bg-black/5"><span className="text-sm font-bold text-[var(--color-ink)]">{t}</span><span className="text-xs text-[var(--color-ink-faint)]">{d}</span></button>))}
            </div>)}
        </div>
        <button type="button" data-testid="ready-to-teach" onClick={() => { go("upcoming"); setQuery(""); setTimeout(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}
          className="flex min-h-[96px] items-center gap-4 rounded-2xl border border-[#bcd0fb] bg-[#eef3ff] p-5 text-left hover:border-[#2647C4] dark:border-[#28456b] dark:bg-[#0f1c2e]">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#2647C4] text-white"><Play size={24} /></span>
          <span><span className="flex items-center gap-2 text-[22px] font-extrabold text-[var(--color-ink)]">Ready to teach <span className="rounded-full bg-[#2647C4] px-2.5 py-0.5 text-xs font-bold text-white" data-testid="ready-count">{loading||loadError?"—":readyCount} lesson{readyCount === 1 ? "" : "s"}</span></span><span className="mt-0.5 block text-sm text-[var(--color-ink-soft)]">Your planned lessons, opened in classroom mode.</span></span>
        </button>
      </div>

      }

      {calOpen && !loading && !loadError && <CalendarPanel plans={plans} classes={classes} reload={reload} onPlan={setNewOn} onSchedule={date=>navigate("/teacher/class-planner/library?date="+encodeURIComponent(date))} />}

      <div ref={listRef} className="mt-7 flex flex-wrap items-center gap-2 scroll-mt-4">
        <div className="inline-flex overflow-hidden rounded-xl border border-[#cfdaec] dark:border-[#2a3750]" role="tablist" aria-label="Planner view">
          {VIEWS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={view === k} data-testid={`tab-${k}`} onClick={() => go(k)} className={`min-h-[44px] px-5 text-sm font-semibold ${view === k ? "bg-[#e3ecff] text-[#1d4fd0] dark:bg-[#1b2b4a] dark:text-[#8db4ff]" : "text-[var(--color-ink-soft)]"}`}>{l}</button>)}
        </div>
        {view==="upcoming"&&<input className="elab-ui-field tw-plan-search" type="search" aria-label="Search planned lessons" placeholder="Search lessons or classes" value={query} onChange={e=>setQuery(e.target.value)}/>}
        {flash && <span className="ml-2 text-sm font-semibold text-[#1d4fd0] dark:text-[#8db4ff]" role="status" data-testid="planner-flash">{flash}</span>}
      </div>

      {loading ? <LoadingState className="mt-12" label="Loading planner" /> : loadError?<div className="tw-session mt-5 p-5" role="alert">{loadError}<button className="tw-secondary ml-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>: <>
        {view === "upcoming" && (
          plans.length === 0 ? <p className="mt-6 rounded-2xl border-2 border-dashed border-[#b9c9e6] p-10 text-center text-sm text-[var(--color-ink-soft)]" data-testid="empty-upcoming">No lessons yet. Press “Plan a lesson” to make your first one.</p> : <div data-testid="upcoming">
            {Object.values(filteredGroups).every(xs=>xs.length===0)&&<p className="mt-5 text-sm text-[var(--color-ink-soft)]">No lessons match your search.</p>}<Group label="Today" id="today" list={filteredGroups.today} /><Group label="This week" id="week" list={filteredGroups.week} /><Group label="Later" id="later" list={filteredGroups.later} /><Group label="No date yet" id="undated" list={filteredGroups.undated} /><Group label="Earlier" id="earlier" list={filteredGroups.earlier} done />
          </div>)}
        {view === "lessons" && <MyLessons plans={plans} folders={folders} reload={reload} />}
        {view === "classes" && <ByClass plans={plans} classes={classes} reload={reload} onFlash={say} onManage={() => setClassesOpen(true)} folders={folders} />}
      </>}
      {classesOpen && <ClassesDialog classes={classes} onClose={() => setClassesOpen(false)} onChanged={reload} />}
      {newOn && <NewLessonDialog date={newOn} onClose={() => setNewOn(null)} onCreated={(p) => navigate(`/teacher/class-planner/${p.id}`)} />}
    </Container>
    </div>
  );
}

function NewLessonDialog({ date, onClose, onCreated }) {
  const [title, setTitle] = useState(""); const [classGroup, setClassGroup] = useState("DP1");
  const [plannedDate, setPlannedDate] = useState(date); const [duration, setDuration] = useState(40); const [busy, setBusy] = useState(false); const [err, setErr] = useState(null);
  async function create(e) {
    e.preventDefault(); setBusy(true); setErr(null);
    try { onCreated(await createClassPlan({ title: title.trim() || `${classGroup || "Class"} lesson`, classGroup, durationMinutes: Number(duration) || 40, plannedDate })); }
    catch (ex) { setErr(ex.message || "Could not create the lesson."); setBusy(false); }
  }
  const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"; const lab = "mb-1 block text-xs font-semibold text-[var(--color-ink-soft)]";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form onSubmit={create} className="elab-ui-panel w-full max-w-md rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" onClick={(e) => e.stopPropagation()} aria-label="New lesson" data-testid="new-dialog">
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
