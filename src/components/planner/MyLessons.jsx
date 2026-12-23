import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Folder, FolderPlus, CalendarPlus, MoreHorizontal, Play, Trash2, Pencil } from "lucide-react";
import { createLessonFolder, createMonthFolders, deleteLessonFolder, renameLessonFolder, folderPath, MAX_FOLDERS } from "../../lib/lessonFolderService.js";
import { updateClassPlan, duplicateClassPlan, deleteClassPlan, listLessonBlocks } from "../../lib/classPlannerService.js";
import { lessonsIn, todaysLessons, planCodes, codeLabel } from "../../lib/planner/lessonLibrary.js";
import { lessonText, prettyDate, parseIso, todayIso } from "../../lib/planner/lessonModel.js";
import { copyText } from "../../lib/planner/clipboard.js";

const btn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink)]/50";
const btnP = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white";

/** "My lessons": the teacher's own folders on the left, the lessons in the chosen folder on the right. */
export default function MyLessons({ plans, folders, reload }) {
  const navigate = useNavigate(); const [sel, setSel] = useState("all"); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const [ticked, setTicked] = useState({}); const [asking, setAsking] = useState(null); const [menu, setMenu] = useState(null); const [dialog, setDialog] = useState(null);
  const say = (m) => { setMsg(m); setErr(""); setTimeout(() => setMsg(""), 3500); };
  const guard = async (fn) => { try { setErr(""); await fn(); await reload(); } catch (e) { setErr(e.message || "Something went wrong."); } };
  const today = todaysLessons(plans); const shown = useMemo(() => lessonsIn(plans, sel, folders), [plans, sel, folders]);
  const top = folders.filter((f) => !f.parent_id); const kids = (id) => folders.filter((f) => f.parent_id === id);
  const cur = folders.find((f) => f.id === sel); const tickedIds = Object.keys(ticked).filter((k) => ticked[k] && plans.some((p) => p.id === k));
  const count = (id) => lessonsIn(plans, id, folders).length;
  const Item = ({ f, depth }) => (
    <li>
      <button type="button" onClick={() => setSel(f.id)} aria-current={sel === f.id} data-testid="folder-item" style={{ paddingLeft: 8 + depth * 18 }} className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg pr-2 text-left text-sm ${sel === f.id ? "bg-[#eaf1ff] font-bold text-[#1d5fd0]" : "text-[var(--color-ink)] hover:bg-black/5"}`}>
        <Folder size={15} /><span className="truncate">{f.name}</span><span className="ml-auto text-xs text-[var(--color-ink-faint)]">{count(f.id)}</span>
      </button>
      {kids(f.id).length > 0 && <ul>{kids(f.id).map((k) => <Item key={k.id} f={k} depth={depth + 1} />)}</ul>}
    </li>
  );
  async function copyMb(p) { const blocks = await listLessonBlocks(p.id); say((await copyText(lessonText(p, blocks))) ? "Copied. Paste it into ManageBac." : "Could not copy."); }

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-[250px_minmax(0,1fr)]" data-testid="my-lessons">
      <aside className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2" aria-label="Folders">
        <ul>
          <li><button type="button" onClick={() => setSel("all")} aria-current={sel === "all"} data-testid="folder-all" className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${sel === "all" ? "bg-[#eaf1ff] font-bold text-[#1d5fd0]" : "hover:bg-black/5"}`}>All lessons<span className="ml-auto text-xs text-[var(--color-ink-faint)]">{plans.length}</span></button></li>
          <li><button type="button" onClick={() => setSel(null)} aria-current={sel === null} data-testid="folder-none" className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${sel === null ? "bg-[#eaf1ff] font-bold text-[#1d5fd0]" : "hover:bg-black/5"}`}>Not in a folder<span className="ml-auto text-xs text-[var(--color-ink-faint)]">{lessonsIn(plans, null, folders).length}</span></button></li>
          {top.map((f) => <Item key={f.id} f={f} depth={0} />)}
        </ul>
        <div className="mt-2 flex flex-col gap-1 border-t border-[var(--color-line)] pt-2">
          <button type="button" className={btn} onClick={() => setAsking({ kind: "folder", parent: cur && !cur.parent_id ? cur.id : null })} data-testid="new-folder"><FolderPlus size={15} /> New folder</button>
          <button type="button" className={btn} onClick={() => setAsking({ kind: "month" })} data-testid="new-month"><CalendarPlus size={15} /> New month</button>
          <p className="px-1 text-xs text-[var(--color-ink-faint)]">{folders.length} of {MAX_FOLDERS} folders used</p>
        </div>
      </aside>

      <section className="min-w-0">
        {today.length > 0 && (
          <div className="mb-3 rounded-xl border border-[#9fd8bf] bg-[#eaf6f1] p-3" data-testid="today-bar">
            <p className="text-xs font-bold uppercase tracking-wide text-[#085041]">Today · {prettyDate(todayIso())}</p>
            <div className="mt-1 flex flex-wrap gap-2">{today.map((p) => <button key={p.id} type="button" onClick={() => navigate(`/teacher/class-planner/${p.id}/ready`)} className={btnP} data-testid="today-present"><Play size={15} /> {[p.class_group, p.title].filter(Boolean).join(" · ")}</button>)}</div>
          </div>)}
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xl font-bold text-[var(--color-ink)]" data-testid="folder-title">{sel === "all" ? "All lessons" : sel === null ? "Not in a folder" : folderPath(folders, sel)}</h3>
          {(cur || sel === null) && <button type="button" className={btnP} data-testid="new-here" onClick={() => navigate(`/teacher/class-planner/new?by=topic${cur ? `&folder=${cur.id}` : ""}`)}><Plus size={15} /> New lesson here</button>}
          {cur && <><button type="button" className={btn} onClick={() => setAsking({ kind: "rename", id: cur.id, name: cur.name })} aria-label="Rename folder"><Pencil size={14} /></button><button type="button" className={btn} onClick={() => setAsking({ kind: "delete", id: cur.id, name: cur.name })} aria-label="Delete folder" data-testid="delete-folder"><Trash2 size={14} /></button></>}
          {msg && <span className="ml-2 text-sm font-semibold text-[#085041]" role="status" data-testid="ml-flash">{msg}</span>}
        </div>
        {err && <p className="mb-2 text-sm text-[var(--color-coral)]" role="alert" data-testid="ml-error">{err}</p>}
        {tickedIds.length > 0 && <div className="mb-2 flex items-center gap-2 rounded-xl bg-[#14335f] p-2 pl-4 text-white" data-testid="ml-bulk"><span className="text-sm font-semibold">{tickedIds.length} selected</span><button type="button" className="ml-auto min-h-[44px] px-3 text-sm underline" onClick={() => setTicked({})}>Clear</button><button type="button" className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-bold" data-testid="ml-bulk-delete" onClick={() => setAsking({ kind: "deleteLessons", ids: tickedIds, name: `${tickedIds.length} lessons` })}>Delete</button></div>}
        {shown.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--color-line)] p-8 text-center text-sm text-[var(--color-ink-faint)]">No lessons here yet. Use “New lesson”, then Save it into this folder.</p> : (
          <ul className="flex flex-col gap-2">
            {shown.map((p) => (
              <li key={p.id} className="elab-ui-panel flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3" data-testid="lesson-row">
                <button type="button" role="checkbox" aria-checked={!!ticked[p.id]} aria-label={`Select ${p.title}`} data-testid="lesson-tick" onClick={() => setTicked((t) => ({ ...t, [p.id]: !t[p.id] }))} className="flex h-11 w-9 items-center justify-center"><span className={`flex h-5 w-5 items-center justify-center rounded border text-xs font-bold ${ticked[p.id] ? "border-[#1d5fd0] bg-[#1d5fd0] text-white" : "border-[var(--color-line)]"}`}>{ticked[p.id] ? "✓" : ""}</span></button>
                <div className="min-w-[200px] flex-1">
                  <p className="text-sm font-bold text-[var(--color-ink)]">{p.title}</p>
                  <p className="text-xs text-[var(--color-ink-faint)]">{[p.class_group, p.planned_date ? prettyDate(p.planned_date) : "No date yet", p.folder_id ? folderPath(folders, p.folder_id) : null].filter(Boolean).join(" · ")}</p>
                  <p className="mt-0.5 truncate text-xs text-[#0c447c]">{planCodes(p).slice(0, 3).map(codeLabel).join("  ·  ")}{planCodes(p).length > 3 ? ` +${planCodes(p).length - 3}` : ""}</p>
                </div>
                <button type="button" className={btnP} onClick={() => navigate(`/teacher/class-planner/${p.id}/ready`)} data-testid="lesson-present"><Play size={15} /> Present</button>
                <button type="button" className={btn} onClick={() => navigate(`/teacher/class-planner/${p.id}`)} data-testid="lesson-open">Open</button>
                <div className="relative">
                  <button type="button" className={btn} aria-label={`More for ${p.title}`} aria-expanded={menu === p.id} onClick={() => setMenu(menu === p.id ? null : p.id)} data-testid="lesson-more"><MoreHorizontal size={17} /></button>
                  {menu === p.id && (
                    <div role="menu" className="elab-ui-menu absolute right-0 z-20 mt-1 w-56 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1 shadow-lg">
                      {[["Duplicate", () => guard(async () => { await duplicateClassPlan(p.id, { title: `${p.title} (copy)`, plannedDate: null }); say("Duplicated"); })],
                        ["Copy to another class", () => setDialog({ kind: "copy", plan: p })], ["Move to a folder", () => setDialog({ kind: "move", plan: p })], ["Copy to ManageBac", () => copyMb(p)], ["Delete", () => setAsking({ kind: "deleteLessons", ids: [p.id], name: p.title })]].map(([l, fn]) => (
                        <button key={l} role="menuitem" type="button" onClick={() => { setMenu(null); fn(); }} className="flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-sm hover:bg-black/5">{l}</button>))}
                    </div>)}
                </div>
              </li>))}
          </ul>)}
      </section>

      {asking && <AskDialog ask={asking} onClose={() => setAsking(null)} onGo={(val) => guard(async () => {
        if (asking.kind === "folder") await createLessonFolder({ name: val, parentId: asking.parent });
        else if (asking.kind === "month") { const [y, m] = val.split("-").map(Number); await createMonthFolders(y, m - 1); }
        else if (asking.kind === "rename") await renameLessonFolder(asking.id, val);
        else if (asking.kind === "delete") { await deleteLessonFolder(asking.id); setSel("all"); }
        else if (asking.kind === "deleteLessons") { for (const id of asking.ids) await deleteClassPlan(id); setTicked({}); say(asking.ids.length === 1 ? "Lesson deleted" : `${asking.ids.length} lessons deleted`); }
        setAsking(null);
      })} />}
      {dialog && <PlanDialog dialog={dialog} folders={folders} onClose={() => setDialog(null)} onGo={(fields, extra) => guard(async () => {
        if (dialog.kind === "move") { await updateClassPlan(dialog.plan.id, { folder_id: fields.folder_id }); say("Moved"); }
        else { await duplicateClassPlan(dialog.plan.id, { title: dialog.plan.title, classGroup: extra.cls, plannedDate: extra.date, folderId: dialog.plan.folder_id }); say(`Copied to ${extra.cls}`); }
        setDialog(null);
      })} />}
    </div>
  );
}

function Shell({ label, children, onClose, testid }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}><div role="dialog" aria-label={label} data-testid={testid} onClick={(e) => e.stopPropagation()} className="elab-ui-dialog w-full max-w-sm rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">{children}</div></div>;
}
const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";
function AskDialog({ ask, onClose, onGo }) {
  const t = todayIso(); const { y, m } = parseIso(t);
  const [v, setV] = useState(ask.kind === "month" ? `${y}-${String(m + 1).padStart(2, "0")}` : ask.name ?? "");
  const text = { folder: "New folder", month: "New month", rename: "Rename folder", delete: `Delete “${ask.name}”?`, deleteLessons: `Delete ${ask.name}?` }[ask.kind];
  return (
    <Shell label={text} onClose={onClose} testid="folder-dialog">
      <form onSubmit={(e) => { e.preventDefault(); onGo(v); }}>
        <p className="text-base font-bold">{text}</p>
        {ask.kind === "deleteLessons" ? <p className="mt-2 text-sm text-[var(--color-ink-soft)]">This removes {ask.ids.length === 1 ? "the lesson" : "them"} and everything planned in {ask.ids.length === 1 ? "it" : "them"} for good. This cannot be undone.</p>
          : ask.kind === "delete" ? <p className="mt-2 text-sm text-[var(--color-ink-soft)]">Folders inside it are deleted too. The lessons stay, and move to “Not in a folder”.</p>
          : ask.kind === "month" ? <><label className="mt-3 block text-xs font-semibold" htmlFor="fd-month">Month</label><input id="fd-month" type="month" className={inp} value={v} onChange={(e) => setV(e.target.value)} required /><p className="mt-2 text-xs text-[var(--color-ink-faint)]">Makes the month folder with Week 1 to Week 4 inside it (5 folders).</p></>
          : <><label className="mt-3 block text-xs font-semibold" htmlFor="fd-name">Name</label><input id="fd-name" className={inp} autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="e.g. December, Unit R3, Revision" data-testid="folder-name" /></>}
        <div className="mt-4 flex gap-2"><button type="submit" className={ask.kind === "delete" || ask.kind === "deleteLessons" ? "min-h-[44px] rounded-lg bg-red-700 px-4 text-sm font-semibold text-white" : btnP} data-testid="folder-go">{ask.kind === "deleteLessons" ? "Delete for good" : ask.kind === "delete" ? "Delete folder" : ask.kind === "month" ? "Make month" : "Save"}</button><button type="button" className={btn} onClick={onClose}>Cancel</button></div>
      </form>
    </Shell>
  );
}
function PlanDialog({ dialog, folders, onClose, onGo }) {
  const [folder, setFolder] = useState(dialog.plan.folder_id ?? ""); const [cls, setCls] = useState(""); const [date, setDate] = useState("");
  const ordered = folders.map((f) => ({ ...f, path: folderPath(folders, f.id) })).sort((a, b) => a.path.localeCompare(b.path));
  return (
    <Shell label={dialog.kind === "move" ? "Move to a folder" : "Copy to another class"} onClose={onClose} testid="plan-dialog">
      <form onSubmit={(e) => { e.preventDefault(); onGo({ folder_id: folder || null }, { cls: cls.trim(), date }); }}>
        <p className="text-base font-bold">{dialog.kind === "move" ? `Move “${dialog.plan.title}”` : `Copy “${dialog.plan.title}”`}</p>
        {dialog.kind === "move" ? <select className={`${inp} mt-3`} value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Folder" data-testid="move-folder"><option value="">Not in a folder</option>{ordered.map((f) => <option key={f.id} value={f.id}>{f.path}</option>)}</select>
          : <div className="mt-3 grid grid-cols-2 gap-3"><input className={inp} value={cls} onChange={(e) => setCls(e.target.value)} placeholder="Class, e.g. DP2" aria-label="Class" required /><input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" required /></div>}
        <div className="mt-4 flex gap-2"><button type="submit" className={btnP} data-testid="plan-go">{dialog.kind === "move" ? "Move" : "Copy lesson"}</button><button type="button" className={btn} onClick={onClose}>Cancel</button></div>
      </form>
    </Shell>
  );
}
