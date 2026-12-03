#!/usr/bin/env node
// Browser check of the AS & A Level Learn page (headless Chromium, sign-in bypassed by scripts/deck-harness).
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const out = process.argv[2] || "/tmp/cie-verify"; fs.mkdirSync(out, { recursive: true });
const U = "http://localhost:5199/scripts/deck-harness/index.html"; const at = (p) => `${U}?at=${encodeURIComponent(p)}`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { console.log("  FAIL", name, "\n      ", e.message.split("\n")[0]); process.exitCode = 1; } };
const s = (id) => `[data-testid=${id}]`;
await t("AS Level shows topics 1-22 only; A Level shows 23-37 only", async () => {
  await p.goto(at("/student/learn")); await p.waitForSelector(s("cie-learn")); assert.equal(await p.locator(s("cie-topic")).count(), 22); assert.match(await p.textContent(s("cie-note")), /coming soon/i);
  await p.click(s("cie-level-A")); await p.waitForTimeout(150); assert.equal(await p.locator(s("cie-topic")).count(), 15); assert.doesNotMatch(await p.textContent(s("cie-learn")), /Atomic structure/);
  await p.click(s("cie-level-AS"));
});
await t("a topic opens to its sub-topics, with matching simulations and 'Lesson: coming soon'", async () => {
  await p.locator(s("cie-topic")).first().locator("button").first().click(); await p.waitForTimeout(150);
  assert.equal(await p.locator(s("cie-sub")).count(), 4); assert.ok((await p.locator(s("cie-sim")).count()) >= 4); assert.match(await p.textContent(s("cie-sub")), /coming soon/i);
  assert.match(await p.locator(s("cie-sim")).first().getAttribute("href") ?? "", /\/student\/simulations\//); await p.screenshot({ path: `${out}/cambridge-learn.png` });
});
await t("no page errors", async () => assert.deepEqual(errs, []));
console.log(`\n${n} checks passed`); await b.close();
