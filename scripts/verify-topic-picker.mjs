#!/usr/bin/env node
// Browser check of the shared tick-box TopicPicker (vite on :5199 first). Headless Chromium only.
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const out = process.argv[2] || "/tmp/picker-verify"; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 1000, height: 900 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; await p.screenshot({ path: `${out}/FAIL-${n}.png` }).catch(() => {}); } };
const s = (id) => `[data-testid="${id}"]`; const picked = async () => JSON.parse(await p.textContent(s("picked")));
await p.goto("http://localhost:5199/scripts/deck-harness/index.html?at=/picker"); await p.waitForSelector(s("topic-picker"));
await t("By topic lists big topics; opening Acids and bases shows its smaller groups", async () => {
  await p.click('[aria-label="Expand Acids and bases"]'); await p.waitForSelector("text=Theories of acids and bases"); assert.ok(await p.isVisible("text=Buffer solutions"));
  await p.screenshot({ path: `${out}/by-topic.png` });
});
await t("ticking a group ticks its statements; the topic shows part-ticked", async () => {
  await p.click(s("tick-cluster-R3.1.1")); assert.deepEqual((await picked()).sort(), ["R3.1.1", "R3.1.2", "R3.1.3"]);
  assert.equal(await p.getAttribute(s("tick-theme-acidbase"), "aria-checked"), "mixed");
});
await t("opening the group shows statement wording, and one statement can be unticked", async () => {
  await p.click('[aria-label="Expand Theories of acids and bases"]'); await p.waitForSelector(s("row-R3.1.2"));
  await p.click(s("tick-R3.1.2")); assert.deepEqual((await picked()).sort(), ["R3.1.1", "R3.1.3"]); await p.screenshot({ path: `${out}/statements.png` });
});
await t("the Lewis statement R3.4.6 is reachable (Lewis group), and chips remove a pick", async () => {
  assert.ok(await p.isVisible(s("chip-x-R3.1.1"))); await p.click(s("chip-x-R3.1.1")); await p.click(s("chip-x-R3.1.3")); assert.deepEqual(await picked(), []);
  await p.fill(s("picker-search"), "lewis"); await p.waitForSelector("text=Lewis acids, bases and complexes"); await p.click(s("tick-cluster-R3.4.6")); assert.ok((await picked()).includes("R3.4.6"));
});
await t("By syllabus: codes under Structure/Reactivity; ticking every statement of a topic packs to the topic", async () => {
  await p.fill(s("picker-search"), ""); await p.click(s("picker-clear")); await p.click(s("mode-syllabus")); await p.waitForSelector("text=Reactivity");
  await p.click('[aria-label="Expand R3"]'); await p.click(s("tick-R3.1")); assert.deepEqual(await picked(), ["R3.1"]);
  await p.click('[aria-label="Expand R3.1"]'); await p.waitForSelector(s("row-R3.1.4")); assert.equal(await p.getAttribute(s("tick-R3.1.4"), "aria-checked"), "true");
  await p.screenshot({ path: `${out}/by-syllabus.png` });
});
await t("search by code finds the statement; HL badge shows on an AHL statement", async () => {
  await p.fill(s("picker-search"), "R3.1.16"); await p.waitForSelector(s("row-R3.1.16")); assert.ok(await p.locator(`${s("row-R3.1.16")} >> text=HL`).count());
});
await t("tick targets are at least 44px", async () => { const bb = await p.locator(s("tick-R3.1.16")).boundingBox(); assert.ok(bb.width >= 44 && bb.height >= 44); });
await t("no page errors", async () => assert.deepEqual(errs, []));
console.log(`${n} passed`); await b.close();
