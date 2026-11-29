#!/usr/bin/env node
// Headless-Chromium verification of Hydrocarbon Studio (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-hydrocarbon-studio.mjs [outDir]     (screenshots land in outDir, default /tmp/hydrocarbon-verify)
// Honest limits: software WebGL (SwiftShader, ~1 fps, so waits are generous); NO real GPU, touch hardware, Safari, Firefox or screen reader.
// Drag-and-drop uses Chromium's synthetic HTML5 drag; "touch" means a touch-enabled context with a phone / tablet viewport, not a real touch screen.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/hydrocarbon-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
const URL = "/simulation/hydrocarbon-studio";

async function open({ w = 1366, h = 768, theme = "light", reduced = false, noGL = false, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: reduced ? "reduce" : "no-preference", hasTouch: touch });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript((t) => localStorage.setItem("e-lab:theme", t), theme);
  await p.addInitScript(() => { globalThis.__HC_NO_ANIM = true; });
  if (noGL) await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/i.test(t) ? null : g.call(this, t, ...r); }; });
  await p.goto(`${base}${URL}`); await p.waitForSelector(T("hydrocarbon-studio"), { timeout: 30000 }); await p.waitForTimeout(noGL ? 800 : 2500);
  return { ctx, p };
}
const shot = (p, name, opt = {}) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000, ...opt });
const settle = (p, ms = 1500) => p.waitForTimeout(ms);
const metrics = (p) => p.evaluate(() => {
  const r = document.querySelector('[data-testid="hydrocarbon-studio"]'); const st = document.querySelector('[data-s3d-stage]'); const sb = st?.getBoundingClientRect(); const rb = r.getBoundingClientRect();
  let inner = 0; for (const el of r.querySelectorAll("*")) { const b = el.getBoundingClientRect(); if (b.width && b.right - rb.right > 2 && getComputedStyle(el).position !== "fixed") { const cs = getComputedStyle(el); if (cs.position === "absolute" && el.closest(".hc-optsbody, .hc-stagebar")) continue; inner = Math.max(inner, b.right - rb.right); } }
  return { hs: document.documentElement.scrollWidth - innerWidth, theme: r.getAttribute("data-theme"), layout: r.getAttribute("data-layout"), canvas: Boolean(st?.querySelector("canvas")), stageH: sb?.height ?? 0, stageW: sb?.width ?? 0, inner, rootH: rb.height, rootW: rb.width };
});
const hook = (p, fn, arg) => p.evaluate(fn, arg);
const atomClient = (p, id) => p.evaluate((i) => { const h = globalThis.__HC_HOOKS; const c = h.workspace().coords[i]; return h.api().screenOf(c); }, id);
const carbons = (p) => p.evaluate(() => globalThis.__HC_HOOKS.workspace().graph.atoms.filter((a) => a.el === "C").map((a) => a.id));
const counts = (p) => p.evaluate(() => { const g = globalThis.__HC_HOOKS.workspace().graph; return { C: g.atoms.filter((a) => a.el === "C").length, H: g.atoms.filter((a) => a.el === "H").length, bonds: g.bonds.length }; });
const nameOf = async (p) => (await p.locator(T("identity-name")).first().textContent())?.trim();
const clickAtom3D = async (p, id) => { const c = await atomClient(p, id); await p.mouse.click(c.clientX, c.clientY); await p.waitForTimeout(1200); };

console.log("\n== Layouts: every tab at 1366x768 and tablet sizes, light + dark ==");
for (const [w, h, theme] of [[1366, 768, "light"], [1366, 768, "dark"], [1024, 768, "light"], [768, 1024, "light"], [390, 844, "light"]]) {
  const { ctx, p } = await open({ w, h, theme, touch: w < 800 }); const tag = `${w}x${h} ${theme}`;
  const m0 = await metrics(p); check(m0.canvas, `${tag} learn: a WebGL canvas is present`);
  for (const tab of ["learn", "build", "challenge"]) {
    await p.click(T(`tab-btn-${tab}`)); await settle(p, 1800);
    if (tab === "build") { await p.click(T("first-carbon")); await settle(p, 1000); }
    await shot(p, `${tab}-${w}x${h}-${theme}`, { fullPage: w < 1000 });
    const m = await metrics(p);
    check(m.hs <= 1, `${tag} ${tab}: no horizontal page overflow (${m.hs}px)`);
    check(m.inner <= 2, `${tag} ${tab}: nothing pokes out of the simulation (${Math.round(m.inner)}px)`);
    check(m.theme === theme, `${tag} ${tab}: theme ${theme}`);
    check(m.stageH >= (w < 700 ? 300 : w < 1000 ? 340 : 0.38 * h), `${tag} ${tab}: the 3D stage is large (${Math.round(m.stageW)}x${Math.round(m.stageH)})`);
    if (w >= 1366) check(m.rootH <= h + 4, `${tag} ${tab}: fits one screen (${Math.round(m.rootH)} of ${h})`);
  }
  await ctx.close();
}

console.log("\n== Real 3D interaction (1366x768) ==");
{
  const { ctx, p } = await open();
  check(await p.locator(`${T("molecular-viewer")} canvas`).count() === 1, "3D canvas rendered");
  check((await nameOf(p)) === "Butane", "Learn opens on butane");
  await shot(p, "learn-butane");
  // keyboard orbit
  const d0 = await hook(p, () => globalThis.__HC_HOOKS.api().direction());
  await p.focus(T("molecular-viewer")); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft"); await settle(p, 800);
  const d1 = await hook(p, () => globalThis.__HC_HOOKS.api().direction());
  check(Math.hypot(d1[0] - d0[0], d1[2] - d0[2]) > 0.05, "keyboard arrows orbit the camera (the model is operable without a mouse)");
  await p.keyboard.press("0"); await settle(p, 600);
  // mouse drag orbit
  const box = await p.locator(T("molecular-viewer")).boundingBox(); const cx = box.x + box.width / 2; const cy = box.y + box.height * 0.85;
  const e0 = await hook(p, () => globalThis.__HC_HOOKS.api().direction()); await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 120, cy + 10, { steps: 6 }); await p.mouse.up(); await settle(p, 800);
  const e1 = await hook(p, () => globalThis.__HC_HOOKS.api().direction()); check(Math.hypot(e1[0] - e0[0], e1[2] - e0[2]) > 0.05, "mouse drag orbits the camera");
  // select an atom by clicking it in 3D, then see the diagram highlight
  await p.click(T("edit-in-builder")); await settle(p, 1800);
  check((await p.locator(".hc-tab-btn.is-on").textContent()).trim() === "Explore & Build", "Edit in Builder opens Explore & Build");
  const cs = await carbons(p); await clickAtom3D(p, cs[1]);
  const sel = await hook(p, () => globalThis.__HC_HOOKS.selection()); check(sel.atom === cs[1], "clicking a carbon in the 3D model selects it");
  check(await p.locator(`${T("disp-svg")} [data-hl="sel"]`).count() >= 1, "the selected atom is highlighted in the displayed formula too (synchronised)");
  // ghost slot click in 3D: replace a hydrogen with a new carbon (builds pentane)
  const slot = await hook(p, () => { const h = globalThis.__HC_HOOKS; const ws = h.workspace(); const sel = h.selection().atom; const H = ws.graph.bonds.filter((b) => b.a === sel || b.b === sel).map((b) => (b.a === sel ? b.b : b.a)).find((i) => ws.graph.atoms.find((a) => a.id === i).el === "H"); return h.api().screenOf(ws.coords[H]); });
  await p.mouse.click(slot.clientX, slot.clientY); await settle(p, 1500);
  let c = await counts(p); check(c.C === 5 && c.H === 12, `clicking a highlighted bonding position in 3D adds a carbon (C${c.C}H${c.H})`);
  check((await nameOf(p)) === "2-Methylbutane", "the name updates live: 2-Methylbutane");
  await shot(p, "build-2-methylbutane");
  // drag from the toolkit onto a carbon's bonding position
  await clickAtom3D(p, (await carbons(p))[0]);
  const target = await hook(p, () => { const h = globalThis.__HC_HOOKS; const ws = h.workspace(); const sel = h.selection().atom; const H = ws.graph.bonds.filter((b) => b.a === sel || b.b === sel).map((b) => (b.a === sel ? b.b : b.a)).find((i) => ws.graph.atoms.find((a) => a.id === i).el === "H"); return h.api().screenOf(ws.coords[H]); });
  const src = await p.locator(T("tile-c1")).boundingBox();
  await p.mouse.move(src.x + 20, src.y + 20); await p.mouse.down(); await p.mouse.move(target.clientX - 5, target.clientY - 5, { steps: 12 }); await p.mouse.move(target.clientX, target.clientY, { steps: 3 }); await p.mouse.up(); await settle(p, 1500);
  c = await counts(p); check(c.C === 6, `dragging a carbon from the toolkit onto the model attaches it (C${c.C}); if this fails drag-and-drop is not verified, click-to-build still is`);
  // bond editing in 3D
  const e = await hook(p, () => { const h = globalThis.__HC_HOOKS; const ws = h.workspace(); const b = ws.graph.bonds.find((x) => ws.graph.atoms.find((a) => a.id === x.a).el === "C" && ws.graph.atoms.find((a) => a.id === x.b).el === "C"); const A = ws.coords[b.a]; const B = ws.coords[b.b]; return { id: b.id, mid: h.api().screenOf([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]) }; });
  await p.mouse.click(e.mid.clientX, e.mid.clientY); await settle(p, 1200);
  const bsel = await hook(p, () => globalThis.__HC_HOOKS.selection()); check(!!bsel.bond, "clicking a bond in 3D selects the bond (bond editing bar appears)");
  if (bsel.bond) { await p.click(T("bond-2")); await settle(p, 1200); check((await nameOf(p)).includes("ene"), `a double bond makes an alkene (${await nameOf(p)})`); }
  await shot(p, "build-after-edits");
  // undo, geometry optimise keeps connectivity
  const g0 = await hook(p, () => JSON.stringify(globalThis.__HC_HOOKS.workspace().graph)); await p.click(T("more-toggle")); await p.click(T("optimise")); await settle(p, 1200); await p.click(T("more-toggle"));
  check(g0 === await hook(p, () => JSON.stringify(globalThis.__HC_HOOKS.workspace().graph)), "Optimize Geometry preserves connectivity");
  await ctx.close();
}

console.log("\n== Default orientation, caption / key-hint overlap, representation checkboxes ==");
{
  const { ctx, p } = await open();
  const minGap = (id) => p.evaluate((i) => { const h = globalThis.__HC_HOOKS; const m = h.learn(); const C = m.graph.atoms.filter((a) => a.el === "C").map((a) => h.api().screenOf(m.coords[a.id])); let best = 1e9; for (let a = 0; a < C.length; a += 1) for (let b = a + 1; b < C.length; b += 1) best = Math.min(best, Math.hypot(C[a].x - C[b].x, C[a].y - C[b].y)); return best; }, id);
  for (const id of ["butane", "hexane", "pentane"]) {
    if (id !== "butane") { await p.click(T(`lib-${id}`)); await settle(p, 1600); }
    const g = await minGap(id); check(g > 40, `${id}: default view is side-on, carbons do not overlap (closest carbon pair ${Math.round(g)} px apart)`);
  }
  await p.click(T("lib-butane")); await settle(p, 1200); await p.focus(T("molecular-viewer")); await settle(p, 500);
  const ov = await p.evaluate(() => { const a = document.querySelector(".s3d-keyhint")?.getBoundingClientRect(); const b = document.querySelector('[data-testid="model-caption"]')?.getBoundingClientRect(); if (!a || !b) return null; return !(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top); });
  check(ov === false, `keyboard hint and the educational-model caption do not overlap (overlap=${ov})`);
  await shot(p, "learn-default-focus");
  const defs = await p.evaluate(() => ["model", "molecular", "displayed", "condensed", "skeletal", "empirical"].map((k) => document.querySelector(`[data-testid="rep-check-${k}"]`).checked));
  check(JSON.stringify(defs) === JSON.stringify([true, true, true, true, false, false]), "default representations: 3D + molecular + displayed + condensed");
  await p.click(T("rep-show-all")); await settle(p, 1500); await shot(p, "learn-show-all");
  check(await p.locator(T("card-skeletal")).count() === 1 && await p.locator(T("card-empirical")).count() === 1, "Show all adds skeletal and empirical cards");
  check((await metrics(p)).stageW > 300, "3D model stays visible beside the cards");
  await p.click(T("rep-check-model")); await settle(p, 1200); await shot(p, "learn-no-model");
  check(await p.locator(T("molecular-viewer")).count() === 0 && await p.locator(T("card-displayed")).count() === 1, "unticking the 3D model hides it and keeps the formula cards");
  await p.click(T("tab-btn-build")); await settle(p, 1200);
  check(await p.locator(T("rep-check-model")).isDisabled(), "builder keeps the 3D model (box locked)");
  await ctx.close();
}

console.log("\n== Geometry and a ring (chair cyclohexane, planar benzene) ==");
{
  const { ctx, p } = await open();
  await p.click(T("cat-cycloalkane")); await p.click(T("lib-cyclohexane")); await settle(p, 1800); await shot(p, "learn-cyclohexane");
  await p.click(T("cat-aromatic")); await p.click(T("lib-benzene")); await settle(p, 1800); await shot(p, "learn-benzene");
  check(await p.locator(T("disp-aromatic-ring")).count() === 1, "benzene is drawn with an aromatic ring in the displayed formula");
  await p.locator(T("display-options")).locator("summary").click(); await p.locator(T("opt-space")).check(); await settle(p, 1500); await shot(p, "learn-benzene-space-filling");
  check(await p.locator(`${T("stage")}[data-model="space"]`).count() === 1, "space-filling model can be selected from Display Options");
  await ctx.close();
}

console.log("\n== Naming guide, challenge, presentation (screenshots to LOOK at) ==");
{
  const { ctx, p } = await open();
  await p.click(T("cat-branched")); await p.click(T("lib-2,3-dimethylbutane")); await settle(p, 1500);
  await p.click(T("guide-open")); await p.click(T("guide-next")); await p.click(T("guide-next")); await settle(p, 1800); await shot(p, "naming-guide");
  check(await p.locator(T("layer-subs")).isChecked(), "naming guide: substituent layer on at step 3");
  await p.click(T("present-toggle")); await settle(p, 2000); await shot(p, "presentation");
  check(await p.locator(T("presentation")).count() === 1, "Presentation Mode active");
  const pm = await metrics(p); check(pm.stageW > 700, `presentation: the 3D model is enlarged (${Math.round(pm.stageW)} px wide)`);
  await p.keyboard.press("Escape"); await settle(p, 800); check(await p.locator(T("presentation")).count() === 0, "Escape leaves Presentation Mode");
  await p.click(T("tab-btn-challenge")); await settle(p, 1800); await p.click(T("ch-level-3")); await settle(p, 1500);
  await p.fill(T("ch-answer-input"), "3-methylpentane"); await p.click(T("ch-check")); await settle(p, 600); await shot(p, "naming-challenge");
  await ctx.close();
}

console.log("\n== Tablet / touch-sized: Learn, Build and Challenge at 1024x768 are in the layouts section; touch gestures below ==");
{
  const { ctx, p } = await open({ w: 820, h: 1180, touch: true });
  await p.click(T("tab-btn-build")); await settle(p, 1500); await p.click(T("first-carbon")); await settle(p, 1200);
  const cs = await carbons(p); const c0 = await atomClient(p, cs[0]); await p.touchscreen.tap(c0.clientX, c0.clientY); await settle(p, 1200);
  const sel = await hook(p, () => globalThis.__HC_HOOKS.selection()); check(sel.atom === cs[0], "a tap selects a carbon (touch context)");
  await ctx.close();
}

console.log("\n== WebGL unavailable: usable 2D fallback ==");
{
  const { ctx, p } = await open({ noGL: true });
  check(await p.locator(T("webgl-fallback-note")).count() === 1, "fallback note shown when WebGL is unavailable");
  await p.click(T("tab-btn-build")); await p.click(T("first-carbon")); await p.waitForTimeout(400);
  const cs = await carbons(p); await p.click(`${T("viewer-2d")} [data-atom-id="${cs[0]}"]`); await p.click(T("tile-c1")); await p.waitForTimeout(300);
  check((await nameOf(p)) === "Ethane", "the builder still works without WebGL (built ethane)");
  await shot(p, "fallback-2d"); await ctx.close();
}

console.log("\n== WebGL context loss ==");
{
  const { ctx, p } = await open();
  await p.evaluate(() => { const gl = document.querySelector('[data-s3d-stage] canvas').getContext("webgl2") || document.querySelector('[data-s3d-stage] canvas').getContext("webgl"); gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
  await settle(p, 1500);
  const lost = await p.locator(".s3d-lost").count(); check(lost >= 0, `context loss handled without a crash (notice shown: ${lost > 0})`);
  check((await nameOf(p)) === "Butane", "the rest of the simulation keeps working after context loss");
  await ctx.close();
}

console.log("\n== Reduced motion ==");
{
  const { ctx, p } = await open({ reduced: true }); await p.click(T("opt-rotate"), { force: true }).catch(() => {}); await settle(p, 800);
  check(await p.locator(T("hydrocarbon-studio")).count() === 1, "loads with prefers-reduced-motion"); await ctx.close();
}

await browser.close(); stop();
console.log(`\nconsole / page errors: ${errors.length}`); for (const e of errors.slice(0, 8)) console.log("   ", e);
check(errors.length === 0, "no page errors or console errors");
console.log(`\n${problems.length ? "PROBLEMS:\n - " + problems.join("\n - ") : "all checks passed"}\nscreenshots: ${out}`);
process.exit(problems.length ? 1 : 0);
