#!/usr/bin/env node
// Headless-Chromium verification of the Hydrocarbon Studio DRAG-AND-DROP builder (temp build + vite preview; dist/ untouched).
//   node scripts/verify-hydrocarbon-builder.mjs [outDir]      (PREVIEW_DIST=/path reuses an existing build)
// Real pointer events: mouse drags from the palette onto the 3D model, a finger-style drag through CDP touch events, the floating trash / bond
// chips, orbit-without-building, the H regression in Smart and Manual mode, and the toggle rule (Presentation Mode restores the camera).
// Honest limits: SwiftShader software GL (~1 fps), a CDP-synthesised touch is not a real touch screen, no Safari / Firefox / real GPU.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/hydrocarbon-builder-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();

async function open({ w = 1366, h = 768, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: false });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await p.addInitScript(() => { globalThis.__HC_NO_ANIM = true; localStorage.setItem("e-lab:theme", "light"); });
  await p.goto(`${base}/simulation/hydrocarbon-studio`); await p.waitForSelector(T("hydrocarbon-studio"), { timeout: 30000 }); await p.waitForTimeout(2500);
  await p.click(T("tab-btn-build")); await p.waitForTimeout(1800);
  return { ctx, p };
}
const settle = (p, ms = 1500) => p.waitForTimeout(ms);
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const ws = (p) => p.evaluate(() => { const g = globalThis.__HC_HOOKS.workspace().graph; return { C: g.atoms.filter((a) => a.el === "C").length, H: g.atoms.filter((a) => a.el === "H").length, bonds: g.bonds.length, orders: g.bonds.map((b) => b.order) }; });
const status = (p) => p.locator(T("status")).textContent();
const atomPos = (p, which) => p.evaluate((w) => { const h = globalThis.__HC_HOOKS; const g = h.workspace().graph; const c = h.workspace().coords; const a = w === "lastC" ? g.atoms.filter((x) => x.el === "C").at(-1) : w === "firstC" ? g.atoms.find((x) => x.el === "C") : g.atoms.find((x) => x.el === "H"); return { id: a.id, ...h.api().screenOf(c[a.id]) }; }, which);
const centreOfStage = async (p) => { const b = await p.locator(".hc-stage").boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b }; };
const mouseDrag = async (p, tile, x, y, { hold = null } = {}) => {
  const b = await p.locator(T(`tile-${tile}`)).boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
  await p.mouse.move((b.x + x) / 2, (b.y + y) / 2, { steps: 6 }); await p.mouse.move(x, y, { steps: 6 }); await settle(p, 700);
  if (hold) await hold(); await p.mouse.up(); await settle(p, 1500);
};
const touchDrag = async (cdp, p, tile, x, y, { hold = null } = {}) => {
  const b = await p.locator(T(`tile-${tile}`)).boundingBox(); const sx = b.x + b.width / 2; const sy = b.y + b.height / 2; const tp = (a, c) => [{ x: a, y: c, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: tp(sx, sy) });
  for (let i = 1; i <= 10; i += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: tp(sx + ((x - sx) * i) / 10, sy + ((y - sy) * i) / 10) });
  await settle(p, 700); if (hold) await hold(); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await settle(p, 1500);
};
const box44 = async (p, sel) => { const b = await p.locator(sel).first().boundingBox(); return b && b.width >= 44 && b.height >= 44 ? `${Math.round(b.width)}x${Math.round(b.height)}` : null; };

console.log("\n== Manual mode, 1366x768: palette drag, hydrogen regression, friendly refusals ==");
{
  const { ctx, p } = await open(); await p.click(T("mode-manual")); await settle(p, 500);
  check((await p.locator('[data-testid^="tile-"]').count()) === 4, "Manual palette: C single, C=C, C triple, H");
  for (const t of ["c1", "c2", "c3", "h1"]) check(!!(await box44(p, T(`tile-${t}`))), `tile ${t} is at least 44x44 px`);
  await shot(p, "01-manual-empty-1366x768");
  const c0 = await centreOfStage(p);
  await mouseDrag(p, "c1", c0.x, c0.y, { hold: async () => { await shot(p, "02-manual-dragging-first-1366x768"); check(await p.locator(T("drag-ghost")).count() === 1, "a drag ghost follows the pointer"); } });
  let w = await ws(p); check(w.C === 1 && w.H === 0, `dropping into the empty workspace places the first carbon (C${w.C} H${w.H})`);
  for (let i = 1; i <= 4; i += 1) {
    const c = await atomPos(p, "firstC");
    await mouseDrag(p, "h1", c.clientX, c.clientY, i === 1 ? { hold: async () => { await shot(p, "03-manual-dragging-H-1366x768"); check(await p.locator(`${T("drag-ghost")}.is-snap`).count() === 1, "ghost snaps (valid drop) while over the carbon"); } } : {});
    w = await ws(p); check(w.H === i, `hydrogen ${i} dropped on the carbon (H${w.H}); status: ${(await status(p)).slice(0, 60)}`);
  }
  check((await p.locator(T("status")).getAttribute("data-kind")) !== "error", "no error state after four hydrogens");
  const c = await atomPos(p, "firstC"); const before = JSON.stringify(await ws(p));
  await mouseDrag(p, "h1", c.clientX, c.clientY, { hold: async () => { await shot(p, "04-manual-full-carbon-message-1366x768"); } });
  check(JSON.stringify(await ws(p)) === before && /full/i.test(await status(p)), `fifth H on a full carbon: friendly message and nothing changes ("${(await status(p)).slice(0, 80)}")`);
  const hp = await atomPos(p, "H"); await mouseDrag(p, "h1", hp.clientX, hp.clientY);
  check(JSON.stringify(await ws(p)) === before && /already has its one bond/i.test(await status(p)), `H dropped onto an H: friendly message ("${(await status(p)).slice(0, 80)}")`);
  check(await p.locator(T("builder-error")).count() === 0 && await p.locator(T("workbench")).count() === 1, "the builder is still alive (no error boundary panel)");
  // tap-to-add alternative: select carbon (3D click) then tap the H tile after deleting one H via the floating trash
  await p.mouse.click(hp.clientX, hp.clientY); await settle(p, 1200);
  check(await p.locator(T("atom-delete")).count() === 1 && !!(await box44(p, T("atom-delete"))), "tapping an atom shows a floating trash button with a >= 44px hit area");
  await shot(p, "05-manual-selected-H-trash-1366x768");
  await p.click(T("atom-delete")); await settle(p, 1200); w = await ws(p); check(w.H === 3, `one tap on the trash deletes the hydrogen (H${w.H})`);
  await p.click(T("undo")); await settle(p, 800); w = await ws(p); check(w.H === 4, "Undo brings it back");
  await ctx.close();
}

console.log("\n== Smart mode, 1366x768: build, delete, bond chip, orbit without building ==");
{
  const { ctx, p } = await open(); const c0 = await centreOfStage(p);
  check((await p.locator('[data-testid^="tile-"]').count()) === 3, "Smart palette has no hydrogen tile (hydrogens are automatic)");
  await mouseDrag(p, "c1", c0.x, c0.y); let w = await ws(p); check(w.C === 1 && w.H === 4, "first carbon = methane");
  for (const [tile, want] of [["c1", 2], ["c1", 3], ["c2", 4]]) { const c = await atomPos(p, "lastC"); await mouseDrag(p, tile, c.clientX, c.clientY); w = await ws(p); check(w.C === want, `drag ${tile} onto the last carbon -> C${w.C}`); }
  check((await ws(p)).orders.includes(2), "the C=C tile created a double bond"); await shot(p, "06-smart-chain-1366x768");
  // dragging on empty space orbits and never builds
  const dir0 = await p.evaluate(() => globalThis.__HC_HOOKS.api().direction()); const g0 = JSON.stringify(await ws(p));
  const sb = (await centreOfStage(p)).box; await p.mouse.move(sb.x + 60, sb.y + sb.height - 60); await p.mouse.down(); await p.mouse.move(sb.x + 160, sb.y + sb.height - 100, { steps: 8 }); await p.mouse.up(); await settle(p, 1200);
  const dir1 = await p.evaluate(() => globalThis.__HC_HOOKS.api().direction());
  check(Math.hypot(dir1[0] - dir0[0], dir1[2] - dir0[2]) > 0.03 && JSON.stringify(await ws(p)) === g0, "dragging on empty space orbits the camera and builds nothing");
  // tap a bond -> chip with order + trash
  const mid = await p.evaluate(() => { const h = globalThis.__HC_HOOKS; const w = h.workspace(); const b = w.graph.bonds.find((x) => x.order === 1 && w.graph.atoms.find((a) => a.id === x.a).el === "C" && w.graph.atoms.find((a) => a.id === x.b).el === "C"); const A = w.coords[b.a]; const B = w.coords[b.b]; return h.api().screenOf(A.map((v, i) => (v + B[i]) / 2)); });
  await p.mouse.click(mid.clientX, mid.clientY); await settle(p, 1500);
  check(await p.locator(T("bond-bar")).count() === 1, "tapping a bond shows the floating bond chip");
  for (const id of ["bond-1", "bond-2", "bond-3", "bond-delete"]) check(!!(await box44(p, T(id))), `${id} is a >= 44px target`);
  const bar = await p.locator(T("bond-bar")).boundingBox(); check(Math.hypot(bar.x + bar.width / 2 - mid.clientX, bar.y + bar.height / 2 - mid.clientY) < 150, "the chip floats next to the selected bond");
  await shot(p, "07-smart-bond-chip-1366x768");
  await p.click(T("bond-3")); await settle(p, 1500); w = await ws(p); check(w.orders.includes(3), "chip: triple bond");
  await p.click(T("bond-delete")); await settle(p, 1500); const w2 = await ws(p); check(!w2.orders.includes(3) && w2.H > w.H, `bond deleted by one tap on its trash; hydrogens re-completed (H${w.H} -> H${w2.H})`); await p.click(T("undo")); await settle(p, 800);
  // drag-drop onto a full carbon in Smart mode
  const cs = await p.evaluate(() => { const h = globalThis.__HC_HOOKS; const w = h.workspace(); return w.graph.atoms.filter((a) => a.el === "C").map((a) => ({ id: a.id, ...h.api().screenOf(w.coords[a.id]), hs: w.graph.bonds.filter((b) => (b.a === a.id || b.b === a.id) && w.graph.atoms.find((x) => x.id === (b.a === a.id ? b.b : b.a)).el === "H").length })); });
  const full = cs.find((x) => x.hs === 0); if (full) { const g1 = JSON.stringify(await ws(p)); await mouseDrag(p, "c1", full.clientX, full.clientY); check(JSON.stringify(await ws(p)) === g1 && /full|four bonds/i.test(await status(p)), "Smart: dropping onto a full carbon is refused with a friendly message"); }
  // toggle rule: Presentation Mode restores the exact camera
  await p.mouse.move(sb.x + 100, sb.y + 100); await p.mouse.down(); await p.mouse.move(sb.x + 200, sb.y + 140, { steps: 6 }); await p.mouse.up(); await settle(p, 1000);
  const pose0 = await p.evaluate(() => globalThis.__HC_HOOKS.api().pose()); await p.click(T("present-toggle")); await settle(p, 2500);
  check(await p.locator(T("presentation")).count() === 1, "Presentation Mode opens"); await p.click(T("present-toggle")); await settle(p, 3500);
  const pose1 = await p.evaluate(() => globalThis.__HC_HOOKS.api().pose());
  check(await p.locator(T("presentation")).count() === 0 && Math.hypot(...pose0.dir.map((v, i) => v - pose1.dir[i])) < 0.02 && Math.abs(pose0.dist - pose1.dist) / pose0.dist < 0.03, `the same button leaves Presentation Mode and the camera is back where it was (dir diff ${Math.hypot(...pose0.dir.map((v, i) => v - pose1.dir[i])).toFixed(3)})`);
  await ctx.close();
}

console.log("\n== 1920x1080 smartboard: look at the builder ==");
{
  const { ctx, p } = await open({ w: 1920, h: 1080 }); const c0 = await centreOfStage(p);
  await mouseDrag(p, "c1", c0.x, c0.y); for (let i = 0; i < 3; i += 1) { const c = await atomPos(p, "lastC"); await mouseDrag(p, i === 1 ? "c2" : "c1", c.clientX, c.clientY); }
  const c = await atomPos(p, "lastC"); await p.mouse.click(c.clientX, c.clientY); await settle(p, 1500); await shot(p, "08-smart-selected-atom-1920x1080");
  const m = await p.evaluate(() => ({ hs: document.documentElement.scrollWidth - innerWidth, root: document.querySelector('[data-testid="hydrocarbon-studio"]').getBoundingClientRect().height }));
  check(m.hs <= 1, `1920x1080: no horizontal overflow (${m.hs}px)`);
  const small = await p.evaluate(() => [...document.querySelectorAll('[data-testid="workbench"] button, [data-testid="float-layer"] button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).map((b) => b.dataset.testid || b.getAttribute("aria-label")));
  check(small.length === 0, `every builder button is >= 44px (small ones: ${small.join(", ") || "none"})`);
  await ctx.close();
}

console.log("\n== Tablet 1024x768 with finger-style touch drag (CDP touch events) ==");
{
  const { ctx, p } = await open({ w: 1024, h: 768, touch: true }); const cdp = await ctx.newCDPSession(p); const c0 = await centreOfStage(p);
  await touchDrag(cdp, p, "c1", c0.x, c0.y); let w = await ws(p); check(w.C === 1, `touch drag from the palette places the first carbon (C${w.C})`);
  const c = await atomPos(p, "firstC"); await touchDrag(cdp, p, "c1", c.clientX, c.clientY, { hold: async () => { await shot(p, "09-tablet-touch-dragging-1024x768"); } }); w = await ws(p); check(w.C === 2, `touch drag onto the carbon adds a carbon (C${w.C})`);
  const dir0 = await p.evaluate(() => globalThis.__HC_HOOKS.api().direction()); const sb = (await centreOfStage(p)).box; const g0 = JSON.stringify(await ws(p));
  const tp = (x, y) => [{ x, y, id: 2 }]; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: tp(sb.x + 40, sb.y + sb.height - 40) }); for (let i = 1; i <= 8; i += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: tp(sb.x + 40 + i * 12, sb.y + sb.height - 40 - i * 4) }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await settle(p, 1200);
  const dir1 = await p.evaluate(() => globalThis.__HC_HOOKS.api().direction()); check(Math.hypot(dir1[0] - dir0[0], dir1[2] - dir0[2]) > 0.02 && JSON.stringify(await ws(p)) === g0, "a finger drag on empty space orbits and does not build");
  const c2 = await atomPos(p, "lastC"); await p.touchscreen.tap(c2.clientX, c2.clientY); await settle(p, 1500); check(await p.locator(T("atom-delete")).count() === 1, "a finger tap on an atom selects it and shows the trash button");
  await shot(p, "10-tablet-selected-1024x768");
  await ctx.close();
}

console.log("\n== Smaller screen: 1366x768 with the naming panel and the toolbar visible ==");
{
  const { ctx, p } = await open(); const c0 = await centreOfStage(p); await mouseDrag(p, "c1", c0.x, c0.y); for (let i = 0; i < 2; i += 1) { const c = await atomPos(p, "lastC"); await mouseDrag(p, "c1", c.clientX, c.clientY); }
  await shot(p, "11-smart-propane-1366x768"); const m = await p.evaluate(() => { const r = document.querySelector('[data-testid="hydrocarbon-studio"]').getBoundingClientRect(); const t = document.querySelector('[data-testid="builder-toolbar"]').getBoundingClientRect(); return { rootH: r.height, tb: t.height, hs: document.documentElement.scrollWidth - innerWidth }; });
  check(m.rootH <= 772 && m.hs <= 1, `1366x768 fits one screen (${Math.round(m.rootH)} px) and the toolbar wraps to ${Math.round(m.tb)} px`); await ctx.close();
}

await browser.close(); stop();
console.log(`\nconsole / page errors: ${errors.length}`); for (const e of errors.slice(0, 8)) console.log("   ", e);
check(errors.length === 0, "no page errors or console errors");
console.log(`\n${problems.length ? "PROBLEMS:\n - " + problems.join("\n - ") : "all checks passed"}\nscreenshots: ${out}`);
process.exit(problems.length ? 1 : 0);
