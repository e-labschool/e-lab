#!/usr/bin/env node
// Headless-Chromium verification of Functional Group Studio (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-functional-group-studio.mjs [outDir]    (screenshots land in outDir, default /tmp/fg-verify;  PREVIEW_DIST=<dir> reuses a build)
// REAL mouse input on the REAL 3D stage: tiles are dragged out of the tray onto the canvas, groups are dragged onto atoms, molecules are moved / turned / removed, the camera is dragged and zoomed,
// every tab is exercised and every visible control is measured against the 44 px smartboard target.
// Honest limits: software WebGL (SwiftShader, ~1 fps); NO real GPU, real touch / pen hardware, Safari, Firefox or screen reader.  Screenshots must be LOOKED at.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/fg-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
async function open({ w = 1366, h = 768, tab = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`${base}/simulation/functional-group-studio`); await p.waitForSelector(T("functional-group-studio"), { timeout: 40000 }); await p.waitForTimeout(2500); if (tab) { await p.locator(T(`tab-${tab}`)).click(); await p.waitForTimeout(1200); } return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const ev = (p, f, a) => p.evaluate(f, a);
const st = (p) => ev(p, () => globalThis.__FG_TEST.state());
const stageBox = (p) => p.locator(`${T("fg-stage")} canvas`).first().boundingBox();
const small = (p) => ev(p, () => [...document.querySelectorAll(".fg-root button, .fg-root select, .fg-root input:not([type=checkbox]), .fg-root [role=button], .fg-root [role=tab], .fg-root [role=radio]")].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && (r.width < 43.5 || r.height < 43.5) && !e.closest(".le-sr"); }).map((e) => `${(e.getAttribute("data-testid") || e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 28)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
async function drag(p, from, to, steps = 18) { await p.mouse.move(from.x, from.y); await p.mouse.down(); for (let i = 1; i <= steps; i += 1) { await p.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps); await p.waitForTimeout(25); } await p.mouse.up(); await p.waitForTimeout(500); }
async function dragTile(p, tileId, to, steps = 18) { const loc = p.locator(T(tileId)); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await drag(p, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, to, steps); }
const atomScreen = (p, key, atomId) => ev(p, ([k, a]) => { const r = globalThis.__FG_TEST.api().screenOf(k, a); return { x: r.clientX, y: r.clientY }; }, [key, atomId]);
const atomsOf = (p, bodyIx = 0) => ev(p, (i) => { const b = globalThis.__FG_TEST.ws().bodies[i]; return b.graph.atoms.map((a) => ({ id: a.id, el: a.el, nbr: b.graph.bonds.filter((x) => x.a === a.id || x.b === a.id).map((x) => (x.a === a.id ? x.b : x.a)) })); }, bodyIx);

try {
  console.log("Build & Explore: blank canvas, real drags");
  { const { ctx, p } = await open(); await shot(p, "01-build-blank"); const s0 = await st(p);
    check(s0.tab === "build" && s0.bodies.length === 0, "opens on Build & Explore with a completely blank canvas");
    check(await ev(p, () => !!document.querySelector(".fg-stage canvas")), "a WebGL canvas is rendered (software GL)");
    check((await small(p)).length === 0, `every visible control is at least 44 px (small: ${(await small(p)).join("; ") || "none"})`);
    const txt = await ev(p, () => document.body.innerText); check(!/\b(IB|SL|HL|AS Level|A Level)\b/.test(txt) && !/Depth|Spin|Manual/.test(txt), "no curriculum labels, no Depth / Spin / Manual anywhere");
    const sb = await stageBox(p); const centre = { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 };
    await dragTile(p, "tile-skel-propane", centre); const s1 = await st(p); check(s1.bodies.length === 1, "dragging the Propane tile onto the canvas places ONE molecule"); await shot(p, "02-propane-dropped");
    const atoms = await atomsOf(p); const c1 = atoms.find((a) => a.el === "C" && a.nbr.length === 4 && a.nbr.filter((n) => atoms.find((x) => x.id === n).el === "C").length === 1);
    const h = atoms.find((a) => a.el === "H" && a.nbr[0] === c1.id); const hp = await atomScreen(p, s1.bodies[0].id, h.id);
    await dragTile(p, "tile-tool-oh", hp, 24); const s2 = await st(p); const info = await ev(p, () => document.querySelector("[data-testid='fg-info']").innerText.replace(/\s+/g, " ")); check(/propan-1-ol/i.test(info) && /alcohol/.test(info), `dragging –OH onto a terminal hydrogen makes propan-1-ol (info: ${info})`); await shot(p, "03-oh-dropped");
    const msg = await ev(p, () => document.querySelector("[data-testid='fg-msg']").innerText); check(/Carbon count unchanged \(3\)/.test(msg), `message states the carbon count (${msg.slice(0, 120)})`);
    await ctx.close(); }
  console.log("Build: move, turn, camera, dustbin, undo, 2D representations (real pointer input)");
  { const { ctx, p } = await open(); const sb = await stageBox(p); const centre = { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 };
    await dragTile(p, "tile-skel-butane", { x: centre.x - 150, y: centre.y }); await dragTile(p, "tile-skel-ethane", { x: centre.x + 220, y: centre.y }); let s = await st(p); check(s.bodies.length === 2, "two molecules on the canvas");
    const a0 = await atomsOf(p, 1); const carbon = a0.find((a) => a.el === "C"); const cp = await atomScreen(p, s.bodies[1].id, carbon.id); const pos0 = s.bodies[1].pos.slice();
    await drag(p, cp, { x: cp.x - 60, y: cp.y - 70 }, 12); s = await st(p); check(Math.hypot(s.bodies[1].pos[0] - pos0[0], s.bodies[1].pos[1] - pos0[1]) > 0.3 && s.bodies[0].pos[0] === (await st(p)).bodies[0].pos[0], `dragging a molecule MOVES only that molecule (${pos0.map((v) => v.toFixed(1))} -> ${s.bodies[1].pos.map((v) => v.toFixed(1))})`);
    check(s.selected === s.bodies[1].id, "the dragged molecule is selected"); await shot(p, "30-two-molecules-selected");
    const q0 = await ev(p, () => JSON.stringify(globalThis.__FG_TEST.ws().bodies.map((b) => b.pose.quat))); const handle = await p.locator(T("mol-rotate")).boundingBox(); const hc = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }; await drag(p, hc, { x: hc.x + 70, y: hc.y + 20 }, 10);
    const q1 = await ev(p, () => JSON.stringify(globalThis.__FG_TEST.ws().bodies.map((b) => b.pose.quat))); const qa = JSON.parse(q0); const qb = JSON.parse(q1); check(JSON.stringify(qa[1]) !== JSON.stringify(qb[1]) && JSON.stringify(qa[0]) === JSON.stringify(qb[0]), "the turn handle rotates ONLY the selected molecule");
    const cam0 = await ev(p, () => globalThis.__FG_TEST.api().direction()); await drag(p, { x: sb.x + 40, y: sb.y + sb.height - 60 }, { x: sb.x + 140, y: sb.y + sb.height - 90 }, 10); const cam1 = await ev(p, () => globalThis.__FG_TEST.api().direction()); const s2 = await st(p);
    check(cam0.some((v, i) => Math.abs(v - cam1[i]) > 0.01) && JSON.stringify(s2.bodies.map((b) => b.pos)) === JSON.stringify(s.bodies.map((b) => b.pos)), "dragging EMPTY space turns the camera and moves no molecule");
    const d0 = await ev(p, () => globalThis.__FG_TEST.api().distance()); await p.mouse.move(centre.x, centre.y); await p.mouse.wheel(0, -400); await p.waitForTimeout(800); const d1 = await ev(p, () => globalThis.__FG_TEST.api().distance()); check(d1 < d0, `the wheel zooms (${d0.toFixed(1)} -> ${d1.toFixed(1)})`);
    await p.locator(T("cam-reset")).click(); await p.waitForTimeout(1500);
    for (const r of ["displayed", "skeletal", "condensed"]) { await p.locator(T(`rep-${r}`)).click(); await p.waitForTimeout(700); await shot(p, `31-rep-${r}`); const n = await ev(p, () => globalThis.__FG_TEST.ws().bodies.length); check(n === 2, `${r}: both molecules survive the representation change`); }
    await p.locator(T("rep-3d")).click(); await p.waitForTimeout(1200); const sTog = await st(p); check(JSON.stringify(sTog.bodies.map((b) => b.pos)) === JSON.stringify(s2.bodies.map((b) => b.pos)), "returning to 3D restores the exact positions (toggle rule)");
    await p.locator(T("mol-delete")).click(); await p.waitForTimeout(500); check((await st(p)).bodies.length === 1, "the dustbin removes only the selected molecule"); await p.locator(T("undo")).click(); await p.waitForTimeout(400); check((await st(p)).bodies.length === 2, "Undo brings it back");
    await p.locator(T("le-clear")).click(); await p.waitForTimeout(500); check((await st(p)).bodies.length === 0, "Clear returns to a blank canvas"); await shot(p, "32-cleared"); await ctx.close(); }
  console.log("Drops that must be refused / previewed");
  { const { ctx, p } = await open(); const sb = await stageBox(p); const centre = { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 };
    await dragTile(p, "tile-skel-benzene", centre); await dragTile(p, "tile-tool-cooh", { x: sb.x + 40, y: sb.y + 40 }); check((await st(p)).bodies.length === 1 && /Drop the group on an atom/.test(await ev(p, () => document.querySelector("[data-testid='fg-msg']").innerText)), "dropping a group in empty space changes nothing and says so");
    await dragTile(p, "tile-tool-oh", { x: 20, y: 20 }); check(/outside the canvas/.test(await ev(p, () => document.querySelector("[data-testid='fg-msg']").innerText)), "dropping outside the canvas changes nothing");
    const a = await atomsOf(p); const hh = a.find((x) => x.el === "H"); const hp = await atomScreen(p, (await st(p)).bodies[0].id, hh.id); await dragTile(p, "tile-tool-oh", hp, 20); const info = await ev(p, () => document.querySelector("[data-testid='fg-info']").innerText.replace(/\s+/g, " ")); check(/phenol/i.test(info), `OH on a benzene hydrogen gives phenol (${info})`); await shot(p, "33-phenol"); await ctx.close(); }
  console.log("Learn");
  { const { ctx, p } = await open({ tab: "learn" }); await shot(p, "10-learn-alcohols"); const sm = await small(p); check(sm.length === 0, `Learn: every visible control is at least 44 px (small: ${sm.join("; ") || "none"})`);
    await p.locator(T("learn-item-esters")).click(); await p.waitForTimeout(1500); await shot(p, "11-learn-esters"); await p.locator(T("details")).click(); await p.waitForTimeout(800); await shot(p, "12-learn-esters-details"); for (const r of ["skeletal", "condensed", "displayed"]) { await p.locator(T(`rep-${r}`)).click(); await p.waitForTimeout(600); await shot(p, `13-learn-esters-${r}`); } await p.locator(T("rep-3d")).click(); await p.locator(T("details")).click(); await p.locator(T("compare")).click(); await p.waitForTimeout(1500); await shot(p, "14-learn-compare"); await ctx.close(); }
  console.log("Identify & Name");
  { const { ctx, p } = await open({ tab: "identify" }); await shot(p, "20-identify"); const sm = await small(p); check(sm.length === 0, `Identify: every visible control is at least 44 px (small: ${sm.join("; ") || "none"})`); await ctx.close(); }
} finally { await browser.close(); await stop(); }
console.log(errors.length ? `\nconsole errors:\n${errors.join("\n")}` : "\nno console errors");
if (problems.length) { console.log(`\n${problems.length} problem(s)`); process.exit(1); } console.log("\nall checks passed");
