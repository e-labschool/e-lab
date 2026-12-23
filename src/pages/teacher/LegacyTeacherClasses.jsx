import { useCallback, useEffect, useMemo, useState } from "react";
import Container from "../../components/ui/Container.jsx";
import { listTeacherClasses, saveTeacherClass } from "../../lib/teacherClassService.js";
import { assignmentProgress, classRoster, createAssignment, deleteAssignment, listAssignments, removeStudent, setJoinOpen } from "../../lib/classroomService.js";
import { studentOverview, completionSummary, dueLabel, linkFor } from "../../lib/classroomRules.js";
import { getLiveSimulations } from "../../data/simulationCatalogue.js";
import { getAllConcepts } from "../../data/concepts/index.js";

const FIELD = "mt-1 block w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-indigo)] focus:outline-none focus:ring-2 focus:ring-[var(--color-indigo)]/30";
const KINDS = [["simulation", "A simulation"], ["lesson", "A lesson topic"], ["practice", "Practice questions"], ["resource", "Resources"], ["link", "Another page"]];

export default function TeacherClasses() {
  const [classes, setClasses] = useState([]);
  const [sel, setSel] = useState(null);
  const [roster, setRoster] = useState([]);
  const [work, setWork] = useState([]);
  const [prog, setProg] = useState([]);
  const [msg, setMsg] = useState(null);
  const [newClass, setNewClass] = useState({ name: "", section: "" });
  const flash = (text, bad = false) => setMsg({ text, bad });

  const loadClasses = useCallback(async () => { try { const c = await listTeacherClasses(); setClasses(c); setSel((s) => s ?? c[0]?.id ?? null); } catch (e) { flash(e.message, true); } }, []);
  const loadClass = useCallback(async (id) => {
    if (!id) return;
    try { const [r, a] = await Promise.all([classRoster(id), listAssignments(id)]); setRoster(r); setWork(a); setProg(await assignmentProgress(a.map((x) => x.id))); } catch (e) { flash(e.message, true); }
  }, []);
  useEffect(() => { loadClasses(); }, [loadClasses]);
  useEffect(() => { loadClass(sel); }, [sel, loadClass]);

  const cls = classes.find((c) => c.id === sel) ?? null;
  const overview = useMemo(() => studentOverview(work, roster, prog), [work, roster, prog]);
  const summary = useMemo(() => completionSummary(work, roster, prog), [work, roster, prog]);

  async function addClass(e) { e.preventDefault(); try { const c = await saveTeacherClass(newClass); setNewClass({ name: "", section: "" }); await loadClasses(); setSel(c.id); } catch (err) { flash(err.message, true); } }
  async function copy(code) { try { await navigator.clipboard.writeText(code); flash("Code copied."); } catch { flash(`Your code is ${code}`); } }

  return (
    <Container className="py-10">
      <h1 className="font-display text-3xl font-bold text-[var(--color-ink)]">Classes</h1>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Give students your class code, set work, and see who has done it.</p>
      {msg && <p role={msg.bad ? "alert" : "status"} className={`mt-3 text-sm ${msg.bad ? "text-[var(--color-coral)]" : "text-[var(--color-teal)]"}`}>{msg.text}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {classes.map((c) => <button key={c.id} type="button" onClick={() => setSel(c.id)} aria-pressed={sel === c.id}
          className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${sel === c.id ? "border-[var(--color-indigo)] bg-[var(--color-action-indigo)] text-white" : "border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>{c.name}{c.section ? ` · ${c.section}` : ""}</button>)}
        <form onSubmit={addClass} className="flex items-center gap-2" aria-label="Add a class">
          <input value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} placeholder="New class, e.g. DP1" aria-label="Class name" className="w-40 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm" />
          <input value={newClass.section} onChange={(e) => setNewClass({ ...newClass, section: e.target.value })} placeholder="Section" aria-label="Section" className="w-24 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm" />
          <button type="submit" disabled={!newClass.name.trim()} className="rounded-md border border-[var(--color-indigo)] px-3 py-1.5 text-sm font-semibold text-[var(--color-indigo)] disabled:opacity-50">Add</button>
        </form>
      </div>

      {!cls ? <p className="mt-8 text-sm text-[var(--color-ink-soft)]">Add your first class to get a code for your students.</p> : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="grid content-start gap-4">
            <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Class code</p>
              <p className="mt-1 font-display text-4xl font-bold tracking-widest text-[var(--color-indigo)]" data-join-code>{cls.join_code ?? "—"}</p>
              {cls.join_code ? <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => copy(cls.join_code)} className="rounded-md border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-soft)]">Copy</button>
                <button type="button" onClick={async () => { await setJoinOpen(cls.id, !(cls.join_open ?? true)); await loadClasses(); }} className="rounded-md border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-soft)]">{(cls.join_open ?? true) ? "Close joining" : "Open joining"}</button>
              </div> : <p className="mt-2 text-xs text-[var(--color-ink-faint)]">Run the classroom SQL script to get class codes.</p>}
              <p className="mt-2 text-xs text-[var(--color-ink-faint)]">{(cls.join_open ?? true) ? "Students can join with this code." : "Joining is closed."}</p>
            </div>
            <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Students ({roster.length})</p>
              {roster.length === 0 ? <p className="mt-2 text-sm text-[var(--color-ink-soft)]">No students yet.</p> :
                <ul className="mt-2 flex flex-col divide-y divide-[var(--color-line)]">{roster.map((r) => <li key={r.student_id} className="flex items-center justify-between py-1.5 text-sm"><span className="text-[var(--color-ink)]">{r.full_name}{r.level ? <span className="ml-1.5 text-xs text-[var(--color-ink-faint)]">{r.level}</span> : null}</span>
                  <button type="button" onClick={async () => { if (window.confirm(`Remove ${r.full_name} from this class?`)) { await removeStudent(cls.id, r.student_id); loadClass(cls.id); } }} className="text-xs text-[var(--color-ink-faint)] hover:underline">Remove</button></li>)}</ul>}
            </div>
          </div>
          <div className="grid content-start gap-4">
            {work.length > 0 && roster.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" data-overview>
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Who needs a nudge</p>
                <table className="mt-3 w-full min-w-[480px] text-left text-sm">
                  <thead><tr className="text-xs text-[var(--color-ink-faint)]"><th className="py-1 pr-3 font-semibold">Student</th>{work.map((a) => <th key={a.id} className="max-w-[9rem] truncate px-2 py-1 font-semibold" title={a.title}>{a.title}</th>)}<th className="py-1 pl-3 text-right font-semibold">Done</th></tr></thead>
                  <tbody>{overview.map((r) => (
                    <tr key={r.student.student_id} className="border-t border-[var(--color-line)]">
                      <td className="py-1.5 pr-3 text-[var(--color-ink)]">{r.student.full_name}{r.overdue > 0 && <span className="ml-2 rounded-full bg-[var(--color-coral-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-coral)]">{r.overdue} overdue</span>}</td>
                      {r.cells.map((c) => <td key={c.assignmentId} className="px-2 py-1.5"><span aria-label={c.status} title={c.status} className={c.status === "done" ? "font-bold text-[var(--color-teal)]" : c.status === "overdue" ? "font-bold text-[var(--color-coral)]" : "text-[var(--color-ink-faint)]"}>{c.status === "done" ? "✓" : c.status === "overdue" ? "!" : "·"}</span></td>)}
                      <td className="py-1.5 pl-3 text-right tabular-nums text-[var(--color-ink-soft)]">{r.done}/{r.total}</td>
                    </tr>))}</tbody>
                </table>
                <p className="mt-2 text-xs text-[var(--color-ink-faint)]">✓ done · ! past its due date · · still open. Students most behind are listed first.</p>
              </div>
            )}
            <NewAssignment classId={cls.id} onDone={() => loadClass(cls.id)} onError={(t) => flash(t, true)} />
            {summary.map(({ assignment: a, done, total, notDone }) => (
              <div key={a.id} className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" data-assignment>
                <div className="flex flex-wrap items-start gap-3"><div className="min-w-0 flex-1"><p className="font-semibold text-[var(--color-ink)]">{a.title}</p><p className="text-xs text-[var(--color-ink-faint)]">{dueLabel(a.due_at).text}</p></div>
                  <p className="text-sm font-bold text-[var(--color-teal)]">{done} / {total} done</p>
                  <button type="button" onClick={async () => { if (window.confirm("Delete this assignment?")) { await deleteAssignment(a.id); loadClass(cls.id); } }} className="text-xs text-[var(--color-ink-faint)] hover:underline">Delete</button></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-line)]"><div className="h-full rounded-full bg-[var(--color-teal)]" style={{ width: total ? `${(done / total) * 100}%` : 0 }} /></div>
                {notDone.length > 0 && total > 0 && <p className="mt-2 text-xs text-[var(--color-ink-soft)]">Not yet: {notDone.map((r) => r.full_name).join(", ")}</p>}
              </div>))}
            {summary.length === 0 && <p className="text-sm text-[var(--color-ink-soft)]">No assignments yet. Set one above.</p>}
          </div>
        </div>)}
    </Container>
  );
}

function NewAssignment({ classId, onDone, onError }) {
  const sims = useMemo(() => getLiveSimulations(), []);
  const concepts = useMemo(() => getAllConcepts(), []);
  const [f, setF] = useState({ title: "", kind: "simulation", ref: "", notes: "", due: "" });
  const refOptions = f.kind === "simulation" ? sims.map((s) => [s.id, s.label]) : f.kind === "lesson" ? concepts.map((c) => [c.id, c.title]) : null;
  async function submit(e) {
    e.preventDefault();
    try {
      const ref = f.kind === "link" ? f.ref : refOptions ? (f.ref || refOptions[0][0]) : null;
      await createAssignment(classId, { title: f.title, kind: f.kind, link_path: linkFor(f.kind, ref), notes: f.notes, due_at: f.due ? new Date(`${f.due}T23:59:00`).toISOString() : null });
      setF({ title: "", kind: f.kind, ref: "", notes: "", due: "" }); onDone();
    } catch (err) { onError(err.message); }
  }
  return (
    <form onSubmit={submit} className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" aria-label="Set an assignment">
      <p className="font-display text-lg font-semibold text-[var(--color-ink)]">Set an assignment</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-[var(--color-ink-soft)] sm:col-span-2">Title<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Explore the buffer simulation" className={FIELD} /></label>
        <label className="text-xs font-medium text-[var(--color-ink-soft)]">What<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, ref: "" })} className={FIELD}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {refOptions ? <label className="text-xs font-medium text-[var(--color-ink-soft)]">Which<select value={f.ref || refOptions[0][0]} onChange={(e) => setF({ ...f, ref: e.target.value })} className={FIELD}>{refOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          : f.kind === "link" ? <label className="text-xs font-medium text-[var(--color-ink-soft)]">Page in e-Lab<input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} placeholder="/student/progress" className={FIELD} /></label> : <div />}
        <label className="text-xs font-medium text-[var(--color-ink-soft)]">Due date<input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} className={FIELD} /></label>
        <label className="text-xs font-medium text-[var(--color-ink-soft)]">Note to students<input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Optional" className={FIELD} /></label>
      </div>
      <button type="submit" disabled={!f.title.trim()} className="mt-4 rounded-md bg-[var(--color-action-indigo)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">Set assignment</button>
    </form>
  );
}
