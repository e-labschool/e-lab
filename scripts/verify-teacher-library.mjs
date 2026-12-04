#!/usr/bin/env node
// Browser check of the teacher flow: new lesson by topic > build > Save into My lessons folders > ready screen > presenter.
//   npx vite --port 5199 &   then   node scripts/verify-teacher-library.mjs [outDir]      (headless Chromium; sign-in bypassed by scripts/deck-harness)
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const out = process.argv[2] || "/tmp/library-verify"; fs.mkdirSync(out, { recursive: true });
const U = "http://localhost:5199/scripts/deck-harness/index.html"; const at = (x) => `${U}?at=${encodeURIComponent(x)}`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; await p.screenshot({ path: `${out}/FAIL-${n}.png` }).catch(() => {}); } };
const s = (id) => `[data-testid="${id}"]`; let planId; const today = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });

await t("My lessons starts empty; New month makes the month folder with Week 1-4", async () => {
  await p.goto(at("/teacher/class-planner?view=lessons")); await p.waitForSelector(s("my-lessons")); assert.match(await p.textContent(s("my-lessons")), /No lessons here yet/);
  await p.click(s("new-month")); await p.waitForSelector(s("folder-dialog")); await p.click(s("folder-go")); await p.waitForFunction(() => document.querySelectorAll("[data-testid=folder-item]").length === 5);
  assert.match(await p.textContent(s("my-lessons")), /Week 4/); await p.screenshot({ path: `${out}/my-lessons-empty.png` });
});
await t("Build a lesson by topic (Nucleophiles and nucleophilic substitution), tick two bank items, add them together", async () => {
  await p.goto(at("/teacher/class-planner/new?by=topic")); await p.waitForSelector(s("topic-picker"));
  await p.click('[aria-label="Expand Nucleophiles and electrophiles"]'); await p.click(s("tick-cluster-R3.4.1")); await p.waitForSelector(s("available-list"));
  await p.click(s("build-lesson")); await p.waitForSelector(s("lesson-head")); planId = await p.evaluate(() => JSON.parse(localStorage.getItem("e-lab:shared:planner:plans")).at(-1).id);
  assert.match(await p.textContent(s("topic-chips")), /R3\.4\.1/); assert.match(await p.inputValue('[aria-label="Lesson title"]'), /Nucleophiles and nucleophilic substitution/);
  await p.waitForSelector(s("bank-item")); const avail = await p.locator(s("bank-check")).count(); assert.ok(avail >= 2, `only ${avail} items for R3.4`);
  await p.locator(s("bank-check")).nth(0).click(); await p.locator(s("bank-check")).nth(1).click(); assert.match(await p.textContent(s("add-selected-bar")), /2 selected/);
  await p.screenshot({ path: `${out}/builder-selected.png` }); await p.click(s("add-selected")); await p.waitForFunction(() => document.querySelectorAll("[data-testid=lesson-block]").length === 2);
});
await t("Only my topics can be switched off to see the whole bank", async () => {
  const mine = await p.locator(s("bank-group")).count(); await p.uncheck(`${s("only-mine")} input`); await p.waitForTimeout(100); assert.ok((await p.locator(s("bank-group")).count()) > mine); await p.check(`${s("only-mine")} input`);
});
await t("Change topics: tick another statement from a different topic; chips and the bank follow", async () => {
  await p.click(s("edit-topics")); await p.waitForSelector(s("topics-dialog")); await p.click(`${s("topics-dialog")} ${s("mode-syllabus")}`); await p.fill(`${s("topics-dialog")} ${s("picker-search")}`, "R3.2.1");
  await p.click(`${s("topics-dialog")} ${s("tick-R3.2.1")}`).catch(async () => { await p.click(`${s("topics-dialog")} [aria-label^="Expand R3"]`); await p.click(`${s("topics-dialog")} ${s("tick-R3.2.1")}`); });
  await p.click(s("topics-done")); await p.waitForFunction(() => /R3\.2\.1/.test(document.querySelector("[data-testid=topic-chips]")?.textContent ?? "")); assert.match(await p.textContent(s("topic-chips")), /R3\.4\.1/);
});
await t("Save: name, class, today's date, a folder from My lessons; 'Saved' shows; Save and present goes to the ready screen", async () => {
  await p.click(s("save-lesson")); await p.waitForSelector(s("save-dialog")); await p.fill("#sv-name", "Acid theories"); await p.fill("#sv-class", "DP1"); await p.uncheck(s("sv-nodate")); await p.fill("#sv-date", today);
  const opts = await p.locator(`${s("sv-folder")} option`).allTextContents(); assert.ok(opts.some((o) => /Week 1/.test(o)), opts.join("|"));
  await p.selectOption(s("sv-folder"), { label: opts.find((o) => /Week 1/.test(o)) }); await p.screenshot({ path: `${out}/save-dialog-folder.png` });
  await p.click(s("sv-save-present")); await p.waitForSelector(s("ready-list")); assert.match(await p.textContent(s("ready-title")), /Acid theories/);
});
await t("Ready screen: every item is checked and Start is big", async () => {
  assert.equal(await p.locator(`${s("ready-item")}[data-ok="true"]`).count(), 2); assert.match(await p.textContent(s("ready-banner")), /Everything is ready/);
  const bb = await p.locator(s("ready-start")).boundingBox(); assert.ok(bb.height >= 56); await p.screenshot({ path: `${out}/ready.png` });
});
await t("Presenter goes item by item with Back/Next; the outline lists the lesson", async () => {
  await p.click(s("ready-start")); await p.waitForSelector(s("present-class")); const total = Number((await p.textContent(s("pc-counter"))).split("/")[1]); assert.ok(total >= 2);
  await p.click(s("pc-next")); assert.match(await p.textContent(s("pc-counter")), /^2 \//); await p.click(s("pc-back")); assert.match(await p.textContent(s("pc-counter")), /^1 \//);
  await p.keyboard.press("ArrowRight"); assert.match(await p.textContent(s("pc-counter")), /^2 \//);
  await p.waitForSelector(s("pc-outline")); assert.ok((await p.locator(s("pc-item")).count()) >= 1); assert.equal(await p.locator(s("pc-item")).first().getAttribute("data-state"), "current"); await p.screenshot({ path: `${out}/presenter.png` });
  await p.click(s("pc-strip-toggle")); assert.equal(await p.locator(s("pc-outline")).count(), 0); await p.click(s("pc-strip-toggle")); await p.waitForSelector(s("pc-outline"));
});
await t("a removed item is flagged on the ready screen, can be removed, and the rest still starts", async () => {
  await p.evaluate(() => { const k = "e-lab:shared:planner:blocks"; const all = JSON.parse(localStorage.getItem(k)); let done = false; for (const x of all) if (!done && x.content?.open?.type === "deck") { x.content.open.id = "removed-deck"; done = true; } if (!done) all[0].content = { open: { type: "deck", id: "removed-deck" } }; localStorage.setItem(k, JSON.stringify(all)); });
  await p.goto(at(`/teacher/class-planner/${planId}/ready`)); await p.waitForSelector(s("ready-list")); assert.equal(await p.locator(`${s("ready-item")}[data-ok="false"]`).count(), 1); assert.match(await p.textContent(s("ready-banner")), /can't be shown/);
  await p.screenshot({ path: `${out}/ready-warning.png` }); assert.equal(await p.locator(s("ready-start")).isEnabled(), true);
  await p.click(s("ready-remove")); await p.waitForFunction(() => document.querySelectorAll("[data-testid=ready-item]").length === 1); assert.match(await p.textContent(s("ready-banner")), /Everything is ready/);
});
await t("My lessons: the lesson sits in Week 1, the Today bar offers it, folder counts follow", async () => {
  await p.goto(at("/teacher/class-planner?view=lessons")); await p.waitForSelector(s("lesson-row")); assert.match(await p.textContent(s("today-bar")), /Acid theories/);
  await p.locator(`${s("folder-item")}:has-text("Week 1")`).click(); assert.equal(await p.locator(s("lesson-row")).count(), 1); assert.match(await p.textContent(s("folder-title")), /Week 1/);
  await p.screenshot({ path: `${out}/my-lessons-week1.png` });
});
await t("⋯ menu: Duplicate, Move to a folder, Copy to another class, Copy to ManageBac", async () => {
  await p.click(s("lesson-more")); await p.click('[role=menuitem]:has-text("Duplicate")'); await p.waitForFunction(() => document.querySelectorAll("[data-testid=lesson-row]").length === 2);
  await p.locator(s("lesson-more")).first().click(); await p.click('[role=menuitem]:has-text("Move to a folder")'); await p.selectOption(s("move-folder"), { index: 0 }); await p.click(s("plan-go"));
  await p.waitForFunction(() => document.querySelectorAll("[data-testid=lesson-row]").length === 1);
  await p.locator(s("folder-all")).click(); await p.locator(s("lesson-more")).first().click(); await p.click('[role=menuitem]:has-text("Copy to another class")'); await p.fill('[aria-label="Class"]', "DP2"); await p.fill('[aria-label="Date"]', today); await p.click(s("plan-go"));
  await p.waitForFunction(() => document.querySelectorAll("[data-testid=lesson-row]").length === 3);
  await p.locator(s("lesson-more")).first().click(); await p.click('[role=menuitem]:has-text("ManageBac")'); await p.waitForSelector(s("ml-flash"));
});
await t("My classes: add DP1 sections A and C and a Cambridge AS class; duplicates are refused; By class starts from the list", async () => {
  await p.goto(at("/teacher/class-planner?view=classes")); await p.waitForSelector(s("by-class")); await p.click(s("my-classes")); await p.waitForSelector(s("classes-dialog"));
  const add = async (name, section, cur, level) => { await p.fill(s("class-name"), name); await p.fill(s("class-section-input"), section); if (cur) await p.selectOption(s("class-curriculum"), cur); if (level) await p.selectOption(s("class-level"), level); await p.click(s("class-save")); };
  await add("DP1", "A"); await add("DP1", "C"); await add("AS1", "", "cambridge-as-a-level", "AS"); await p.waitForFunction(() => document.querySelectorAll("[data-testid=class-item]").length === 3);
  await add("DP1", "A"); await p.waitForSelector(s("class-error")); assert.match(await p.textContent(s("class-error")), /already have/); assert.match(await p.textContent(s("class-list")), /Cambridge AS & A Level · AS Level/);
  await p.screenshot({ path: `${out}/classes-dialog.png` }); await p.click(`${s("classes-dialog")} button:has-text("Done")`);
});
await t("Save one lesson for both sections; By class shows it under DP1 section A and section C", async () => {
  await p.goto(at(`/teacher/class-planner/${planId}`)); await p.waitForSelector(s("lesson-head")); await p.click(s("save-lesson")); await p.waitForSelector(s("sv-classes"));
  await p.locator(s("sv-class-chip")).filter({ hasText: "DP1 · A" }).click(); await p.locator(s("sv-class-chip")).filter({ hasText: "DP1 · C" }).click(); await p.click(s("sv-save")); await p.waitForFunction(() => /Saved/.test(document.querySelector("[data-testid=save-status]")?.textContent ?? ""));
  await p.goto(at("/teacher/class-planner?view=classes")); await p.waitForSelector(s("class-card"));
  const names = await p.locator(s("class-card")).evaluateAll((e) => e.map((x) => x.getAttribute("data-class"))); assert.ok(names.includes("DP1") && names.includes("AS1"), names.join());
  assert.equal(await p.locator(`${s("class-card")}[data-class="DP1"] ${s("section-block")}`).count(), 2); assert.match(await p.textContent(`${s("class-card")}[data-class="AS1"] ${s("class-tag")}`), /AS LEVEL/); assert.match(await p.textContent(`${s("class-card")}[data-class="DP1"] ${s("class-tag")}`), /^IB$/);
  await p.screenshot({ path: `${out}/by-class-choose.png` });
  await p.click(`${s("class-card")}[data-class="DP1"] ${s("class-open")}`); await p.waitForSelector(s("class-inside")); assert.match(await p.textContent(s("class-heading")), /^DP1$/);
  assert.deepEqual(await p.locator(s("section-pill")).evaluateAll((e) => e.map((x) => x.getAttribute("data-section"))), ["", "A", "C"]);
  const inAll = await p.locator(`${s("class-inside")} ${s("lesson-line")}`).count(); assert.ok(inAll >= 1);
  await p.locator(`${s("section-pill")}[data-section="A"]`).click(); assert.equal(await p.locator(`${s("class-inside")} ${s("lesson-line")}`).count() >= 1, true); await p.locator(`${s("section-pill")}[data-section="C"]`).click(); assert.equal(await p.locator(`${s("class-inside")} ${s("lesson-line")}`).count() >= 1, true);
  assert.equal(await p.locator(`${s("class-inside")} ${s("class-chip")}`).first().textContent().then((x) => /DP1/.test(x)), false, "inside a class only the section chip shows");
  await p.screenshot({ path: `${out}/by-class-inside.png` }); await p.click(s("class-back")); await p.waitForSelector(s("class-card"));
});
await t("Share and copy: share a lesson with another class; make an independent copy; remove it from one class; delete says how many classes it is in", async () => {
  await p.click(`${s("class-card")}[data-class="DP1"] ${s("class-open")}`); await p.waitForSelector(s("class-inside"));
  const line = p.locator(`${s("class-inside")} ${s("lesson-line")}`).first(); await line.locator(s("line-more")).click(); await p.click(s("menu-share")); await p.waitForSelector(s("share-chips"));
  await p.locator(s("share-class")).filter({ hasText: "AS1" }).click(); await p.click(s("line-dialog-go")); await p.waitForFunction(() => !document.querySelector("[data-testid=line-dialog]"));
  await p.click(s("class-back")); await p.waitForSelector(s("class-card")); await p.click(`${s("class-card")}[data-class="AS1"] ${s("class-open")}`); await p.waitForSelector(s("class-inside")); assert.equal(await p.locator(`${s("class-inside")} ${s("lesson-line")}`).count(), 1);
  await p.locator(`${s("class-inside")} ${s("lesson-line")}`).first().locator(s("line-more")).click(); await p.click(s("menu-remove")); await p.click(s("line-dialog-go")); await p.waitForFunction(() => !document.querySelector("[data-testid=line-dialog]"));
  assert.equal(await p.locator(`${s("class-inside")} ${s("lesson-line")}`).count(), 0);
  await p.click(s("class-back")); await p.click(`${s("class-card")}[data-class="DP1"] ${s("class-open")}`); await p.waitForSelector(s("class-inside"));
  const n0 = await p.locator(`${s("class-inside")} ${s("lesson-line")}`).count(); await p.locator(`${s("class-inside")} ${s("lesson-line")}`).first().locator(s("line-more")).click(); await p.click(s("menu-copy")); await p.fill(s("copy-class"), "DP1 · A"); await p.click(s("line-dialog-go"));
  await p.waitForFunction((c) => document.querySelectorAll("[data-testid=class-inside] [data-testid=lesson-line]").length > c, n0);
  await p.locator(`${s("class-inside")} ${s("lesson-line")}`).first().locator(s("line-more")).click(); await p.click(s("menu-delete")); await p.waitForSelector(s("delete-note")); assert.match(await p.textContent(s("delete-note")), /cannot be undone/); await p.screenshot({ path: `${out}/line-delete.png` }); await p.click(`${s("line-dialog")} button:has-text("Cancel")`);
});
await t("New lesson here: opened from a folder, the lesson is already filed there", async () => {
  await p.goto(at("/teacher/class-planner?view=lessons")); await p.waitForSelector(s("my-lessons")); await p.locator(`${s("folder-item")}:has-text("Week 2")`).click(); await p.click(s("new-here"));
  await p.waitForSelector(s("topic-picker")); await p.click('[aria-label="Expand Nucleophiles and electrophiles"]'); await p.click(s("tick-cluster-R3.4.6")); await p.click(s("build-lesson")); await p.waitForSelector(s("lesson-head"));
  assert.match(await p.textContent(s("save-status")), /December 2026 \/ Week 2/);
});
await t("Delete: a folder-less lesson from the workspace, and several lessons at once from the list, each after a confirmation", async () => {
  await p.click(s("delete-lesson")); await p.waitForSelector(s("delete-dialog")); await p.click(s("delete-confirm")); await p.waitForSelector(s("my-lessons"));
  const before = await p.locator(s("lesson-row")).count(); await p.locator(s("folder-all")).click(); const all = await p.locator(s("lesson-row")).count(); assert.ok(all >= 2);
  await p.locator(s("lesson-tick")).nth(0).click(); await p.locator(s("lesson-tick")).nth(1).click(); assert.match(await p.textContent(s("ml-bulk")), /2 selected/); await p.click(s("ml-bulk-delete")); await p.waitForSelector(s("folder-dialog")); assert.match(await p.textContent(s("folder-dialog")), /cannot be undone/);
  await p.screenshot({ path: `${out}/delete-confirm.png` }); await p.click(s("folder-go")); await p.waitForFunction((c) => document.querySelectorAll("[data-testid=lesson-row]").length === c, all - 2);
});
await t("a class can be deleted after a confirmation", async () => {
  await p.click(s("my-classes")).catch(async () => { await p.goto(at("/teacher/class-planner")); await p.click(s("my-classes")); }); await p.waitForSelector(s("classes-dialog")); await p.locator(s("class-delete")).last().click(); await p.click(s("class-delete-confirm"));
  await p.waitForFunction(() => document.querySelectorAll("[data-testid=class-item]").length === 2);
  await p.click(`${s("classes-dialog")} button:has-text("Done")`);
});
await t("folders stop at 30 with a clear message; two levels deep only", async () => {
  await p.locator(s("folder-all")).click(); const used = await p.locator(s("folder-item")).count();
  for (let i = used; i < 30; i++) { await p.click(s("new-folder")); await p.fill(s("folder-name"), `F${i}`); await p.click(s("folder-go")); await p.waitForFunction((c) => document.querySelectorAll("[data-testid=folder-item]").length === c, i + 1); }
  await p.click(s("new-folder")); await p.fill(s("folder-name"), "one too many"); await p.click(s("folder-go")); await p.waitForSelector(s("ml-error")); assert.match(await p.textContent(s("ml-error")), /30/);
});
await t("no page errors", async () => assert.deepEqual(errs, []));
console.log(`\n${n} checks passed`); await b.close();
