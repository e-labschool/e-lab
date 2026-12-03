import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { X, ChevronLeft, ChevronRight, Loader2, ExternalLink, Timer } from "lucide-react";
import { getClassPlan, listLessonBlocks } from "../../lib/classPlannerService.js";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { getDeck } from "../../lib/decks/deckService.js";
import { getPublishedCanonicalQuestions } from "../../lib/canonicalQuestions.js";
import { getAllResources } from "../../data/resources-registry.js";
import { buildSteps, blockStarts } from "../../lib/planner/presentSteps.js";
import { viewResource } from "../../lib/resourceActions.js";
import SlideView from "../../components/decks/SlideView.jsx";
import "../../components/decks/deck.css";

// Presenting a saved lesson, item by item: each slide, then the simulation, then the worksheet, then the questions.
// Teacher-only fields (teacher_notes) are never shown; blocks marked not student-facing are skipped.
export default function PresentClass() {
  const { planId } = useParams(); const navigate = useNavigate(); const uid = useDeckUserId();
  const [plan, setPlan] = useState(null); const [steps, setSteps] = useState(null); const [i, setI] = useState(0); const [strip, setStrip] = useState(false); const [flash, setFlash] = useState("");
  const [secs, setSecs] = useState(0); const t0 = useRef(Date.now());
  useEffect(() => {
    let on = true;
    (async () => {
      const [p, blocks] = await Promise.all([getClassPlan(planId), listLessonBlocks(planId)]);
      const questions = await getPublishedCanonicalQuestions().catch(() => []);
      const simIds = new Set(getAllResources().map((r) => r.id));
      const s = await buildSteps(blocks, { getDeck: (id) => getDeck(uid, id), questions, simIds });
      if (on) { setPlan(p); setSteps(s); }
    })();
    return () => { on = false; };
  }, [planId, uid]);
  useEffect(() => { const h = setInterval(() => setSecs(Math.floor((Date.now() - t0.current) / 1000)), 1000); return () => clearInterval(h); }, []);
  const n = steps?.length ?? 0;
  const go = useCallback((to) => setI((v) => Math.max(0, Math.min(n - 1, typeof to === "function" ? to(v) : to))), [n]);
  useEffect(() => {
    const k = (e) => { if (e.target.closest?.("input,textarea,select,[contenteditable],iframe")) return; if (e.key === "ArrowRight" || e.key === "PageDown") go((v) => v + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") go((v) => v - 1); else if (e.key === "Escape") navigate(`/teacher/class-planner/${planId}`); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [go, navigate, planId]);
  if (!steps) return <div className="flex min-h-screen items-center justify-center bg-[#0B1220]"><Loader2 className="h-6 w-6 animate-spin text-white/60" /></div>;
  const s = steps[i]; const groups = blockStarts(steps); const here = groups.filter((g) => g.index <= i).at(-1);
  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const openFile = async (r) => { const res = await viewResource(r); if (res && res.ok === false) { setFlash(res.message || "That file can't be previewed here."); setTimeout(() => setFlash(""), 4000); } };

  return (
    <div className="deck-theme deck-dark flex h-[100dvh] flex-col bg-[var(--deck-bg)] text-[var(--deck-ink)]" data-testid="present-class">
      <header className="flex items-center gap-3 px-4 py-2">
        <button type="button" onClick={() => setStrip((v) => !v)} aria-pressed={strip} className="min-h-[44px] rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="pc-strip-toggle">Lesson</button>
        <span className="truncate font-semibold">{plan?.title}</span><span className="hidden truncate text-sm text-[var(--deck-soft)] sm:inline">{here ? `· ${here.type}: ${here.title}` : ""}</span><span className="flex-1" />
        <span className="inline-flex items-center gap-1 text-sm text-[var(--deck-soft)]" aria-label="Time spent"><Timer size={15} /> {mm}</span>
        <span className="text-sm text-[var(--deck-soft)]" data-testid="pc-counter">{n ? `${i + 1} / ${n}` : "0 / 0"}</span>
        <button type="button" onClick={() => navigate(`/teacher/class-planner/${planId}`)} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="pc-exit"><X size={16} /> Exit</button>
      </header>
      <div className="flex min-h-0 flex-1">
        {strip && (
          <nav className="w-[260px] shrink-0 overflow-auto border-r border-[var(--deck-line)] p-2" aria-label="Lesson outline" data-testid="pc-outline">
            {groups.map((g, gi) => { const end = (groups[gi + 1]?.index ?? n); return (
              <div key={g.blockId} className="mb-2"><p className="px-2 pt-1 text-xs font-bold uppercase tracking-wide text-[var(--deck-soft)]">{g.type}</p>
                {steps.slice(g.index, end).map((st, k) => <button key={g.index + k} type="button" onClick={() => go(g.index + k)} aria-current={g.index + k === i} className={`flex min-h-[44px] w-full items-center rounded-lg px-2 text-left text-sm ${g.index + k === i ? "bg-white/15 font-bold" : "hover:bg-white/5"}`}><span className="truncate">{st.kind === "slide" ? (st.slide.title || `Slide ${k + 1}`) : st.label}</span></button>)}
              </div>); })}
          </nav>)}
        <main className="relative min-h-0 flex-1 overflow-auto" data-testid="pc-stage" data-kind={s?.kind}>
          {!s && <p className="p-10 text-lg text-[var(--deck-soft)]">Nothing to present in this lesson.</p>}
          {s?.kind === "slide" && <SlideView key={`${s.deckId}:${s.slide.id}`} slide={s.slide} present scope={`lesson:${planId}:${s.deckId}`} />}
          {s?.kind === "sim" && <iframe key={s.simId} title={s.label} src={`/interactives/${s.simId}`} className="h-full w-full border-0 bg-white" data-testid="pc-sim" />}
          {s?.kind === "file" && (
            <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center" data-testid="pc-file">
              <p className="text-sm font-bold uppercase tracking-wide text-[var(--deck-soft)]">{s.blockType}</p>
              <h2 className="max-w-3xl font-display text-4xl font-bold">{s.label}</h2>
              <button type="button" onClick={() => openFile(s.resource)} className="inline-flex min-h-[60px] items-center gap-2 rounded-xl bg-white px-8 text-lg font-bold text-[#14233a]" data-testid="pc-open-file"><ExternalLink size={20} /> Open the file</button>
              {flash && <p className="text-sm text-amber-300" role="status">{flash}</p>}
            </div>)}
          {s?.kind === "questions" && (
            <div className="mx-auto flex h-full max-w-4xl flex-col gap-4 overflow-auto p-8" data-testid="pc-questions">
              <h2 className="font-display text-3xl font-bold">{s.label}</h2>
              {s.questions.length === 0 ? <p className="text-lg text-[var(--deck-soft)]">These questions are not available right now.</p>
                : <ol className="list-decimal space-y-5 pl-7 text-[clamp(1.2rem,2.2vw,2rem)] leading-snug">{s.questions.map((q) => <li key={q.id}>{typeof q.questionText === "string" ? q.questionText : "Question"}{q.marks ? <span className="ml-2 text-base text-[var(--deck-soft)]">[{q.marks}]</span> : null}</li>)}</ol>}
            </div>)}
          {s?.kind === "text" && <div className="flex h-full flex-col items-center justify-center gap-4 p-10 text-center"><p className="text-sm font-bold uppercase tracking-wide text-[var(--deck-soft)]">{s.blockType}</p><h2 className="max-w-3xl font-display text-4xl font-bold">{s.label}</h2>{s.body && <p className="max-w-2xl text-xl leading-relaxed">{s.body}</p>}</div>}
        </main>
      </div>
      <footer className="flex items-center justify-between gap-3 px-4 py-3">
        <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="flex min-h-[56px] min-w-[120px] items-center justify-center gap-2 rounded-xl border border-[var(--deck-line)] text-lg font-semibold disabled:opacity-40" data-testid="pc-back"><ChevronLeft /> Back</button>
        <div className="flex max-w-[50vw] flex-wrap justify-center gap-1.5" aria-hidden="true">{steps.map((x, k) => <i key={k} className={`h-2.5 w-2.5 rounded-full ${k === i ? "bg-white" : "bg-white/30"}`} />)}</div>
        <button type="button" onClick={() => (i >= n - 1 ? navigate(`/teacher/class-planner/${planId}`) : go(i + 1))} className="flex min-h-[56px] min-w-[140px] items-center justify-center gap-2 rounded-xl bg-white text-lg font-semibold text-[#14233a]" data-testid="pc-next">{i >= n - 1 ? "Finish" : <>Next <ChevronRight /></>}</button>
      </footer>
    </div>
  );
}
