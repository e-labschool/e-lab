import "../../styles/teacher-workspace.css";
import LoadingState from "../../components/ui/LoadingState.jsx";
import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Save, Pencil, ChevronLeft, ChevronUp, ChevronDown, Trash2, Play, Archive, Copy, CalendarDays, Minus, Plus, ExternalLink, Check } from "lucide-react";
import { getClassPlan, listClassPlans, listLessonBlocks, addLessonBlock, updateLessonBlock, deleteLessonBlock, reorderLessonBlocks, updateClassPlan, duplicateClassPlan, archiveClassPlan, deleteClassPlan } from "../../lib/classPlannerService.js";
import { usePlannerBank } from "../../lib/planner/usePlannerBank.js";
import { blockFromItem, withStarts, clock, totalMinutes, lessonText, weekText, weekDays, prettyDate } from "../../lib/planner/lessonModel.js";
import { copyText } from "../../lib/planner/clipboard.js";
import { planCodes, codeLabel } from "../../lib/planner/lessonLibrary.js";
import { folderPath, listLessonFolders } from "../../lib/lessonFolderService.js";
import CurriculumSwitch, { useCurriculumPref } from "../../components/planner/CurriculumSwitch.jsx";
import { syllabusIdOfCodes } from "../../lib/planner/syllabus.js";
import TopicPicker from "../../components/planner/TopicPicker.jsx";
import SaveLessonDialog from "../../components/planner/SaveLessonDialog.jsx";
import { previewRoute } from "../../lib/lesson-library/schedule.js";
import { viewResource } from "../../lib/resourceActions.js";
import ResourceBank, { DRAG_ITEM } from "../../components/planner/ResourceBank.jsx";
import PreviewModal from "../../components/planner/PreviewModal.jsx";
import { BLOCK_STYLE } from "../../components/planner/kinds.js";

const DRAG_BLOCK = "text/elab-lesson-block";
const btn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3.5 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink)]/50";
const btnP = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white disabled:opacity-40";

export default function ClassPlanWorkspace() {
  const { planId } = useParams(); const navigate = useNavigate();
  const [plan, setPlan] = useState(null); const [blocks, setBlocks] = useState([]); const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState("");const [retry,setRetry]=useState(0);
  const [savedAt, setSavedAt] = useState(null); const [folders, setFolders] = useState([]); const [preview, setPreview] = useState(null); const [dialog, setDialog] = useState(null); const [flash, setFlash] = useState(""); const [noteErr, setNoteErr] = useState("");
  const { items, loading: bankLoading } = usePlannerBank(); const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const blocksRef = useRef(blocks); blocksRef.current = blocks;
  useEffect(() => { listLessonFolders().then(setFolders).catch(() => {}); }, []);
  const codes = useMemo(() => planCodes(plan), [plan?.topic_codes, plan?.topic_code]); const [pref] = useCurriculumPref(); const curId = codes.length ? syllabusIdOfCodes(codes) : pref.id;

  useEffect(() => { let live=true;setLoading(true);setLoadError("");Promise.all([getClassPlan(planId), listLessonBlocks(planId)]).then(([p, b]) => {if(live){setPlan(p);blocksRef.current=b;setBlocks(b);}}).catch(()=>{if(live)setLoadError("Could not load this lesson plan.");}).finally(() => {if(live)setLoading(false);});return()=>{live=false;}; }, [planId,retry]);
  const flashTimer = useRef(null);
  const say = (m) => { setFlash(m); clearTimeout(flashTimer.current); flashTimer.current = setTimeout(() => setFlash(""), 3500); };
  const timeline = withStarts(blocks); const used = totalMinutes(blocks); const over = used - (plan?.duration_minutes ?? 0);

  async function saveField(fields) { setPlan((p) => ({ ...p, ...fields })); try { await updateClassPlan(planId, fields); setSavedAt(Date.now()); setNoteErr(""); } catch (e) { if ("notes" in fields) setNoteErr("Notes could not be saved: run class_planner_calendar_incremental.sql in Supabase."); else throw e; } }

  async function addItem(item, at = null) {
    if (item.open?.type === "bundle") { const list = item.open.members.map((id) => byId.get(id)).filter(Boolean); for (const it of list) await addItem(it); say(`Added the bundle: ${list.length} file${list.length === 1 ? "" : "s"}`); return; }
    const b = blockFromItem(item);
    const row = await addLessonBlock(planId, { position: blocksRef.current.length, blockType: b.blockType, title: b.title, content: b.content, durationMinutes: b.durationMinutes, sourceType: b.sourceType, sourceRef: b.sourceRef, ...(b.studentFacing === false ? { studentFacing: false } : {}) });
    const next = [...blocksRef.current]; next.splice(at == null ? next.length : at, 0, row);
    blocksRef.current=next;setBlocks(next); if (at != null) await reorderLessonBlocks(next.map((x) => x.id));
    setSavedAt(Date.now()); say(`Added: ${b.title}`);
  }
  async function addMany(list) { for (const it of list) await addItem(it); say(`Added ${list.length} item${list.length === 1 ? "" : "s"}`); }
  async function moveBlock(id, to) { const cur = [...blocksRef.current]; const from = cur.findIndex((b) => b.id === id); if (from < 0 || to < 0 || to >= cur.length) return; const [x] = cur.splice(from, 1); cur.splice(to, 0, x); blocksRef.current=cur;setBlocks(cur); await reorderLessonBlocks(cur.map((b) => b.id)); setSavedAt(Date.now()); }
  async function remove(id) { await deleteLessonBlock(id); setBlocks((p) => p.filter((b) => b.id !== id)); }
  async function setMinutes(id, minutes) { const v = Math.max(0, minutes); setBlocks((p) => p.map((b) => (b.id === id ? { ...b, duration_minutes: v } : b))); await updateLessonBlock(id, { duration_minutes: v }); }

  function onDropAt(e, index) {
    e.preventDefault(); e.stopPropagation();
    const bank = e.dataTransfer.getData(DRAG_ITEM); const blk = e.dataTransfer.getData(DRAG_BLOCK);
    if (bank && byId.get(bank)) addItem(byId.get(bank), index);
    else if (blk) { const from = blocksRef.current.findIndex((b) => b.id === blk); moveBlock(blk, index == null ? blocksRef.current.length - 1 : from < index ? index - 1 : index); }
  }
  const allow = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = e.dataTransfer.types.includes(DRAG_BLOCK) ? "move" : "copy"; }; // must match the drag source's effectAllowed or the browser cancels the drop

  async function copyLesson() { say((await copyText(lessonText(plan, blocks))) ? "Copied. Paste it into ManageBac." : "Could not copy: select the text and copy it."); }
  async function copyWeek() {
    const days = new Set(weekDays(plan.planned_date)); const all = (await listClassPlans()).filter((p) => days.has(p.planned_date)).sort((a, b) => (a.planned_date + a.title > b.planned_date + b.title ? 1 : -1));
    const entries = await Promise.all(all.map(async (p) => ({ plan: p, blocks: p.id === planId ? blocks : await listLessonBlocks(p.id) })));
    say((await copyText(weekText(entries))) ? `Copied ${entries.length} lesson${entries.length === 1 ? "" : "s"} from this week.` : "Could not copy.");
  }
  function openBlock(b) {
    const o = b.content?.open;
    if (o?.type === "deck") return <Link to={`/teacher/decks/${o.id}/present`} className={btnP}><Play size={15} /> Present</Link>;
    if (o?.type === "lesson-library") return <Link to={previewRoute(o.id,planId)} className={btn} data-testid="library-block-view"><ExternalLink size={15} /> View</Link>;
    if (o?.type === "sim") return <Link to={`/interactives/${o.id}`} className={btn}><ExternalLink size={15} /> Open</Link>;
    if (o?.type === "resource" && b.content?.resource) return <button type="button" className={btn} onClick={async () => { const r = await viewResource(b.content.resource); if (r && r.ok === false) say(r.message || "That file can't be previewed here."); }}><ExternalLink size={15} /> Open</button>;
    return null;
  }

  if (loading) return <LoadingState className="min-h-[50vh]" label="Loading lesson plan" />;
  if(loadError)return <div className="p-8 text-center"><p role="alert">{loadError}</p><button className="tw-secondary mt-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>;
  if (!plan) return <p className="p-10 text-sm text-[var(--color-ink-faint)]">Class plan not found.</p>;
  const field = "min-h-[44px] rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";

  return (
    <div className="tw-plan-workspace mx-auto max-w-[1400px] px-4 py-6 md:px-6">
      <button type="button" onClick={() => navigate("/teacher/class-planner")} className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"><ChevronLeft size={15} /> Class Planner</button>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(270px,340px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4" data-testid="lesson-head">
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label="Lesson title" value={plan.title} onChange={(e) => setPlan({ ...plan, title: e.target.value })} onBlur={(e) => saveField({ title: e.target.value.trim() || "Untitled lesson" })} className="min-h-[48px] min-w-[min(100%,200px)] flex-1 rounded-md bg-transparent px-2 font-display text-2xl font-bold text-[var(--color-ink)] outline-none focus:bg-[var(--color-paper)]" />
              <span className="text-sm text-[var(--color-ink-faint)]" role="status" data-testid="save-status">{savedAt ? (Date.now() - savedAt < 60000 ? "Saved just now" : `Saved at ${new Date(savedAt).toTimeString().slice(0, 5)}`) : plan.folder_id ? `In ${folderPath(folders, plan.folder_id)}` : "Changes save as you go"}</span>
              <button type="button" onClick={() => setDialog("save")} className={btn} data-testid="save-lesson"><Save size={15} /> Save…</button>
              <Link to={`/teacher/class-planner/${planId}/ready`} className={`${btnP} ${blocks.length === 0 ? "pointer-events-none opacity-40" : ""}`} data-testid="start-lesson"><Play size={15} /> Start lesson</Link>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[150px_1fr_100px]">
              <div><label className="mb-1 block text-xs font-semibold text-[var(--color-ink-soft)]" htmlFor="ws-date">Date</label><input id="ws-date" type="date" value={plan.planned_date ?? ""} onChange={(e) => saveField({ planned_date: e.target.value || null })} className={`${field} w-full`} /></div>
              <div><label className="mb-1 block text-xs font-semibold text-[var(--color-ink-soft)]" htmlFor="ws-class">Class</label><input id="ws-class" value={plan.class_group ?? ""} onChange={(e) => setPlan({ ...plan, class_group: e.target.value })} onBlur={(e) => saveField({ class_group: e.target.value.trim() || null })} className={`${field} w-full`} /></div>
              <div><label className="mb-1 block text-xs font-semibold text-[var(--color-ink-soft)]" htmlFor="ws-min">Minutes</label><input id="ws-min" type="number" min={5} step={5} value={plan.duration_minutes} onChange={(e) => setPlan({ ...plan, duration_minutes: Number(e.target.value) })} onBlur={(e) => saveField({ duration_minutes: Math.max(5, Number(e.target.value) || 60) })} className={`${field} w-full`} /></div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5" data-testid="topic-chips">
              <span className="text-xs font-semibold text-[var(--color-ink-soft)]">Topics</span>
              {codes.length === 0 && <span className="text-sm text-[var(--color-ink-faint)]">No topic yet</span>}
              {codes.map((c) => <span key={c} className="rounded-full bg-[#e0ecff] px-2.5 py-1 text-xs font-bold text-[#0c447c]">{codeLabel(c)}</span>)}
              <button type="button" onClick={() => setDialog("topics")} data-testid="edit-topics" className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold"><Pencil size={14} /> {codes.length ? "Change topics" : "Pick topics"}</button>
            </div>
          </section>

          <section onDragOver={allow} onDrop={(e) => onDropAt(e, null)} className="elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4" data-testid="timeline" aria-label="Lesson timeline">
            <p className={`text-sm font-bold ${over > 0 ? "text-[var(--color-coral)]" : "text-[var(--color-ink)]"}`} data-testid="planned">Planned: {used} / {plan.duration_minutes} min{over > 0 ? ` · ${over} min over` : ""}</p>
            {timeline.length === 0 ? (
              <div className="mt-3 rounded-xl border-2 border-dashed border-[var(--color-line)] p-8 text-center text-sm text-[var(--color-ink-faint)]" data-testid="drop-empty">Drag something here from the bank, or press the blue + beside it.</div>
            ) : (
              <ol className="mt-2 flex flex-col">
                {timeline.map((b, i) => (
                  <li key={b.id} draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG_BLOCK, b.id); e.dataTransfer.effectAllowed = "move"; }} onDragOver={allow} onDrop={(e) => onDropAt(e, i)} data-testid="lesson-block" className="grid grid-cols-[40px_14px_minmax(0,1fr)] sm:grid-cols-[54px_14px_minmax(0,1fr)] gap-2.5">
                    <span className="pt-4 text-right text-sm font-bold text-[var(--color-ink-soft)]">{clock(b.start)}</span>
                    <span className="relative"><span className="absolute left-[6px] top-0 bottom-0 w-0.5 bg-[var(--color-line)]" /><span className="absolute left-0 top-[18px] h-3.5 w-3.5 rounded-full" style={{ background: BLOCK_STYLE[b.block_type] ?? "#64748b" }} /></span>
                    <div className="my-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] p-2.5">
                      <div className="min-w-[min(100%,150px)] flex-1"><p className="text-sm font-bold text-[var(--color-ink)]">{b.title}</p><p className="text-xs text-[var(--color-ink-faint)]">{b.block_type}{b.student_facing===false?" · Teacher only":""}{b.content?.sub ? ` · ${b.content.sub}` : ""}</p></div>
                      <div className="flex items-center" aria-label={`Minutes for ${b.title}`}>
                        <button type="button" onClick={() => setMinutes(b.id, (b.duration_minutes || 0) - 5)} aria-label="5 minutes less" className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-line)]"><Minus size={15} /></button>
                        <span className="w-14 text-center text-sm font-bold" data-testid="block-min">{b.duration_minutes || 0} min</span>
                        <button type="button" onClick={() => setMinutes(b.id, (b.duration_minutes || 0) + 5)} aria-label="5 minutes more" className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-line)]"><Plus size={15} /></button>
                      </div>
                      {openBlock(b)}
                      <div className="flex">
                        <button type="button" onClick={() => moveBlock(b.id, i - 1)} disabled={i === 0} aria-label={`Move ${b.title} up`} className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--color-ink-soft)] hover:bg-black/5 disabled:opacity-25"><ChevronUp size={18} /></button>
                        <button type="button" onClick={() => moveBlock(b.id, i + 1)} disabled={i === timeline.length - 1} aria-label={`Move ${b.title} down`} className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--color-ink-soft)] hover:bg-black/5 disabled:opacity-25"><ChevronDown size={18} /></button>
                        <button type="button" onClick={() => remove(b.id)} aria-label={`Remove ${b.title}`} className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--color-ink-soft)] hover:bg-red-50 hover:text-red-700"><Trash2 size={17} /></button>
                      </div>
                    </div>
                  </li>))}
              </ol>)}
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
              <label htmlFor="ws-notes" className="text-sm font-bold text-[var(--color-ink)]">Teacher notes</label>
              <textarea id="ws-notes" rows={5} value={plan.notes ?? ""} onChange={(e) => setPlan({ ...plan, notes: e.target.value })} onBlur={(e) => saveField({ notes: e.target.value })} placeholder="Differentiation, homework, reminders…" className="elab-ui-field mt-2 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-2.5 text-sm" />
              {noteErr && <p className="mt-1 text-xs text-[var(--color-coral)]">{noteErr}</p>}
            </div>
            <div className="elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
              <p className="text-sm font-bold text-[var(--color-ink)]">Copy to ManageBac</p>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-2.5 text-xs leading-relaxed text-[var(--color-ink-soft)]" data-testid="mb-text">{lessonText(plan, blocks)}</pre>
              <div className="mt-2 flex flex-wrap gap-2"><button type="button" className={btnP} onClick={copyLesson} data-testid="copy-lesson"><Copy size={15} /> Copy this lesson</button>{plan.planned_date && <button type="button" className={btn} onClick={copyWeek}>Copy the week</button>}</div>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btn} onClick={() => setDialog("copy")} data-testid="open-copy"><Copy size={15} /> Copy to another class</button>
            <button type="button" className={btn} onClick={() => setDialog("move")}><CalendarDays size={15} /> Move to another date</button>
            <button type="button" className={btn} onClick={async () => { await archiveClassPlan(planId); navigate("/teacher/class-planner"); }}><Archive size={15} /> Archive</button>
            <button type="button" className={`${btn} text-[var(--color-coral)]`} data-testid="delete-lesson" onClick={() => setDialog("delete")}><Trash2 size={15} /> Delete</button>
            {flash && <span className="ml-2 inline-flex items-center gap-1 text-sm font-semibold text-[#085041]" role="status" data-testid="flash"><Check size={15} /> {flash}</span>}
          </div>
        </div>

        <ResourceBank items={items} loading={bankLoading} topicCode={codes.length === 1 ? codes[0] : null} selected={codes} curriculumId={curId} onAdd={(it) => addItem(it)} onAddMany={addMany} onPreview={setPreview} />
      </div>

      {preview && <PreviewModal item={preview} onClose={() => setPreview(null)} onAdd={(it) => addItem(it)} />}
      {dialog === "topics" && <TopicsDialog value={codes} startCurriculum={curId} onClose={() => setDialog(null)} onDone={async (next) => { await saveField({ topic_codes: next, topic_code: next[0] ?? null }); setDialog(null); }} />}
      {dialog === "save" && <SaveLessonDialog plan={plan} onClose={() => setDialog(null)} onSave={async (fields, copy, present) => {
        await saveField(fields); if (copy) await duplicateClassPlan(planId, { title: fields.title, classGroup: copy.cls, plannedDate: copy.date, folderId: fields.folder_id });
        setDialog(null); say(copy ? `Saved, and copied to ${copy.cls}` : "Saved"); if (present) navigate(`/teacher/class-planner/${planId}/ready`); }} />}
      {dialog === "delete" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDialog(null)}>
          <div role="dialog" aria-label="Delete lesson" data-testid="delete-dialog" onClick={(e) => e.stopPropagation()} className="elab-ui-dialog w-full max-w-sm rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
            <p className="text-base font-bold">Delete “{plan.title}”?</p><p className="mt-2 text-sm text-[var(--color-ink-soft)]">Everything planned in it goes too. This cannot be undone. (Archive hides it instead.)</p>
            <div className="mt-4 flex gap-2"><button type="button" className="min-h-[44px] rounded-lg bg-red-700 px-4 text-sm font-semibold text-white" data-testid="delete-confirm" onClick={async () => { await deleteClassPlan(planId); navigate("/teacher/class-planner?view=lessons"); }}>Delete for good</button><button type="button" className={btn} onClick={() => setDialog(null)}>Cancel</button></div>
          </div>
        </div>)}
      {(dialog === "copy" || dialog === "move") && <CopyMoveDialog mode={dialog} plan={plan} onClose={() => setDialog(null)} onMove={async (d) => { await saveField({ planned_date: d }); setDialog(null); say(`Moved to ${prettyDate(d)}`); }} onCopy={async (cls, d) => { const c = await duplicateClassPlan(planId, { title: plan.title, classGroup: cls, plannedDate: d }); setDialog(null); say(`Copied to ${cls || "another class"} on ${prettyDate(d)}`); return c; }} />}
    </div>
  );
}

function TopicsDialog({ value, startCurriculum, onClose, onDone }) {
  const [v, setV] = useState(value); const [cur, setCur] = useCurriculumPref({ ...JSON.parse(JSON.stringify({ id: startCurriculum, level: "AS & A" })) });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-label="Lesson topics" data-testid="topics-dialog" onClick={(e) => e.stopPropagation()} className="elab-ui-dialog max-h-[92vh] w-full max-w-2xl overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
        <p className="mb-3 text-base font-bold text-[var(--color-ink)]">What does this lesson cover?</p>
        <CurriculumSwitch className="mb-3" value={cur} onChange={setCur} />
        <TopicPicker key={`${cur.id}:${cur.level}`} value={v} onChange={setV} syllabusId={cur.id} level={cur.level} />
        <div className="mt-4 flex gap-2"><button type="button" onClick={() => onDone(v)} data-testid="topics-done" className={btnP}>Use these topics</button><button type="button" onClick={onClose} className={btn}>Cancel</button></div>
      </div>
    </div>
  );
}

function CopyMoveDialog({ mode, plan, onClose, onMove, onCopy }) {
  const [cls, setCls] = useState(""); const [date, setDate] = useState(plan.planned_date ?? ""); const [busy, setBusy] = useState(false);
  const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={async (e) => { e.preventDefault(); setBusy(true); await (mode === "copy" ? onCopy(cls.trim(), date) : onMove(date)); }} className="elab-ui-panel w-full max-w-sm rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" aria-label={mode === "copy" ? "Copy to another class" : "Move to another date"} data-testid="copy-dialog">
        <p className="text-base font-bold text-[var(--color-ink)]">{mode === "copy" ? "Copy this lesson to another class" : "Move this lesson"}</p>
        {mode === "copy" && <div className="mt-3"><label className="mb-1 block text-xs font-semibold" htmlFor="cm-class">Class</label><input id="cm-class" className={inp} value={cls} onChange={(e) => setCls(e.target.value)} placeholder="e.g. DP2" autoFocus /></div>}
        <div className="mt-3"><label className="mb-1 block text-xs font-semibold" htmlFor="cm-date">Date</label><input id="cm-date" type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} required /></div>
        <div className="mt-4 flex gap-3"><button type="submit" className={btnP} disabled={busy || !date || (mode === "copy" && !cls.trim())}>{mode === "copy" ? "Copy lesson" : "Move lesson"}</button><button type="button" className={btn} onClick={onClose}>Cancel</button></div>
      </form>
    </div>
  );
}
