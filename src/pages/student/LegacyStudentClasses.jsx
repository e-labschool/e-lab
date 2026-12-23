import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../../components/ui/Container.jsx";
import { joinClass, leaveClass, myAssignments, myClasses, setAssignmentDone } from "../../lib/classroomService.js";
import { dueLabel } from "../../lib/classroomRules.js";

const TONE = { late: "text-[var(--color-coral)]", soon: "text-[var(--color-amber)]", later: "text-[var(--color-ink-soft)]", none: "text-[var(--color-ink-faint)]" };

export default function StudentClasses() {
  const [classes, setClasses] = useState([]);
  const [work, setWork] = useState([]);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { const [c, a] = await Promise.all([myClasses(), myAssignments()]); setClasses(c); setWork(a); } catch (e) { setMsg({ bad: true, text: e.message }); } }, []);
  useEffect(() => { load(); }, [load]);

  async function join(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { const c = await joinClass(code); setMsg({ text: `You joined ${c.name}${c.section ? ` (${c.section})` : ""}.` }); setCode(""); await load(); }
    catch (err) { setMsg({ bad: true, text: err.message }); } finally { setBusy(false); }
  }
  async function toggle(a) { try { await setAssignmentDone(a.id, !a.done); setWork((w) => w.map((x) => (x.id === a.id ? { ...x, done: !a.done } : x))); } catch (err) { setMsg({ bad: true, text: err.message }); } }
  async function leave(c) { if (!window.confirm(`Leave ${c.name}? You can join again with the code.`)) return; try { await leaveClass(c.class_id); await load(); } catch (err) { setMsg({ bad: true, text: err.message }); } }

  const todo = work.filter((a) => !a.done), done = work.filter((a) => a.done);
  return (
    <Container className="py-10">
      <h1 className="font-display text-3xl font-bold text-[var(--color-ink)]">My classes</h1>
      <form onSubmit={join} className="mt-5 flex max-w-md flex-wrap items-end gap-2" aria-label="Join a class">
        <label className="flex-1 text-sm font-medium text-[var(--color-ink-soft)]">Class code from your teacher
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={7} placeholder="K7M2QX" autoComplete="off" spellCheck={false}
            className="mt-1 block w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-lg tracking-widest text-[var(--color-ink)] focus:border-[var(--color-indigo)] focus:outline-none focus:ring-2 focus:ring-[var(--color-indigo)]/30" /></label>
        <button type="submit" disabled={busy || code.trim() === ""} className="rounded-md bg-[var(--color-action-indigo)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Join class</button>
      </form>
      {msg && <p role={msg.bad ? "alert" : "status"} className={`mt-3 text-sm ${msg.bad ? "text-[var(--color-coral)]" : "text-[var(--color-teal)]"}`}>{msg.text}</p>}

      {classes.length > 0 && <div className="mt-6 flex flex-wrap gap-3">{classes.map((c) => (
        <div key={c.class_id} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-3 text-sm">
          <p className="font-semibold text-[var(--color-ink)]">{c.name}{c.section ? ` · ${c.section}` : ""}</p>
          <p className="text-[var(--color-ink-soft)]">{c.teacher_name}</p>
          <button type="button" onClick={() => leave(c)} className="mt-1 text-xs text-[var(--color-ink-faint)] hover:underline">Leave class</button>
        </div>))}</div>}

      <h2 className="mt-10 font-display text-xl font-semibold text-[var(--color-ink)]">To do</h2>
      {todo.length === 0 ? <p className="mt-2 text-sm text-[var(--color-ink-soft)]">{classes.length === 0 ? "Join a class to see the work your teacher sets." : "You are all caught up."}</p> :
        <ul className="mt-3 flex flex-col gap-3">{todo.map((a) => <Row key={a.id} a={a} onToggle={toggle} />)}</ul>}
      {done.length > 0 && <><h2 className="mt-8 font-display text-xl font-semibold text-[var(--color-ink)]">Done</h2><ul className="mt-3 flex flex-col gap-3">{done.map((a) => <Row key={a.id} a={a} onToggle={toggle} />)}</ul></>}
    </Container>
  );
}

function Row({ a, onToggle }) {
  const due = dueLabel(a.due_at);
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
      <input type="checkbox" checked={a.done} onChange={() => onToggle(a)} aria-label={`Mark ${a.title} as done`} className="h-5 w-5 accent-[var(--color-teal)]" />
      <div className="min-w-0 flex-1"><p className={`font-semibold ${a.done ? "text-[var(--color-ink-faint)] line-through" : "text-[var(--color-ink)]"}`}>{a.title}</p>
        {a.notes && <p className="text-sm text-[var(--color-ink-soft)]">{a.notes}</p>}
        {!a.done && <p className={`text-xs font-semibold ${TONE[due.tone]}`}>{due.text}</p>}</div>
      <Link to={a.link_path} className="rounded-md border border-[var(--color-indigo)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]">Open &rarr;</Link>
    </li>
  );
}
