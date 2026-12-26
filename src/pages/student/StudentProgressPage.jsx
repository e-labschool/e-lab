import LoadingState from "../../components/ui/LoadingState.jsx";
import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, TrendingUp, TrendingDown, Minus, Sparkles, Flame, Info, ChevronDown, X, BookOpen, Target, HelpCircle, LayoutGrid, ListTree } from "lucide-react";
import HonoursStrip from "../../components/badges/HonoursStrip.jsx";
import { computeThemeStats } from "../../lib/progressThemes.js";
import { getProgressOverview } from "../../lib/progressAnalytics.js";
import { startNewCycle, gradeRangeForScore } from "../../lib/predictionEngine.js";
import { listPublishedLessonMeta } from "../../lib/learnContentService.js";
import { getLearnCmsCurriculumTree } from "../../data/learnCmsCurriculum.js";
import { practiceTopicPath,publishedLessonForTopic } from "../../lib/workspacePresentation.js";
import "../../styles/student-workspace.css";
import { STATUS_LABELS, PROGRESS_CONFIG } from "../../lib/progressConfig.js";
import Container from "../../components/ui/Container.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

// One colour per topic, reusing the app's EXISTING accent tokens only —
// no new colours invented for this page.
const TOPIC_TEXT = { S1: "var(--color-teal)", S2: "var(--color-indigo)", S3: "var(--color-violet)", R1: "var(--color-amber)", R2: "var(--color-coral)", R3: "var(--color-green)" };
const TOPIC_HEX = { S1: "#2B7A6E", S2: "#3654D6", S3: "#7A4FB0", R1: "#C96A21", R2: "#B85C4A", R3: "#4B7A3D" };
const STATUS_TONE = { strong: "teal", revisit: "amber", performing_well: "indigo", priority: "coral", practise: "violet", not_assessed: "neutral", not_started: "neutral" };

export default function StudentProgressPage() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const studentLevel = profile?.level;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [view, setView] = useState(() => { try { return sessionStorage.getItem("elab:progress-view") === "topic" ? "topic" : "syllabus"; } catch { return "syllabus"; } });
  const chooseView = (v) => { setView(v); try { sessionStorage.setItem("elab:progress-view", v); } catch { /* storage unavailable */ } };
  const [loadError,setLoadError]=useState("");const [lessons,setLessons]=useState([]);const [retry,setRetry]=useState(0);

  const reload = useCallback(()=>setRetry(n=>n+1),[]);
  useEffect(()=>{
    let live=true;setLoading(true);setLoadError("");setData(null);setLessons([]);
    Promise.all([getProgressOverview(studentLevel),listPublishedLessonMeta(studentLevel||"SL").catch(()=>[])])
      .then(([overview,meta])=>{if(live){setData(overview);setLessons(meta);}})
      .catch(()=>{if(live)setLoadError("Could not load your progress. Your saved work has not been changed.");})
      .finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[studentLevel,user?.id,retry]);

  useEffect(()=>{const focus=()=>reload();window.addEventListener("focus",focus);return()=>window.removeEventListener("focus",focus);},[reload]);

  if (loading) {
    return <LoadingState className="min-h-[50vh]" label="Loading progress" />;
  }

  if(loadError||!data)return <Container className="py-10"><div className="sw-panel p-6"><p role="alert">{loadError||"Progress is temporarily unavailable."}</p><Button className="mt-4" onClick={reload}>Retry</Button></div></Container>;
  const curriculum=getLearnCmsCurriculumTree();
  const lessonFor=code=>publishedLessonForTopic(lessons,curriculum,code,studentLevel);
  const hasAnyLearn = data.overallLearnedPercent > 0;
  const hasAnySolve = data.overallAssessedPercent != null;

  return (
    <Container className="sw-progress py-8 md:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="elab-ui-page-title font-display text-[32px] font-bold tracking-tight text-[var(--color-ink)]">Your Progress</h1><p className="mt-1.5 text-[15px] text-[var(--color-ink-soft)]">Track independent learning and practice. Class assignment marks are separate.</p></div><div className="flex flex-wrap items-center gap-4"><HonoursStrip overview={data} width={300} /><Link to="/student/classes?view=marks" className="sw-control">Class marks & feedback <ChevronRight size={15}/></Link></div></div>

      {/* Top summary metrics */}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard tone="indigo" icon={BookOpen} value={hasAnyLearn ? `${data.overallLearnedPercent}%` : "0%"} label="Learning Progress" />
        <MetricCard tone="teal" icon={Target} value={data.accuracy != null ? `${data.accuracy}%` : "\u2014"} label="Marked Accuracy" />
        <MetricCard tone="violet" icon={HelpCircle} value={data.questionsAttempted} label="Questions Attempted" />
        <MetricCard tone="amber" icon={Flame} value={`${data.streak?.current_streak ?? 0} Day${(data.streak?.current_streak ?? 0) === 1 ? "" : "s"}`} label="Challenge Streak" />
      </div>

      {data.markBreakdown&&<div className="mt-3 flex flex-wrap gap-2 text-xs text-[var(--color-ink-soft)]">{[["Auto-marked","auto"],["Self-checked","self"],["Teacher-confirmed","teacher"],["Historical","legacy"]].filter(([,k])=>data.markBreakdown[k].max>0).map(([label,k])=><span key={k} className="sw-panel px-3 py-2">{label} {data.markBreakdown[k].marks}/{data.markBreakdown[k].max}</span>)}{data.markBreakdown.pending>0&&<span className="sw-panel px-3 py-2">{data.markBreakdown.pending} marks pending</span>}</div>}
      {data.learnCheckMarkBreakdown&&["auto","self","teacher"].some(k=>data.learnCheckMarkBreakdown[k].max>0)&&<div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--color-ink-soft)]"><span className="font-semibold self-center">Lesson checks</span>{[["Auto-marked","auto"],["Self-checked","self"],["Teacher-confirmed","teacher"]].filter(([,k])=>data.learnCheckMarkBreakdown[k].max>0).map(([label,k])=><span key={k} className="sw-panel px-3 py-2">{label} {data.learnCheckMarkBreakdown[k].marks}/{data.learnCheckMarkBreakdown[k].max}</span>)}{data.learnCheckMarkBreakdown.pending>0&&<span>{data.learnCheckMarkBreakdown.pending} marks pending</span>}</div>}
      {/* Estimated IB Grade — the visual headline of this page */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)]">
        <GradePlacard prediction={data.prediction} predictionTrend={data.predictionTrend} />
        <SupportingPerformancePanel data={data} />
      </div>

      <PredictionCycleControls userId={user?.id} data={data} onCycleChanged={reload} />

      <ViewSwitch view={view} onChange={chooseView} />

      {view === "topic" ? <TopicView themes={computeThemeStats(data.subtopicStats)} lessonFor={lessonFor} navigate={navigate} /> : (<>
      {/* Syllabus map overview */}
      <div className="mt-8 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {data.topicStats.map((t) => (
          <button
            key={t.code}
            aria-pressed={expanded===t.code} onClick={() => {setExpanded(t.code===expanded?null:t.code);document.getElementById("progress-topic-detail")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}}
            className="rounded-2xl p-3 text-center text-white shadow-[0_6px_12px_-6px_rgba(0,0,0,0.4)] transition-transform hover:-translate-y-px" style={{ background: `linear-gradient(160deg, ${TOPIC_HEX[t.code]}, color-mix(in srgb, ${TOPIC_HEX[t.code]} 70%, #000))` }}
          >
            <p className="text-2xl font-black leading-none">{t.learnedPercent}%</p>
            <p className="mt-1 text-sm font-extrabold">{t.code}</p>
          </button>
        ))}
      </div>

      {/* Two-panel: Learning Progress | Assessment Performance */}
      <div id="progress-topic-detail" className="mt-8 grid gap-5 lg:grid-cols-2 sw-progress-jump">
        {/* LEFT — Learning Progress */}
        <div className="elab-ui-panel rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-[0_1px_2px_rgba(20,30,80,0.05),0_4px_12px_-4px_rgba(20,30,80,0.08)]">
          <p className="text-lg font-bold text-[var(--color-ink)]">Learning Progress</p>
          <p className="text-xs text-[var(--color-ink-faint)]">IB DP Chemistry &middot; {data.overallLearnedPercent}% complete</p>
          <ProgressBar percent={data.overallLearnedPercent} colorHex="#3654D6" className="mt-2" />

          <div className="mt-4 flex flex-col gap-1.5">
            {data.topicStats.map((t) => (
              <div key={t.code}>
                <button aria-expanded={expanded===t.code} onClick={() => setExpanded(t.code === expanded ? null : t.code)} style={{ background: tint(TOPIC_HEX[t.code], 11) }} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:brightness-95/15">
                  <span className="flex items-center gap-2 text-sm font-medium text-[var(--color-ink)]">
                    <ChevronRight size={13} className={`shrink-0 text-[var(--color-ink-faint)] transition-transform ${expanded === t.code ? "rotate-90" : ""}`} />
                    {t.label}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-24"><ProgressBar percent={t.learnedPercent} colorHex={TOPIC_HEX[t.code]} /></span>
                    <span className="w-9 shrink-0 text-right text-xs font-semibold text-[var(--color-ink)]">{t.learnedPercent}%</span>
                  </span>
                </button>
                {expanded === t.code && (
                  <div className="ml-5 flex flex-col gap-1 border-l border-[var(--color-line)] py-1 pl-3">
                    {t.subtopics.map((s) => {
                      const conceptId = lessonFor(s.code);
                      return (
                        <div key={s.code} className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs">
                          <span className="text-[var(--color-ink-soft)]">{s.code} {s.label}</span>
                          <span className="flex items-center gap-2">
                            <span className="font-medium text-[var(--color-ink)]">{s.learnedPercent}%</span>
                            {conceptId && (
                              <Link to={`/student/learn/${conceptId}`} className="font-medium text-[var(--color-indigo)] hover:underline">
                                {s.learnedPercent > 0 ? "Continue" : "Start"}
                              </Link>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
          {!hasAnyLearn && <p className="mt-4 text-sm text-[var(--color-ink-faint)]">Complete a Learn concept to start tracking learning progress.</p>}
        </div>

        {/* RIGHT — Assessment Performance, now with Grade Readiness */}
        <div className="elab-ui-panel rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-[0_1px_2px_rgba(20,30,80,0.05),0_4px_12px_-4px_rgba(20,30,80,0.08)]">
          <p className="text-lg font-bold text-[var(--color-ink)]">Assessment Performance</p>
          <p className="text-xs text-[var(--color-ink-faint)]">{hasAnySolve ? `${data.overallAssessedPercent}% overall` : "Not assessed yet"}</p>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <MiniStat hex="#3654D6" value={data.challengesCompleted} label="Challenges" />
            <MiniStat hex="#7A4FB0" value={data.questionsAttempted} label="Questions" />
            <MiniStat hex="#C96A21" value={data.avgChallengeScore != null ? `${data.avgChallengeScore}%` : "\u2014"} label="Avg. Score" />
          </div>

          <div className="mt-4 flex flex-col gap-1.5">
            {data.topicStats.map((t) => (
              <div key={t.code} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: tint(TOPIC_HEX[t.code], 11) }}>
                <span className="text-sm font-medium text-[var(--color-ink)]">{t.label}</span>
                <span className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--color-ink)]">{t.assessedPercent != null ? `${t.assessedPercent}%` : "\u2014"}</span>
                  <GradeReadinessBadge topic={t} />
                  <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</Badge>
                </span>
              </div>
            ))}
          </div>
          {!hasAnySolve && <p className="mt-4 text-sm text-[var(--color-ink-faint)]">Take your first Challenge to see assessment performance.</p>}
        </div>
      </div>

      </>)}

      {/* Recommended for you */}
      {data.recommendation && (
        <div className="mt-8 rounded-2xl border border-[var(--color-indigo)]/15 bg-gradient-to-br from-[var(--color-indigo-soft)] via-[var(--color-violet-soft)] to-[var(--color-paper-raised)] p-5 shadow-[0_2px_4px_rgba(20,30,80,0.06),0_8px_20px_-6px_rgba(20,30,80,0.12)]">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-indigo)]"><Sparkles size={13} /> Recommended For You</p>
          <p className="mt-1.5 text-lg font-bold text-[var(--color-ink)]">
            {data.recommendation.kind === "strengthen" && `Strengthen ${data.recommendation.subtopic.label}`}
            {data.recommendation.kind === "continue" && `Continue ${data.recommendation.subtopic.label}`}
            {data.recommendation.kind === "challenge" && `Try a Challenge on ${data.recommendation.subtopic.label}`}
          </p>
          <div className="mt-3 flex gap-2.5">
            {data.recommendation.kind === "continue" ? (
              <Button size="sm" onClick={() => { const cid = lessonFor(data.recommendation.subtopic.code); navigate(cid?`/student/learn/${cid}`:"/student/learn"); }}>Continue Learning</Button>
            ) : (
              <Button size="sm" onClick={() => navigate(practiceTopicPath(data.recommendation.subtopic.code))}>Practice Topic</Button>
            )}
          </div>
        </div>
      )}

      {/* Learning x Performance */}
      <div className="elab-ui-panel mt-8 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-[0_1px_2px_rgba(20,30,80,0.05)]">
        <p className="text-lg font-bold text-[var(--color-ink)]">Learning &amp; Performance</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {data.subtopicStats.filter((s) => s.learnedPercent > 0 || s.attemptCount > 0).map((s) => (
            <div key={s.code} className="rounded-lg border border-[var(--color-line)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[var(--color-ink)]">{s.code} {s.label}</span>
                <Badge tone={STATUS_TONE[s.status]}>{STATUS_LABELS[s.status]}</Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--color-ink-faint)]">Learned: {s.learnedPercent}% &middot; Assessment: {s.assessedPercent != null ? `${s.assessedPercent}%` : "\u2014"}</p>
            </div>
          ))}
          {data.subtopicStats.every((s) => s.learnedPercent === 0 && s.attemptCount === 0) && (
            <p className="text-sm text-[var(--color-ink-faint)]">Start learning or take a challenge to see this comparison.</p>
          )}
        </div>
      </div>

      {/* Strengths / Areas to Strengthen — enhanced with Grade Readiness, no duplicate section created */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--color-teal)]/20 bg-[var(--color-teal-soft)] p-5">
          <p className="text-sm font-bold text-[var(--color-teal)]">Your Strengths</p>
          {data.strengths.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-ink-faint)]">No strengths identified yet — keep practising to build evidence.</p>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              {data.strengths.map((s) => (
                <div key={s.code} className="text-sm">
                  <span className="font-medium text-[var(--color-ink)]">{s.code} {s.label}</span>
                  <span className="ml-2 text-xs text-[var(--color-ink-faint)]">{s.assessedPercent}% &middot; {s.attemptCount} questions attempted</span>
                  {s.attemptCount >= PROGRESS_CONFIG.minAttemptsForStrength && (
                    <span className="ml-2 text-xs font-semibold text-[var(--color-teal)]">Grade {gradeRangeForScore(s.assessedPercent).isRange ? `${gradeRangeForScore(s.assessedPercent).low}\u2013${gradeRangeForScore(s.assessedPercent).high}` : gradeRangeForScore(s.assessedPercent).low} readiness</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-[var(--color-amber)]/20 bg-[var(--color-amber-soft)] p-5">
          <p className="text-sm font-bold text-[var(--color-amber)]">Areas to Strengthen</p>
          {data.areasToStrengthen.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-ink-faint)]">No areas flagged yet.</p>
          ) : (
            <div className="mt-2 flex flex-col gap-2.5">
              {data.areasToStrengthen.map((s) => {
                const conceptId = lessonFor(s.code);
                return (
                  <div key={s.code} className="rounded-lg bg-[var(--color-paper-raised)]/60 p-2.5 text-sm">
                    <p className="font-medium text-[var(--color-ink)]">{s.code} {s.label}</p>
                    <p className="text-xs text-[var(--color-ink-faint)]">
                      Learn: {s.learnedPercent}% &middot; Assessment: {s.assessedPercent}%
                      {s.attemptCount >= PROGRESS_CONFIG.minAttemptsForInsight && ` \u00b7 Grade ${gradeRangeForScore(s.assessedPercent).low} readiness`}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {conceptId && <Button size="sm" variant="secondary" onClick={() => navigate(`/student/learn/${conceptId}`)}>Review Concept</Button>}
                      <Button size="sm" onClick={() => navigate(practiceTopicPath(s.code))}>Practice Topic</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {data.areasToStrengthen.length > 0 && (
        <ActionableStatement areasToStrengthen={data.areasToStrengthen} />
      )}

      {/* Question Outcomes — every value here reconciles exactly with the
          top metrics above, since both come from the same computation in
          progressAnalytics.js, not two separately-hand-calculated numbers. */}
      <div className="elab-ui-panel mt-8 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
        <p className="text-sm font-bold text-[var(--color-ink)]">Question Outcomes</p>
        <p className="text-[11px] text-[var(--color-ink-faint)]">
          Across {data.questionsAttempted + data.questionsUnattempted} questions in your submitted challenges
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <OutcomeStat tone="teal" value={data.questionsCorrect} label="Correct" />
          <OutcomeStat tone="coral" value={data.questionsWrong} label="Wrong" />
          <OutcomeStat tone="amber" value={data.questionsNeedsReview} label="Needs Review" />
          <OutcomeStat tone="neutral" value={data.questionsUnattempted} label="Unattempted" />
        </div>
        {data.questionsAttempted + data.questionsUnattempted > 0 && (
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-[var(--color-line)]" role="img" aria-label={`${data.questionsCorrect} correct, ${data.questionsWrong} wrong, ${data.questionsNeedsReview} needing review, ${data.questionsUnattempted} unattempted`}>
            {[
              { count: data.questionsCorrect, color: "var(--color-teal)" },
              { count: data.questionsWrong, color: "var(--color-coral)" },
              { count: data.questionsNeedsReview, color: "var(--color-amber)" },
              { count: data.questionsUnattempted, color: "var(--color-line)" },
            ].map((seg, i) => {
              const total = data.questionsAttempted + data.questionsUnattempted;
              const pct = total > 0 ? (seg.count / total) * 100 : 0;
              return pct > 0 ? <div key={i} style={{ width: `${pct}%`, backgroundColor: seg.color }} /> : null;
            })}
          </div>
        )}
      </div>

      {/* Performance trend + Recent activity */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <div className="elab-ui-panel rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]"><TrendingUp size={15} /> Challenge Performance</p>
          {data.trend.length < 2 ? (
            <p className="mt-3 text-sm text-[var(--color-ink-faint)]">Complete a few more challenges to see a trend.</p>
          ) : (
            <TrendChart points={data.trend} />
          )}
        </div>
        <div className="elab-ui-panel rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
          <p className="text-sm font-bold text-[var(--color-ink)]">Recent Activity</p>
          {data.recentActivity.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--color-ink-faint)]">No activity yet.</p>
          ) : (
            <div className="mt-3 flex flex-col gap-2.5">
              {data.recentActivity.map((e, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  {e.type === "challenge" ? <Flame size={13} className="shrink-0 text-[var(--color-amber)]" /> : <Sparkles size={13} className="shrink-0 text-[var(--color-indigo)]" />}
                  <span className="text-[var(--color-ink-soft)]">{e.label}</span>
                  <span className="ml-auto shrink-0 text-xs text-[var(--color-ink-faint)]">{new Date(e.at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <PreviousCyclesSection allCycles={data.allCycles} activeCycle={data.activeCycle} />
    </Container>
  );
}

// ============================================================
// Estimated IB Grade placard
// ============================================================

const TREND_ICON = { improving: TrendingUp, declining: TrendingDown, stable: Minus };
const TREND_LABEL = { improving: "Improving", declining: "Declining", stable: "Stable" };
const CONFIDENCE_LABEL = { low: "Low Confidence", medium: "Medium Confidence", high: "High Confidence" };

const CONFIDENCE_STYLE = { low: "#f97316", medium: "#d4a006", high: "#16a34a" };

function GradePlacard({ prediction, predictionTrend }) {
  const [showInfo, setShowInfo] = useState(false);
  const shell = "elab-ui-panel relative flex flex-col items-center justify-center rounded-2xl p-6 text-center text-white shadow-[0_14px_26px_-14px_rgba(60,40,160,0.7)]";
  const bg = { background: "linear-gradient(160deg,#4f46e5,#7c3aed)" };

  if (!prediction?.hasEstimate) {
    const remainingChallenges = Math.max(0, (prediction?.requiredChallenges ?? 0) - (prediction?.evidenceChallenges ?? 0));
    return (
      <div className={shell} style={bg} data-testid="grade-placard">
        <p className="text-xs font-bold uppercase tracking-[0.14em] opacity-90">Estimated IB Grade</p>
        <p className="mt-2 font-display text-6xl font-extrabold">&mdash;</p>
        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-1.5 text-sm font-bold">Building estimate</span>
        <p className="mt-3 text-xs font-semibold opacity-90">
          {remainingChallenges > 0 ? `Complete ${remainingChallenges} more Challenge${remainingChallenges === 1 ? "" : "s"}` : "Complete Challenges across more syllabus areas"}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px] font-bold">
          <span className="rounded-xl bg-white/18 px-2.5 py-1">{prediction?.evidenceChallenges ?? 0} / {prediction?.requiredChallenges ?? 3} Challenges</span>
          <span className="rounded-xl bg-white/18 px-2.5 py-1">{prediction?.subtopicsWithEvidence ?? 0} / {prediction?.requiredSyllabusAreas ?? 2} syllabus areas</span>
        </div>
      </div>
    );
  }

  const TrendIcon = predictionTrend ? TREND_ICON[predictionTrend] : null;
  const gradeDisplay = prediction.isRange ? `${prediction.estimatedGradeLow}\u2013${prediction.estimatedGradeHigh}` : prediction.estimatedGrade;
  const lo = prediction.isRange ? prediction.estimatedGradeLow : prediction.estimatedGrade;
  const hi = prediction.isRange ? prediction.estimatedGradeHigh : prediction.estimatedGrade;
  const conf = prediction.confidence;

  return (
    <div className={shell} style={bg} data-testid="grade-placard">
      <p className="text-xs font-bold uppercase tracking-[0.14em] opacity-90">Estimated IB Grade</p>
      <p className="mt-1 font-display font-black leading-none" style={{ fontSize: "5rem" }} data-testid="grade-value">{gradeDisplay}</p>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <span data-testid="confidence-pill" data-confidence={conf} className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-extrabold text-white shadow-md" style={{ background: CONFIDENCE_STYLE[conf] ?? "#64748b" }}>
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-white" />{CONFIDENCE_LABEL[conf]}
        </span>
        {TrendIcon && <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-sm font-bold"><TrendIcon size={14} /> {TREND_LABEL[predictionTrend]}</span>}
      </div>

      <div className="mt-3 flex justify-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6, 7].map((g) => <span key={g} className={`grid h-7 w-8 place-items-center rounded-lg text-xs font-extrabold ${g >= lo && g <= hi ? "bg-white text-[#4f46e5]" : "bg-white/18"}`}>{g}</span>)}
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px] font-bold">
        <span className="rounded-xl bg-white/18 px-2.5 py-1">{prediction.evidenceChallenges} Challenges</span>
        <span className="rounded-xl bg-white/18 px-2.5 py-1">{Math.round(prediction.syllabusCoverage)}% syllabus covered</span>
      </div>

      <button type="button" onClick={() => setShowInfo(true)} className="mt-3 flex items-center gap-1 text-[12px] font-bold underline-offset-2 hover:underline">
        <Info size={13} /> How it works
      </button>

      {showInfo && <InfoModal onClose={() => setShowInfo(false)} />}
    </div>
  );
}

function InfoModal({ onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="elab-ui-panel max-w-sm rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 text-left shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-bold text-[var(--color-ink)]">About your Estimated IB Grade</p>
          <button type="button" onClick={onClose} className="shrink-0 text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"><X size={16} /></button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">
          Your estimated grade is based on your performance in e-Lab Challenges, recent results, question difficulty and syllabus coverage. As you complete more assessments, the estimate becomes more reliable. This is an e-Lab learning estimate and is not an official IB or school predicted grade.
        </p>
        <Button size="sm" className="mt-4" onClick={onClose}>Got it</Button>
      </div>
    </div>
  );
}

function SupportingPerformancePanel({ data }) {
  const { prediction, gradeTrendPoints } = data;
  const gradeSequence = gradeTrendPoints
    .map((s) => (s.estimated_grade != null ? String(s.estimated_grade) : s.estimated_grade_low != null ? `${s.estimated_grade_low}\u2013${s.estimated_grade_high}` : null))
    .filter(Boolean)
    .slice(-6);
  const pct = (v) => (prediction.hasEstimate ? Math.round(v) : null);
  const tiles = [
    { label: "Challenge Performance", value: pct(prediction.overallPerformance), hex: "#3654D6" },
    { label: "Syllabus Coverage", value: pct(prediction.syllabusCoverage), hex: "#1f7a6b" },
    { label: "Recent Performance", value: pct(prediction.recentPerformance), hex: "#C96A21" },
    { label: "Challenges Completed", value: data.challengesCompleted, hex: "#7A4FB0", plain: true },
  ];

  return (
    <div className="elab-ui-panel rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-[0_1px_2px_rgba(20,30,80,0.05),0_4px_12px_-4px_rgba(20,30,80,0.08)]" data-testid="current-performance">
      <p className="text-lg font-bold text-[var(--color-ink)]">Current Performance</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl p-3.5" style={{ background: tint(t.hex, 13), color: t.hex }} data-tile={t.label}>
            <p className="text-3xl font-black leading-none">{t.value == null ? "\u2014" : t.plain ? t.value : `${t.value}%`}</p>
            <p className="mt-1.5 text-[13px] font-bold">{t.label}</p>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full" style={{ background: tint(t.hex, 22) }}><div className="h-full rounded-full" style={{ width: `${t.plain ? Math.min(100, (t.value ?? 0) * 5) : t.value ?? 0}%`, background: t.hex }} /></div>
          </div>
        ))}
      </div>
      {gradeSequence.length >= 2 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-line)] pt-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">Grade trend</p>
          {gradeSequence.map((g, i) => <span key={i} className="rounded-full bg-[var(--color-indigo-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--color-indigo)]">{g}</span>)}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Prediction cycle controls
// ============================================================

function PredictionCycleControls({ userId, data, onCycleChanged }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);
  const { activeCycle, cooldown } = data;

  async function handleConfirmStart() {
    setStarting(true);
    setError(null);
    try {
      await startNewCycle(userId);
      setShowConfirm(false);
      onCycleChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]/60 px-4 py-2.5 text-xs">
      <div className="text-[var(--color-ink-soft)]">
        <span className="font-semibold text-[var(--color-ink)]">Current Prediction Cycle</span>
        {activeCycle ? (
          <span> &middot; Started {new Date(activeCycle.started_at).toLocaleDateString()} &middot; {data.prediction?.evidenceChallenges ?? 0} Challenges</span>
        ) : (
          <span> &middot; Not started yet</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        {!cooldown.allowed && cooldown.availableAt && (
          <span className="text-[var(--color-ink-faint)]">New cycle available {cooldown.availableAt.toLocaleDateString()}</span>
        )}
        <button
          type="button"
          disabled={!cooldown.allowed}
          onClick={() => setShowConfirm(true)}
          className="font-semibold text-[var(--color-indigo)] hover:underline disabled:cursor-not-allowed disabled:text-[var(--color-ink-faint)] disabled:no-underline"
        >
          Start New Cycle
        </button>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !starting && setShowConfirm(false)}>
          <div className="elab-ui-panel max-w-sm rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 text-left shadow-lg" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-bold text-[var(--color-ink)]">Start a new prediction cycle?</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
              Your Learn progress, Challenge history and previous results will remain saved. Only new Challenge performance will be used to build your current Estimated IB Grade.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
              This is useful when you want a fresh measure of your current performance, especially during final DP revision.
            </p>
            {error && <p className="mt-2 text-sm text-[var(--color-coral)]">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => setShowConfirm(false)} disabled={starting}>Cancel</Button>
              <Button size="sm" onClick={handleConfirmStart} disabled={starting}>{starting ? "Starting\u2026" : "Start New Cycle"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PreviousCyclesSection({ allCycles, activeCycle }) {
  const [open, setOpen] = useState(false);
  const previous = allCycles.filter((c) => c.id !== activeCycle?.id);
  if (previous.length === 0) return null;

  return (
    <div className="elab-ui-panel mt-8 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-left">
        <span className="text-sm font-bold text-[var(--color-ink)]">Previous Prediction Cycles</span>
        <ChevronDown size={15} className={`text-[var(--color-ink-faint)] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 flex flex-col gap-2">
          {previous.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm">
              <span className="font-medium text-[var(--color-ink)]">Cycle {c.cycle_number}</span>
              <span className="text-xs text-[var(--color-ink-faint)]">
                {new Date(c.started_at).toLocaleDateString()} &ndash; {c.ended_at ? new Date(c.ended_at).toLocaleDateString() : "Current"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Grade Readiness — reuses the SAME deterministic grade/range logic as
// the main placard (predictionEngine.js), never a separate calculation.
// ============================================================

function ViewSwitch({ view, onChange }) {
  const opt = (id, label, Icon) => (
    <button type="button" role="tab" aria-selected={view === id} onClick={() => onChange(id)} data-view={id}
      className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-extrabold ${view === id ? "bg-[var(--color-indigo)] text-white shadow" : "text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]"}`}>
      <Icon size={16} aria-hidden="true" />{label}
    </button>
  );
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <div role="tablist" aria-label="Progress view" className="inline-flex gap-1 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1 shadow-sm">
        {opt("syllabus", "By syllabus (S1\u2013R3)", ListTree)}{opt("topic", "By topic", LayoutGrid)}
      </div>
      <p className="text-xs font-semibold text-[var(--color-ink-faint)]">{view === "topic" ? "Topics you revise: Acids & bases, Redox, Bonding\u2026" : "The IB syllabus structure."}</p>
    </div>
  );
}

const THEME_STATUS_HEX = { strong: "#2b9d8b", performing_well: "#4f46e5", practise: "#f97316", revisit: "#d97706", priority: "#e11d48", not_assessed: "#64748b", not_started: "#94a3b8" };

function TopicView({ themes, lessonFor, navigate }) {
  const [filter, setFilter] = useState("all");
  const FILTERS = [["all", "All topics"], ["attention", "Needs attention"], ["strong", "Strong"], ["none", "Not started"]];
  const shown = themes.filter((t) => filter === "all" || (filter === "attention" && (t.status === "priority" || t.status === "revisit" || t.status === "practise")) || (filter === "strong" && t.status === "strong") || (filter === "none" && t.status === "not_started"));
  const assessed = themes.filter((t) => t.assessedPercent != null);
  const weakest = [...assessed].sort((a, b) => a.assessedPercent - b.assessedPercent).slice(0, 2);
  const best = [...assessed].sort((a, b) => b.assessedPercent - a.assessedPercent).slice(0, 2);
  return (
    <div className="mt-4" data-testid="topic-view">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter topics">
        {FILTERS.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`min-h-9 rounded-full px-3.5 text-[13px] font-extrabold ${filter === id ? "bg-[var(--color-indigo)] text-white" : "bg-[var(--color-paper-raised)] text-[var(--color-ink-soft)] border border-[var(--color-line)]"}`}>{label}</button>)}
      </div>
      <div className="mt-3 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((t) => {
          const hex = THEME_STATUS_HEX[t.status] ?? "#94a3b8";
          const first = t.subtopics.find((x) => x.learnedPercent < 100) ?? t.subtopics[0];
          const lesson = first ? lessonFor(first.code) : null;
          return (
            <article key={t.id} data-theme={t.id} className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] shadow-[0_6px_14px_-8px_rgba(20,30,80,0.35)]" style={{ borderTop: `7px solid ${t.color}` }}>
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl font-black" style={{ background: tint(t.color, 16), color: t.color }}>{t.glyph}</span>
                  <div className="min-w-0"><p className="font-extrabold leading-tight text-[var(--color-ink)]">{t.label}</p><p className="text-xs font-semibold text-[var(--color-ink-faint)]">{t.codes.join(" \u00b7 ")}</p></div>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <p className="text-4xl font-black leading-none" style={{ color: t.color }} data-testid={`theme-learned-${t.id}`}>{t.learnedPercent}%<span className="ml-1 text-xs font-bold text-[var(--color-ink-faint)]">learned</span></p>
                  <span className="rounded-full px-3 py-1 text-xs font-extrabold text-white" style={{ background: hex }}>{STATUS_LABELS[t.status]}</span>
                </div>
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full" style={{ background: tint(t.color, 18) }}><div className="h-full rounded-full" style={{ width: `${t.learnedPercent}%`, background: t.color }} /></div>
                <div className="mt-2.5 flex justify-between text-xs font-bold text-[var(--color-ink-soft)]">
                  <span>Assessment {t.assessedPercent != null ? `${t.assessedPercent}%` : "\u2014"}</span><span>{t.attemptCount} question{t.attemptCount === 1 ? "" : "s"}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">{t.subtopics.map((x) => <span key={x.code} className="rounded-lg px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(t.color, 12), color: t.color }}>{x.code} {x.learnedPercent}%</span>)}</div>
                <div className="mt-3.5 flex gap-2">
                  {lesson && <button type="button" onClick={() => navigate(`/student/learn/${lesson}`)} className="min-h-9 rounded-xl px-3 text-[13px] font-extrabold text-white" style={{ background: t.color }}>{t.learnedPercent > 0 ? "Continue learning" : "Start learning"}</button>}
                  {first && <button type="button" onClick={() => navigate(practiceTopicPath(first.code))} className="min-h-9 rounded-xl border px-3 text-[13px] font-extrabold" style={{ borderColor: t.color, color: t.color }}>Practise</button>}
                </div>
              </div>
            </article>
          );
        })}
        {shown.length === 0 && <p className="col-span-full rounded-2xl border border-dashed border-[var(--color-line)] p-6 text-center text-sm font-semibold text-[var(--color-ink-faint)]">No topics match this filter yet.</p>}
      </div>
      {assessed.length > 0 && (
        <div className="mt-4 grid gap-3.5 md:grid-cols-2">
          <ThemeList title="Focus next (weakest first)" hex="#e11d48" items={weakest} />
          <ThemeList title="Your strongest topics" hex="#2b9d8b" items={best} />
        </div>
      )}
    </div>
  );
}

function ThemeList({ title, hex, items }) {
  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
      <p className="text-sm font-extrabold text-[var(--color-ink)]">{title}</p>
      <div className="mt-2 flex flex-col gap-2">{items.map((t) => <div key={t.id} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold" style={{ background: tint(hex, 12) }}><span className="text-[var(--color-ink)]">{t.label}</span><span style={{ color: hex }}>{t.assessedPercent}%</span></div>)}</div>
    </div>
  );
}

function GradeReadinessBadge({ topic }) {
  if (topic.assessedPercent == null || topic.attemptCount < PROGRESS_CONFIG.minAttemptsForInsight) {
    return <span className="text-[10px] text-[var(--color-ink-faint)]">More data needed</span>;
  }
  const { low, high, isRange } = gradeRangeForScore(topic.assessedPercent);
  return (
    <span className="rounded-full bg-[var(--color-indigo-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-indigo)]">
      Grade {isRange ? `${low}\u2013${high}` : low}
    </span>
  );
}

function ActionableStatement({ areasToStrengthen }) {
  const eligible = areasToStrengthen.filter((s) => s.attemptCount >= PROGRESS_CONFIG.minAttemptsForInsight);
  const insufficientEvidence = areasToStrengthen.filter((s) => s.attemptCount < PROGRESS_CONFIG.minAttemptsForInsight);
  if (eligible.length === 0 && insufficientEvidence.length === 0) return null;

  const nextGrade = Math.min(7, Math.max(...eligible.map((s) => gradeRangeForScore(s.assessedPercent).high), 5) + 1);
  const parts = [];
  if (eligible.length > 0) parts.push(`Improve performance in ${eligible.map((s) => s.label).join(" and ")}`);
  if (insufficientEvidence.length > 0) parts.push(`complete more assessment evidence in ${insufficientEvidence.map((s) => s.label).join(" and ")}`);

  return (
    <div className="mt-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]/60 p-3 text-sm">
      <span className="font-semibold text-[var(--color-ink)]">To move towards Grade {nextGrade}: </span>
      <span className="text-[var(--color-ink-soft)]">{parts.join(", and ")}.</span>
    </div>
  );
}

const GRADIENTS = { indigo: ["#4f6bff", "#3654d6"], teal: ["#2fb89e", "#1f7a6b"], violet: ["#9b6bf0", "#6d3fb0"], amber: ["#ff9d4d", "#e06a12"] };
function MetricCard({ tone, value, label, icon: Icon }) {
  const [c1, c2] = GRADIENTS[tone];
  return (
    <div className="flex items-center gap-3 rounded-2xl p-3.5 text-white shadow-[0_8px_16px_-8px_rgba(20,30,80,0.45)]" style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }} data-metric={tone}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/25">{Icon && <Icon size={22} aria-hidden="true" />}</span>
      <div><p className="text-2xl font-extrabold leading-none">{value}</p><p className="mt-1 text-[13px] font-semibold opacity-95">{label}</p></div>
    </div>
  );
}

const tint = (hex, pct = 14) => `color-mix(in srgb, ${hex} ${pct}%, var(--color-paper-raised))`;
function MiniStat({ value, label, hex = "#3654D6" }) {
  return (
    <div className="rounded-xl py-2.5" style={{ background: tint(hex), color: hex }}>
      <p className="text-xl font-extrabold">{value}</p>
      <p className="text-[11px] font-bold opacity-90">{label}</p>
    </div>
  );
}

function OutcomeStat({ tone, value, label }) {
  const DOT = { teal: "var(--color-teal)", coral: "var(--color-coral)", amber: "var(--color-amber)", neutral: "var(--color-ink-faint)" };
  return (
    <div className="rounded-lg border border-[var(--color-line)] p-2.5">
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: DOT[tone] }} />
        <p className="text-lg font-bold text-[var(--color-ink)]">{value}</p>
      </div>
      <p className="mt-0.5 text-xs text-[var(--color-ink-faint)]">{label}</p>
    </div>
  );
}

function ProgressBar({ percent, colorHex, className = "" }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-[var(--color-line)] ${className}`}>
      <div className="h-full rounded-full transition-all" style={{ width: `${percent}%`, backgroundColor: colorHex }} />
    </div>
  );
}

function TrendChart({ points }) {
  const w = 320, h = 110, padL = 28, padR = 8, padT = 8, padB = 20;
  const max = 100;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;
  const coords = points.map((p, i) => [padL + i * stepX, padT + plotH - (p.percent / max) * plotH]);
  const path = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const yTicks = [0, 50, 100];

  return (
    <div className="mt-1">
      <p className="text-[11px] text-[var(--color-ink-faint)]">Score (%) over your last {points.length} submitted challenges</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 w-full" role="img" aria-label={`Line chart of challenge score percentage over the last ${points.length} challenges, y-axis 0 to 100 percent`}>
        {yTicks.map((t) => {
          const y = padT + plotH - (t / max) * plotH;
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="var(--color-line)" strokeWidth="1" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="8" fill="var(--color-ink-faint)">{t}%</text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke="#3654D6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3" fill="#3654D6">
            <title>{`Challenge ${i + 1}: ${points[i].percent}%${points[i].date ? ` \u2014 ${new Date(points[i].date).toLocaleDateString()}` : ""}`}</title>
          </circle>
        ))}
        <text x={(padL + w - padR) / 2} y={h - 4} textAnchor="middle" fontSize="8" fill="var(--color-ink-faint)">Challenge (oldest → most recent)</text>
      </svg>
    </div>
  );
}
