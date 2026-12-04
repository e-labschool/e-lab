import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, Loader2 } from "lucide-react";
import TopicPicker from "../../components/planner/TopicPicker.jsx";
import { usePlannerBank } from "../../lib/planner/usePlannerBank.js";
import { KINDS } from "../../lib/planner/bank.js";
import { itemServes, pickTitle } from "../../lib/planner/lessonLibrary.js";
import { createClassPlan } from "../../lib/classPlannerService.js";
import CurriculumSwitch, { useCurriculumPref } from "../../components/planner/CurriculumSwitch.jsx";
import { itemsForCurriculum } from "../../lib/planner/bank.js";
import Container from "../../components/ui/Container.jsx";

// Step 1 of a new lesson: tick what it covers (by topic or by syllabus). The panel on the right says what is already available for those topics.
export default function NewLessonByTopic() {
  const navigate = useNavigate(); const [params] = useSearchParams(); const by = params.get("by") === "syllabus" ? "syllabus" : "topic"; const folderId = params.get("folder") || null;
  const [codes, setCodes] = useState([]); const [cur, setCur] = useCurriculumPref(); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const { items, loading } = usePlannerBank();
  const found = useMemo(() => itemsForCurriculum(items, cur.id).filter((i) => codes.length && itemServes(i, codes)), [items, codes, cur.id]);
  const byKind = useMemo(() => KINDS.map((k) => [k, found.filter((i) => i.kind === k).length]).filter(([, n]) => n), [found]);
  async function build() {
    setBusy(true); setErr("");
    try { const p = await createClassPlan({ title: pickTitle(codes) || "New lesson", topicCodes: codes, folderId, classGroup: params.get("class") || undefined, durationMinutes: 40, plannedDate: null }); navigate(`/teacher/class-planner/${p.id}`); }
    catch (e) { setErr(e.message || "Could not start the lesson."); setBusy(false); }
  }
  return (
    <Container className="py-8">
      <button type="button" onClick={() => navigate("/teacher/class-planner")} className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"><ChevronLeft size={15} /> Class Planner</button>
      <h1 className="font-display text-[28px] font-bold tracking-tight text-[var(--color-ink)]">New lesson · {by === "topic" ? "by topic" : "by syllabus"}</h1>
      <p className="mt-1 text-[15px] text-[var(--color-ink-soft)]">{folderId ? "It will be saved in the folder you opened. " : ""}Step 1 of 2. Tick everything this lesson covers. You can tick several, even from different topics.</p>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div><CurriculumSwitch className="mb-3" value={cur} onChange={(n) => { if (n.id !== cur.id) setCodes([]); setCur(n); }} /><TopicPicker key={`${by}:${cur.id}:${cur.level}`} value={codes} onChange={setCodes} initialMode={by} syllabusId={cur.id} level={cur.level} /></div>
        <aside className="h-fit rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 lg:sticky lg:top-4" data-testid="available">
          <p className="text-sm font-bold text-[var(--color-ink)]">Ready for these topics</p>
          {codes.length === 0 ? <p className="mt-2 text-sm text-[var(--color-ink-faint)]">Tick a topic to see what is available.</p>
            : loading ? <p className="mt-2 flex items-center gap-2 text-sm text-[var(--color-ink-faint)]"><Loader2 size={14} className="animate-spin" /> Checking…</p>
            : byKind.length === 0 ? <p className="mt-2 text-sm text-[var(--color-ink-faint)]" data-testid="available-none">Nothing is tagged to these topics yet. You can still build the lesson and add your own.</p>
            : <ul className="mt-2 flex flex-col gap-1 text-sm" data-testid="available-list">{byKind.map(([k, n]) => <li key={k} className="flex justify-between"><span>{k}</span><b>{n}</b></li>)}</ul>}
          {err && <p className="mt-2 text-sm text-[var(--color-coral)]" role="alert">{err}</p>}
          <button type="button" disabled={!codes.length || busy} onClick={build} data-testid="build-lesson" className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white disabled:opacity-40">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Build the lesson →"}</button>
        </aside>
      </div>
    </Container>
  );
}
