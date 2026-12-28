import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { X, ChevronLeft, ChevronRight, Loader2, ExternalLink, Timer, Printer, Check, PanelRightClose, PanelRightOpen, Maximize, Minimize } from "lucide-react";
import { getClassPlan, listLessonBlocks, markTaught } from "../../lib/classPlannerService.js";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { getDeck } from "../../lib/decks/deckService.js";
import { getPublishedCanonicalQuestions } from "../../lib/canonicalQuestions.js";
import { getAllResources } from "../../data/resources-registry.js";
import { buildSteps, blockStarts } from "../../lib/planner/presentSteps.js";
import { planClasses } from "../../lib/classRules.js";
import { todayIso } from "../../lib/planner/lessonModel.js";
import { viewResource } from "../../lib/resourceActions.js";
import { resolveLibraryBlocks } from "../../lib/lesson-library/schedule.js";
import { listLibraryFilesByIds } from "../../lib/lesson-library/service.js";
import ProtectedLibraryPage from "../../components/lesson-library/ProtectedLibraryPage.jsx";
import { usePresentationFullscreen } from "../../components/lesson-library/usePresentationFullscreen.js";
import SlideView from "../../components/decks/SlideView.jsx";
import "../../components/decks/deck.css";
import "../../styles/teacher-workspace.css";

const TIMER_KEY = "planner:timer-hidden";
const mmss = (s) => `${s < 0 ? "+" : ""}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, "0")}`;
// What each rail row says under its title.
const sub = (g, steps, end) => {
  const list = steps.slice(g.index, end); const first = list[0];
  if(first.kind==="library-page")return `${list.length} protected page${list.length===1?"":"s"}${first.minutes?" · "+first.minutes+" min":""}`;
  if (first.kind === "slide") return `${list.length === 1 ? "Slide" : `Slides 1 to ${list.length}`}${first.minutes ? ` · ${first.minutes} min` : ""}`;
  if (first.kind === "sim") return `Simulation${first.minutes ? ` · ${first.minutes} min` : ""}`;
  if (first.kind === "questions") return `${first.questions.length} question${first.questions.length === 1 ? "" : "s"}${first.minutes ? ` · ${first.minutes} min` : ""}`;
  if (first.kind === "file") return "Hand out · print";
  return `${first.blockType}${first.minutes ? ` · ${first.minutes} min` : ""}`;
};

// Classroom mode: only the lesson. A stage for the current item, the lesson list on the right, a countdown, and the print pack.
// No editing, no navigation, no planner. Teacher-only notes are never shown; blocks marked not student-facing are skipped.
export default function PresentClass() {
  const { planId } = useParams(); const navigate = useNavigate(); const uid = useDeckUserId(); const [q] = useSearchParams();
  const {stage,full,fullError,fullscreen}=usePresentationFullscreen();
  const [loadError,setLoadError]=useState("");
  const [plan, setPlan] = useState(null); const [steps, setSteps] = useState(null); const [i, setI] = useState(0); const [list, setList] = useState(()=>window.matchMedia("(min-width:1024px)").matches); const [flash, setFlash] = useState(""); const [pack, setPack] = useState(false);
  const [secs, setSecs] = useState(0); const t0 = useRef(Date.now()); const [timerOff, setTimerOff] = useState(() => { try { return localStorage.getItem(TIMER_KEY) === "1"; } catch { return false; } });
  useEffect(() => {
    let on = true;setLoadError("");setSteps(null);
    (async () => {
      const [p, blocks] = await Promise.all([getClassPlan(planId), listLessonBlocks(planId)]);
      const questions = blocks.some(b=>b.content?.open?.type==="questions") ? await getPublishedCanonicalQuestions().catch(() => []) : [];
      const simIds = new Set(getAllResources().map((r) => r.id));
      const libraryFiles=await resolveLibraryBlocks(blocks,listLibraryFilesByIds);
      const s = await buildSteps(blocks, { getDeck: (id) => getDeck(uid, id), questions, simIds, libraryFiles });
      if (on) { setPlan(p); setSteps(s); const from = q.get("block"); const at = from ? s.findIndex((x) => x.blockId === from) : 0; setI(at > 0 ? at : 0); }
    })().catch(()=>{if(on){setLoadError("This lesson could not be opened. Return to the Class Planner and try again.");setSteps([]);}});
    return () => { on = false; };
  }, [planId, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = setInterval(() => setSecs(Math.floor((Date.now() - t0.current) / 1000)), 1000); return () => clearInterval(h); }, []);
  const n = steps?.length ?? 0;
  const leave = useCallback(() => navigate("/teacher/class-planner"), [navigate]);
  const go = useCallback((to) => setI((v) => Math.max(0, Math.min(n - 1, typeof to === "function" ? to(v) : to))), [n]);
  const finishing=useRef(false); const [saving,setSaving]=useState(false); const [finishError,setFinishError]=useState("");
  const finish = useCallback(async () => { if(finishing.current)return; finishing.current=true;setSaving(true);setFinishError("");try{await markTaught(planId, todayIso());leave();}catch{setFinishError("Could not save lesson completion. Try again.");}finally{finishing.current=false;setSaving(false);}}, [planId, leave]);
  useEffect(() => {
    const k = (e) => { if (e.target.closest?.("input,textarea,select,[contenteditable],iframe")) return; if (e.key === "ArrowRight" || e.key === "PageDown") go((v) => v + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") go((v) => v - 1); else if (e.key.toLowerCase() === "l") setList((v) => !v); else if (e.key === "Escape" && !document.fullscreenElement) leave(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [go, leave]);
  const groups = useMemo(() => (steps ? blockStarts(steps) : []), [steps]);
  if (!steps) return <div className="flex min-h-screen items-center justify-center bg-[#0B1220]"><Loader2 className="h-6 w-6 animate-spin text-white/60" /></div>;
  const s = steps[i]; const gi = Math.max(0, groups.findLastIndex((g) => g.index <= i)); const here = groups[gi];
  const total = (plan?.duration_minutes || 40) * 60; const left = total - secs;
  const files = steps.filter((x) => x.kind === "file");
  const openFile = async (r) => { const res = await viewResource(r); if (res && res.ok === false) { setFlash(res.message || "That file can't be previewed here."); setTimeout(() => setFlash(""), 4000); } };
  const hideTimer = () => setTimerOff((v) => { const nv = !v; try { localStorage.setItem(TIMER_KEY, nv ? "1" : "0"); } catch { /* storage unavailable */ } return nv; });
  const last = i >= n - 1;

  return (
    <div ref={stage} className="tw-present deck-theme deck-dark flex h-[100dvh] flex-col bg-[var(--deck-bg)] text-[var(--deck-ink)]" data-testid="present-class">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--deck-line)] px-4 py-2">
        <button type="button" onClick={leave} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="pc-exit"><X size={16} /> Exit</button>
        {planClasses(plan).map((c) => <span key={c} className="hidden rounded-md bg-[#1b2b4a] px-2.5 py-1 text-[13px] font-bold text-[#8db4ff] sm:inline" data-testid="pc-class">{c}</span>)}
        <span className="truncate font-semibold" data-testid="pc-title">{plan?.title}</span><span className="flex-1" />
        {!timerOff ? <button type="button" onClick={hideTimer} title="Hide the timer" aria-label="Hide the timer" className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-lg font-bold tabular-nums ${left < 0 ? "text-amber-300" : "text-[#4ade80]"}`} data-testid="pc-timer"><Timer size={16} /> {mmss(left)}</button>
          : <button type="button" onClick={hideTimer} className="min-h-[44px] rounded-lg px-2 text-sm text-[var(--deck-soft)]" data-testid="pc-timer-show">Show timer</button>}
        {files.length > 0 && <div className="relative"><button type="button" onClick={() => setPack((v) => !v)} aria-expanded={pack} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="pc-print"><Printer size={16} /> Print pack</button>
          {pack && <div className="absolute right-0 z-30 mt-1 w-72 rounded-xl border border-[var(--deck-line)] bg-[var(--deck-panel)] p-1.5 shadow-xl" data-testid="pc-print-list">{files.map((f) => <button key={f.blockId} type="button" onClick={() => openFile(f.resource)} className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-white/10"><Printer size={14} /> <span className="truncate">{f.label}</span></button>)}{flash && <p className="px-3 py-1 text-xs text-amber-300" role="status">{flash}</p>}</div>}</div>}
        <button type="button" onClick={fullscreen} title={full?"Exit full screen":"Full screen"} aria-label={full?"Exit full screen":"Full screen"} className="min-h-[44px] rounded-lg border border-[var(--deck-line)] px-3">{full?<Minimize size={18}/>:<Maximize size={18}/>}</button>
        <button type="button" onClick={() => setList((v) => !v)} aria-pressed={list} aria-label={list ? "Hide the lesson list" : "Show the lesson list"} title="Lesson list (L)" className="min-h-[44px] rounded-lg border border-[var(--deck-line)] px-3" data-testid="pc-strip-toggle">{list ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}</button>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <main className="relative min-h-0 flex-1 overflow-auto" data-testid="pc-stage" data-kind={s?.kind}>
          {!s && <p className="p-10 text-lg text-[var(--deck-soft)]">{loadError||"No classroom resources are available in this lesson."}</p>}
          {s?.kind === "library-page" && <div className="flex h-full min-h-0 flex-1 flex-col"><div className="relative min-h-0 flex-1"><ProtectedLibraryPage fileId={s.fileId} page={s.page} pageCount={s.pageCount} onPageChange={p=>go(i+p-s.page)}/></div>{s.topicLocked&&s.page===s.pageCount&&<p className="bg-[#283044] p-3 text-center text-sm text-amber-100">🔒 Preview ends here — {Math.max(0,(s.totalPages||s.pageCount)-s.pageCount)} more pages. This topic is locked.</p>}</div>}
          {s?.kind === "slide" && <SlideView key={`${s.deckId}:${s.slide.id}`} slide={s.slide} present scope={`lesson:${planId}:${s.deckId}`} />}
          {s?.kind === "sim" && <iframe key={s.simId} title={s.label} src={`/interactives/${s.simId}`} className="h-full w-full border-0 bg-white" data-testid="pc-sim" />}
          {s?.kind === "file" && (
            <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center" data-testid="pc-file">
              <p className="text-sm font-bold uppercase tracking-wide text-[var(--deck-soft)]">{s.blockType} · hand out</p>
              <h2 className="max-w-3xl font-display text-4xl font-bold">{s.label}</h2>
              <button type="button" onClick={() => openFile(s.resource)} className="inline-flex min-h-[60px] items-center gap-2 rounded-xl bg-white px-8 text-lg font-bold text-[#14233a]" data-testid="pc-open-file"><ExternalLink size={20} /> Open to print or show</button>
              {flash && <p className="text-sm text-amber-300" role="status">{flash}</p>}
            </div>)}
          {s?.kind === "questions" && (
            <div className="mx-auto flex h-full max-w-4xl flex-col gap-4 overflow-auto p-8" data-testid="pc-questions">
              <h2 className="font-display text-3xl font-bold">{s.label}</h2>
              {s.questions.length === 0 ? <p className="text-lg text-[var(--deck-soft)]">These questions are not available right now.</p>
                : <ol className="list-decimal space-y-5 pl-7 text-[clamp(1.2rem,2.2vw,2rem)] leading-snug">{s.questions.map((qn) => <li key={qn.id}>{typeof qn.questionText === "string" ? qn.questionText : "Question"}{qn.marks ? <span className="ml-2 text-base text-[var(--deck-soft)]">[{qn.marks}]</span> : null}</li>)}</ol>}
            </div>)}
          {s?.kind === "text" && <div className="flex h-full flex-col items-center justify-center gap-4 p-10 text-center"><p className="text-sm font-bold uppercase tracking-wide text-[var(--deck-soft)]">{s.blockType}</p><h2 className="max-w-3xl font-display text-4xl font-bold">{s.label}</h2>{s.body ? <p className="max-w-3xl whitespace-pre-line text-2xl leading-snug">{s.body}</p> : null}</div>}
        </main>
        {list && (
          <nav className="tw-present-outline w-[min(36vw,300px)] shrink-0 overflow-auto border-l border-[var(--deck-line)] p-3" aria-label="Today's lesson" data-testid="pc-outline">
            <p className="px-1 pb-2 text-xs font-bold uppercase tracking-widest text-[var(--deck-soft)]">Today’s lesson</p>
            <ol className="flex flex-col gap-2">{groups.map((g, k) => { const end = groups[k + 1]?.index ?? n; const cur = k === gi; const done = k < gi; const isFile = steps[g.index].kind === "file";
              return <li key={g.blockId}><button type="button" onClick={() => {go(g.index);if(window.matchMedia("(max-width:767px)").matches)setList(false);}} aria-current={cur ? "step" : undefined} data-testid="pc-item" data-state={cur ? "current" : done ? "done" : "next"} className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${cur ? "border-[#4a76ff] bg-[#12203d]" : "border-[var(--deck-line)]"}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-green-600 text-white" : cur ? "bg-[#4a76ff] text-white" : "bg-[#1b2b4a]"}`}>{done ? <Check size={14} /> : k + 1}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{g.title}</span><span className="block truncate text-xs text-[var(--deck-soft)]">{sub(g, steps, end)}</span></span>
                {isFile && <span className="rounded-md bg-[#222f47] px-2 py-0.5 text-[11px] font-bold text-[#9fb0cf]">PRINT</span>}</button></li>; })}</ol>
          </nav>)}
      </div>
      {finishError&&<p role="alert" className="px-4 py-1 text-xs text-amber-300">{finishError}</p>}
      {fullError&&<p role="status" className="px-4 text-xs text-white/75">{fullError}</p>}
      <footer className="flex items-center justify-between gap-3 border-t border-[var(--deck-line)] px-4 py-3">
        <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="flex min-h-[56px] min-w-[84px] sm:min-w-[120px] items-center justify-center gap-2 rounded-xl border border-[var(--deck-line)] text-lg font-semibold disabled:opacity-40" data-testid="pc-back"><ChevronLeft /> Back</button>
        <p className="text-sm text-[var(--deck-soft)]"><span data-testid="pc-counter">{n ? `${i + 1} / ${n}` : "0 / 0"}</span>{here ? <span className="hidden sm:inline"> · Item {gi + 1} of {groups.length}</span> : null}</p>
        <button type="button" disabled={!n||saving} onClick={() => (last ? finish() : go(i + 1))} className="flex min-h-[56px] min-w-[84px] sm:min-w-[140px] items-center justify-center gap-2 rounded-xl bg-[#2647C4] text-lg font-semibold text-white disabled:opacity-40" data-testid="pc-next">{last ? (saving?"Saving…":"Finish lesson") : <>Next <ChevronRight /></>}</button>
      </footer>
    </div>
  );
}
