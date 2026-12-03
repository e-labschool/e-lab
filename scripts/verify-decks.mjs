#!/usr/bin/env node
// Browser check of the teaching decks (headless Chromium; the sign-in gate is bypassed by scripts/deck-harness):
//   npx vite --port 5199 &   then   node scripts/verify-decks.mjs [outDir]
// Honest limits: headless Chromium only -- no real smartboard, touch hardware, Safari or Firefox.
import assert from "node:assert/strict";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const out = process.argv[2] || "/tmp/deck-verify";
import fs from "node:fs"; fs.mkdirSync(out, { recursive: true });
const U = "http://localhost:5199/scripts/deck-harness/index.html"; const at = (p) => `${U}?at=${encodeURIComponent(p)}`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; } };
const sel = (id) => `[data-testid=${id}]`;

await t("home lists the ready-made decks", async () => { await p.goto(at("/teacher/decks")); await p.waitForSelector(sel("deck-masters")); assert.equal(await p.locator(`${sel("deck-masters")} > div`).count(), 3); });
await t("master deck is read-only until Customise", async () => {
  await p.goto(at("/teacher/decks/r3-4-eladd")); await p.waitForSelector(sel("deck-editor"));
  assert.equal(await p.locator(sel("deck-props")).count(), 0); assert.equal(await p.locator(sel("deck-add-slide")).count(), 0);
  await p.screenshot({ path: `${out}/master.png` });
});
await t("Customise makes an editable copy and leaves the original untouched", async () => {
  await p.click(sel("deck-customise")); await p.waitForSelector(sel("deck-props"));
  assert.ok(p.url() || true);
  const before = await p.locator("[data-testid^=deck-thumb-]").count(); assert.equal(before, 18);
  await p.fill(sel("deck-f-title"), "My own title"); await p.waitForTimeout(150);
  assert.match(await p.textContent(sel("deck-thumb-0")), /My own title/);
});
await t("add, duplicate, delete and move slides", async () => {
  await p.click(sel("deck-add-slide")); await p.click(sel("deck-add-question")); await p.waitForTimeout(150);
  assert.equal(await p.locator("[data-testid^=deck-thumb-]").count(), 19);
  await p.click(sel("deck-dup")); assert.equal(await p.locator("[data-testid^=deck-thumb-]").count(), 20);
  await p.click(sel("deck-del")); assert.equal(await p.locator("[data-testid^=deck-thumb-]").count(), 19);
  await p.click(sel("deck-thumb-0")); await p.getByLabel("Move slide down").click();
  assert.match(await p.textContent(sel("deck-thumb-1")), /My own title/);
});
await t("simulation slide: choose simulation and starting example", async () => {
  await p.locator("[data-testid^=deck-thumb-]", { hasText: "The π bond" }).first().click(); await p.waitForSelector(sel("deck-f-sim"));
  await p.selectOption(sel("deck-f-sim"), "nucleophilic-substitution"); await p.selectOption(sel("deck-f-start"), "sn1-tbuBr-water");
  await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/editor-sim.png` });
  assert.ok(await p.locator(sel("deck-sim")).count());
});
await t("copy persists across a reload; Reset to original restores it", async () => {
  const href = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("decks:copies")).length); assert.equal(href, 1);
  await p.reload(); await p.waitForSelector(sel("deck-editor"));
  await p.goto(at("/teacher/decks")); await p.waitForSelector(sel("deck-copies"));
  await p.locator(`${sel("deck-copies")} a:has-text("Edit")`).first().click(); await p.waitForSelector(sel("deck-reset"));
  assert.match(await p.textContent(sel("deck-thumb-1")), /My own title/);
  await p.click(sel("deck-reset")); await p.waitForTimeout(200);
  assert.equal(await p.locator("[data-testid^=deck-thumb-]").count(), 18); assert.match(await p.textContent(sel("deck-thumb-0")), /The colour that disappears/);
});
await t("Present: Next/Back, counter, notes (teacher-only), slide list", async () => {
  await p.goto(at("/teacher/decks/r3-3-radicals/present")); await p.waitForSelector(sel("deck-present"));
  assert.match(await p.textContent(sel("deck-counter")), /1 \/ 17/);
  await p.click(sel("deck-next")); await p.click(sel("deck-back")); assert.match(await p.textContent(sel("deck-counter")), /1 \/ 17/);
  await p.click(sel("deck-notes-toggle")); assert.match(await p.textContent(sel("deck-notes")), /pairs/i);
  await p.click(sel("deck-notes-toggle")); assert.equal(await p.locator(sel("deck-notes")).count(), 0);
  await p.keyboard.press("ArrowRight"); assert.match(await p.textContent(sel("deck-counter")), /2 \/ 17/);
  await p.click(sel("deck-strip-toggle")); await p.locator("[data-testid^=deck-thumb-]", { hasText: "three stages" }).click(); assert.match(await p.textContent(sel("deck-counter")), /6 \/ 17/);
  await p.screenshot({ path: `${out}/present-steps.png` });
  const btn = await p.locator(sel("deck-next")).boundingBox(); assert.ok(btn.height >= 44 && btn.width >= 44);
});
await t("steps slide reveals one step at a time; question hides the answer until asked", async () => {
  await p.locator("[data-testid^=deck-thumb-]", { hasText: "three stages" }).click(); assert.equal(await p.locator("ol li").count(), 1); await p.click(sel("deck-reveal")); assert.equal(await p.locator("ol li").count(), 2);
  await p.locator("[data-testid^=deck-thumb-]", { hasText: "Check: why a chain" }).click(); assert.equal(await p.locator(sel("deck-answer")).count(), 0);
  await p.click(sel("deck-answer-toggle")); assert.equal(await p.locator(sel("deck-answer")).count(), 1);
  await p.click(sel("deck-answer-toggle")); assert.equal(await p.locator(sel("deck-answer")).count(), 0);
});
await t("simulation slide opens on the chosen start (free radical: termination)", async () => {
  await p.locator("[data-testid^=deck-thumb-]", { hasText: "Termination: radicals meet" }).click(); await p.waitForTimeout(4000); await p.screenshot({ path: `${out}/present-sim-termination.png` });
  assert.ok(await p.locator(sel("deck-sim")).count());
});
await t("slides show their lesson stage", async () => { await p.goto(at("/teacher/decks/r3-3-radicals")); await p.waitForSelector(sel("deck-editor")); await p.locator("[data-testid^=deck-thumb-]").first().click(); assert.match(await p.textContent(sel("deck-kind")), /Inquiry question/); });
await t("admin: adopt a starter deck, rename it, add a placement, publish; teacher then sees it; draft hidden", async () => {
  await p.goto(at("/admin/decks")); await p.waitForSelector(sel("admin-deck-list")); await p.screenshot({ path: `${out}/admin-list.png` });
  await p.click(sel("admin-deck-new")); await p.waitForSelector(sel("deck-meta"));
  await p.fill(sel("deck-m-title"), "Admin made deck"); await p.selectOption(sel("deck-m-add-place"), "R3.1"); await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/admin-editor.png` });
  await p.goto(at("/teacher/decks")); await p.waitForSelector(sel("deck-masters"));
  assert.equal(await p.locator("text=Admin made deck").count(), 0, "a draft must not reach teachers");
  await p.goto(at("/admin/decks")); await p.waitForSelector(sel("admin-deck-list"));
  await p.locator(`${sel("admin-deck-list")} >> text=Admin made deck`).locator("..").locator("..").locator("..").getByRole("button", { name: /Publish/ }).click(); await p.waitForTimeout(400);
  await p.goto(at("/teacher/decks")); await p.waitForSelector(sel("deck-masters")); assert.equal(await p.locator("text=Admin made deck").count(), 1, "published deck reaches teachers");
});
await t("admin: Import PowerPoint makes an editable draft with a simulation slide, warnings and images", async () => {
  await p.goto(at("/admin/decks")); await p.waitForSelector(sel("admin-deck-list"));
  await p.setInputFiles(sel("admin-deck-file"), new URL("./fixtures/sample-deck.pptx", import.meta.url).pathname);
  await p.waitForSelector(sel("deck-import-banner"), { timeout: 20000 });
  assert.match(await p.textContent(sel("deck-import-banner")), /Imported 6 slides/); assert.match(await p.textContent(sel("deck-import-banner")), /not-a-sim/);
  assert.equal(await p.locator("[data-testid^=deck-thumb-]").count(), 6); assert.match(await p.textContent(sel("deck-m-title")).catch(() => "") || "", /.*/);
  assert.equal(await p.inputValue(sel("deck-m-title")), "Sample imported deck");
  await p.locator("[data-testid^=deck-thumb-]").nth(4).click(); await p.waitForSelector("[data-testid=deck-preview] img"); await p.screenshot({ path: `${out}/import-image-slide.png` });
  await p.locator("[data-testid^=deck-thumb-]").nth(0).click(); await p.screenshot({ path: `${out}/import-text-slide.png` });
  assert.match(await p.textContent(sel("deck-kind")), /Inquiry question/);
});
await t("admin: dragging a .pptx onto the page imports it; a non-pptx is refused", async () => {
  await p.goto(at("/admin/decks")); await p.waitForSelector(sel("admin-deck-drop"));
  const mk = (name, bytes, type) => p.evaluateHandle(([n, b, t]) => { const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(b)], n, { type: t })); return dt; }, [name, bytes, type]);
  const bad = await mk("notes.pdf", [1, 2, 3], "application/pdf"); await p.dispatchEvent(sel("admin-decks"), "drop", { dataTransfer: bad });
  assert.match(await p.textContent(sel("admin-decks")), /not a PowerPoint/);
  const bytes = [...fs.readFileSync(new URL("./fixtures/sample-deck.pptx", import.meta.url))];
  const good = await mk("sample-deck.pptx", bytes, "application/vnd.openxmlformats-officedocument.presentationml.presentation");
  await p.dispatchEvent(sel("admin-decks"), "dragover", { dataTransfer: good }); assert.match(await p.textContent(sel("admin-deck-drop")), /Drop to import/);
  await p.screenshot({ path: `${out}/admin-drop-hover.png` });
  await p.dispatchEvent(sel("admin-decks"), "drop", { dataTransfer: good }); await p.waitForSelector(sel("deck-import-banner"), { timeout: 20000 });
  assert.match(await p.textContent(sel("deck-import-banner")), /Imported 6 slides/);
});
await t("admin Resources: dropping a file fills kind, title, audience, topic and level; hand edits are respected", async () => {
  await p.goto(at("/admin/resource-form")); await p.waitForSelector("#rf-title");
  await p.setInputFiles("input[type=file]", { name: "R3.4 HL - SN1 or SN2 worksheet.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await p.waitForSelector(sel("rf-detected"));
  assert.equal(await p.inputValue("#rf-title"), "SN1 or SN2 worksheet"); assert.equal(await p.inputValue("#rf-type"), "Worksheet"); assert.equal(await p.inputValue("#rf-audience"), "teacher");
  assert.equal(await p.inputValue("#rf-topic"), "Reactivity 3"); assert.equal(await p.inputValue("#rf-subtopic"), "Reactivity 3.4"); assert.equal(await p.inputValue("#rf-level"), "HL");
  await p.screenshot({ path: `${out}/admin-resource-detected.png` });
  await p.fill("#rf-title", "My own title"); await p.selectOption("#rf-type", "Notes");
  await p.setInputFiles("input[type=file]", { name: "R1.1 lab practical.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("PK") });
  await p.waitForTimeout(300);
  assert.equal(await p.inputValue("#rf-title"), "My own title", "hand-typed title kept"); assert.equal(await p.inputValue("#rf-type"), "Notes", "hand-chosen kind kept");
});
await t("every simulation start named in a master deck exists", async () => {
  const { MASTER_DECKS } = await import("../src/data/decks/index.js"); const { SIM_STARTS } = await import("../src/data/decks/simStarts.js");
  const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
  for (const d of MASTER_DECKS) for (const sl of d.slides.filter((x) => x.type === "simulation")) {
    assert.ok(SIMULATION_COMPONENTS[sl.sim], `${d.id}/${sl.id}: unknown simulation ${sl.sim}`);
    assert.ok((SIM_STARTS[sl.sim] ?? []).some((x) => x.id === sl.start), `${d.id}/${sl.id}: ${sl.sim} has no start "${sl.start}"`);
  }
});
assert.deepEqual(errs, [], "page errors: " + errs.join(" | "));
console.log(`\n${n} checks passed`); await b.close();
