import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Trash2, Pencil, ChevronLeft } from "lucide-react";
import LessonLine, { chipCls, blueBtn } from "./LessonLine.jsx";
import { saveTeacherClass, deleteTeacherClass } from "../../lib/teacherClassService.js";
import { classLabel, groupByClass, classTag, sectionStats } from "../../lib/classRules.js";
import { CURRICULA as LIBRARY_CURRICULA } from "../../lib/lesson-library/model.js";
import { classCurriculum, libraryCurriculum } from "../../lib/lesson-library/schedule.js";
import { prettyDate, todayIso } from "../../lib/planner/lessonModel.js";

const btn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink)]/50";
const btnP = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white";
const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";
export const CURRICULUM_OPTIONS = LIBRARY_CURRICULA.map(c=>[classCurriculum(c.id),c.id==="ib-dp"?"IB Diploma (DP)":c.label]);
export const LEVEL_OPTIONS_CL = [["AS", "AS Level"], ["A", "A Level"], ["AS & A", "AS and A Level"]];
export const curriculumName = (id) => CURRICULUM_OPTIONS.find(([k]) => k === classCurriculum(libraryCurriculum(id)))?.[1] ?? id;
export const levelName = (l) => LEVEL_OPTIONS_CL.find(([k]) => k === l)?.[1] ?? "";

/** By class. First you choose a class (a card per class, with a block per section); inside a class you see its lessons, narrowed by section. A lesson shared by two sections shows under both. */
export function ByClass({ plans, classes, reload, onFlash, onManage, folders = [] }) {
  const navigate = useNavigate(); const [params, setParams] = useSearchParams(); const pick = params.get("class"); const sec = params.get("section") ?? "";
  const today = todayIso(); const { classes: groups, unassigned } = groupByClass(plans, classes);
  const metaOf = (name) => classes.find((c) => String(c.name).trim() === name);
  const open = (name, section = "") => { const n = new URLSearchParams(params); n.set("view", "classes"); n.set("class", name); section ? n.set("section", section) : n.delete("section"); setParams(n); };
  const back = () => { const n = new URLSearchParams(params); n.delete("class"); n.delete("section"); setParams(n); };
  const group = groups.find((g) => g.name === pick);

  if (pick && group) {
    const meta = metaOf(group.name); const tag = classTag(meta); const secs = group.sections;
    const all = [...new Map(secs.flatMap((s) => s.lessons).map((l) => [l.id, l])).values()];
    const shown = sec ? (secs.find((s) => s.section === sec)?.lessons ?? []) : all;
    const upcoming = shown.filter((l) => !l.planned_date || l.planned_date >= today).sort((a, b) => (a.planned_date ?? "9") < (b.planned_date ?? "9") ? -1 : 1); const earlier = shown.filter((l) => l.planned_date && l.planned_date < today).sort((a, b) => (a.planned_date < b.planned_date ? 1 : -1));
    const named = secs.filter((s) => s.section);
    return (
      <div className="mt-5" data-testid="class-inside">
        <button type="button" onClick={back} className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-[#1d4fd0] dark:text-[#8db4ff]" data-testid="class-back"><ChevronLeft size={16} /> All classes</button>
        <div className="flex flex-wrap items-center gap-3">
          <div><span className="inline-block rounded-xl bg-[#2647C4] px-5 py-2 text-[30px] font-extrabold text-white" data-testid="class-heading">{group.name}</span>{tag && <span className={`${chipCls} ml-2 align-middle`}>{tag}</span>}<p className="mt-2 text-sm text-[var(--color-ink-soft)]">{meta ? curriculumName(meta.curriculum_id) : "Class"}</p></div>
          <span className="flex-1" />
          <button type="button" className={blueBtn} data-testid="plan-for-class" onClick={() => navigate(`/teacher/class-planner/new?by=topic&class=${encodeURIComponent(sec ? `${group.name} · ${sec}` : group.name)}`)}><Plus size={16} /> Plan a lesson for {sec ? `${group.name} · ${sec}` : group.name}</button>
        </div>
        {named.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Section" data-testid="section-pills">
            {[["", "All sections", all.length], ...named.map((s) => [s.section, `Section ${s.section}`, s.lessons.length])].map(([k, l, n]) => <button key={k || "all"} type="button" aria-pressed={sec === k} data-testid="section-pill" data-section={k} onClick={() => open(group.name, k)} className={`min-h-[44px] rounded-full border px-5 text-sm font-bold ${sec === k ? "border-[#2647C4] bg-[#2647C4] text-white" : "border-[#cfdaec] text-[var(--color-ink)] dark:border-[#2a3750]"}`}>{l}<span className="ml-1.5 opacity-70">{n}</span></button>)}
          </div>)}
        {shown.length === 0 && <p className="mt-6 rounded-2xl border-2 border-dashed border-[#b9c9e6] p-10 text-center text-sm text-[var(--color-ink-soft)]" data-testid="class-empty">No lessons here yet. Press “Plan a lesson for {sec ? `${group.name} · ${sec}` : group.name}”.</p>}
        {upcoming.length > 0 && <section className="mt-6" data-testid="class-upcoming"><h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">Coming up</h3><ul className="mt-2 flex flex-col gap-2.5">{upcoming.map((p) => <LessonLine key={p.id} plan={p} classes={classes} reload={reload} inClass={{ name: group.name }} folders={folders} onFlash={onFlash} />)}</ul></section>}
        {earlier.length > 0 && <section className="mt-6" data-testid="class-earlier"><h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">Earlier</h3><ul className="mt-2 flex flex-col gap-2.5">{earlier.map((p) => <LessonLine key={p.id} plan={p} classes={classes} reload={reload} inClass={{ name: group.name }} folders={folders} onFlash={onFlash} done />)}</ul></section>}
      </div>);
  }

  return (
    <div className="mt-5" data-testid="by-class">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">Choose a class</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => { const meta = metaOf(g.name); const tag = classTag(meta); const lessons = [...new Map(g.sections.flatMap((s) => s.lessons).map((l) => [l.id, l])).values()]; const st = sectionStats(lessons, today); const named = g.sections.filter((s) => s.section);
          return (
            <div key={g.name} className="relative overflow-hidden rounded-2xl border border-[#cfdaec] bg-white p-5 pl-7 shadow-sm hover:border-[#2647C4] dark:border-[#2a3750] dark:bg-[#0f1522]" data-testid="class-card" data-class={g.name}>
              <span className="absolute inset-y-0 left-0 w-[7px] bg-[#2647C4]" />
              <button type="button" onClick={() => open(g.name)} className="block w-full text-left" data-testid="class-open" aria-label={`Open ${g.name}`}>
                <span className="text-[30px] font-extrabold tracking-tight text-[var(--color-ink)]">{g.name}</span>{tag && <span className={`${chipCls} ml-2 align-middle`} data-testid="class-tag">{tag}</span>}
                <span className="mt-1 block text-sm text-[var(--color-ink-soft)]">{meta ? curriculumName(meta.curriculum_id) : "Class"}</span>
              </button>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {(named.length ? named : g.sections).map((s) => { const x = sectionStats(s.lessons, today);
                  return <button key={s.section || "all"} type="button" onClick={() => open(g.name, s.section)} data-testid="section-block" className="min-w-[130px] flex-1 rounded-xl border border-[#cfdaec] p-2.5 text-left hover:border-[#2647C4] dark:border-[#2a3750]">
                    <b className="text-[15px] text-[var(--color-ink)]">{s.section ? `Section ${s.section}` : "Whole class"}</b>
                    <span className="mt-0.5 block text-xs text-[var(--color-ink-faint)]">{x.lessons ? `${x.lessons} lesson${x.lessons === 1 ? "" : "s"} · ${x.taught} taught` : "No lessons yet"}</span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#e3ecff] dark:bg-[#1b2b4a]"><span className="block h-full bg-[#2647C4]" style={{ width: `${x.lessons ? Math.round((x.taught / x.lessons) * 100) : 0}%` }} /></span></button>; })}
              </div>
              <p className="mt-3.5 text-sm font-bold text-[#1d4fd0] dark:text-[#8db4ff]">{lessons.length === 0 ? "＋ Plan the first lesson" : st.next ? `Next: ${prettyDate(st.next).replace(/ \d{4}$/, "")}` : `${lessons.length} lesson${lessons.length === 1 ? "" : "s"}`}</p>
            </div>); })}
        <button type="button" onClick={onManage} data-testid="add-class-card" className="flex min-h-[150px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#b9c9e6] text-base font-bold text-[#1d4fd0] hover:border-[#2647C4] dark:border-[#2a3750] dark:text-[#8db4ff]"><Plus size={18} /> Add a class</button>
      </div>
      {unassigned.length > 0 && (
        <section className="mt-8" data-testid="no-class"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">Not in a class yet</p>
          <ul className="mt-2 flex flex-col gap-2.5">{unassigned.map((p) => <LessonLine key={p.id} plan={p} classes={classes} reload={reload} folders={folders} onFlash={onFlash} />)}</ul></section>)}
    </div>
  );
}

/** My classes: add, change and delete the classes and sections a teacher teaches, with the curriculum (and AS/A level) each follows. */
export function ClassesDialog({ classes, onClose, onChanged }) {
  const blank = { name: "", section: "", curriculum_id: "ib-dp", level: "" };
  const [form, setForm] = useState(blank); const [editing, setEditing] = useState(null); const [err, setErr] = useState(""); const [del, setDel] = useState(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v, ...(k === "curriculum_id" && v === "cambridge-as-a-level" && !f.level ? { level: "AS" } : {}), ...(k === "curriculum_id" && v !== "cambridge-as-a-level" ? { level: "" } : {}) }));
  async function save(e) { e.preventDefault(); setErr(""); try { await saveTeacherClass(form, editing); setForm(blank); setEditing(null); await onChanged(); } catch (ex) { setErr(ex.message); } }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-label="My classes" data-testid="classes-dialog" onClick={(e) => e.stopPropagation()} className="elab-ui-dialog max-h-[92vh] w-full max-w-lg overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
        <p className="text-base font-bold text-[var(--color-ink)]">My classes</p><p className="mt-1 text-xs text-[var(--color-ink-faint)]">Add each class and section you teach. When you save a lesson you tick the classes it is for.</p>
        <ul className="mt-3 flex flex-col gap-1.5" data-testid="class-list">
          {classes.map((c) => (
            <li key={c.id} className="flex items-center gap-2 rounded-lg border border-[var(--color-line)] p-2 pl-3" data-testid="class-item">
              <div className="min-w-0 flex-1"><p className="text-sm font-bold">{classLabel(c)}</p><p className="text-xs text-[var(--color-ink-faint)]">{curriculumName(c.curriculum_id)}{c.level ? ` · ${levelName(c.level)}` : ""}</p></div>
              {del === c.id ? <><button type="button" className="min-h-[44px] rounded-lg bg-red-700 px-3 text-sm font-semibold text-white" data-testid="class-delete-confirm" onClick={async () => { setErr(""); try { await deleteTeacherClass(c.id); setDel(null); await onChanged(); } catch (ex) { setErr(ex.message); } }}>Delete {classLabel(c)}</button><button type="button" className={btn} onClick={() => setDel(null)}>Keep</button></>
                : <><button type="button" aria-label={`Edit ${classLabel(c)}`} className={btn} onClick={() => { setEditing(c.id); setForm({ name: c.name, section: c.section ?? "", curriculum_id: classCurriculum(libraryCurriculum(c.curriculum_id)), level: c.level ?? "" }); }}><Pencil size={14} /></button><button type="button" aria-label={`Delete ${classLabel(c)}`} data-testid="class-delete" className={`${btn} text-[var(--color-coral)]`} onClick={() => setDel(c.id)}><Trash2 size={14} /></button></>}
            </li>))}
          {classes.length === 0 && <li className="text-sm text-[var(--color-ink-faint)]">No classes yet.</li>}
        </ul>
        <form onSubmit={save} className="mt-4 grid gap-2 rounded-lg bg-black/[0.03] p-3 sm:grid-cols-2">
          <p className="text-xs font-bold sm:col-span-2">{editing ? "Change class" : "Add a class"}</p>
          <input className={inp} placeholder="Class, e.g. DP1" aria-label="Class name" data-testid="class-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
          <input className={inp} placeholder="Section, e.g. A (optional)" aria-label="Section" data-testid="class-section-input" value={form.section} onChange={(e) => set("section", e.target.value)} />
          <select className={inp} aria-label="Curriculum" data-testid="class-curriculum" value={form.curriculum_id} onChange={(e) => set("curriculum_id", e.target.value)}>{CURRICULUM_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {form.curriculum_id === "cambridge-as-a-level" ? <select className={inp} aria-label="Level" data-testid="class-level" value={form.level} onChange={(e) => set("level", e.target.value)}>{LEVEL_OPTIONS_CL.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : <span />}
          {err && <p className="text-sm text-[var(--color-coral)] sm:col-span-2" role="alert" data-testid="class-error">{err}</p>}
          <div className="flex gap-2 sm:col-span-2"><button type="submit" className={btnP} data-testid="class-save"><Plus size={15} /> {editing ? "Save changes" : "Add class"}</button>{editing && <button type="button" className={btn} onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}<span className="flex-1" /><button type="button" className={btn} onClick={onClose}>Done</button></div>
        </form>
      </div>
    </div>
  );
}
