import "../../../styles/student-workspace.css";
import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { CheckCircle2, XCircle, HelpCircle, ArrowRight } from "lucide-react";
import { supabase } from "../../../lib/supabaseClient.js";
import { getChallengeQuestions } from "../../../lib/challengeService.js";
import { hydrateChallengeQuestions, getCanonicalReviewContent } from "../../../lib/canonicalQuestions.js";
import { getFirstConceptIdForSubtopicCode } from "../../../lib/learn-tree.js";
import { refreshPredictionSnapshot } from "../../../lib/progressAnalytics.js";
import ELabLoader from "../../../components/ui/ELabLoader.jsx";
import Button from "../../../components/ui/Button.jsx";

function formatDuration(seconds) {
  if (!seconds) return "\u2014";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

export default function ChallengeReport() {
  const { challengeId } = useParams();
  const navigate = useNavigate();
  const [challenge, setChallenge] = useState(null);
  const [rows, setRows] = useState([]);
  const [questionsMap, setQuestionsMap] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);const [loadError,setLoadError]=useState("");const [retry,setRetry]=useState(0);

  useEffect(() => {
    let live=true;setLoading(true);setLoadError("");setReviewing(false);
    if (!supabase){setLoading(false);setLoadError("Assessment service unavailable.");return;}
    Promise.all([
      supabase.from("student_challenges").select("*").eq("id", challengeId).single(),
      getChallengeQuestions(challengeId),
    ]).then(async ([{ data: c,error }, qRows]) => {
      if(error||!c)throw Error("Report unavailable.");
      // Same rule as ChallengeSession: pinned rows are hydrated from
      // their exact question_versions snapshot, never the legacy JS bank
      // merely because an id matches — the report must show exactly what
      // server-side marking actually marked, not a coincidentally
      // similar current question.
      const hydrated = await hydrateChallengeQuestions(qRows);

      // For a SUBMITTED canonical challenge, merge in the secure
      // post-submission review content (correct answer + explanation) —
      // fetched once via the RPC, never by querying
      // question_version_secrets directly. Pre-submission or for legacy
      // rows, this is skipped entirely and the hydrated (secret-free)
      // content stands as-is.
      const isCanonical = qRows.length > 0 && qRows.every((r) => r.question_version_id != null);
      if (isCanonical && c.status === "submitted") {
        const reviewRows = await getCanonicalReviewContent(challengeId);
        const reviewByQuestionId = Object.fromEntries(reviewRows.map((r) => [r.question_id, r]));
        for (const row of qRows) {
          const review = reviewByQuestionId[row.question_id];
          if (!review) continue;
          const existing = hydrated.get(row.id);
          if (!existing) continue;
          hydrated.set(row.id, {
            ...existing,
            correctAnswer: review.correct_answer_data?.value ?? existing.correctAnswer,
            correctStructure: cleanMolecule(review.correct_answer_data?.structure) ?? null, // model drawing for "Draw a structure" questions
            explanation: review.explanation ?? existing.explanation,
            markscheme: review.markscheme ?? existing.markscheme,
          });
        }
      }

      if(!live)return;
      setQuestionsMap(hydrated);
      setChallenge(c);
      setRows(qRows);
    }).catch(()=>{if(live)setLoadError("Could not load this assessment report. Please try again.");}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  }, [challengeId,retry]);

  // Best-effort, non-blocking: refreshes the Estimated IB Grade snapshot
  // after a genuine submission. Deliberately isolated from the data load
  // above and from challengeService.js entirely -- a failure here is
  // swallowed and can never affect the Challenge report itself, and
  // refreshPredictionSnapshot() only ever writes a new snapshot row when
  // the estimate has actually changed, so revisiting this report later
  // doesn't create duplicate snapshots.
  const snapshotRefreshedRef = useRef(false);
  useEffect(() => {
    if (!challenge || challenge.status !== "submitted" || snapshotRefreshedRef.current) return;
    snapshotRefreshedRef.current = true;
    refreshPredictionSnapshot(challenge.level).catch(() => {});
  }, [challenge]);

  const byTopic = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (!map.has(r.topic_code)) map.set(r.topic_code, { correct: 0, total: 0 });
      const entry = map.get(r.topic_code);
      entry.total += 1;
      if (r.is_correct) entry.correct += 1;
    }
    return [...map.entries()].map(([code, { correct, total }]) => ({ code, correct, total, pct: Math.round((correct / total) * 100) }));
  }, [rows]);

  const strengths = byTopic.filter((t) => t.pct >= 75);
  const areasToReview = byTopic.filter((t) => t.pct < 50);

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><ELabLoader /></div>;
  if(loadError)return <div className="p-10 text-center"><p role="alert" className="text-[var(--color-coral)]">{loadError}</p><button className="sw-control mt-4" onClick={()=>setRetry(n=>n+1)}>Retry report</button></div>;
  if (!challenge) return <p className="p-10 text-center text-sm text-[var(--color-ink-faint)]">Challenge not found.</p>;

  const pct = challenge.max_score > 0 ? Math.round((challenge.score / challenge.max_score) * 100) : null;

  if (reviewing) {
    return <ReviewAnswers rows={rows} questionsMap={questionsMap} onBack={() => setReviewing(false)} />;
  }

  return (
    <div className="sw-report mx-auto max-w-3xl px-4 sm:px-6 py-8">
      <h1 className="elab-ui-page-title font-display text-2xl font-bold text-[var(--color-ink)]">Challenge complete</h1>
      <div className="sw-panel mt-4 flex flex-wrap items-end gap-3 p-5">
        <p className="font-display text-4xl font-semibold text-[var(--color-ink)]">{challenge.score ?? 0} / {challenge.max_score ?? 0}</p>
        {pct != null && <p className="pb-1 text-lg text-[var(--color-ink-faint)]">{pct}%</p>}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="sw-panel p-4"><p className="text-xs text-[var(--color-ink-faint)]">Time</p><p className="mt-1 text-lg font-semibold text-[var(--color-ink)]">{formatDuration(challenge.duration_seconds)}</p></div>
        <div className="sw-panel p-4"><p className="text-xs text-[var(--color-ink-faint)]">Questions</p><p className="mt-1 text-lg font-semibold text-[var(--color-ink)]">{challenge.question_count}</p></div>
      </div>

      <p className="mt-8 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Performance by Topic</p>
      <div className="mt-3 flex flex-col gap-2">
        {byTopic.map((t) => (
          <div key={t.code} className="sw-panel p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-[var(--color-ink)]">{t.code}</span>
              <span className="text-[var(--color-ink-faint)]">{t.correct} / {t.total} &middot; {t.pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-line)]"><div className="h-full rounded-full bg-[var(--color-indigo)]" style={{ width: `${t.pct}%` }} /></div>
          </div>
        ))}
      </div>

      {(strengths.length > 0 || areasToReview.length > 0) && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {strengths.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-teal)]">Strengths</p>
              {strengths.map((t) => <p key={t.code} className="mt-1.5 text-sm text-[var(--color-ink-soft)]">{t.code} <span className="text-xs text-[var(--color-ink-faint)]">— strong performance</span></p>)}
            </div>
          )}
          {areasToReview.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-amber)]">Areas to Review</p>
              {areasToReview.map((t) => <p key={t.code} className="mt-1.5 text-sm text-[var(--color-ink-soft)]">{t.code} <span className="text-xs text-[var(--color-ink-faint)]">— more practice recommended</span></p>)}
            </div>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={() => setReviewing(true)}>Review Answers</Button>
        <Button variant="secondary" onClick={() => navigate("/student/solve")}>Back to Assess</Button>
      </div>
    </div>
  );
}

import SelfMark from "../../../components/answer/SelfMark.jsx";
import MoleculeView from "../../../components/answer/MoleculeView.jsx";
import { cleanMolecule, formula, sameMolecule } from "../../../lib/molecule.js";

function ReviewAnswers({ rows, questionsMap, onBack }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <button type="button" onClick={onBack} className="text-sm text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]">&larr; Back to report</button>
      <h1 className="elab-ui-page-title mt-3 font-display text-2xl font-semibold text-[var(--color-ink)]">Review Answers</h1>

      <div className="mt-6 flex flex-col gap-5">
        {rows.map((row) => {
          const q = questionsMap.get(row.id);
          if (!q) return null;
          const conceptId = getFirstConceptIdForSubtopicCode(row.topic_code);
          const status = row.is_correct === true ? "correct" : row.is_correct === false ? "incorrect" : "review";
          return (
            <div key={row.id} className="rounded-lg border border-[var(--color-line)] p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-[var(--color-ink)]">{q.questionText}</p>
                {status === "correct" && <CheckCircle2 size={16} className="shrink-0 text-[var(--color-teal)]" />}
                {status === "incorrect" && <XCircle size={16} className="shrink-0 text-[var(--color-coral)]" />}
                {status === "review" && <HelpCircle size={16} className="shrink-0 text-[var(--color-amber)]" />}
              </div>
              {cleanMolecule(row.student_answer)?.atoms.length > 0 ? (
                <div className="mt-2" data-testid="review-structure">
                  <p className="text-xs text-[var(--color-ink-faint)]">Your structure{row.student_answer.note ? ` (${row.student_answer.note})` : ""}: <span className="font-semibold text-[var(--color-ink-soft)]">{formula(cleanMolecule(row.student_answer))}</span></p>
                  <MoleculeView molecule={row.student_answer} maxHeight={170} className="mt-1 rounded border border-[var(--color-line)] bg-white" label="Your drawn structure" />
                  {q.correctStructure && <>
                    <p className="mt-2 text-xs text-[var(--color-ink-faint)]">Model structure: <span className="font-semibold text-[var(--color-ink-soft)]">{formula(q.correctStructure)}</span>{" "}
                      <span className={sameMolecule(cleanMolecule(row.student_answer), q.correctStructure) ? "font-semibold text-[var(--color-teal)]" : "font-semibold text-[var(--color-amber)]"} data-testid="review-structure-match">{sameMolecule(cleanMolecule(row.student_answer), q.correctStructure) ? "Yours is the same molecule \u2713" : "Yours differs \u2013 compare the two and mark yourself below"}</span></p>
                    <MoleculeView molecule={q.correctStructure} maxHeight={170} className="mt-1 rounded border border-[var(--color-line)] bg-white" label="Model structure" />
                  </>}
                </div>
              ) : (
              <p className="mt-2 text-xs text-[var(--color-ink-faint)]">Your answer: <span className="text-[var(--color-ink-soft)]">{typeof row.student_answer === "object" ? JSON.stringify(row.student_answer) : (row.student_answer ?? "\u2014")}</span></p>
              )}
              {status !== "review" && q.correctAnswer && <p className="mt-1 text-xs text-[var(--color-ink-faint)]">Correct answer: <span className="text-[var(--color-ink-soft)]">{q.correctAnswer}</span></p>}
              {row.marks_awarded != null && <p className="mt-1 text-xs text-[var(--color-ink-faint)]">{row.marks_awarded} / {row.marks_possible} marks</p>}
              {q.explanation && <p className="mt-2 text-xs text-[var(--color-ink-soft)]">{q.explanation}</p>}
              {status === "review" && <SelfMark storageKey={row.id} markscheme={q.markscheme} marks={row.marks_possible} />}
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-[var(--color-ink-faint)]">{row.topic_code}</span>
                {conceptId && (
                  <Link to={`/student/learn/${conceptId}`} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-indigo)] hover:underline">
                    Learn This Concept <ArrowRight size={11} />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
