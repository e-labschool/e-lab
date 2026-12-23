// Honours: ribbons and medals earned from the data the Progress page already loads.
// Pure functions only: nothing is stored, so a badge can never go out of step with the real numbers.
// The profile shows only the ribbon colours as one continuous strip; clicking it opens every medal.
import { PREDICTION_CONFIG } from "./progressConfig.js";
import { TOPIC_THEMES, computeThemeStats } from "./progressThemes.js";

export const BADGE_GROUPS = Object.freeze([
  { id: "syllabus", label: "Syllabus journey", sub: "Whole-syllabus milestones" },
  { id: "topic", label: "Topic complete", sub: "One badge per topic" },
  { id: "assessment", label: "Assessment", sub: "Challenge achievements" },
  { id: "consistency", label: "Consistency", sub: "Keep your grade up" },
  { id: "progress", label: "Progress", sub: "Getting better" },
  { id: "habit", label: "Weekly habits", sub: "Show up and learn" },
]);

const DAY = 86400000;

// Same boundaries as the Estimated IB Grade (kept here so this file needs no database client).
function gradeForScore(score) {
  const b = PREDICTION_CONFIG.gradeBoundaries;
  for (const g of [7, 6, 5, 4, 3, 2, 1]) if (score >= b[g]) return g;
  return 1;
}

/** Monday 00:00 UTC of the week holding the date, as a day number; null for bad input. */
export function weekIndex(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const day = Math.floor(t / DAY);
  return Math.floor((day + 3) / 7); // 1970-01-01 was a Thursday, so +3 aligns weeks to Monday
}

/** Activities per week, then the current run of consecutive qualifying weeks.  The running week does not
 *  break a run just because it is not over yet. */
export function weeklyRuns(activityDates = [], now = Date.now(), minPerWeek = 1) {
  const per = new Map();
  for (const d of activityDates) { const w = weekIndex(d); if (w != null) per.set(w, (per.get(w) || 0) + 1); }
  const cur = weekIndex(new Date(now).toISOString());
  let w = (per.get(cur) || 0) >= minPerWeek ? cur : cur - 1;
  let run = 0;
  while ((per.get(w) || 0) >= minPerWeek) { run += 1; w -= 1; }
  return run;
}

function longestStreak(values, ok) {
  let best = 0, cur = 0;
  for (const v of values) { cur = ok(v) ? cur + 1 : 0; best = Math.max(best, cur); }
  return best;
}

// Ribbon = 2-3 thick colours, all different.  metal: b(ronze) s(ilver) g(old); shape: round | star.
const DEFS = [
  // syllabus journey
  ...[[20, "Trailhead", "#16a34a", "#facc15", "b", "⛰", "round"], [40, "Base Camp", "#0ea5e9", "#f97316", "s", "⛺", "round"], [60, "Summit Push", "#7c3aed", "#22d3ee", "g", "▲", "round"], [80, "Ridge Runner", "#be123c", "#fde68a", "g", "⚑", "round", "#be123c"], [100, "Peak Chemist", "#0f172a", "#f5c542", "g", "★", "star", "#0f172a"]]
    .map(([pct, name, a, b, metal, glyph, shape, c]) => ({ id: `syllabus-${pct}`, group: "syllabus", name, how: `${pct}% of the syllabus learned`, ribbon: c ? [a, b, c] : [a, b], metal, glyph, shape, measure: (x) => [x.overall, pct] })),
  // assessment
  { id: "debut", group: "assessment", name: "Debut", how: "Complete your first Challenge", ribbon: ["#14b8a6", "#f43f5e"], metal: "b", glyph: "✔", shape: "round", measure: (x) => [x.challenges.length, 1] },
  { id: "sharp", group: "assessment", name: "Sharp Shooter", how: "Score 80% or more on a Challenge", ribbon: ["#1d4ed8", "#fbbf24"], metal: "s", glyph: "◎", shape: "round", measure: (x) => [x.bestPercent, 80] },
  { id: "perfect", group: "assessment", name: "Perfect Round", how: "Score 100% on a Challenge", ribbon: ["#e11d48", "#fff7ed", "#e11d48"], metal: "g", glyph: "✦", shape: "star", measure: (x) => [x.bestPercent, 100] },
  { id: "veteran", group: "assessment", name: "Challenge Veteran", how: "Complete 10 Challenges", ribbon: ["#92400e", "#38bdf8"], metal: "s", glyph: "⚔", shape: "round", measure: (x) => [x.challenges.length, 10] },
  { id: "century", group: "assessment", name: "Century", how: "Attempt 100 questions", ribbon: ["#065f46", "#a3e635"], metal: "g", glyph: "¹⁰⁰", shape: "round", measure: (x) => [x.questions, 100] },
  // consistency (grade from each Challenge score, via the same boundaries as the Estimated IB Grade)
  { id: "steady5", group: "consistency", name: "Steady 5", how: "Grade 5 or better on 3 Challenges in a row", ribbon: ["#0369a1", "#a7f3d0"], metal: "b", glyph: "5", shape: "round", measure: (x) => [longestStreak(x.grades, (g) => g >= 5), 3] },
  { id: "steady6", group: "consistency", name: "Steady 6", how: "Grade 6 or better on 5 Challenges in a row", ribbon: ["#6d28d9", "#fb923c"], metal: "s", glyph: "6", shape: "round", measure: (x) => [longestStreak(x.grades, (g) => g >= 6), 5] },
  { id: "steady7", group: "consistency", name: "Steady 7", how: "Grade 7 on 3 Challenges in a row", ribbon: ["#b91c1c", "#fde047", "#b91c1c"], metal: "g", glyph: "7", shape: "star", measure: (x) => [longestStreak(x.grades, (g) => g >= 7), 3] },
  // progress
  { id: "comeback", group: "progress", name: "Comeback Kid", how: "Beat your previous Challenge score", ribbon: ["#0f766e", "#f472b6"], metal: "b", glyph: "↺", shape: "round", measure: (x) => [x.percents.some((p, i) => i > 0 && p > x.percents[i - 1]) ? 1 : 0, 1] },
  { id: "rising", group: "progress", name: "Rising Trend", how: "Score higher on 3 Challenges in a row", ribbon: ["#ef4444", "#38bdf8"], metal: "s", glyph: "↗", shape: "round", measure: (x) => { let run = 0, best = 0; x.percents.forEach((p, i) => { run = i > 0 && p > x.percents[i - 1] ? run + 1 : 0; best = Math.max(best, run); }); return [best, 2]; } },
  { id: "gradeup", group: "progress", name: "Grade Up", how: "Your Estimated IB Grade rises", ribbon: ["#ca8a04", "#0ea5e9"], metal: "g", glyph: "↑", shape: "star", measure: (x) => [x.gradeUp ? 1 : 0, 1] },
  { id: "rounded", group: "progress", name: "Well Rounded", how: "Learn something in every topic", ribbon: ["#9333ea", "#bef264"], metal: "s", glyph: "✚", shape: "round", measure: (x) => [x.themes.filter((t) => t.completedConcepts > 0).length, x.themes.length] },
  // weekly habits (activity = a Learn concept or a Challenge completed)
  { id: "week4", group: "habit", name: "Weekly Regular", how: "Be active 4 weeks in a row", ribbon: ["#0891b2", "#fef08a"], metal: "b", glyph: "◷", shape: "round", measure: (x) => [x.weeksActive, 4] },
  { id: "week8", group: "habit", name: "Steady Learner", how: "Be active 8 weeks in a row", ribbon: ["#16a34a", "#c026d3"], metal: "s", glyph: "☼", shape: "round", measure: (x) => [x.weeksActive, 8] },
  { id: "triple", group: "habit", name: "Triple Play", how: "3 or more activities a week for 4 weeks", ribbon: ["#f59e0b", "#4f46e5"], metal: "g", glyph: "✸", shape: "star", measure: (x) => [x.weeksTriple, 4] },
  { id: "month", group: "habit", name: "Perfect Term", how: "Be active every week for 12 weeks", ribbon: ["#e11d48", "#2dd4bf", "#fde68a"], metal: "g", glyph: "♛", shape: "round", measure: (x) => [x.weeksActive, 12] },
];

// Each topic badge has its own two-colour ribbon (all different from every other badge).
const TOPIC_RIBBONS = { atomic: ["#0891b2", "#7e22ce"], moles: ["#0d9488", "#fb7185"], bonding: ["#a21caf", "#fcd34d"], organic: ["#166534", "#f97316"], energetics: ["#dc2626", "#0d9488", "#fbbf24"], kinetics: ["#ca8a04", "#0369a1"], equilibrium: ["#4f46e5", "#f9a8d4"], acids: ["#ea580c", "#84cc16"], redox: ["#2563eb", "#f43f5e"] };

// one completion badge per topic
const TOPIC_DEFS = TOPIC_THEMES.map((th, i) => ({
  id: `topic-${th.id}`, group: "topic", name: th.short, how: `Learn every concept in ${th.label}`,
  ribbon: TOPIC_RIBBONS[th.id] ?? [th.color, "#fbbf24"], metal: "g", glyph: th.glyph, shape: "round",
  measure: (x) => { const t = x.themes[i]; return [t.completedConcepts, Math.max(1, t.totalConcepts)]; },
}));

/** Everything the rules need, derived once from the Progress overview. */
export function badgeContext(overview, now = Date.now()) {
  const history = overview.challengeHistory ?? [];
  const percents = history.map((h) => h.percent);
  const themes = computeThemeStats(overview.subtopicStats ?? []);
  const gradePts = (overview.gradeTrendPoints ?? []).map((s) => s.estimated_grade ?? s.estimated_grade_high).filter((g) => g != null);
  return {
    overall: overview.overallLearnedPercent ?? 0,
    challenges: history, percents, themes,
    grades: percents.map((p) => gradeForScore(p)),
    bestPercent: percents.length ? Math.max(...percents) : 0,
    questions: overview.questionsAttempted ?? 0,
    gradeUp: gradePts.some((g, i) => i > 0 && g > gradePts[i - 1]),
    weeksActive: weeklyRuns(overview.activityDates ?? [], now, 1),
    weeksTriple: weeklyRuns(overview.activityDates ?? [], now, 3),
  };
}

export function computeBadges(overview, now = Date.now()) {
  const ctx = badgeContext(overview, now);
  const all = [...DEFS.filter((d) => d.group === "syllabus"), ...TOPIC_DEFS, ...DEFS.filter((d) => d.group !== "syllabus")];
  const order = BADGE_GROUPS.map((g) => g.id);
  return all
    .map((d) => { const [cur, target] = d.measure(ctx); const earned = cur >= target; return { id: d.id, group: d.group, name: d.name, how: d.how, ribbon: d.ribbon, metal: d.metal, glyph: d.glyph, shape: d.shape, earned, current: Math.min(cur, target), target }; })
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

export const earnedBadges = (badges) => badges.filter((b) => b.earned);
