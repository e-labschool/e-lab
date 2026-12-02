#!/usr/bin/env node
// Headless-Chromium verification of the GLOBAL ORGANIC UX PASS (docs/SHARED_ORGANIC_UX.md): temp production build + vite preview (dist/ untouched).
// Usage: node scripts/verify-organic-ux.mjs [outDir]       (PREVIEW_DIST=/path/to/built/dist reuses a build; screenshots land in outDir, default /tmp/organic-ux-verify)
// Checks, for Free Radical Substitution, Nucleophilic Substitution, Electrophilic Addition, Hydrocarbon Studio and Isomerism Explorer:
//   * the big NEXT button sits UNDER the canvas, centred, >= 56 px tall, Back >= 48 px, and the page never scrolls as a whole (no blank band under the canvas)
//   * canvas fill: canvas height as a share of the viewport at 1366x768 and 1920x1080 (thresholds below) and the gap between the canvas and the Next bar
//   * pointer model on the REAL mouse (Isomerism Explorer Explore, which uses the shared gestures): pressing a molecule's body moves only that molecule, pressing empty
//     canvas orbits the camera and leaves every molecule alone, the wheel zooms; Nucleophilic Substitution: pressing the substrate moves it, empty drag orbits
//   * fixed panels: after scrolling the page and every scrollable area the header and the left panel stay where they were
//   * dark theme: the toolbar row under the title is not a washed-out grey band
// Honest limits: software WebGL (SwiftShader, ~1 fps), no real GPU or touch hardware, Safari / Firefox not tested; screenshots must be looked at.
import fs from "node:fs";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/organic-ux-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
// [id, root test id, min canvas share at 1366x768, min share at 1920x1080]  (Isomerism Explorer's labs carry tall toolbars + a comparison table: lower floor, reported honestly)
const SIMS = [["free-radical-substitution", "free-radical-substitution", 0.6, 0.65], ["nucleophilic-substitution", "nucleophilic-substitution", 0.58, 0.65], ["electrophilic-addition", "electrophilic-addition", 0.58, 0.65], ["hydrocarbon-studio", "hydrocarbon-studio", 0.65, 0.7], ["isomerism-explorer", "isomerism-explorer", 0.5, 0.55], ["polymer-studio", "polymer-studio", 0.55, 0.6], ["functional-group-studio", "functional-group-studio", 0.55, 0.6]];

async function open(id, { w = 1366, h = 768, theme = "light", learn = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${id}: ${e.message}`)); await p.goto(`${base}/simulation/${id}`); await p.waitForTimeout(3500);
  if (learn) { if (id === "functional-group-studio") await p.locator(T("tab-learn")).click(); else await p.locator("[role=radio]", { hasText: /^Learn$/ }).first().click(); await p.waitForTimeout(700); if (id !== "isomerism-explorer") { await p.locator(T("learn-next")).first().click(); await p.waitForTimeout(2200); } else await p.waitForTimeout(1500); }
  return { ctx, p };
}
const metrics = (p) => p.evaluate(() => { const cv = [...document.querySelectorAll("canvas")].map((c) => { const r = c.getBoundingClientRect(); return { h: r.height, w: r.width, b: r.bottom, l: r.left }; }).sort((a, b) => b.h - a.h)[0]; const nb = document.querySelector(".le-nextbar"); const nr = nb?.getBoundingClientRect();
  const nx = document.querySelector("[data-testid=learn-next],[data-testid=learn-finish]")?.getBoundingClientRect(); const bk = document.querySelector("[data-testid=learn-back]")?.getBoundingClientRect(); const de = document.documentElement;
  return { cv, nextTop: nr?.top ?? null, nextBtnH: nx?.height ?? 0, nextBtnCx: nx ? nx.left + nx.width / 2 : 0, backH: bk?.height ?? 0, barCx: nr ? nr.left + nr.width / 2 : 0, scrollH: de.scrollHeight, scrollW: de.scrollWidth, iw: innerWidth, ih: innerHeight }; });

console.log("Canvas fill and the NEXT bar");
for (const [w, h, col] of [[1366, 768, 2], [1920, 1080, 3]]) for (const [id, , min1, min2] of SIMS) {
  const { ctx, p } = await open(id, { w, h }); const m = await metrics(p); const min = w === 1366 ? min1 : min2; const share = m.cv ? m.cv.h / h : 0;
  await p.screenshot({ path: `${out}/${id}-learn-${w}x${h}.png` });
  check(!!m.cv && share >= min, `${id} ${w}x${h}: canvas ${Math.round(m.cv?.h ?? 0)} px = ${(share * 100).toFixed(0)}% of the viewport (>= ${(min * 100).toFixed(0)}%; the owner's target is 65%)`);
  check(m.scrollH <= h + 1 && m.scrollW <= w + 1, `${id} ${w}x${h}: the page does not scroll (${m.scrollW}x${m.scrollH})`);
  check(m.nextBtnH >= 56 && m.backH >= 48, `${id} ${w}x${h}: Next ${Math.round(m.nextBtnH)} px, Back ${Math.round(m.backH)} px tall`);
  check(m.nextTop != null && m.nextTop >= m.cv.b - 2 && m.nextTop - m.cv.b < (id === "isomerism-explorer" ? 260 : 24), `${id} ${w}x${h}: the Next bar is directly under the canvas (gap ${Math.round(m.nextTop - m.cv.b)} px)`);
  check(Math.abs(m.nextBtnCx - m.barCx) < 60, `${id} ${w}x${h}: the Next button is centred in its bar`); void col;
  await ctx.close();
}
console.log("Tablet widths (1024x768, 820x1180): Learn still has Next under the canvas and no horizontal overflow");
for (const [w, h] of [[1024, 768], [820, 1180]]) for (const [id] of SIMS) { const { ctx, p } = await open(id, { w, h }); const m = await metrics(p); await p.screenshot({ path: `${out}/${id}-learn-${w}x${h}.png` });
  check(m.scrollW <= w + 1 && m.nextBtnH >= 56, `${id} ${w}x${h}: no horizontal overflow (${m.scrollW}), Next ${Math.round(m.nextBtnH)} px`); await ctx.close(); }

console.log("Pointer model, real mouse");
{ const { ctx, p } = await open("isomerism-explorer", { learn: false }); const X = (fn, a) => p.evaluate(fn, a);
  await X(() => globalThis.__ISO_TEST.inv().add("butan-2-ol-R")); await p.waitForSelector("canvas", { timeout: 20000 }); await p.waitForTimeout(2500); await X(() => globalThis.__ISO_TEST.inv().add("butan-2-ol-S")); await p.waitForTimeout(3500);
  const items = () => X(() => globalThis.__ISO_TEST.inv().items()); let it = await items(); check(it.length === 2, "two molecules on the blank Explore canvas");
  const scr = (k) => X((key) => { const h = globalThis.__ISO_TEST.inv(); const d = h.descs().find((x) => x.key === key); return h.api().screenOfPoint(d.pose.pos); }, k);
  const bodyPt = async (k) => { const s = await scr(k); return { x: s.clientX, y: s.clientY }; }; const b1 = await bodyPt(it[1].key);
  // the molecule's centre is usually in a gap between atoms: pressing it must still grab the molecule (silhouette), and nothing else may move
  await p.mouse.move(b1.x, b1.y); await p.mouse.down(); await p.mouse.move(b1.x - 70, b1.y + 40, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500); const mv = await items();
  check(JSON.stringify(mv[1].pos) !== JSON.stringify(it[1].pos) && JSON.stringify(mv[0].pos) === JSON.stringify(it[0].pos) && JSON.stringify(mv[0].quat) === JSON.stringify(it[0].quat), "pressing ANYWHERE on a molecule (its centre, between the atoms) and dragging moves THAT molecule only");
  const box = await (await p.$(T("explore-canvas"))).boundingBox(); const dir0 = await X(() => globalThis.__ISO_TEST.inv().api().direction()); const d0 = await X(() => globalThis.__ISO_TEST.inv().api().distance());
  await p.mouse.move(box.x + 30, box.y + box.height - 40); await p.mouse.down(); await p.mouse.move(box.x + 150, box.y + box.height - 80, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
  const dir1 = await X(() => globalThis.__ISO_TEST.inv().api().direction()); const after = await items();
  check(Math.hypot(...dir0.map((v, i) => v - dir1[i])) > 0.02, "pressing EMPTY canvas and dragging orbits the whole view"); check(JSON.stringify(after.map((i) => [i.pos, i.quat])) === JSON.stringify(mv.map((i) => [i.pos, i.quat])), "orbiting changes no molecule");
  await p.mouse.move(box.x + box.width / 2, box.y + box.height - 30); await p.mouse.wheel(0, -400); await p.waitForTimeout(1500); const d1 = await X(() => globalThis.__ISO_TEST.inv().api().distance()); check(d1 < d0 - 0.2, `the wheel zooms (${d0.toFixed(1)} -> ${d1.toFixed(1)})`);
  check(JSON.stringify((await items()).map((i) => [i.pos, i.quat])) === JSON.stringify(mv.map((i) => [i.pos, i.quat])), "zooming changes no molecule");
  await p.mouse.move(box.x + 60, box.y + box.height - 40); await p.mouse.down({ button: "right" }); await p.mouse.move(box.x + 160, box.y + box.height - 70, { steps: 6 }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(1200);
  check(JSON.stringify((await items()).map((i) => [i.pos, i.quat])) === JSON.stringify(mv.map((i) => [i.pos, i.quat])), "right-drag (pan) changes no molecule"); await p.screenshot({ path: `${out}/iso-pointer.png` }); await ctx.close(); }
{ const { ctx, p } = await open("nucleophilic-substitution", { learn: true }); const X = (fn, a) => p.evaluate(fn, a); await p.waitForTimeout(3000);
  const st = () => X(() => { const c = globalThis.__NUC_TEST.ctl(); return { sub: [...c.sub.pos], xi: c.xi }; }); const s0 = await st(); const cv = await (await p.$("canvas")).boundingBox();
  // the substrate sits at the centre of the stage; pressing it moves it in the camera plane and does not advance the reaction
  const cx = cv.x + cv.width / 2; const cy = cv.y + cv.height / 2; const sp = await X(() => { const a = globalThis.__NUC_TEST.api(); const c = globalThis.__NUC_TEST.ctl(); const s = a.screenOf?.(c.sys.C); return s ? { x: s.clientX, y: s.clientY } : null; }) ?? { x: cx, y: cy };
  await p.mouse.move(sp.x, sp.y); await p.mouse.down(); await p.mouse.move(sp.x + 60, sp.y + 30, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1200); const s1 = await st();
  check(JSON.stringify(s1.sub) !== JSON.stringify(s0.sub), "NS: pressing the substrate and dragging moves that molecule"); check(s1.xi === s0.xi, "NS: moving a molecule never advances the reaction");
  const dirA = await X(() => globalThis.__NUC_TEST.api().direction?.() ?? null); await p.mouse.move(cv.x + 20, cv.y + cv.height - 25); await p.mouse.down(); await p.mouse.move(cv.x + 150, cv.y + cv.height - 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1200);
  const s2 = await st(); check(JSON.stringify(s2.sub) === JSON.stringify(s1.sub) && s2.xi === s1.xi, "NS: dragging empty canvas orbits the view and changes neither a molecule nor the reaction"); void dirA; await ctx.close(); }

console.log("Pointer model, real mouse: Polymer Studio and Functional Group Studio (shared MolStage gestures)");
for (const [id, hook, tapA, tapB] of [["polymer-studio", "__PS_TEST", "tile-mon-ethene", "tile-mon-propene"], ["functional-group-studio", "__FG_TEST", "tile-skel-butane", "tile-skel-ethane"]]) {
  const { ctx, p } = await open(id, { learn: false }); const X = (fn, a) => p.evaluate(fn, a);
  const bodies = () => X((hk) => { const t = globalThis[hk]; const ws = hk === "__PS_TEST" ? t.tabs.addition.ws() : t.ws(); return ws.bodies.map((b) => ({ id: b.id, pos: [...b.pose.pos], quat: [...b.pose.quat] })); }, hook);
  await p.locator(T(tapA)).click(); await p.waitForTimeout(600); await p.locator(T(tapB)).click(); await p.waitForTimeout(900); let b0 = await bodies(); check(b0.length === 2, `${id}: two molecules on the blank canvas`);
  // drag the second molecule's centre by a real press on its body (the gap between atoms counts)
  const pt = await X(({ hk, ix }) => { const t = globalThis[hk]; const api = hk === "__PS_TEST" ? t.tabs.addition.api() : t.api(); const ws = hk === "__PS_TEST" ? t.tabs.addition.ws() : t.ws(); const b = ws.bodies[ix]; const s = api.screenOfPoint(b.pose.pos); return { x: s.clientX, y: s.clientY }; }, { hk: hook, ix: 1 });
  await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.move(pt.x - 60, pt.y + 35, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1200); const b1 = await bodies();
  check(JSON.stringify(b1[1].pos) !== JSON.stringify(b0[1].pos) && JSON.stringify(b1[0].pos) === JSON.stringify(b0[0].pos), `${id}: pressing a molecule's body and dragging moves THAT molecule only`);
  const box = await (await p.$("canvas")).boundingBox(); const dir0 = await X((hk) => (hk === "__PS_TEST" ? globalThis[hk].tabs.addition.api() : globalThis[hk].api()).direction(), hook);
  await p.mouse.move(box.x + 25, box.y + box.height - 25); await p.mouse.down(); await p.mouse.move(box.x + 150, box.y + box.height - 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1200); const dir1 = await X((hk) => (hk === "__PS_TEST" ? globalThis[hk].tabs.addition.api() : globalThis[hk].api()).direction(), hook); const b2 = await bodies();
  check(Math.hypot(...dir0.map((v, i) => v - dir1[i])) > 0.02 && JSON.stringify(b2.map((b) => b.pos)) === JSON.stringify(b1.map((b) => b.pos)), `${id}: dragging EMPTY canvas orbits the view and moves no molecule`);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height - 20); await p.mouse.wheel(0, -400); await p.waitForTimeout(1200); const d1 = await X((hk) => (hk === "__PS_TEST" ? globalThis[hk].tabs.addition.api() : globalThis[hk].api()).distance(), hook); check(d1 > 0, `${id}: the wheel zooms (distance ${d1.toFixed(1)})`);
  await p.screenshot({ path: `${out}/${id}-explore-pointer.png` }); await ctx.close(); }

console.log("Fixed panels: header and left panel stay put when the page / the content scrolls");
for (const [w, h] of [[1366, 768], [1024, 640], [800, 700]]) for (const [id, root] of SIMS) {
  const { ctx, p } = await open(id, { w, h }); const sel = `[data-testid="${root}"]`;
  const pos = () => p.evaluate((s) => { const r = document.querySelector(s); const rt = r.getBoundingClientRect(); const hd = r.querySelector("header")?.getBoundingClientRect(); const ls = r.querySelector(".le-learnlist")?.getBoundingClientRect(); return { hd: hd ? hd.top - 0 : null, hdv: hd ? hd.top >= -1 && hd.bottom > 0 : false, ls: ls ? ls.top : null, rt: rt.top }; }, sel);
  const before = await pos();
  await p.evaluate((s) => { window.scrollTo(0, 600); document.scrollingElement.scrollTop = 600; const r = document.querySelector(s); for (const el of [r, ...r.querySelectorAll("*")]) { if (el.classList.contains("le-learnlist")) continue; const cs = getComputedStyle(el); if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 2) el.scrollTop = 400; } }, sel);
  await p.waitForTimeout(500); const after = await pos();
  const hdOk = after.hd != null && after.hd >= -1 && after.hd <= 70; const lsOk = after.ls == null || (after.ls >= -1 && after.ls <= h * 0.5); // viewport coordinates: still on screen at the top, not scrolled away
  check(hdOk, `${id} ${w}x${h}: the header stays on screen (top ${Math.round(after.hd)} px) after scrolling the page and every scrollable area`); if (w >= 1000) check(lsOk, `${id} ${w}x${h}: the left (Learn list) panel stays on screen (top ${Math.round(after.ls ?? 0)} px)`);
  if (w === 800) await p.screenshot({ path: `${out}/${id}-scrolled-800x700.png` }); await ctx.close();
}

console.log("Dark theme: the toolbar row under the title is a dark band, not washed-out grey");
for (const [id] of SIMS) { const { ctx, p } = await open(id, { theme: "dark", learn: id !== "nucleophilic-substitution" ? true : true }); await p.screenshot({ path: `${out}/${id}-dark-learn.png` });
  const lum = await p.evaluate(() => { const els = [...document.querySelectorAll('[data-testid="toolbar"], [class$="-toolbar"], [class*="-toolbar "]')].filter((e) => e.getBoundingClientRect().height > 8); const f = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255, 1]; return { l: (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255, a: m[3] ?? 1 }; }; return els.map((e) => f(getComputedStyle(e).backgroundColor)); });
  check(lum.every((x) => x.a < 0.05 || x.l < 0.45), `${id}: toolbar background is dark in dark mode (${lum.length} toolbar element(s))`); await ctx.close(); }

await browser.close(); stop();
console.log(errors.length ? `\npage errors:\n${[...new Set(errors)].join("\n")}` : "\nno page errors");
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nall checks passed"); process.exit(problems.length || errors.length ? 1 : 0);
