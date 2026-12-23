#!/usr/bin/env node
// Headless-Chromium check of the reworked Progress page, the By syllabus / By topic switch and the honours strip.
// Runs the real app on the repo's mock-Supabase server with a seeded student.  Screenshots go to outDir so they can be LOOKED at.
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
import { startServer, BASE } from "./harness/browser.mjs";
import fs from "node:fs"; import path from "node:path";
import { getLearnTree } from "../src/lib/learn-tree.js";

const out = process.argv[2] || "/tmp/progress-verify"; fs.mkdirSync(out, { recursive: true });
const exe = process.env.CHROMIUM || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const problems = []; const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };

// --- seed: finish all of R3.1, half of R3.2, a few S1 concepts; 12 Challenges with rising scores
const tree = getLearnTree(); const concepts = {};
for (const s of tree.sections) for (const t of s.topics) for (const sub of t.subtopics) concepts[sub.code] = sub.concepts.map((c) => c.id);
const day = 86400000, now = Date.now(); const iso = (d) => new Date(now - d * day).toISOString();
const learn = []; const done = (ids, d0) => ids.forEach((id, i) => learn.push({ id: `l-${id}`, user_id: "u-student", concept_id: id, curriculum_code: id, status: "completed", completed_at: iso(d0 + i) }));
done(concepts["R3.1"], 2); done(concepts["R3.2"].slice(0, 8), 9); done(concepts["S1.2"], 15); done(concepts["S1.3"].slice(0, 3), 20);
const scores = [40, 52, 60, 58, 66, 72, 75, 81, 78, 85, 88, 90];
const challenges = scores.map((p, i) => ({ id: `c${i}`, user_id: "u-student", status: "submitted", score: p, max_score: 100, submitted_at: iso(40 - i * 3), topic_codes: ["R3.1"] }));
const questions = challenges.flatMap((c, i) => Array.from({ length: 6 }, (_, q) => ({ id: `q${i}-${q}`, challenge_id: c.id, user_id: "u-student", topic_code: q % 2 ? "R3.1" : "R3.2", student_answer: "x", is_correct: (q + i) % 3 !== 0, marks_awarded: (q + i) % 3 !== 0 ? 2 : 0, marks_possible: 2 })));

const stopServer = await startServer(); const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] }); const errors = [];
async function page(w, h, seeded, theme = "light") {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 160)); });
  await p.addInitScript((t) => localStorage.setItem("e-lab:theme", t), theme);
  await p.goto(`${BASE}/`); await p.waitForTimeout(600);
  await p.evaluate(([L, C, Q, S]) => { const db = window.__mockDb.get(); db.learning_progress = L; db.student_challenges = C; db.challenge_questions = Q; db.student_streaks = S; window.__mockDb.persist(); }, seeded ? [learn, challenges, questions, [{ user_id: "u-student", current_streak: 4, longest_streak: 6, last_qualifying_date: new Date().toISOString().slice(0, 10) }]] : [[], [], [], []]);
  return { ctx, p };
}
const shot = (p, n) => p.screenshot({ path: path.join(out, `${n}.png`), fullPage: true });
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

// 1 · seeded student, syllabus view
{ const { ctx, p } = await page(1366, 900, true);
  await p.goto(`${BASE}/student/progress`); await p.waitForSelector('[data-testid="grade-placard"]', { timeout: 30000 }); await p.waitForTimeout(500);
  check(await p.locator('[data-metric]').count() === 4, "four coloured metric tiles");
  check(await p.locator('[data-testid="grade-value"]').count() === 1, "estimated grade is shown");
  const conf = await p.getAttribute('[data-testid="confidence-pill"]', "data-confidence"); check(["low", "medium", "high"].includes(conf), `confidence pill present (${conf})`);
  const bg = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="confidence-pill"]')).backgroundColor); check({ low: "rgb(249, 115, 22)", medium: "rgb(212, 160, 6)", high: "rgb(22, 163, 74)" }[conf] === bg, `confidence pill colour matches level (${bg})`);
  check(await p.locator('[data-tile]').count() === 4, "four Current Performance tiles");
  check((await overflow(p)) <= 0, "no horizontal overflow (1366)");
  const segs = await p.locator('[data-segment]').count(); check(segs >= 8, `honours strip shows ${segs} ribbon segments`);
  const gaps = await p.evaluate(() => { const r = [...document.querySelectorAll('[data-testid="honours-segments"] [data-segment]')].map((e) => e.getBoundingClientRect()); let g = 0; for (let i = 1; i < r.length; i += 1) g = Math.max(g, Math.abs(r[i].left - r[i - 1].right)); return g; }); check(gaps < 0.6, `strip is continuous, largest gap ${gaps.toFixed(2)} px`);
  check(await p.locator('[data-testid="honours-strip"] svg').count() === 0, "collapsed strip shows ribbon colours only (no medals)");
  await shot(p, "progress-syllabus");
  await p.click('[data-testid="honours-strip"]'); await p.waitForSelector('[data-testid="honours-panel"]');
  const earned = await p.locator('[data-badge][data-earned="1"]').count(); check(earned === segs, `panel shows the same ${earned} earned medals as the strip`);
  check(await p.locator('[data-badge]').count() >= 28, "panel lists every badge, earned and locked");
  await shot(p, "honours-panel");
  await p.click('[data-tab="topic"]'); check((await p.locator('[data-badge]').count()) === 9, "Topics tab shows the 9 topic badges");
  await p.keyboard.press("Escape"); check(await p.locator('[data-testid="honours-panel"]').count() === 0, "Escape closes the panel");
  check(await p.evaluate(() => document.activeElement?.getAttribute("data-testid")) === "honours-strip", "focus returns to the strip");
  // 2 · topic view
  await p.click('[data-view="topic"]'); await p.waitForSelector('[data-testid="topic-view"]'); await p.waitForTimeout(300);
  check(await p.locator('[data-theme]').count() === 9, "By topic shows 9 topic cards");
  const acids = await p.textContent('[data-testid="theme-learned-acids"]'); check(acids.startsWith("100%"), `Acids & bases is 100% learned (${acids.trim()})`);
  await p.click('button:has-text("Needs attention")'); await p.waitForTimeout(150); await shot(p, "progress-topic-filtered");
  await p.click('button:has-text("All topics")'); await shot(p, "progress-topic");
  check(await p.evaluate(() => sessionStorage.getItem("elab:progress-view")) === "topic", "view choice is remembered for the visit");
  await p.click('[data-view="syllabus"]'); check(await p.locator('[data-testid="topic-view"]').count() === 0, "switching back shows the syllabus view");
  await ctx.close(); }

// 3 · profile page
{ const { ctx, p } = await page(1366, 800, true);
  await p.goto(`${BASE}/student/profile`); await p.waitForSelector('[data-testid="honours-card"]', { timeout: 30000 }); await p.waitForTimeout(300);
  check(await p.locator('[data-segment]').count() >= 8, "profile page shows the honours strip at the top");
  await shot(p, "profile"); await ctx.close(); }

// 4 · brand-new student, phone width, dark theme
{ const { ctx, p } = await page(390, 844, false, "dark");
  await p.goto(`${BASE}/student/progress`); await p.waitForSelector('[data-testid="grade-placard"]', { timeout: 30000 }); await p.waitForTimeout(400);
  check(await p.locator('[data-segment]').count() === 0 && (await p.textContent('[data-testid="honours-strip"]')).includes("Earn your first badge"), "new student sees the empty strip invitation");
  check((await overflow(p)) <= 0, "390 px wide: no horizontal overflow");
  await shot(p, "progress-new-dark-390"); await p.click('[data-view="topic"]'); await p.waitForTimeout(200); check((await overflow(p)) <= 0, "390 px wide topic view: no horizontal overflow"); await shot(p, "progress-topic-dark-390");
  await p.click('[data-testid="honours-strip"]'); await p.waitForSelector('[data-testid="honours-panel"]'); check((await overflow(p)) <= 0, "390 px wide honours panel: no horizontal overflow"); await shot(p, "honours-panel-390");
  await ctx.close(); }

check(errors.length === 0, `no console or page errors ${errors.slice(0, 3).join(" | ")}`);
await browser.close(); stopServer();
console.log(problems.length ? `\n${problems.length} PROBLEM(S)` : "\nAll progress browser checks passed"); process.exit(problems.length ? 1 : 0);
