import { useState,useEffect,useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Play, MoreHorizontal } from "lucide-react";
import { updateClassPlan, duplicateClassPlan, deleteClassPlan, listLessonBlocks } from "../../lib/classPlannerService.js";
import { planClasses, joinClasses, classLabel } from "../../lib/classRules.js";
import { planCodes, codeLabel } from "../../lib/planner/lessonLibrary.js";
import { lessonText, MONTHS, DAYS, parseIso, weekday, todayIso } from "../../lib/planner/lessonModel.js";
import { copyText } from "../../lib/planner/clipboard.js";

// One look for every planner list: a blue date card, the class chip(s), the title on one line, then Teach / Edit / more.
export const chipCls = "inline-flex max-w-full break-words items-center rounded-md bg-[var(--color-indigo-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-indigo)]";
export const blueBtn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--color-action-indigo)] px-4 text-sm font-semibold text-white hover:brightness-110";
export const plainBtn = "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--color-control-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-indigo)]";
export const Chip = ({ children, ...p }) => <span className={chipCls} {...p}>{children}</span>;

export function DateCard({ date, today = todayIso(), muted = false }) {
  if (!date) return <div className="w-[74px] shrink-0 overflow-hidden rounded-xl bg-[#eaf0fc] text-center opacity-70 dark:bg-[#17233a]" data-testid="date-card" data-date=""><i className="block bg-[#8da4de] py-1 text-xs font-extrabold not-italic tracking-widest text-white">—</i><strong className="block pt-2 text-[20px] leading-tight text-[var(--color-ink)]">Set</strong><em className="block pb-2 text-[11px] not-italic text-[var(--color-ink-faint)]">a date</em></div>;
  const { m, d } = parseIso(date);
  return (
    <div className={`w-[74px] shrink-0 overflow-hidden rounded-xl bg-[#eaf0fc] text-center dark:bg-[#17233a] ${muted ? "opacity-80" : ""}`} data-testid="date-card" data-date={date}>
      <i className={`block py-1 text-xs font-extrabold not-italic tracking-widest text-white ${muted ? "bg-[#6b83c4]" : "bg-[#2647C4]"}`}>{MONTHS[m].slice(0, 3).toUpperCase()}</i>
      <strong className="block pt-1.5 text-[30px] font-extrabold leading-none text-[var(--color-ink)]">{d}</strong>
      <em className="block pb-2 pt-0.5 text-[11px] not-italic text-[var(--color-ink-faint)]">{date === today ? "Today" : DAYS[weekday(date)]}</em>
    </div>
  );
}

/** inClass: { name, section? } when the list is already inside one class, so only the section chips show. */
export default function LessonLine({ plan, classes = [], reload, inClass = null, done = false, folders = [], onFlash }) {
  const navigate = useNavigate(); const [menu, setMenu] = useState(false); const [dlg, setDlg] = useState(null); const [err, setErr] = useState("");
  const menuRef=useRef(null);
  useEffect(()=>{
    if(!menu)return;
    const outside=e=>{if(!menuRef.current?.contains(e.target))setMenu(false);};
    const escape=e=>{if(e.key==="Escape"){setMenu(false);menuRef.current?.querySelector("button")?.focus();}};
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
  },[menu]);
  const today = todayIso(); const isToday = plan.planned_date === today;
  const labels = planClasses(plan);
  const chips = inClass ? labels.filter((l) => l.split(" · ")[0] === inClass.name).map((l) => l.split(" · ").slice(1).join(" · ") || "Whole class") : labels;
  const codes = planCodes(plan);
  const guard = async (fn) => { try { setErr(""); await fn(); await reload?.(); } catch (e) { setErr(e.message || "Something went wrong."); } };
  const flash = (m) => onFlash?.(m);
  const items = [
    ["Share with another class", () => setDlg("share"), "menu-share"],
    ["Make a copy for another class", () => setDlg("copy"), "menu-copy"],
    ["Copy to ManageBac", async () => { const blocks = await listLessonBlocks(plan.id); flash((await copyText(lessonText(plan, blocks))) ? "Copied. Paste it into ManageBac." : "Could not copy."); }, "menu-managebac"],
    ...(inClass && labels.length > 1 ? [["Remove from this class", () => setDlg("remove"), "menu-remove"]] : []),
    ["Delete lesson", () => setDlg("delete"), "menu-delete"],
  ];
  return (
    <li className={`flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border p-3.5 shadow-sm ${isToday ? "border-[#8fb0f5] bg-[#eef3ff] dark:border-[#2f5be0] dark:bg-[#0e1a33]" : "border-[#d8e1ef] bg-white dark:border-[#1f2a3d] dark:bg-[#0f1522]"} ${done ? "opacity-80" : ""}`} data-testid="lesson-line" data-plan-id={plan.id}>
      <DateCard date={plan.planned_date} today={today} muted={done} />
      <div className="min-w-[min(100%,160px)] flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {chips.map((c) => <Chip key={c} data-testid="class-chip">{c}</Chip>)}
          <p className="w-full break-words text-base font-semibold text-[var(--color-ink)]" title={plan.title} data-testid="line-title">{plan.title}</p>
        </div>
        <p className="mt-1 truncate text-sm text-[#1d4fd0] dark:text-[#7ea6ff]" data-testid="line-topics">{codes.slice(0, 2).map(codeLabel).join(", ") || "No topic yet"}{codes.length > 2 ? ` +${codes.length - 2}` : ""}</p>
      </div>
      <button type="button" className={done ? plainBtn : blueBtn} onClick={() => navigate(`/teacher/class-planner/${plan.id}/present`)} data-testid="line-teach"><Play size={15} /> {done ? "Teach again" : "Teach"}</button>
      {!done && <button type="button" className={plainBtn} onClick={() => navigate(`/teacher/class-planner/${plan.id}`)} data-testid="line-edit">Edit</button>}
      <div ref={menuRef} className="relative">
        <button type="button" className={plainBtn} aria-label={`More for ${plan.title}`} aria-expanded={menu} onClick={() => setMenu((v) => !v)} data-testid="line-more"><MoreHorizontal size={17} /></button>
        {menu && (
          <div role="menu" className="elab-ui-menu absolute right-0 z-30 mt-1 w-64 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1 shadow-lg">
            {items.map(([l, fn, id]) => <button key={id} role="menuitem" type="button" data-testid={id} onClick={() => { setMenu(false); fn(); }} className={`flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-sm hover:bg-black/5 ${id === "menu-delete" ? "text-red-600" : "text-[var(--color-ink)]"}`}>{l}</button>)}
          </div>)}
      </div>
      {err && <p className="w-full text-sm text-[var(--color-coral)]" role="alert">{err}</p>}
      {dlg && <LineDialog kind={dlg} plan={plan} labels={labels} classes={classes} inClass={inClass} folders={folders} onClose={() => setDlg(null)}
        onGo={(act) => guard(async () => {
          if (act.type === "share") { await updateClassPlan(plan.id, { class_group: joinClasses(act.labels) }); flash("Shared"); }
          else if (act.type === "copy") { await duplicateClassPlan(plan.id, { title: plan.title, classGroup: act.cls, plannedDate: act.date || null, folderId: plan.folder_id }); flash(`Copied for ${act.cls}`); }
          else if (act.type === "remove") { await updateClassPlan(plan.id, { class_group: joinClasses(act.labels) }); flash("Removed from this class"); }
          else if (act.type === "delete") { await deleteClassPlan(plan.id); flash("Lesson deleted"); }
          setDlg(null);
        })} />}
    </li>
  );
}

function LineDialog({ kind, plan, labels, classes, inClass, onClose, onGo }) {
  const all = classes.map(classLabel); const known = [...new Set([...all, ...labels])];
  const [picked, setPicked] = useState(labels); const [cls, setCls] = useState(""); const [date, setDate] = useState("");
  const [rm, setRm] = useState(() => labels.filter((l) => inClass && l.split(" · ")[0] === inClass.name));
  const title = { share: "Share with another class", copy: "Make a copy for another class", remove: "Remove from this class", delete: "Delete this lesson?" }[kind];
  const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";
  const toggle = (set, l) => set((s) => (s.includes(l) ? s.filter((x) => x !== l) : [...s, l]));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form role="dialog" aria-label={title} data-testid="line-dialog" onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
        e.preventDefault();
        if (kind === "share") onGo({ type: "share", labels: picked }); else if (kind === "copy") onGo({ type: "copy", cls: cls.trim(), date });
        else if (kind === "remove") onGo({ type: "remove", labels: labels.filter((l) => !rm.includes(l)) }); else onGo({ type: "delete" });
      }} className="elab-ui-dialog w-full max-w-md rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
        <p className="text-base font-bold text-[var(--color-ink)]">{title}</p>
        <p className="mt-1 truncate text-sm text-[var(--color-ink-faint)]">{plan.title}</p>
        {kind === "share" && <><p className="mt-3 text-sm text-[var(--color-ink-soft)]">One lesson, shown in every class you tick. Edit it once and it changes everywhere.</p>
          <div className="mt-3 flex flex-wrap gap-2" data-testid="share-chips">{known.length === 0 && <span className="text-sm text-[var(--color-ink-faint)]">Add classes first with “My classes”.</span>}
            {known.map((l) => <button key={l} type="button" role="checkbox" aria-checked={picked.includes(l)} data-testid="share-class" onClick={() => toggle(setPicked, l)} className={`min-h-[44px] rounded-lg border px-3 text-sm font-semibold ${picked.includes(l) ? "border-[#2647C4] bg-[#e3ecff] text-[#1d4fd0] dark:bg-[#1b2b4a] dark:text-[#8db4ff]" : "border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>{l}</button>)}</div></>}
        {kind === "copy" && <><p className="mt-3 text-sm text-[var(--color-ink-soft)]">An independent copy: changing it never changes the original.</p>
          <div className="mt-3 grid grid-cols-2 gap-3"><div><input className={inp} list="copy-classes" value={cls} onChange={(e) => setCls(e.target.value)} placeholder="Class, e.g. DP2" aria-label="Class" data-testid="copy-class" required /><datalist id="copy-classes">{known.map((l) => <option key={l} value={l} />)}</datalist></div><input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" /></div></>}
        {kind === "remove" && <><p className="mt-3 text-sm text-[var(--color-ink-soft)]">The lesson stays in {labels.filter((l) => !rm.includes(l)).join(", ") || "no class"}. It is not deleted.</p>
          <div className="mt-3 flex flex-wrap gap-2">{labels.filter((l) => inClass && l.split(" · ")[0] === inClass.name).map((l) => <button key={l} type="button" role="checkbox" aria-checked={rm.includes(l)} data-testid="remove-class" onClick={() => toggle(setRm, l)} className={`min-h-[44px] rounded-lg border px-3 text-sm font-semibold ${rm.includes(l) ? "border-red-500 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300" : "border-[var(--color-line)]"}`}>{l}</button>)}</div></>}
        {kind === "delete" && <p className="mt-3 text-sm text-[var(--color-ink-soft)]" data-testid="delete-note">{labels.length > 1 ? `This lesson is in ${labels.length} classes (${labels.join(", ")}). Deleting removes it from all of them for good. ` : "This removes the lesson and everything planned in it for good. "}This cannot be undone.{labels.length > 1 && inClass ? " To take it out of just this class, use “Remove from this class”." : ""}</p>}
        <div className="mt-4 flex gap-2">
          <button type="submit" data-testid="line-dialog-go" className={kind === "delete" ? "min-h-[44px] rounded-xl bg-red-700 px-4 text-sm font-bold text-white" : blueBtn}>{{ share: "Save", copy: "Make copy", remove: "Remove", delete: "Delete lesson" }[kind]}</button>
          <button type="button" className={plainBtn} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
