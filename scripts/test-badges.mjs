#!/usr/bin/env node
// Honours: rules are pure, so they are checked directly against hand-made overviews.
import assert from "node:assert/strict";
import { computeBadges, earnedBadges, weekIndex, weeklyRuns, BADGE_GROUPS } from "../src/lib/badges.js";
import { TOPIC_THEMES, computeThemeStats } from "../src/lib/progressThemes.js";
import { getLearnTree } from "../src/lib/learn-tree.js";

let passed = 0;
const test = (name, fn) => { try { fn(); passed += 1; console.log(`  ok   ${name}`); } catch (e) { console.log(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; } };
const sub = (code, done, total, assessed = null, attempts = 0) => ({ code, completedConcepts: done, totalConcepts: total, assessedPercent: assessed, attemptCount: attempts });
const NOW = Date.parse("2026-12-23T10:00:00Z");
const wk = (n) => new Date(NOW - n * 7 * 86400000).toISOString();
const base = (o = {}) => ({ overallLearnedPercent: 0, questionsAttempted: 0, subtopicStats: [], challengeHistory: [], activityDates: [], gradeTrendPoints: [], ...o });
const ch = (...p) => p.map((percent, i) => ({ at: new Date(NOW - (p.length - i) * 86400000).toISOString(), percent }));
const get = (b, id) => b.find((x) => x.id === id);

console.log("Topic themes");
test("themes cover every syllabus subtopic exactly once", () => {
  const codes = getLearnTree().sections.flatMap((s) => s.topics.flatMap((t) => t.subtopics.map((x) => x.code)));
  const mapped = TOPIC_THEMES.flatMap((t) => t.codes);
  assert.deepEqual([...mapped].sort(), [...codes].sort());
});
test("theme percentages and completion roll up from its subtopics", () => {
  const th = computeThemeStats([sub("R3.1", 17, 17, 80, 5), sub("R3.2", 4, 16)]);
  const acids = th.find((t) => t.id === "acids"), redox = th.find((t) => t.id === "redox");
  assert.equal(acids.learnedPercent, 100); assert.equal(acids.complete, true); assert.equal(redox.learnedPercent, 25); assert.equal(redox.complete, false);
});
test("subtopics with no concepts for the student's level are ignored", () => {
  const th = computeThemeStats([sub("R1.1", 4, 4), sub("R1.2", 5, 5), sub("R1.3", 5, 5), sub("R1.4", 0, 0)]);
  assert.equal(th.find((t) => t.id === "energetics").complete, true);
});

console.log("Badges");
test("a new student has no badges and every group exists", () => {
  const b = computeBadges(base(), NOW); assert.equal(earnedBadges(b).length, 0);
  for (const g of BADGE_GROUPS) assert.ok(b.some((x) => x.group === g.id), g.id);
});
test("ids are unique and every ribbon uses 2-3 colours, no two ribbons identical", () => {
  const b = computeBadges(base(), NOW);
  assert.equal(new Set(b.map((x) => x.id)).size, b.length);
  assert.ok(b.every((x) => x.ribbon.length >= 2 && x.ribbon.length <= 3));
  assert.equal(new Set(b.map((x) => x.ribbon.join("|"))).size, b.length);
});
test("syllabus ladder fires at 20/40/60/80/100", () => {
  for (const [pct, n] of [[19, 0], [20, 1], [45, 2], [60, 3], [80, 4], [100, 5]]) {
    const e = earnedBadges(computeBadges(base({ overallLearnedPercent: pct }), NOW)).filter((x) => x.group === "syllabus").length;
    assert.equal(e, n, `${pct}%`);
  }
});
test("topic badge needs every concept done", () => {
  const b = computeBadges(base({ subtopicStats: [sub("R3.2", 15, 16)] }), NOW); assert.equal(get(b, "topic-redox").earned, false);
  const c = computeBadges(base({ subtopicStats: [sub("R3.2", 16, 16)] }), NOW); assert.equal(get(c, "topic-redox").earned, true);
});
test("assessment badges: debut, sharp, perfect, veteran", () => {
  const b = computeBadges(base({ challengeHistory: ch(85) }), NOW);
  assert.ok(get(b, "debut").earned && get(b, "sharp").earned && !get(b, "perfect").earned && !get(b, "veteran").earned);
  assert.ok(get(computeBadges(base({ challengeHistory: ch(100) }), NOW), "perfect").earned);
  assert.ok(get(computeBadges(base({ challengeHistory: ch(...Array(10).fill(50)) }), NOW), "veteran").earned);
});
test("century counts attempted questions", () => {
  assert.equal(get(computeBadges(base({ questionsAttempted: 99 }), NOW), "century").earned, false);
  assert.equal(get(computeBadges(base({ questionsAttempted: 100 }), NOW), "century").earned, true);
});
test("steady badges need an unbroken run of that grade", () => {
  const strong = computeBadges(base({ challengeHistory: ch(70, 90, 40, 85, 88, 79) }), NOW);
  assert.equal(get(strong, "steady7").earned, false);
  const run = computeBadges(base({ challengeHistory: ch(95, 96, 99) }), NOW);
  assert.equal(get(run, "steady7").earned, true);
  const broke = computeBadges(base({ challengeHistory: ch(95, 20, 99) }), NOW);
  assert.equal(get(broke, "steady7").earned, false);
});
test("comeback and rising trend", () => {
  assert.equal(get(computeBadges(base({ challengeHistory: ch(50, 40) }), NOW), "comeback").earned, false);
  assert.equal(get(computeBadges(base({ challengeHistory: ch(50, 60) }), NOW), "comeback").earned, true);
  assert.equal(get(computeBadges(base({ challengeHistory: ch(40, 50, 60) }), NOW), "rising").earned, true);
  assert.equal(get(computeBadges(base({ challengeHistory: ch(40, 50, 45, 60) }), NOW), "rising").earned, false);
});
test("grade up needs the estimated grade to rise", () => {
  const up = computeBadges(base({ gradeTrendPoints: [{ estimated_grade: 3 }, { estimated_grade: 4 }] }), NOW);
  const flat = computeBadges(base({ gradeTrendPoints: [{ estimated_grade: 4 }, { estimated_grade: 3 }] }), NOW);
  assert.ok(get(up, "gradeup").earned && !get(flat, "gradeup").earned);
});

console.log("Weekly habits");
test("weeks align to Monday", () => {
  assert.equal(weekIndex("2026-12-21T00:00:00Z"), weekIndex("2026-12-27T23:59:00Z"));
  assert.notEqual(weekIndex("2026-12-27T23:59:00Z"), weekIndex("2026-12-28T00:00:00Z"));
  assert.equal(weekIndex("nonsense"), null);
});
test("a run counts consecutive active weeks, and an unfinished current week never breaks it", () => {
  assert.equal(weeklyRuns([wk(1), wk(2), wk(3), wk(4)], NOW), 4);
  assert.equal(weeklyRuns([wk(0), wk(1), wk(2)], NOW), 3);
  assert.equal(weeklyRuns([wk(1), wk(2), wk(4)], NOW), 2);
  assert.equal(weeklyRuns([], NOW), 0);
  assert.equal(weeklyRuns([wk(3)], NOW), 0);
});
test("triple play needs 3 activities in each of 4 weeks", () => {
  const dates = [1, 2, 3, 4].flatMap((n) => [wk(n), wk(n), wk(n)]);
  assert.ok(get(computeBadges(base({ activityDates: dates }), NOW), "triple").earned);
  assert.ok(!get(computeBadges(base({ activityDates: [1, 2, 3, 4].map(wk) }), NOW), "triple").earned);
  assert.ok(get(computeBadges(base({ activityDates: [1, 2, 3, 4].map(wk) }), NOW), "week4").earned);
});
test("progress is capped at the target and never negative", () => {
  const b = computeBadges(base({ overallLearnedPercent: 100, questionsAttempted: 500 }), NOW);
  assert.ok(b.every((x) => x.current >= 0 && x.current <= x.target));
});

console.log(`\n${passed} checks`);
process.exit(process.exitCode || 0);
