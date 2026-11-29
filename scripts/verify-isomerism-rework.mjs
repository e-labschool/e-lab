#!/usr/bin/env node
// Headless-Chromium checks for the Isomerism Explorer rework (mirror round trip, polarimeter, steady layout while spinning, smartboard targets).
// Usage: node scripts/verify-isomerism-rework.mjs [outDir]   (temp production build + vite preview; set PREVIEW_DIST to reuse a build).  Software GL: ~1 fps, so time is stepped
// with the explorer's manual clock (window.__ISO_TEST.advance).  Screenshots must be LOOKED at; the script only checks what can be measured.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/isomerism-rework"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch(); const URL = "/simulation/isomerism-explorer";
async function open({ w = 1366, h = 768, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { globalThis.__ISO_MANUAL_CLOCK = true; }); await p.goto(`${base}${URL}`); await p.waitForSelector(T("isomerism-explorer"), { timeout: 30000 }); await p.waitForTimeout(2000); return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const settle = (p, ms = 900) => p.waitForTimeout(ms);
const adv = (p, ms) => p.evaluate((m) => globalThis.__ISO_TEST.advance(m), ms);
const H = (p, fn, ...a) => p.evaluate(([f, args]) => { const h = globalThis.__ISO_TEST.inv(); return new Function("h", "args", `return (${f})(h, ...args)`)(h, args); }, [fn.toString(), a]);
const click = async (p, sel) => { await p.waitForSelector(sel, { timeout: 8000 }); await p.click(sel); };
const nav = async (p, cat, inv, sub) => { await click(p, T(`cat-${cat}`)); if (!(await p.$(T(`nav-${inv}`)))) await p.click(T("nav-toggle")); await click(p, T(`nav-${inv}`)); if (sub) { if (!(await p.$(T(`nav-${inv}-${sub}`)))) await p.click(T("nav-toggle")); await click(p, T(`nav-${inv}-${sub}`)); } await p.waitForTimeout(700); };
const on = (k) => !process.env.SECTIONS || process.env.SECTIONS.split(",").includes(k);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------- (1) Mirror View always separated
console.log("\n(1) Mirror View: original | mirror plane | image, after any sequence of views");
if (on("mirror")) { const { ctx, p } = await open(); await nav(p, "stereo", "optical", "mirror"); await click(p, T("generate-mirror")); await settle(p, 1400);
  const geo = () => H(p, (h) => { const d = h.descs(); const c = h.centre(); const w = (m, id) => { const q = m.pose.quat; const v = m.coords[id]; const [x, y, z, w2] = q; const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w2 * t[0] + (y * t[2] - z * t[1]), v[1] + w2 * t[1] + (z * t[0] - x * t[2]), v[2] + w2 * t[2] + (x * t[1] - y * t[0])].map((k, i) => k + m.pose.pos[i]); };
    let dev = 0; for (const id of Object.keys(d.A.coords)) { const a = w(d.A, id); const b = w(d.B, id); dev = Math.max(dev, Math.abs(a[0] + b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])); }
    const sa = h.api().screenOf("A", c); const sb = h.api().screenOf("B", c); const ca = w(d.A, c); const cb = w(d.B, c); return { view: h.view(), dev, gap: cb[0] - ca[0], px: Math.hypot(sa.clientX - sb.clientX, sa.clientY - sb.clientY), ax: ca[0], bx: cb[0] }; });
  const g0 = await geo(); check(g0.view === "mirror" && g0.gap > 2 && g0.dev < 1e-9, `after Generate: separated (centre gap ${g0.gap.toFixed(2)} A, ${g0.px.toFixed(0)} px), exact reflection (dev ${g0.dev.toExponential(1)})`); await shot(p, "mirror-1-generated");
  await click(p, T("view-mode-overlay")); await settle(p, 500); await click(p, T("align-centres")); await settle(p, 800); const g1 = await geo(); check(g1.px < 5, `Overlay + Align centres makes the molecules coincide (${g1.px.toFixed(1)} px apart): the owner's collapsed state`); await shot(p, "mirror-2-overlay-aligned");
  await click(p, T("view-mode-free")); await settle(p, 500); await click(p, T("view-mode-mirror")); await settle(p, 1400); const g2 = await geo();
  check(g2.view === "mirror" && g2.gap > 2 && g2.px > 150 && g2.dev < 1e-9 && g2.ax < 0 && g2.bx > 0, `back in Mirror View: original left, image right, well separated (gap ${g2.gap.toFixed(2)} A, ${g2.px.toFixed(0)} px), exact reflection (dev ${g2.dev.toExponential(1)})`); await shot(p, "mirror-3-back-in-mirror");
  await H(p, (h) => { h.setView("free"); h.setPose("A", { pos: [1.5, 0.4, 0], quat: [0.5, 0.5, 0.5, 0.5] }); h.setPose("B", { pos: [1.5, 0.4, 0], quat: [0, 0, 0, 1] }); }); await settle(p, 400); await click(p, T("view-mode-mirror")); await settle(p, 1200); const g3 = await geo();
  check(g3.gap > 2 && g3.px > 150 && g3.dev < 1e-9, `even after both molecules were placed on top of each other in Free view, Mirror View separates them again (${g3.px.toFixed(0)} px)`);
  await click(p, T("bond-toggle")); await click(p, T("bond-spin")); await adv(p, 1500); await click(p, T("bond-pause")); await settle(p, 800); const g4 = await geo(); check(g4.dev < 1e-9 && g4.gap > 2, "internal rotation: the image still follows the original's conformation exactly (reflection)"); await shot(p, "mirror-4-after-spin");
  await ctx.close(); }

// ---------------------------------------------------------------- (2) Polarimeter
console.log("\n(2) Polarimeter");
if (on("polar")) { const { ctx, p } = await open(); await nav(p, "stereo", "optical", "activity"); await adv(p, 600); await settle(p, 1300);
  const st = () => H(p, (h) => h.state()); const dialAngles = () => p.evaluate(() => { const o = {}; for (const l of document.querySelectorAll('[data-testid="dial"] line[data-axis]')) { const dx = l.getAttribute("x2") - l.getAttribute("x1"); const dy = l.getAttribute("y2") - l.getAttribute("y1"); o[l.dataset.axis] = ((Math.atan2(dx, -dy) * 180 / Math.PI) % 180 + 180) % 180; } return o; });
  const mod = (a) => ((a % 180) + 180) % 180; const dif = (a, b) => { const d = Math.abs(mod(a) - mod(b)); return Math.min(d, 180 - d); };
  const same = async (label) => { const a3 = await H(p, (h) => h.api().axes()); const dial = await dialAngles(); const s = await st(); const ok = dif(a3.pol, dial.pol) < 0.01 && dif(a3.plane, dial.plane) < 0.01 && dif(a3.ana, dial.ana) < 0.01 && dif(a3.ana, s.beta) < 0.01 && dif(a3.plane, s.alpha) < 0.01;
    check(ok, `${label}: 3D objects (pol ${a3.pol.toFixed(1)}, plane ${a3.plane.toFixed(1)}, analyser ${a3.ana.toFixed(1)}) = end-on dial (${dial.pol.toFixed(1)}, ${dial.plane.toFixed(1)}, ${dial.ana.toFixed(1)}) = state`); };
  await same("pure (+), analyser crossed"); await p.fill(T("beta"), "37.5"); await adv(p, 100); await settle(p, 500); await same("analyser 37.5"); await click(p, T("sample-minus")); await p.fill(T("beta"), "141"); await adv(p, 100); await settle(p, 500); await same("pure (-), analyser 141");
  await click(p, T("sample-plus")); await click(p, T("cam-beam")); await settle(p, 1200); await p.fill(T("beta"), "58"); await adv(p, 50); await settle(p, 900);
  const sc = await H(p, (h) => h.api().screenAxes()); const d2 = await dialAngles(); check(dif(sc.pol, d2.pol) < 0.5 && dif(sc.plane, d2.plane) < 0.5 && dif(sc.ana, d2.ana) < 0.5, `looking along the beam, the PROJECTED 3D axes (${sc.pol.toFixed(1)}, ${sc.plane.toFixed(1)}, ${sc.ana.toFixed(1)}) equal the dial (${d2.pol.toFixed(1)}, ${d2.plane.toFixed(1)}, ${d2.ana.toFixed(1)}) on screen`); await shot(p, "polar-beam-view");
  // rotation by REAL pointer: drag the analyser's knob to another angle
  const stable = async () => { const sig = async () => JSON.stringify([await H(p, (h) => h.api().direction()), await p.evaluate(() => { const r = document.querySelector('[data-testid="stage"]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })]); let a = await sig(); for (let i = 0; i < 12; i += 1) { await p.waitForTimeout(350); const b = await sig(); if (a === b) return; a = b; } }; // software GL is slow: wait for the camera to stop easing
  for (const target of [20, 100, 160]) { await stable(); const k = await H(p, (h) => h.api().knob()); const to = await H(p, (h, t) => h.api().ringPoint(t), target); await p.mouse.move(k.clientX, k.clientY); await p.mouse.down(); await p.mouse.move((k.clientX + to.clientX) / 2, (k.clientY + to.clientY) / 2, { steps: 4 }); await p.mouse.move(to.clientX, to.clientY, { steps: 4 }); await p.mouse.up(); await adv(p, 50); await settle(p, 500);
    const s = await st(); const cam = await H(p, (h) => h.api().direction()); check(dif(s.beta, target) < 2, `mouse drag of the analyser to ${target} deg: analyser is at ${s.beta.toFixed(1)} deg${dif(s.beta, target) < 2 ? "" : ` DEBUG knob ${JSON.stringify(k)} to ${JSON.stringify(to)} cam ${JSON.stringify(cam)} state ${JSON.stringify(s)}`}`); }
  const cam0 = await H(p, (h) => h.api().direction()); const k2 = await H(p, (h) => h.api().knob()); const to2 = await H(p, (h) => h.api().ringPoint(70)); await p.mouse.move(k2.clientX, k2.clientY); await p.mouse.down(); await p.mouse.move(to2.clientX, to2.clientY, { steps: 6 }); await p.mouse.up(); await settle(p, 400); const cam1 = await H(p, (h) => h.api().direction()); check(JSON.stringify(cam0) === JSON.stringify(cam1), "dragging the analyser does not orbit the camera");
  // finger: CDP touch events on the knob
  { const cdp = await p.context().newCDPSession(p); const k = await H(p, (h) => h.api().knob()); const to = await H(p, (h) => h.api().ringPoint(125)); const tp = (x, y) => [{ x, y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: tp(k.clientX, k.clientY) }); for (let i = 1; i <= 6; i += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: tp(k.clientX + ((to.clientX - k.clientX) * i) / 6, k.clientY + ((to.clientY - k.clientY) * i) / 6) }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await adv(p, 50); await settle(p, 500);
    const s = await st(); check(dif(s.beta, 125) < 2, `finger (touch events) drag of the analyser to 125 deg: analyser is at ${s.beta.toFixed(1)} deg`); }
  await settle(p, 300);
  // slider / buttons / keyboard
  await p.fill(T("beta"), "90"); await click(p, T("beta-plus5")); await click(p, T("beta-plus1")); await click(p, T("beta-minus1")); let s = await st(); check(dif(s.beta, 95) < 1e-6, `arrow buttons: +5, +1, -1 from 90 gives ${s.beta}`);
  await p.focus(T("stage")); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Shift+ArrowRight"); s = await st(); check(dif(s.beta, 101) < 1e-6, `keyboard on the focused 3D stage: Right then Shift+Right gives ${s.beta}`);
  { const rects = new Set(); for (const sample of ["plus", "racemic", "minus", "achiral"]) for (const b of [0, 30, 75, 120, 179]) { await click(p, T(`sample-${sample}`)); await p.fill(T("beta"), String(b)); await adv(p, 50); await p.waitForTimeout(120); const L = await p.evaluate(() => [".iso-stagearea", '[data-testid="toolbar"]', ".iso-polarside", '[data-testid="malus"]', ".iso-foot"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return `${q}=${[r.x, r.y, r.width, r.height].join(",")}`; })); rects.add(L.join("|")); if (rects.size > 1 && !globalThis.__lay) { globalThis.__lay = [sample, b, L]; } }
    check(rects.size === 1, `polarimeter: stage, toolbar, side panel, Malus card and footer keep their exact size for every sample and analyser angle (${rects.size} distinct layouts${rects.size > 1 ? " e.g. " + JSON.stringify(globalThis.__lay) + " vs " + [...rects][0] : ""})`); }
  // Malus
  for (const [beta, alpha, I] of [[30, 30, 1], [120, 30, 0], [75, 30, 0.5]]) { await click(p, T("sample-plus")); await p.fill(T("beta"), String(beta)); await adv(p, 50); s = await st(); const e = Math.cos(((beta - 30) * Math.PI) / 180) ** 2; check(near(s.intensity, e, 1e-9) && near(s.intensity, I, 0.01), `Malus: analyser ${beta}, plane ${alpha}: I/I0 = ${s.intensity.toFixed(3)} (cos^2 = ${e.toFixed(3)})`); }
  const wvAmp = async () => H(p, (h) => 0); void wvAmp;
  if ((await st()).camView === "beam") await click(p, T("cam-beam")); await settle(p, 1200);
  for (const [name, beta] of [["aligned", 30], ["crossed", 120], ["intermediate", 75]]) { await click(p, T("sample-plus")); await p.fill(T("beta"), String(beta)); await adv(p, 300); await settle(p, 1100); await shot(p, `polar-${name}`); }
  await click(p, T("sample-racemic")); await p.fill(T("beta"), "90"); await adv(p, 100); await settle(p, 900); s = await st(); check(s.alpha === 0 && s.intensity < 1e-9, "racemic: no rotation, crossed analyser is dark"); await shot(p, "polar-racemic");
  await click(p, T("sample-minus")); await click(p, T("find-dark")); await adv(p, 2500); await settle(p, 600); s = await st(); check(s.intensity < 1e-6 && near(s.beta, 60, 1e-6), `Find the darkest field works for the (-) enantiomer (analyser ${s.beta})`);
  await click(p, T("cam-beam")); await settle(p, 500); const c1 = (await st()).camView; await click(p, T("cam-beam")); await settle(p, 500); check(c1 === "beam" && (await st()).camView === "front", "Look along the beam is a toggle: pressing it again returns to the side view");
  await ctx.close(); }

// ---------------------------------------------------------------- (4) steady layout while spinning
console.log("\n(4) Layout is rock steady while spinning");
const boxes = (p) => p.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x * 100) / 100, Math.round(r.y * 100) / 100, Math.round(r.width * 100) / 100, Math.round(r.height * 100) / 100].join(","); });
  return { toolbar: q('[data-testid="toolbar"]'), toolbarKids: q('[data-testid="toolbar"] > *'), table: q('[data-testid="conf-table"]'), tableCells: q('[data-testid="conf-table"] th, [data-testid="conf-table"] td'), work: q('[data-testid="workspace"]'), stagearea: q(".iso-stagearea"), readout: q('[data-testid="readout"]'), foot: q(".iso-foot"), stage: q('[data-testid="stage"]'), root: q('[data-testid="isomerism-explorer"]'), page: [`${document.documentElement.scrollWidth}x${document.documentElement.scrollHeight}`], scrolls: [...document.querySelectorAll(".iso-root *")].filter((e) => e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)).map((e) => e.className).slice(0, 5) }; });
for (const [sub, label] of [["ethane", "ethane"], ["butane", "butane"]]) for (const size of [{ w: 1366, h: 768 }, { w: 1920, h: 1080 }]) {
  if (!on("spin")) continue; const { ctx, p } = await open(size); await nav(p, "stereo", "conformational", sub); if (!(await p.$(T("conf-table")))) await click(p, T("table-toggle")); await p.waitForSelector(T("conf-table")); await click(p, T("energy-toggle")); await click(p, T("more-controls")); await click(p, T("newman-toggle")); await settle(p, 900);
  const first = await boxes(p); const seen = new Set(); const names = new Set(); await click(p, T("spin")); let moved = true; let anyDiff = null; const t0 = await H(p, (h) => h.angle());
  for (let i = 0; i < 90; i += 1) { await adv(p, 100); await p.waitForTimeout(30); const b = await boxes(p); names.add(await p.textContent(T("conf-name"))); for (const k of Object.keys(first)) if (JSON.stringify(b[k]) !== JSON.stringify(first[k])) { anyDiff = anyDiff ?? `${k}: ${JSON.stringify(first[k])} -> ${JSON.stringify(b[k])}`; } seen.add(Math.round(await H(p, (h) => h.angle()))); if (i === 12) await shot(p, `spin-${label}-${size.w}-frame12`); if (i === 40) await shot(p, `spin-${label}-${size.w}-frame40`); }
  const t1 = await H(p, (h) => h.angle()); moved = Math.abs(t1 - t0) > 1; check(moved && seen.size > 30, `${label} ${size.w}x${size.h}: spinning (${seen.size} distinct angles over 90 frames, names seen: ${[...names].join(" | ")})`);
  check(anyDiff === null, `${label} ${size.w}x${size.h}: toolbar, toolbar children, table + every cell, workspace, stage area, foot, readout and page did not change by a single pixel over 90 frames${anyDiff ? " -> " + anyDiff : ""}`); check(first.scrolls.length === 0, `${label} ${size.w}x${size.h}: no scroll containers appear (${first.scrolls.join(",") || "none"})`);
  await click(p, T("pause")); await ctx.close(); }

// ---------------------------------------------------------------- (6) smartboard targets
console.log("\n(6) Touch targets and toolbar fit");
const targets = (p) => p.evaluate(() => [...document.querySelectorAll(".iso-root button, .iso-root select, .iso-root input[type=range], .iso-root input[type=checkbox]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => { const el = e.type === "checkbox" ? e.closest("label") ?? e : e; const r = el.getBoundingClientRect(); return { n: (e.getAttribute("data-testid") || e.textContent || e.className).trim().slice(0, 26), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((t) => t.w < 44 || t.h < 44));
for (const size of [{ w: 1920, h: 1080 }, { w: 1366, h: 768 }]) {
  if (!on("targets")) continue; const { ctx, p } = await open(size);
  const plan = [["intro", () => nav(p, "structural", "intro")], ["chain", () => nav(p, "structural", "chain")], ["ethane", () => nav(p, "stereo", "conformational", "ethane")], ["butane", () => nav(p, "stereo", "conformational", "butane")], ["cyclohexane", () => nav(p, "stereo", "conformational", "cyclohexane")], ["cistrans", () => nav(p, "stereo", "geometrical", "cistrans")],
    ["mirror", async () => { await nav(p, "stereo", "optical", "mirror"); await click(p, T("generate-mirror")); }], ["rs", () => nav(p, "stereo", "optical", "rs")], ["activity", () => nav(p, "stereo", "optical", "activity")]];
  for (const [name, run] of plan) { await run(); await settle(p, 700); const small = await targets(p); check(small.length === 0, `${size.w}x${size.h} ${name}: every button, select, slider, toggle is at least 44x44 px${small.length ? " (small: " + small.slice(0, 6).map((s) => `${s.n} ${s.w}x${s.h}`).join("; ") + ")" : ""}`);
    const fit = await p.evaluate(() => { const t = document.querySelector('[data-testid="toolbar"]')?.getBoundingClientRect(); const s = document.querySelector(".iso-stagearea")?.getBoundingClientRect(); const r = document.querySelector('[data-testid="isomerism-explorer"]').getBoundingClientRect(); return { toolbarH: Math.round(t?.height ?? 0), stageH: Math.round(s?.height ?? 0), stageW: Math.round(s?.width ?? 0), rootH: Math.round(r.height) }; });
    check(fit.stageH >= 200, `${size.w}x${size.h} ${name}: toolbar ${fit.toolbarH}px, stage ${fit.stageW}x${fit.stageH}px (root ${fit.rootH}px)`); await shot(p, `targets-${size.w}-${name}`); }
  await ctx.close(); }

console.log(`\nPage errors: ${errors.length ? "\n  " + [...new Set(errors)].join("\n  ") : "none"}`); check(errors.length === 0, "no page or console errors");
await browser.close(); stop(); console.log(`\nScreenshots: ${out}\n${problems.length ? `${problems.length} PROBLEM(S):\n  ${problems.join("\n  ")}` : "All checks passed."}`); process.exit(problems.length ? 1 : 0);
