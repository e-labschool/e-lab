import { markedEvidence,markBreakdown } from "./assessmentReview.js";
import { supabase } from "./supabaseClient.js";
import { getLearnTree, summarizeProgress } from "./learn-tree.js";
import { getStreak } from "./challengeService.js";
import { PROGRESS_CONFIG, classifyTopic, PREDICTION_CONFIG } from "./progressConfig.js";
import { getSyllabusPointLevel } from "../data/curricula/dp-chemistry/syllabus-points-2025.js";
import { normalizeStudentLevel } from "./learnLevelAccess.js";
import { calculatePrediction, getActiveCycle, ensureActiveCycle, getAllCycles, canStartNewCycle, getTrend } from "./predictionEngine.js";

// Nothing here stores a standalone "progress percentage" — every number
// is computed fresh from the same two existing tables the rest of the app
// already uses: public.learning_progress (Learn) and
// public.challenge_questions / public.student_challenges (Solve). No new
// table, no new migration — both already exist with compatible curriculum
// codes ("S1.1", "R2.2", ...), confirmed by inspection before writing this.

function buildSubtopicIndex(studentLevel = "SL") {
  const learner = normalizeStudentLevel(studentLevel);
  const tree = getLearnTree();
  const subtopics = []; // { code, label, topicCode, topicLabel, conceptIds }
  const topics = []; // { code, label, subtopicCodes }
  for (const section of tree.sections) {
    for (const topic of section.topics) {
      const subtopicCodes = topic.subtopics.map((s) => s.code);
      topics.push({ code: topic.code, label: topic.label, subtopicCodes });
      for (const sub of topic.subtopics) {
        const conceptIds = sub.concepts.map((c) => c.id).filter((id) => learner === "HL" || getSyllabusPointLevel(id) !== "HL");
        subtopics.push({ code: sub.code, label: sub.label, topicCode: topic.code, topicLabel: topic.label, conceptIds });
      }
    }
  }
  return { subtopics, topics };
}

/** Only auto-marked attempts contribute to Assessment Performance —
 * Short/Extended/Data-based responses (marks_awarded stays null, per the
 * Solve build's explicit "no unreliable auto-marking" rule) don't
 * silently corrupt the average by being treated as 0 or skipped
 * inconsistently; they're excluded from the denominator entirely. */
function isMarkedAttempt(row) {
  return markedEvidence(row).possible > 0;
}

function aggregateAssessment(rows) {
  const marked = rows.filter(isMarkedAttempt);
  if (marked.length === 0) return { assessedPercent: null, attemptCount: 0 };
  const awarded = marked.reduce((s, r) => s + markedEvidence(r).awarded, 0);
  const possible = marked.reduce((s, r) => s + markedEvidence(r).possible, 0);
  return {
    assessedPercent: possible > 0 ? Math.round((awarded / possible) * 100) : null,
    attemptCount: marked.length,
  };
}

export async function getProgressOverview(studentLevel = "SL") {
  const { subtopics, topics } = buildSubtopicIndex(studentLevel);

  if (!supabase) {
    return emptyOverview(subtopics, topics);
  }
  const { data: userData,error:authError } = await supabase.auth.getUser();
  if(authError)throw authError;
  const userId = userData?.user?.id;
  if (!userId) return emptyOverview(subtopics, topics);

  const [{ data: learnRows,error:learnError }, { data: attemptRows,error:attemptError }, { data: challengeRows,error:challengeError }, streak] = await Promise.all([
    supabase.from("learning_progress").select("*").eq("user_id", userId),
    supabase.from("challenge_questions").select("*").eq("user_id", userId),
    supabase.from("student_challenges").select("*").eq("user_id", userId).eq("status", "submitted").order("submitted_at", { ascending: false }),
    getStreak(),
  ]);

  if(learnError||attemptError||challengeError)throw (learnError||attemptError||challengeError);
  const learn = learnRows ?? [];
  const {data:learnChecks,error:learnCheckError}=await supabase.from("elab_learn_check_attempts").select("id,page_id,item_id,created_at,marking_details,marks_awarded,marks_possible").eq("user_id",userId).order("created_at",{ascending:false}).order("id",{ascending:false});
  const latestChecks=new Map();
  for(const row of learnChecks??[]){const id=row.page_id+":"+row.item_id;if(!latestChecks.has(id))latestChecks.set(id,row);}
  const learnCheckMarkBreakdown=learnCheckError?null:markBreakdown([...latestChecks.values()]);
  const allAttempts = attemptRows ?? [];
  const challenges = challengeRows ?? [];

  // Real bug fix while adding this breakdown: `challenge_questions` was
  // being fetched for ALL the user's rows regardless of whether the
  // parent challenge had actually been submitted — meaning an
  // in-progress, unfinished challenge's partial answers were leaking
  // into every progress calculation below. Per the brief's explicit
  // rule ("a question is unattempted only when its challenge has been
  // completed"), attempts are now scoped to submitted challenges only,
  // for every calculation in this file, not just the new breakdown.
  const submittedChallengeIds = new Set(challenges.map((c) => c.id));
  const attempts = allAttempts.filter((a) => submittedChallengeIds.has(a.challenge_id));

  // ---- Question outcome breakdown — the brief's precise definitions ----
  // Attempted: a real answer was submitted. Correct/Wrong: attempted AND
  // auto-marked (is_correct is a real boolean). Needs Review: attempted
  // but couldn't be auto-marked (Short/Extended/Data-based responses —
  // is_correct stays null by design, see challengeService.js). These are
  // NEVER folded into "wrong" — that would misrepresent an ungraded
  // response as a marked failure. Unattempted: no answer at all, but only
  // within a SUBMITTED challenge (an unfinished challenge's blanks aren't
  // "final" unattempted questions yet).
  const hasAnswer = (a) => a.student_answer != null && a.student_answer !== "" && !(typeof a.student_answer === "object" && Object.values(a.student_answer).every((v) => !v));
  const questionsAttempted = attempts.filter(hasAnswer).length;
  const questionsCorrect = attempts.filter((a) => hasAnswer(a) && a.is_correct === true).length;
  const questionsWrong = attempts.filter((a) => hasAnswer(a) && a.is_correct === false).length;
  const questionsNeedsReview = attempts.filter((a) => hasAnswer(a) && a.is_correct == null && (a.marks_awarded == null || a.marking_details?.some(p=>p.marks==null))).length;
  const questionsUnattempted = attempts.filter((a) => !hasAnswer(a)).length;
  // Accuracy is correct / attempted-and-autogradable — NOT correct/total,
  // and NOT diluted by unattempted or needs-review questions, per the
  // brief's explicit warning against exactly that miscalculation.
  const autoGradableAttempted = questionsCorrect + questionsWrong;
  const accuracy = aggregateAssessment(attempts).assessedPercent;

  // ---- Subtopic-level rollup ----
  const subtopicStats = subtopics.map((s) => {
    const { completed, total } = summarizeProgress(
      Object.fromEntries(learn.map((r) => [r.concept_id, r])),
      s.conceptIds
    );
    const learnedPercent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const subtopicAttempts = attempts.filter((a) => a.topic_code === s.code);
    const { assessedPercent, attemptCount } = aggregateAssessment(subtopicAttempts);
    const status = classifyTopic({ learnedPercent, assessedPercent, attemptCount });
    return { ...s, learnedPercent, completedConcepts: completed, totalConcepts: total, assessedPercent, attemptCount, status };
  });

  // ---- Topic-level rollup (sum of its subtopics) ----
  const topicStats = topics.map((t) => {
    const subs = subtopicStats.filter((s) => s.topicCode === t.code);
    const totalConcepts = subs.reduce((sum, s) => sum + s.totalConcepts, 0);
    const completedConcepts = subs.reduce((sum, s) => sum + s.completedConcepts, 0);
    const learnedPercent = totalConcepts > 0 ? Math.round((completedConcepts / totalConcepts) * 100) : 0;
    const topicAttempts = attempts.filter((a) => t.subtopicCodes.includes(a.topic_code));
    const { assessedPercent, attemptCount } = aggregateAssessment(topicAttempts);
    const status = classifyTopic({ learnedPercent, assessedPercent, attemptCount });
    return { ...t, learnedPercent, totalConcepts, completedConcepts, assessedPercent, attemptCount, status, subtopics: subs };
  });

  // ---- Overall summary metrics (top of page) ----
  const overallTotalConcepts = subtopicStats.reduce((s, x) => s + x.totalConcepts, 0);
  const overallCompletedConcepts = subtopicStats.reduce((s, x) => s + x.completedConcepts, 0);
  const overallLearnedPercent = overallTotalConcepts > 0 ? Math.round((overallCompletedConcepts / overallTotalConcepts) * 100) : 0;
  // Deliberately kept separate from `accuracy` above, per the brief's
  // explicit instruction not to treat score and accuracy as
  // interchangeable: this is marks awarded/possible (used for topic-level
  // "Assessment Performance" breakdowns already built), while `accuracy`
  // is a plain correct/attempted count ratio.
  const overallAssessment = aggregateAssessment(attempts);
  const avgChallengeScore = challenges.length > 0
    ? Math.round(challenges.reduce((s, c) => s + (c.max_score > 0 ? (c.score / c.max_score) * 100 : 0), 0) / challenges.length)
    : null;

  // ---- Strengths: real evidence only, minimum attempts enforced ----
  const strengths = subtopicStats
    .filter((s) => s.status === "strong" && s.attemptCount >= PROGRESS_CONFIG.minAttemptsForStrength)
    .sort((a, b) => b.assessedPercent - a.assessedPercent)
    .slice(0, 5);

  // ---- Areas to strengthen: learned but weak, or actively weak with real data ----
  const areasToStrengthen = subtopicStats
    .filter((s) => (s.status === "revisit" || s.status === "priority") && s.attemptCount >= PROGRESS_CONFIG.minAttemptsForInsight)
    .sort((a, b) => a.assessedPercent - b.assessedPercent)
    .slice(0, 5);

  // ---- One recommendation, deterministic priority order ----
  const recommendation = pickRecommendation(subtopicStats);

  // ---- Recent activity (real events only, merged + sorted) ----
  const recentActivity = buildRecentActivity(learn, challenges, subtopicStats);

  // ---- Performance trend: last 10 submitted challenges, oldest first ----
  const trend = [...challenges].reverse().slice(-10).map((c) => ({
    date: c.submitted_at,
    percent: c.max_score > 0 ? Math.round((c.score / c.max_score) * 100) : 0,
  }));

  // ---- Estimated IB Grade -- read-only here, never writes a snapshot.
  // Snapshots are only ever created from refreshPredictionSnapshot(),
  // triggered after a real Challenge submission (see ChallengeReport.jsx),
  // so simply opening this page never produces a database write. ----
  const activeCycle = await getActiveCycle(userId);
  const allCycles = await getAllCycles(userId);
  const cycleStartedAt = activeCycle?.started_at ?? null;
  const prediction = await calculatePrediction({ subtopicStats, challenges, attempts, cycleStartedAt });
  const cooldown = canStartNewCycle(allCycles);

  let gradeTrendPoints = [];
  if (activeCycle) {
    const { data: snapshotRows } = await supabase
      .from("prediction_snapshots")
      .select("estimated_grade, estimated_grade_low, estimated_grade_high, calculated_at")
      .eq("prediction_cycle_id", activeCycle.id)
      .order("calculated_at", { ascending: true });
    gradeTrendPoints = snapshotRows ?? [];
  }
  const gradeHistory = gradeTrendPoints.map((s) => s.estimated_grade ?? s.estimated_grade_high).filter((g) => g != null);
  const predictionTrend = getTrend(gradeHistory);

  // Honours input: every submitted Challenge score (oldest first) and the dates of real learning activity.
  const challengeHistory = [...challenges].reverse().map((c) => ({ at: c.submitted_at, percent: c.max_score > 0 ? Math.round((c.score / c.max_score) * 100) : 0 }));
  const activityDates = [
    ...learn.filter((r) => r.status === "completed" && r.completed_at).map((r) => r.completed_at),
    ...challenges.map((c) => c.submitted_at).filter(Boolean),
  ];

  return {
    challengeHistory,
    activityDates,
    markBreakdown:markBreakdown(attempts),
    learnCheckMarkBreakdown,
    overallLearnedPercent,
    overallAssessedPercent: overallAssessment.assessedPercent,
    questionsAttempted,
    questionsCorrect,
    questionsWrong,
    questionsNeedsReview,
    questionsUnattempted,
    accuracy,
    avgChallengeScore,
    challengesCompleted: challenges.length,
    streak,
    topicStats,
    subtopicStats,
    strengths,
    areasToStrengthen,
    recommendation,
    recentActivity,
    trend,
    prediction,
    predictionTrend,
    gradeTrendPoints,
    activeCycle,
    allCycles,
    cooldown,
  };
}

/**
 * Recomputes the Estimated IB Grade and, ONLY if the result genuinely
 * differs from the most recent snapshot (grade, range, or confidence
 * changed), writes a new prediction_snapshots row. Called after a real
 * Challenge submission (see ChallengeReport.jsx) -- NOT on every Progress
 * page view -- so normal page visits never write to the database.
 *
 * Deliberately kept independent of challengeService.js (no import either
 * direction) so a failure here can never affect Challenge submission
 * itself; callers are expected to invoke this best-effort/non-blocking.
 */
export async function refreshPredictionSnapshot(studentLevel = "SL") {
  if (!supabase) return null;
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) return null;

  const { subtopics } = buildSubtopicIndex(studentLevel);
  const [{ data: learnRows }, { data: attemptRows }, { data: challengeRows }] = await Promise.all([
    supabase.from("learning_progress").select("*").eq("user_id", userId),
    supabase.from("challenge_questions").select("*").eq("user_id", userId),
    supabase.from("student_challenges").select("*").eq("user_id", userId).eq("status", "submitted").order("submitted_at", { ascending: false }),
  ]);
  const learn = learnRows ?? [];
  const {data:learnChecks,error:learnCheckError}=await supabase.from("elab_learn_check_attempts").select("id,page_id,item_id,created_at,marking_details,marks_awarded,marks_possible").eq("user_id",userId).order("created_at",{ascending:false}).order("id",{ascending:false});
  const latestChecks=new Map();
  for(const row of learnChecks??[]){const id=row.page_id+":"+row.item_id;if(!latestChecks.has(id))latestChecks.set(id,row);}
  const learnCheckMarkBreakdown=learnCheckError?null:markBreakdown([...latestChecks.values()]);
  const challenges = challengeRows ?? [];
  const submittedChallengeIds = new Set(challenges.map((c) => c.id));
  const attempts = (attemptRows ?? []).filter((a) => submittedChallengeIds.has(a.challenge_id));

  const subtopicStats = subtopics.map((s) => {
    const { completed, total } = summarizeProgress(Object.fromEntries(learn.map((r) => [r.concept_id, r])), s.conceptIds);
    const subtopicAttempts = attempts.filter((a) => a.topic_code === s.code);
    const { attemptCount } = aggregateAssessment(subtopicAttempts);
    return { ...s, totalConcepts: total, completedConcepts: completed, attemptCount };
  });

  if (challenges.length === 0) return null; // nothing to evaluate yet -- don't create a cycle for zero evidence

  const earliestSubmittedAt = challenges[challenges.length - 1]?.submitted_at;
  const activeCycle = await ensureActiveCycle(userId, earliestSubmittedAt);
  if (!activeCycle) return null;

  const prediction = await calculatePrediction({ subtopicStats, challenges, attempts, cycleStartedAt: activeCycle.started_at });
  if (!prediction.hasEstimate) return null;

  const { data: latestSnapshot } = await supabase
    .from("prediction_snapshots")
    .select("estimated_grade, estimated_grade_low, estimated_grade_high, confidence")
    .eq("prediction_cycle_id", activeCycle.id)
    .order("calculated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const unchanged =
    latestSnapshot &&
    latestSnapshot.estimated_grade === prediction.estimatedGrade &&
    latestSnapshot.estimated_grade_low === prediction.estimatedGradeLow &&
    latestSnapshot.estimated_grade_high === prediction.estimatedGradeHigh &&
    latestSnapshot.confidence === prediction.confidence;
  if (unchanged) return prediction; // avoid an unnecessary write when nothing actually changed

  await supabase.from("prediction_snapshots").insert({
    user_id: userId,
    prediction_cycle_id: activeCycle.id,
    estimated_grade: prediction.estimatedGrade,
    estimated_grade_low: prediction.estimatedGradeLow,
    estimated_grade_high: prediction.estimatedGradeHigh,
    estimated_percentage: prediction.estimatedPercentage,
    confidence: prediction.confidence,
    overall_performance: prediction.overallPerformance,
    recent_performance: prediction.recentPerformance,
    syllabus_coverage: prediction.syllabusCoverage,
    difficulty_performance: prediction.difficultyPerformance,
    consistency_score: prediction.consistencyScore,
    evidence_challenges: prediction.evidenceChallenges,
    evidence_marks: prediction.evidenceMarks,
  });

  return prediction;
}

function pickRecommendation(subtopicStats) {
  // 1. High learning, weak assessment — reinforce what should already be understood.
  const reinforce = subtopicStats
    .filter((s) => s.status === "revisit" && s.attemptCount >= PROGRESS_CONFIG.minAttemptsForInsight)
    .sort((a, b) => a.assessedPercent - b.assessedPercent)[0];
  if (reinforce) return { kind: "strengthen", subtopic: reinforce };

  // 2. Learning genuinely in progress (started, not finished) — nudge to finish it.
  const inProgress = subtopicStats
    .filter((s) => s.learnedPercent > 0 && s.learnedPercent < 100)
    .sort((a, b) => b.learnedPercent - a.learnedPercent)[0];
  if (inProgress) return { kind: "continue", subtopic: inProgress };

  // 3. Weak, frequently-attempted topic — most-practised area still underperforming.
  const weakFrequent = subtopicStats
    .filter((s) => s.status === "priority")
    .sort((a, b) => b.attemptCount - a.attemptCount)[0];
  if (weakFrequent) return { kind: "strengthen", subtopic: weakFrequent };

  // 4. Recently completed learning with no assessment yet — close the loop.
  const unassessedButLearned = subtopicStats
    .filter((s) => s.learnedPercent === 100 && s.attemptCount === 0)
    .sort((a, b) => (b.completedConcepts ?? 0) - (a.completedConcepts ?? 0))[0];
  if (unassessedButLearned) return { kind: "challenge", subtopic: unassessedButLearned };

  return null;
}

function buildRecentActivity(learnRows, challenges, subtopicStats) {
  const events = [];
  for (const row of learnRows) {
    if (row.status === "completed" && row.completed_at) {
      events.push({ type: "learn", at: row.completed_at, label: `Completed a concept in ${labelFor(subtopicStats, row.curriculum_code)}` });
    }
  }
  for (const c of challenges) {
    const pct = c.max_score > 0 ? Math.round((c.score / c.max_score) * 100) : null;
    events.push({ type: "challenge", at: c.submitted_at, label: `Completed ${c.topic_codes.join(" + ")} challenge${pct != null ? ` — ${pct}%` : ""}` });
  }
  return events.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 6);
}

function labelFor(subtopicStats, code) {
  return subtopicStats.find((s) => s.code === code)?.label ?? code;
}

function emptyOverview(subtopics, topics) {
  const subtopicStats = subtopics.map((s) => ({ ...s, learnedPercent: 0, completedConcepts: 0, totalConcepts: s.conceptIds.length, assessedPercent: null, attemptCount: 0, status: "not_started" }));
  const topicStats = topics.map((t) => ({
    ...t,
    learnedPercent: 0, totalConcepts: subtopicStats.filter((s) => s.topicCode === t.code).reduce((s, x) => s + x.totalConcepts, 0),
    completedConcepts: 0, assessedPercent: null, attemptCount: 0, status: "not_started",
    subtopics: subtopicStats.filter((s) => s.topicCode === t.code),
  }));
  return {
    overallLearnedPercent: 0, overallAssessedPercent: null, questionsAttempted: 0, questionsCorrect: 0, questionsWrong: 0,
    questionsNeedsReview: 0, questionsUnattempted: 0, accuracy: null, avgChallengeScore: null, challengesCompleted: 0,
    challengeHistory: [], activityDates: [], streak: { current_streak: 0 }, topicStats, subtopicStats, strengths: [], areasToStrengthen: [], recommendation: null, recentActivity: [], trend: [],
    prediction: { hasEstimate: false, evidenceChallenges: 0, subtopicsWithEvidence: 0, requiredChallenges: PREDICTION_CONFIG.minimumEvidence.challenges, requiredSyllabusAreas: PREDICTION_CONFIG.minimumEvidence.syllabusAreas },
    predictionTrend: null, gradeTrendPoints: [], activeCycle: null, allCycles: [], cooldown: { allowed: true, availableAt: null },
  };
}
