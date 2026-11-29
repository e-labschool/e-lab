import { ChevronDown, ChevronUp, Settings2 } from "lucide-react";
import Badge from "../../../../components/ui/Badge.jsx";
import { getSyllabusCodeOptions } from "../../../../lib/learn-tree.js";
import { normalizeCodes, markReviewed } from "../../../../lib/learnMeta.js";

const inputCls = "w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-1.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-indigo)] focus:outline-none";
const labelCls = "mb-0.5 block text-[11px] font-medium text-[var(--color-ink-soft)]";
const LEVEL_LABEL = { "SL/HL": "SL + HL", SL: "SL core", HL: "HL only" };

/** The lesson details as ONE compact strip (code, title, status, level, topic, guide / review flags) with an "Edit details" toggle
 * that opens the same fields underneath. Default compact (open for a brand-new lesson). */
export default function LessonDetails({ form, setForm, parentTopics, status, isNew, currentPageId, lessonMeta, updateLessonMeta, open, onToggle, blockCount, notice, leading = null }) {
  const topic = parentTopics.find((t) => t.id === form.parentTopic);
  const codeOptions = getSyllabusCodeOptions(form.parentTopic);
  const hlCode = (form.syllabusCodes || []).some((code) => codeOptions.find((opt) => opt.code === code)?.level === "HL") && form.level !== "HL";
  return (
    <section data-testid="lesson-details" data-open={open ? "true" : "false"} className="rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
      <div data-testid="lesson-details-strip" className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 px-1.5 py-1">
        {leading}
        <span className="font-mono text-xs font-semibold text-[var(--color-indigo)]" data-testid="strip-code">{form.lessonCode || "no code"}</span>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-ink)]" data-testid="strip-title">{form.title || (isNew && !currentPageId ? "New lesson" : "Untitled lesson")}</h1>
        <span className="hidden max-w-[16rem] truncate text-xs text-[var(--color-ink-faint)] lg:inline" title={topic ? `${topic.sectionLabel} → ${topic.label}` : ""}>{topic ? `${topic.sectionLabel} → ${topic.code ? `${topic.code} ` : ""}${topic.label}` : ""}</span>
        <Badge tone={status === "published" ? "teal" : "neutral"} className="!px-2 !py-0 !text-[11px]">{status}</Badge>
        <Badge tone={form.level === "HL" ? "violet" : "neutral"} className="!px-2 !py-0 !text-[11px]">{LEVEL_LABEL[form.level] ?? form.level}</Badge>
        {(form.syllabusCodes || []).length > 0 && <span className="hidden text-[11px] text-[var(--color-ink-faint)] sm:inline" title={form.syllabusCodes.join(", ")}>{form.syllabusCodes.length} syllabus code{form.syllabusCodes.length === 1 ? "" : "s"}</span>}
        {currentPageId && lessonMeta.guide ? <span className="text-[11px] text-[var(--color-ink-faint)]">guide {lessonMeta.guide}</span> : null}
        {currentPageId && lessonMeta.needsReview ? <span className="rounded bg-[var(--color-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-amber)]">Needs review</span> : null}
        <span className="hidden text-[11px] text-[var(--color-ink-faint)] sm:inline">{blockCount} block{blockCount === 1 ? "" : "s"}</span>
        <button type="button" onClick={onToggle} aria-expanded={open} data-testid="edit-details" className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--color-line)] px-2.5 text-xs font-semibold text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]">
          <Settings2 size={13} /> {open ? "Hide details" : "Edit details"} {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>
      {notice}
      {open && (
        <div data-testid="lesson-details-fields" className="border-t border-[var(--color-line)] p-3">
          <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className={labelCls}>Parent Topic</label>
              <select className={inputCls} value={form.parentTopic} onChange={(e) => setForm({ ...form, parentTopic: e.target.value })}>
                {parentTopics.map((t) => <option key={t.id} value={t.id}>{t.sectionLabel} {"→"} {t.code ? `${t.code} — ` : ""}{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Lesson Code</label>
              <input className={inputCls} value={form.lessonCode} onChange={(e) => setForm({ ...form, lessonCode: e.target.value })} placeholder="e.g. S1.1 Matter" />
            </div>
            <div>
              <label className={labelCls}>Student Access</label>
              <select className={inputCls} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="SL/HL">SL + HL {"—"} shared lesson</option>
                <option value="SL">SL core {"—"} also visible to HL</option>
                <option value="HL">HL only {"—"} hidden from SL</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className={labelCls}>Lesson Title</label>
              <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className={labelCls}>Syllabus codes covered (select one or more){(form.syllabusCodes || []).length > 0 ? <span className="font-normal text-[var(--color-ink-faint)]"> {"·"} progress updates: {form.syllabusCodes.join(", ")}</span> : null}</label>
              <div className="max-h-28 overflow-y-auto rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-1">
                {codeOptions.length ? codeOptions.map((opt) => (
                  <label key={opt.code} className="flex cursor-pointer items-start gap-2 rounded px-2 py-1 hover:bg-[var(--color-line)]/20">
                    <input type="checkbox" className="mt-0.5" checked={(form.syllabusCodes || []).includes(opt.code)} onChange={(e) => setForm((prev) => ({ ...prev, syllabusCodes: e.target.checked ? [...new Set([...(prev.syllabusCodes || []), opt.code])] : (prev.syllabusCodes || []).filter((c) => c !== opt.code) }))} />
                    <span className="font-mono text-xs font-semibold text-[var(--color-indigo)]">{opt.code}</span>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${opt.level === "HL" ? "bg-[var(--color-violet-soft)] text-[var(--color-violet)]" : "bg-[var(--color-teal-soft)] text-[var(--color-teal)]"}`}>{opt.level === "HL" ? "HL" : "SL + HL"}</span>
                    <span className="text-xs text-[var(--color-ink-soft)]">{opt.title}</span>
                  </label>
                )) : <p className="px-2 py-1 text-xs text-[var(--color-ink-faint)]">No mapped syllabus codes for this topic.</p>}
              </div>
              {hlCode && <p className="mt-1 rounded bg-[var(--color-amber-soft)] px-2 py-1 text-[11px] text-[var(--color-ink)]">This lesson maps at least one HL-only syllabus point. SL progress will automatically ignore those HL-only codes. If the whole lesson is AHL, set Student Access to {"“"}HL only{"”"}.</p>}
            </div>
            <p className="text-[11px] text-[var(--color-ink-faint)] lg:col-span-4">Lesson order is managed by drag-and-drop on the Learn Content lesson list. HL students always receive the SL course plus HL-only content.</p>
          </div>
          {currentPageId && (
            <details className="mt-2 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5" data-testid="lesson-review-box">
              <summary className="cursor-pointer text-xs font-semibold text-[var(--color-ink)]">Guide version and review {lessonMeta.needsReview ? <span className="ml-1 rounded bg-[var(--color-amber-soft)] px-1.5 py-0.5 text-[10px] text-[var(--color-amber)]">Needs review</span> : null}{lessonMeta.guide ? <span className="ml-1 text-[var(--color-ink-faint)]">guide {lessonMeta.guide}</span> : null}</summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className={labelCls}>Guide version<input className={inputCls} value={lessonMeta.guide} maxLength={24} placeholder="2025" onChange={(e) => updateLessonMeta({ guide: e.target.value })} /></label>
                <label className={labelCls}>Extra syllabus codes (comma separated)<input className={inputCls} defaultValue={lessonMeta.codes.join(", ")} placeholder="S1.2.3" onBlur={(e) => updateLessonMeta({ codes: normalizeCodes(e.target.value) })} /></label>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-ink-soft)] sm:col-span-2">
                  <label className="inline-flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={lessonMeta.needsReview} onChange={(e) => updateLessonMeta({ needsReview: e.target.checked })} /> Lesson needs review</label>
                  <button type="button" onClick={() => updateLessonMeta(markReviewed(lessonMeta))} className="min-h-8 rounded-md border border-[var(--color-line)] px-2.5 font-semibold">Mark reviewed</button>
                  <span>{lessonMeta.reviewedAt ? `Last reviewed ${lessonMeta.reviewedAt.slice(0, 10)}` : "Not reviewed yet"}</span>
                  {lessonMeta.derivedFrom && <span>Copied from guide {lessonMeta.derivedFrom.guide || "(untagged)"}</span>}
                </div>
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
