import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Check, AlertTriangle, Play, Loader2, Trash2 } from "lucide-react";
import { getClassPlan, listLessonBlocks, deleteLessonBlock } from "../../lib/classPlannerService.js";
import { usePlannerBank } from "../../lib/planner/usePlannerBank.js";
import { readiness, planCodes, codeLabel } from "../../lib/planner/lessonLibrary.js";
import { withStarts, clock, totalMinutes, prettyDate } from "../../lib/planner/lessonModel.js";
import { BLOCK_STYLE } from "../../components/planner/kinds.js";
import Container from "../../components/ui/Container.jsx";

// The screen a teacher sees at school before starting: everything in the lesson, each item checked, one big Start button.
export default function ReadyLesson() {
  const { planId } = useParams(); const navigate = useNavigate();
  const [plan, setPlan] = useState(null); const [blocks, setBlocks] = useState([]); const [loading, setLoading] = useState(true);
  const { items, loading: bankLoading } = usePlannerBank();
  useEffect(() => { Promise.all([getClassPlan(planId), listLessonBlocks(planId)]).then(([p, b]) => { setPlan(p); setBlocks(b); }).finally(() => setLoading(false)); }, [planId]);
  const checks = useMemo(() => {
    const open = (t) => new Set(items.filter((i) => i.open?.type === t).map((i) => i.open.id));
    return readiness(blocks, { bankIds: new Set(items.map((i) => i.id)), deckIds: open("deck"), simIds: open("sim") });
  }, [blocks, items]);
  if (loading || bankLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-[var(--color-ink-faint)]" /></div>;
  if (!plan) return <p className="p-10 text-sm text-[var(--color-ink-faint)]">Lesson not found.</p>;
  const bad = checks.filter((c) => !c.ok); const timeline = withStarts(blocks); const byId = new Map(checks.map((c) => [c.block.id, c]));
  return (
    <Container className="py-8">
      <button type="button" onClick={() => navigate(`/teacher/class-planner/${planId}`)} className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--color-ink-faint)]"><ChevronLeft size={15} /> Back to the lesson</button>
      <h1 className="font-display text-[30px] font-bold tracking-tight text-[var(--color-ink)]" data-testid="ready-title">{plan.title}</h1>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">{[plan.class_group, plan.planned_date ? prettyDate(plan.planned_date) : null, `${totalMinutes(blocks)} min planned`].filter(Boolean).join(" · ")}</p>
      <p className="mt-1 text-xs text-[#0c447c]">{planCodes(plan).map(codeLabel).join("  ·  ")}</p>

      <div className={`mt-5 rounded-xl border p-4 ${bad.length ? "border-amber-300 bg-amber-50" : "border-[#9fd8bf] bg-[#eaf6f1]"}`} data-testid="ready-banner">
        {bad.length === 0 ? <p className="flex items-center gap-2 text-sm font-bold text-[#085041]"><Check size={18} /> Everything is ready: {blocks.length} item{blocks.length === 1 ? "" : "s"} found.</p>
          : <p className="flex items-center gap-2 text-sm font-bold text-amber-900"><AlertTriangle size={18} /> {bad.length} item{bad.length === 1 ? "" : "s"} can't be shown. You can still start; they will be skipped.</p>}
      </div>

      <ol className="mt-4 flex flex-col gap-2" data-testid="ready-list">
        {timeline.map((b) => { const c = byId.get(b.id); return (
          <li key={b.id} className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 ${c.ok ? "border-[var(--color-line)] bg-[var(--color-paper-raised)]" : "border-amber-300 bg-amber-50"}`} data-testid="ready-item" data-ok={c.ok}>
            <span className="w-12 text-right text-sm font-bold text-[var(--color-ink-soft)]">{clock(b.start)}</span>
            <span className="h-3 w-3 rounded-full" style={{ background: BLOCK_STYLE[b.block_type] ?? "#64748b" }} />
            <div className="min-w-[180px] flex-1"><p className="text-sm font-bold text-[var(--color-ink)]">{b.title}</p><p className="text-xs text-[var(--color-ink-faint)]">{b.block_type} · {b.duration_minutes || 0} min{c.ok ? "" : ` · ${c.why}`}</p></div>
            {c.ok ? <><span className="inline-flex items-center gap-1 text-sm font-semibold text-[#085041]"><Check size={16} /> Ready</span><button type="button" onClick={() => navigate(`/teacher/class-planner/${planId}/present?block=${b.id}`)} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#cfdaec] px-3 text-sm font-semibold text-[#1d4fd0]" data-testid="present-from-here"><Play size={14} /> Present from here</button></>
              : <button type="button" onClick={async () => { await deleteLessonBlock(b.id); setBlocks((x) => x.filter((y) => y.id !== b.id)); }} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-amber-400 px-3 text-sm font-semibold text-amber-900" data-testid="ready-remove"><Trash2 size={15} /> Remove it</button>}
          </li>); })}
        {blocks.length === 0 && <li className="rounded-xl border border-dashed border-[var(--color-line)] p-6 text-center text-sm text-[var(--color-ink-faint)]">This lesson is empty. Go back and add something.</li>}
      </ol>
      <button type="button" disabled={blocks.length === 0 || checks.every((c) => !c.ok)} onClick={() => navigate(`/teacher/class-planner/${planId}/present`)} data-testid="ready-start" className="mt-6 inline-flex min-h-[60px] w-full items-center justify-center gap-2 rounded-xl bg-[#2647C4] text-lg font-bold text-white disabled:opacity-40 sm:w-auto sm:px-12"><Play size={20} /> Start presenting</button>
    </Container>
  );
}
