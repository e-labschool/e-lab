import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Play, Plus, Trash2, Pencil } from "lucide-react";
import { saveTeacherClass, deleteTeacherClass } from "../../lib/teacherClassService.js";
import { classLabel, groupByClass } from "../../lib/classRules.js";
import { prettyDate } from "../../lib/planner/lessonModel.js";
import { planCodes, codeLabel } from "../../lib/planner/lessonLibrary.js";

const btn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink)]/50";
const btnP = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white";
const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";
export const CURRICULUM_OPTIONS = [["ib-dp", "IB Diploma (DP)"], ["cambridge-as-a-level", "Cambridge AS & A Level"]];
export const LEVEL_OPTIONS_CL = [["AS", "AS Level"], ["A", "A Level"], ["AS & A", "AS and A Level"]];
export const curriculumName = (id) => CURRICULUM_OPTIONS.find(([k]) => k === id)?.[1] ?? id;
export const levelName = (l) => LEVEL_OPTIONS_CL.find(([k]) => k === l)?.[1] ?? "";

/** By class: DP1 > sections (A, C) > lessons. A lesson taught to two sections shows under both. */
export function ByClass({ plans, classes }) {
  const navigate = useNavigate(); const { classes: groups, unassigned } = groupByClass(plans, classes);
  const row = (p) => (
    <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2 pl-3" data-testid="class-lesson">
      <div className="min-w-[180px] flex-1"><p className="text-sm font-semibold text-[var(--color-ink)]">{p.title}</p><p className="text-xs text-[var(--color-ink-faint)]">{p.planned_date ? prettyDate(p.planned_date) : "No date yet"} · <span className="text-[#0c447c]">{planCodes(p).slice(0, 2).map(codeLabel).join(", ")}</span></p></div>
      <button type="button" className={btnP} onClick={() => navigate(`/teacher/class-planner/${p.id}/ready`)}><Play size={15} /> Present</button>
      <button type="button" className={btn} onClick={() => navigate(`/teacher/class-planner/${p.id}`)}>Open</button>
    </li>);
  return (
    <div className="mt-4 flex flex-col gap-4" data-testid="by-class">
      {groups.length === 0 && unassigned.length === 0 && <p className="rounded-xl border border-dashed border-[var(--color-line)] p-8 text-center text-sm text-[var(--color-ink-faint)]">No classes yet. Press “My classes” to add DP1, DP2 and their sections, then choose them when you save a lesson.</p>}
      {groups.map((g) => (
        <section key={g.name} className="rounded-xl border border-[var(--color-line)] p-3" data-testid="class-group">
          <h3 className="font-display text-lg font-bold text-[var(--color-ink)]">{g.name}</h3>
          {g.sections.map((s) => (
            <div key={s.section} className="mt-2" data-testid="class-section">
              {(g.sections.length > 1 || s.section) && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">{s.section ? `Section ${s.section}` : "Whole class"} · {s.lessons.length} lesson{s.lessons.length === 1 ? "" : "s"}</p>}
              {s.lessons.length ? <ul className="flex flex-col gap-1.5">{s.lessons.map(row)}</ul> : <p className="text-sm text-[var(--color-ink-faint)]">No lessons yet.</p>}
            </div>))}
        </section>))}
      {unassigned.length > 0 && <section className="rounded-xl border border-dashed border-[var(--color-line)] p-3"><h3 className="text-sm font-bold text-[var(--color-ink-soft)]">No class chosen</h3><ul className="mt-2 flex flex-col gap-1.5">{unassigned.map(row)}</ul></section>}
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
      <div role="dialog" aria-label="My classes" data-testid="classes-dialog" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
        <p className="text-base font-bold text-[var(--color-ink)]">My classes</p><p className="mt-1 text-xs text-[var(--color-ink-faint)]">Add each class and section you teach. When you save a lesson you tick the classes it is for.</p>
        <ul className="mt-3 flex flex-col gap-1.5" data-testid="class-list">
          {classes.map((c) => (
            <li key={c.id} className="flex items-center gap-2 rounded-lg border border-[var(--color-line)] p-2 pl-3" data-testid="class-item">
              <div className="min-w-0 flex-1"><p className="text-sm font-bold">{classLabel(c)}</p><p className="text-xs text-[var(--color-ink-faint)]">{curriculumName(c.curriculum_id)}{c.level ? ` · ${levelName(c.level)}` : ""}</p></div>
              {del === c.id ? <><button type="button" className="min-h-[44px] rounded-lg bg-red-700 px-3 text-sm font-semibold text-white" data-testid="class-delete-confirm" onClick={async () => { await deleteTeacherClass(c.id); setDel(null); await onChanged(); }}>Delete {classLabel(c)}</button><button type="button" className={btn} onClick={() => setDel(null)}>Keep</button></>
                : <><button type="button" aria-label={`Edit ${classLabel(c)}`} className={btn} onClick={() => { setEditing(c.id); setForm({ name: c.name, section: c.section ?? "", curriculum_id: c.curriculum_id, level: c.level ?? "" }); }}><Pencil size={14} /></button><button type="button" aria-label={`Delete ${classLabel(c)}`} data-testid="class-delete" className={`${btn} text-red-700`} onClick={() => setDel(c.id)}><Trash2 size={14} /></button></>}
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
