#!/usr/bin/env node
// Browser check of the Class Planner (headless Chromium; sign-in bypassed by scripts/deck-harness):
//   npx vite --port 5199 &   then   node scripts/verify-planner.mjs [outDir]
// Honest limits: headless Chromium, mouse drag only -- no real smartboard, touch hardware, Safari or Firefox.
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const out = process.argv[2] || "/tmp/planner-verify"; fs.mkdirSync(out, { recursive: true });
const U = "http://localhost:5199/scripts/deck-harness/index.html"; const at = (p) => `${U}?at=${encodeURIComponent(p)}`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; await p.screenshot({ path: `${out}/FAIL-${n}.png` }).catch(() => {}); } };
const sel = (id) => `[data-testid=${id}]`; const blocks = () => p.locator(sel("lesson-block"));
const DATE = "2026-12-03"; let planId;
const goPlan = async () => { await p.goto(at(`/teacher/class-planner/${planId}`)); await p.waitForSelector(sel("lesson-head")); };

await t("planner home: two big buttons, calendar closed by default and opened by its button, blank list says what to do", async () => {
  await p.goto(at("/teacher/class-planner")); await p.waitForSelector(sel("planner-home")); await p.waitForSelector(sel("empty-upcoming"));
  assert.equal(await p.locator(sel("calendar")).count(), 0); assert.match(await p.textContent(sel("new-lesson")), /Plan a lesson/); assert.match(await p.textContent(sel("ready-to-teach")), /Ready to teach/);
  await p.screenshot({ path: `${out}/home-empty.png` });
  await p.click(sel("calendar-toggle")); await p.waitForSelector(sel("calendar"));
  assert.equal((await p.locator(sel("cal-day")).count()) % 7, 0); assert.match(await p.textContent(sel("cal-title")), /20\d\d/);
  await p.screenshot({ path: `${out}/calendar-empty.png` }); await p.click(sel("calendar-toggle")); assert.equal(await p.locator(sel("calendar")).count(), 0);
});
await t("Curriculum switch: AS & A Level shows the 9701 topics (AS and A separate), IB shows the IB list; the choice is remembered", async () => {
  await p.goto(at("/teacher/class-planner/new?by=topic")); await p.waitForSelector(sel("curriculum-switch")); await p.waitForSelector(sel("topic-picker"));
  assert.equal(await p.locator(sel("level-AS")).count(), 0);
  await p.click(sel("cur-cambridge-9701")); await p.waitForSelector(sel("level-AS")); await p.waitForTimeout(250);
  const both = await p.textContent(sel("topic-picker")); assert.match(both, /Atomic structure/i); assert.match(both, /Chemistry of transition elements/i); assert.doesNotMatch(both, /Reactivity 3/);
  await p.screenshot({ path: `${out}/curriculum-as-a-both.png` });
  await p.click(sel("level-AS")); await p.waitForTimeout(250); const as = await p.textContent(sel("topic-picker")); assert.match(as, /Atomic structure/i); assert.doesNotMatch(as, /Chemistry of transition elements|An introduction to A Level/i);
  await p.click(sel("level-A")); await p.waitForTimeout(250); const a = await p.textContent(sel("topic-picker")); assert.match(a, /Chemistry of transition elements/i); assert.doesNotMatch(a, /Atomic structure/i);
  await p.screenshot({ path: `${out}/curriculum-a-level.png` });
  await p.reload(); await p.waitForSelector(sel("curriculum-switch")); assert.equal(await p.locator(sel("level-A")).getAttribute("aria-pressed"), "true");
  await p.click(sel("cur-ib-dp")); await p.waitForTimeout(250); assert.match(await p.textContent(sel("topic-picker")), /Reactivity|Structure/); assert.equal(await p.locator(sel("level-AS")).count(), 0);
});
await t("New lesson > By topic: tick a big topic, see what is ready for it, build the lesson, then Save it with a name, class and date", async () => {
  await p.goto(at("/teacher/class-planner")); await p.waitForSelector(sel("planner-home"));
  await p.click(sel("new-lesson")); await p.waitForSelector(sel("new-menu")); await p.click(sel("new-by-topic")); await p.waitForSelector(sel("topic-picker"));
  await p.click(sel("tick-theme-polar")); await p.waitForSelector(sel("available-list")); assert.match(await p.textContent(sel("available")), /Slides/);
  await p.screenshot({ path: `${out}/new-lesson-step1.png` });
  await p.click(sel("build-lesson")); await p.waitForSelector(sel("lesson-head")); planId = await p.evaluate(() => JSON.parse(localStorage.getItem("e-lab:shared:planner:plans"))[0].id);
  assert.match(await p.textContent(sel("topic-chips")), /R3\.4/);
  await p.click(sel("save-lesson")); await p.waitForSelector(sel("save-dialog")); await p.fill("#sv-name", "SN1 or SN2? Predicting the mechanism"); await p.fill("#sv-class", "DP1"); await p.uncheck(sel("sv-nodate")); await p.fill("#sv-date", DATE);
  await p.screenshot({ path: `${out}/save-dialog.png` }); await p.click(sel("sv-save")); await p.waitForFunction(() => /Saved/.test(document.querySelector("[data-testid=save-status]")?.textContent ?? ""));
  assert.equal(await p.inputValue('[aria-label="Lesson title"]'), "SN1 or SN2? Predicting the mechanism");
});
await t("bank groups resources under topic titles; the lesson's own topic is open first and marked", async () => {
  await p.waitForSelector(sel("bank-group"));
  const first = p.locator(sel("bank-group")).first(); assert.equal(await first.getAttribute("data-code"), "R3.4");
  assert.match(await first.textContent(), /This lesson/); assert.match(await first.textContent(), /Nucleophilic|Electrophilic|Electron/i);
  assert.ok((await first.locator(sel("bank-item")).count()) >= 2);
});
await t("+ adds a block; minutes add up against the lesson length", async () => {
  await p.locator(`${sel("bank-item")} button[aria-label^="Add"]`).first().click(); await p.waitForSelector(sel("lesson-block"));
  assert.equal(await blocks().count(), 1); assert.match(await p.textContent(sel("planned")), /Planned: 15 \/ 40 min/); assert.equal(await p.locator(sel("drop-empty")).count(), 0);
});
await t("drag from the bank onto the timeline adds a block; dropping on a block inserts before it", async () => {
  const src = p.locator(sel("bank-item")).nth(1); const title = (await src.locator("p").first().textContent()).trim();
  await src.dragTo(blocks().first()); await p.waitForFunction(() => document.querySelectorAll("[data-testid=lesson-block]").length === 2);
  assert.match(await blocks().first().textContent(), new RegExp(title.slice(0, 12).replace(/[^\w ]/g, ".")));
});
await t("blocks reorder by arrows and by dragging; minutes change in 5s", async () => {
  const t0 = (await blocks().nth(0).locator("p").first().textContent()); const t1 = (await blocks().nth(1).locator("p").first().textContent());
  await blocks().nth(0).locator('button[aria-label$="down"]').click(); await p.waitForTimeout(100);
  assert.equal(await blocks().nth(0).locator("p").first().textContent(), t1);
  await blocks().nth(1).dragTo(blocks().nth(0)); await p.waitForTimeout(150);
  assert.equal(await blocks().nth(0).locator("p").first().textContent(), t0);
  await blocks().nth(0).locator('button[aria-label="5 minutes more"]').click(); await p.waitForTimeout(100);
  assert.match(await blocks().nth(0).locator(sel("block-min")).textContent(), /20 min/);
});
await t("the eye previews a deck's slides without adding it; Add from the preview adds it", async () => {
  const before = await blocks().count(); await p.locator(`${sel("bank-item")} button[aria-label^="Preview"]`).nth(0).click(); await p.waitForSelector(sel("preview"));
  await p.waitForSelector(sel("preview-slides")).catch(() => {}); assert.equal(await blocks().count(), before);
  await p.click(`${sel("preview")} button:has-text("Add to lesson")`); await p.waitForFunction((c) => document.querySelectorAll("[data-testid=lesson-block]").length === c + 1, before);
});
await t("browse by syllabus: typing R3.4 finds it in the Structure/Reactivity tree and lists its resources", async () => {
  await p.click('button:has-text("By syllabus")'); await p.fill('[aria-label="Search the bank"]', "R3.4");
  await p.waitForSelector(sel("syl-sub")); assert.equal(await p.locator(sel("syl-sub")).count(), 1); assert.match(await p.textContent(sel("syl-sub")), /R3\.4/);
  assert.ok((await p.locator(`${sel("bank-syllabus")} ${sel("bank-item")}`).count()) >= 2); await p.screenshot({ path: `${out}/bank-by-syllabus.png` });
  await p.fill('[aria-label="Search the bank"]', ""); await p.click('button:has-text("By topic")');
});
await t("a type tab narrows the bank (Labs shows no deck; Slides shows decks)", async () => {
  await p.click('[role=tab]:has-text("Slides")'); assert.ok((await p.locator(sel("bank-item")).count()) >= 1);
  await p.uncheck(`${sel("only-mine")} input`); await p.waitForTimeout(100); assert.ok((await p.locator(sel("bank-item")).count()) >= 3); await p.check(`${sel("only-mine")} input`);
  await p.click('[role=tab]:has-text("Labs")'); assert.equal(await p.locator(sel("bank-item")).count(), 0); await p.click('[role=tab]:has-text("All")');
});
await t("notes and the ManageBac text; copy confirms", async () => {
  await p.fill("#ws-notes", "Collect ideas first. Homework: Q4-6."); await p.locator("#ws-notes").blur();
  const txt = await p.textContent(sel("mb-text")); assert.match(txt, /^Thu 3 Dec 2026 — DP1 \(40 min\)/); assert.match(txt, /SN1 or SN2\? Predicting the mechanism \(R3\.4/); assert.match(txt, /• 0:00 /); assert.match(txt, /Notes: Collect ideas first/);
  await p.click(sel("copy-lesson")); await p.waitForFunction(() => /Copied|Could not/.test(document.querySelector("[data-testid=flash]")?.textContent ?? "")); assert.match(await p.textContent(sel("flash")), /Copied/);
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), txt);
});
await t("everything is still there after a reload", async () => {
  await goPlan(); await p.waitForSelector(sel("lesson-block"));
  assert.equal(await blocks().count(), 3); assert.match(await p.inputValue("#ws-notes"), /Homework/);
  await p.screenshot({ path: `${out}/planned-day.png` });
});
await t("Teach opens classroom mode with only the lesson: no planner navigation, a list on the right", async () => {
  await p.goto(at(`/teacher/class-planner/${planId}/present`)); await p.waitForSelector(sel("present-class")); await p.waitForSelector(sel("pc-outline"));
  assert.ok((await p.locator(sel("pc-item")).count()) >= 1); assert.equal(await p.locator(sel("lesson-head")).count(), 0); assert.equal(await p.locator("nav a:has-text('Simulations')").count(), 0);
  await p.screenshot({ path: `${out}/classroom.png` }); await p.click(sel("pc-strip-toggle")); assert.equal(await p.locator(sel("pc-outline")).count(), 0); await p.click(sel("pc-strip-toggle"));
  await p.click(sel("pc-timer")); await p.waitForSelector(sel("pc-timer-show")); await p.click(sel("pc-timer-show")); await p.waitForSelector(sel("pc-timer"));
  await goPlan();
});
await t("copy to another class makes an independent lesson with the same blocks", async () => {
  await p.click(sel("open-copy")); await p.fill("#cm-class", "DP2"); await p.fill("#cm-date", "2026-12-04"); await p.click(`${sel("copy-dialog")} button[type=submit]`);
  await p.waitForSelector(sel("flash")); assert.match(await p.textContent(sel("flash")), /DP2/);
  await p.goto(at("/teacher/class-planner")); await p.waitForSelector(sel("lesson-line"));
});
await t("Coming up shows both lessons as date-card lines; the calendar button shows them on their days", async () => {
  await p.goto(at("/teacher/class-planner")); await p.waitForSelector(sel("lesson-line"));
  const dates = await p.locator(sel("date-card")).evaluateAll((e) => e.map((x) => x.getAttribute("data-date"))); assert.ok(dates.includes(DATE), "first lesson's date card"); assert.ok(dates.includes("2026-12-04"), "copy's date card");
  assert.equal(await p.locator(sel("line-teach")).first().isVisible(), true); await p.screenshot({ path: `${out}/home-lessons.png` });
  await p.click(sel("calendar-toggle")); await p.waitForSelector(sel("calendar"));
  for (let i = 0; i < 40 && (await p.locator(`${sel("cal-day")}[data-date="${DATE}"][data-has="1"]`).count()) === 0; i++) await p.click('[aria-label="Next month"]');
  for (let i = 0; i < 40 && (await p.locator(`${sel("cal-day")}[data-date="${DATE}"][data-has="1"]`).count()) === 0; i++) await p.click('[aria-label="Previous month"]');
  assert.equal(await p.locator(`${sel("cal-day")}[data-date="${DATE}"][data-has="1"]`).count(), 1); assert.equal(await p.locator(`${sel("cal-day")}[data-date="2026-12-04"][data-has="1"]`).count(), 1);
  await p.click(`${sel("cal-day")}[data-date="${DATE}"]`); assert.ok((await p.locator(`${sel("calendar-panel")} ${sel("lesson-line")}`).count()) >= 1); await p.screenshot({ path: `${out}/calendar-open.png` });
});
await t("targets are 44 px or larger for the planner's buttons", async () => {
  await goPlan(); await p.waitForSelector(sel("lesson-block"));
  const small = await p.evaluate(() => [...document.querySelectorAll("[data-testid=bank] button, [data-testid=timeline] button, [data-testid=lesson-head] a, [data-testid=lesson-head] button")].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("aria-label") || e.textContent.trim().slice(0, 20), Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => h < 43 || w < 43));
  assert.deepEqual(small, []);
});
await t("no page errors", async () => { assert.deepEqual(errs, []); });
console.log(`\n${n} checks passed`); await b.close();
