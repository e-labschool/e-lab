#!/usr/bin/env node
// Browser check of Admin > Teacher resources (drop, auto-detect, review, topic picker, coverage map). Publishing needs Supabase, which the harness does not have,
// so the page's "folders not set up" state is what shows here, and the publish buttons stay disabled until the SQL file has been run.
//   npx vite --port 5199 &   then   node scripts/verify-admin-teacher-resources.mjs [outDir]
import assert from "node:assert/strict";
import fs from "node:fs";
import JSZip from "/home/claude/e-lab/node_modules/jszip/lib/index.js";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const out = process.argv[2] || "/tmp/admin-tr-verify"; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; await p.screenshot({ path: `${out}/FAIL-${n}.png` }).catch(() => {}); } };
const s = (id) => `[data-testid="${id}"]`; const file = (name, mimeType = "application/pdf") => ({ name, mimeType, buffer: Buffer.from("x") });
await p.goto("http://localhost:5199/scripts/deck-harness/index.html?at=/admin/teacher-resources"); await p.waitForSelector(s("admin-teacher-resources"));
await t("page opens with the folder list, a drop zone, and a clear note when the folders SQL has not been run", async () => {
  await p.waitForSelector(s("tr-drop")); await p.waitForSelector(s("folders-missing")); assert.match(await p.textContent(s("folders-missing")), /teacher_library_incremental\.sql/); await p.screenshot({ path: `${out}/admin-empty.png` });
});
await t("dropping several files fills in kind, title, folder and topic; a file with no topic is highlighted", async () => {
  await p.setInputFiles(s("tr-file"), [file("R3.1.1 and R3.1.2 handout.pdf"), file("Mystery file.pdf"), file("R3.4 Collision slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation")]);
  await p.waitForFunction(() => document.querySelectorAll("[data-testid=tr-row]").length === 3); const rows = p.locator(s("tr-row"));
  assert.equal(await rows.nth(0).getAttribute("data-problem"), ""); assert.match(await rows.nth(0).locator(s("tr-topics")).textContent(), /R3\.1\.1.*R3\.1\.2/);
  assert.equal(await rows.nth(0).locator(s("tr-folder-select")).inputValue(), "worksheets"); assert.equal(await rows.nth(1).getAttribute("data-problem"), "Needs a topic");
  assert.equal(await rows.nth(2).locator(s("tr-folder-select")).inputValue(), "ppts"); assert.ok(await rows.nth(2).locator(s("tr-presentable")).isChecked()); assert.match(await rows.nth(2).locator(s("tr-topics")).textContent(), /R3\.4/);
  await p.screenshot({ path: `${out}/admin-review.png` });
});
await t("Pick topics on the highlighted row with the same tick picker; the row is then ready", async () => {
  await p.locator(s("tr-row")).nth(1).locator(s("tr-topics")).click(); await p.waitForSelector(s("tr-topic-dialog")); await p.fill(`${s("tr-topic-dialog")} ${s("picker-search")}`, "R3.1.4");
  await p.click(`${s("tr-topic-dialog")} ${s("mode-syllabus")}`); await p.waitForSelector(`${s("tr-topic-dialog")} ${s("row-R3.1.4")}`); await p.click(`${s("tr-topic-dialog")} ${s("tick-R3.1.4")}`); await p.screenshot({ path: `${out}/admin-topic-dialog.png` });
  await p.click(s("tr-topics-done")); assert.equal(await p.locator(s("tr-row")).nth(1).getAttribute("data-problem"), ""); assert.match(await p.locator(s("tr-row")).nth(1).locator(s("tr-topics")).textContent(), /R3\.1\.4/);
});
await t("publishing is held back until the folders exist (button disabled), and files can be removed from the list", async () => {
  assert.equal(await p.locator(s("tr-publish")).isDisabled(), true); await p.locator(s("tr-row")).nth(1).locator('[aria-label="Remove from list"]').click(); assert.equal(await p.locator(s("tr-row")).count(), 2);
});
await t("Coverage map: every topic is a row, folders are columns, a gap is an orange plus that starts an upload for that cell", async () => {
  await p.click(s("tab-coverage")); await p.waitForSelector(s("tr-coverage")); assert.ok((await p.locator(`${s("tr-coverage")} tbody tr`).count()) === 22); assert.equal(await p.locator(s("cov-gap")).count(), 22 * 8);
  await p.click(s("cur-cambridge-9701")); await p.waitForTimeout(200); assert.equal(await p.locator(`${s("tr-coverage")} tbody tr`).count(), 90); assert.equal(await p.locator(s("cov-gap")).count(), 90 * 8); await p.screenshot({ path: `${out}/admin-coverage-cambridge.png` }); await p.click(s("cur-ib-dp")); await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/admin-coverage.png` });
  const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.locator('[aria-label="Add Lab manuals for R2.2"]').click()]); await chooser.setFiles([file("kinetics practical.pdf")]);
  await p.waitForSelector(s("tr-review")); const last = p.locator(s("tr-row")).last(); assert.equal(await last.locator(s("tr-folder-select")).inputValue(), "lab-manuals"); assert.match(await last.locator(s("tr-topics")).textContent(), /R2\.2/);
});
await t("Bundle: a zip opens into one bundle — shared title, files with guessed roles, junk skipped; changing a role moves the folder", async () => {
  await p.reload(); await p.waitForSelector(s("tr-drop"));
  const z = new JSZip(); z.file("R3.4 Substitution/Lesson slides.pptx", "x"); z.file("R3.4 Substitution/Worksheet.docx", "x"); z.file("R3.4 Substitution/Exit ticket.pdf", "x"); z.file("R3.4 Substitution/Worksheet answers.pdf", "x"); z.file("R3.4 Substitution/.DS_Store", "x"); z.file("R3.4 Substitution/tool.exe", "x");
  const buffer = await z.generateAsync({ type: "nodebuffer" });
  await p.setInputFiles(s("tr-file"), [{ name: "R3.4 Substitution.zip", mimeType: "application/zip", buffer }]);
  await p.waitForSelector(s("tr-bundle")); assert.equal(await p.locator(s("tr-row")).count(), 4);
  assert.match(await p.locator(s("tr-bundle-skipped")).textContent(), /tool\.exe/); assert.equal(await p.locator(`${s("tr-bundle")} input[aria-label="Bundle title"]`).inputValue(), "R3.4 Substitution");
  const roles = await p.locator(s("tr-role")).evaluateAll((els) => els.map((e) => e.value)); assert.deepEqual([...roles].sort(), ["answers", "exit-ticket", "slides", "worksheet"]);
  const i = roles.indexOf("worksheet"); await p.locator(s("tr-role")).nth(i).selectOption("quiz"); assert.equal(await p.locator(s("tr-row")).nth(i).locator(s("tr-folder-select")).inputValue(), "assessments");
  await p.screenshot({ path: `${out}/admin-bundle.png` });
});
await t("no page errors", async () => assert.deepEqual(errs, []));
console.log(`\n${n} checks passed`); await b.close();
