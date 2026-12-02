#!/usr/bin/env node
// Headless-Chromium verification of Nucleophilic Substitution (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-nucleophilic-substitution.mjs [outDir]      (screenshots land in outDir, default /tmp/nucsub-verify;  PREVIEW_DIST=<dir> reuses a build)
// It drives the REAL 3D scene with REAL pointer events: the nucleophile (or, in SN1 step 1, the leaving group) is picked on screen and dragged; touch and pen pointer events
// are dispatched on the canvas; the Mechanism drawer is opened, stepped and closed.  Time is stepped with the manual test clock (window.__NUC_TEST).
// Honest limits: software WebGL (SwiftShader); NO real GPU, real touch / pen hardware, Safari, Firefox or screen reader.  Screenshots must be LOOKED at.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/nucsub-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
const URL = "/simulation/nucleophilic-substitution";

async function open({ w = 1366, h = 768, touch = false, tab = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { globalThis.__NUC_MANUAL_CLOCK = true; });
  await p.goto(`${base}${URL}`); await p.waitForSelector(T("nucleophilic-substitution"), { timeout: 30000 }); await p.waitForTimeout(2500);
  // Learn | Explore: this script drives the REAL 3D drag-and-react on one chosen example, so it enters Learn mode through the test hook (the new blank-canvas Explore flow is in verify-learn-explore.mjs)
  await p.evaluate((t) => globalThis.__NUC_TEST.setTab(t), tab ?? "sn2"); await p.waitForTimeout(4500);
  return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const settle = (p, ms = 1200) => p.waitForTimeout(ms);
const adv = (p, ms) => p.evaluate((m) => globalThis.__NUC_TEST.advance(m), ms);
const S = (p) => p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); const r = c.readout(); return { xi: c.xi, engaged: c.engaged, stage: r.stage, angle: r.angle, rNuC: r.rNuC, face: c.face, cue: c.cueTarget(), nuZ: c.nuAtomFrame()[2] }; });
const scr = (p, atom) => p.evaluate((a) => globalThis.__NUC_TEST.api().screenOf(a), atom);
const scrF = (p, pt) => p.evaluate((q) => globalThis.__NUC_TEST.api().screenOfFrame(q), pt);
const click = async (p, sel) => { await p.waitForSelector(sel, { timeout: 8000 }); await p.click(sel); };
async function dragPath(p, from, to, { steps = 14, shift = false } = {}) {
  await p.mouse.move(from.clientX, from.clientY); await p.mouse.down(); if (shift) await p.keyboard.down("Shift");
  for (let i = 1; i <= steps; i += 1) await p.mouse.move(from.clientX + ((to.clientX - from.clientX) * i) / steps, from.clientY + ((to.clientY - from.clientY) * i) / steps);
  if (shift) await p.keyboard.up("Shift"); await p.mouse.up();
}
/** Real pointer events of a given type (touch / pen) on the canvas: down on the atom, a series of moves, up. */
async function pointerDrag(p, type, from, to, steps = 10) {
  await p.evaluate(({ type, from, to, steps }) => { const el = document.querySelector("[data-testid=ns-stage] canvas"); const base = { bubbles: true, cancelable: true, pointerId: type === "pen" ? 7 : 5, pointerType: type, isPrimary: true, button: 0, pressure: 0.5 };
    el.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1, clientX: from.clientX, clientY: from.clientY }));
    for (let i = 1; i <= steps; i += 1) el.dispatchEvent(new PointerEvent("pointermove", { ...base, buttons: 1, clientX: from.clientX + ((to.clientX - from.clientX) * i) / steps, clientY: from.clientY + ((to.clientY - from.clientY) * i) / steps }));
    el.dispatchEvent(new PointerEvent("pointerup", { ...base, buttons: 0, clientX: to.clientX, clientY: to.clientY })); }, { type, from, to, steps });
}
/** Bring the free nucleophile to a frame-space target with real mouse drags (depth with Shift when the out-of-plane error is large). */
async function bringNu(p, target, tries = 16) {
  for (let g = 0; g < tries; g += 1) { const st = await S(p); if (st.engaged) return true; const nu = await scr(p, "n1"); const tgt = await scrF(p, target);
    const w = await p.evaluate((t) => { const c = globalThis.__NUC_TEST.ctl(); const a = c.worldOf(c.frame.coords[c.sys.Nu]); const b = c.worldOf(t); return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }, target);
    if (Math.abs(w[2]) > 0.25) await dragPath(p, nu, { clientX: nu.clientX, clientY: nu.clientY - Math.sign(w[2]) * Math.min(120, Math.abs(w[2]) * 55) }, { steps: 5, shift: true }); else await dragPath(p, nu, tgt, { steps: 8 }); }
  return (await S(p)).engaged;
}
const poll = async (p, fn, arg, ms = 20000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await p.evaluate(fn, arg); if (v) return v; await p.evaluate(() => globalThis.__NUC_TEST.api()?.invalidate?.()); await p.waitForTimeout(500); } return v; };
const overflow = (p) => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));

try {
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const tag = `${w}x${h}`;
    // ================================ SN2: reactants with delta labels, real drag, transition state, mechanism drawer ================================
    const { ctx, p } = await open({ w, h });
    check(await p.$(T("ns-stage")) !== null, `[${tag}] 3D stage mounted`);
    const chips = await p.$$eval(`${T("ns-stagebar")} .ns-stepchip`, (els) => els.map((e) => e.textContent.replace(/^\d/, "").trim())); check(chips.join("|") === "Reactants|Transition state ‡|Products", `[${tag}] three stage chips: ${chips.join(" | ")}`);
    const sizes = await p.evaluate(() => [...document.querySelectorAll("[data-testid=nucleophilic-substitution] button, [data-testid=nucleophilic-substitution] select")].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.height), (b.textContent || b.getAttribute("aria-label") || "").trim().slice(0, 24)]; }).filter(([hh]) => hh < 44)); check(sizes.length === 0, `[${tag}] every visible button / select is at least 44 px high${sizes.length ? ": " + JSON.stringify(sizes.slice(0, 6)) : ""}`);
    const lbl = (await poll(p, () => { const o = { c: document.querySelector('.ns-atomlbl[data-atom="a1"]')?.textContent, br: document.querySelector('.ns-atomlbl[data-el="Br"]')?.textContent }; return /δ\+/.test(o.c ?? "") && /δ−/.test(o.br ?? "") ? o : null; })) ?? {}; check(/δ\+/.test(lbl.c ?? "") && /δ−/.test(lbl.br ?? ""), `[${tag}] reactants already show the polar bond: ${lbl.c} / ${lbl.br}`);
    check(await poll(p, () => { const g = [...document.querySelectorAll("[data-testid=ns-grab]")].find((e) => getComputedStyle(e).display !== "none"); return !!g && getComputedStyle(g).animationName.includes("ns-pulse"); }), `[${tag}] the nucleophile has a pulsing grab ring on first load`);
    await shot(p, `sn2-01-reactants-${tag}`);
    let s = await S(p); check(!s.engaged && s.xi === 0 && s.cue === "nu", `[${tag}] starts free, cue on the nucleophile`);
    const o0 = await scr(p, "n1"); await dragPath(p, o0, { clientX: o0.clientX + 30, clientY: o0.clientY + 20 }, { steps: 6 }); s = await S(p); check(!s.engaged && s.cue === null, `[${tag}] first real drag moves it freely and dismisses the grab cue`);
    check(await p.evaluate(() => [...document.querySelectorAll("[data-testid=ns-grab]")].every((e) => getComputedStyle(e).display === "none")), `[${tag}] the ring is hidden after the first drag`);
    check(await bringNu(p, [0, 0, -3.0]), `[${tag}] real-mouse backside approach engages the pathway`);
    let prev = (await S(p)).xi; let mono = true; for (let i = 0; i < 30; i += 1) { const nu = await scr(p, "n1"); await dragPath(p, nu, { clientX: nu.clientX + 12, clientY: nu.clientY }, { steps: 2 }); const st = await S(p); if (st.xi < prev - 1e-9) mono = false; prev = st.xi; if (st.xi > 0.47) break; }
    s = await S(p); check(mono && s.xi > 0.3 && s.xi < 0.75, `[${tag}] dragging along the axis advances xi monotonically to the TS window: xi ${s.xi.toFixed(3)} (${s.stage})`);
    await click(p, T("ns-step-ts")); await adv(p, 3000); await settle(p, 800); await shot(p, `sn2-02-ts-${tag}`);
    // Mechanism drawer (SN2) at the TS stage
    await click(p, T("mechanism")); await settle(p, 600); const x0 = (await S(p)).xi; check(await p.$(T("mech-drawer")) !== null && /Step 2 of 2/.test(await p.textContent(T("mech-count"))), `[${tag}] drawer opens on the step that matches the TS`); check(Math.abs((await S(p)).xi - x0) < 1e-9, `[${tag}] opening the drawer does not move the reaction`);
    await shot(p, `sn2-03-drawer-ts-${tag}`); await click(p, T("mech-prev")); await settle(p, 400); await shot(p, `sn2-04-drawer-arrows-${tag}`);
    const dbox = await p.evaluate(() => { const d = document.querySelector("[data-testid=mech-drawer]").getBoundingClientRect(); const f = document.querySelector("[data-testid=mech-figure]").getBoundingClientRect(); return { dw: d.width, ww: innerWidth, fw: f.width, fh: f.height }; }); check(dbox.fw > 380 && dbox.dw < dbox.ww * 0.6, `[${tag}] drawer is large (figure ${Math.round(dbox.fw)}x${Math.round(dbox.fh)} px) but leaves the 3D workspace visible`);
    await click(p, T("mechanism")); check(await p.$(T("mech-drawer")) === null && Math.abs((await S(p)).xi - x0) < 1e-9, `[${tag}] clicking Mechanism again closes it without resetting`);
    check((await overflow(p)).sw <= (await overflow(p)).iw, `[${tag}] no horizontal page overflow`); await ctx.close();
  }
  // ================================ touch and pen pointer events on the canvas ================================
  for (const type of ["touch", "pen"]) {
    const { ctx, p } = await open({ w: 1366, h: 768, touch: type === "touch" }); const touchAction = await p.evaluate(() => getComputedStyle(document.querySelector("[data-testid=ns-stage]")).touchAction); check(touchAction === "none", `[${type}] the stage has touch-action: none (${touchAction})`);
    const o0 = await scr(p, "n1"); const before = (await p.evaluate(() => globalThis.__NUC_TEST.ctl().nuAtomFrame())); await pointerDrag(p, type, o0, { clientX: o0.clientX + 70, clientY: o0.clientY + 40 }); const after = (await p.evaluate(() => globalThis.__NUC_TEST.ctl().nuAtomFrame()));
    check(Math.hypot(...after.map((v, i) => v - before[i])) > 0.3, `[${type}] a ${type} pointer drag moves the nucleophile (${Math.hypot(...after.map((v, i) => v - before[i])).toFixed(2)} A)`); check((await S(p)).cue === null, `[${type}] the grab cue is dismissed`); await ctx.close();
  }
  // ================================ SN1 with a neutral nucleophile: LG drag, carbocation, same-face attack, drawer ================================
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const tag = `${w}x${h}`; const { ctx, p } = await open({ w, h, tab: "sn1" });
    let s = await S(p); check(s.cue === "lg" && s.face === 1 && s.nuZ > 3, `[${tag}] SN1: cue on the leaving group; the nucleophile starts on the SAME face the leaving group leaves from (z ${s.nuZ.toFixed(1)})`);
    const lblx = (await poll(p, () => { const t = [...document.querySelectorAll(".ns-atomlbl")].map((e) => e.textContent).join(" "); return /δ\+/.test(t) && /δ−/.test(t) ? t : null; })) ?? ""; check(/δ\+/.test(lblx) && /δ−/.test(lblx), `[${tag}] SN1 reactants show δ+ / δ−`); await shot(p, `sn1-01-reactants-${tag}`);
    for (let i = 0; i < 40; i += 1) { const x = await scr(p, "a2"); const id = await p.evaluate(() => globalThis.__NUC_TEST.ctl().sys.X); const xs = await scr(p, id); await dragPath(p, xs, { clientX: xs.clientX + 14, clientY: xs.clientY }, { steps: 2 }); s = await S(p); if (s.xi > 0.985) break; }
    check(s.xi > 0.95 && !s.engaged, `[${tag}] real drag of the leaving group ionises: xi ${s.xi.toFixed(3)}`); await adv(p, 2000); await settle(p, 700); await shot(p, `sn1-02-carbocation-${tag}`);
    check(await p.evaluate(() => getComputedStyle(document.querySelector("[data-testid=ns-stage]")).touchAction === "none"), `[${tag}] touch-action none`);
    check(await bringNu(p, [0.05, 0, 3.0], 20), `[${tag}] real-mouse attack on the SAME face engages`); s = await S(p); check(s.face === 1, `[${tag}] attack face = same face as the leaving group left`);
    await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); c.setXi(2); }); await settle(p, 800); await shot(p, `sn1-03-product-same-face-${tag}`);
    const ret = await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); const z = (id) => Math.acos(c.frame.coords[id][2] / Math.hypot(...c.frame.coords[id])) * 180 / Math.PI; return c.sys.retained.map((r) => z(r.id)); }); check(ret.every((a) => a > 108 && a < 111), `[${tag}] same-face product: retained groups pyramidal on the far side (${ret.map((a) => a.toFixed(0)).join(", ")} deg), like the substrate: no apparent inversion`);
    await p.evaluate(() => globalThis.__NUC_TEST.ctl().setXi(2.5)); await click(p, T("mechanism")); await settle(p, 500); await shot(p, `sn1-04-drawer-deprotonation-${tag}`); await click(p, T("mech-prev")); await settle(p, 400); await shot(p, `sn1-05-drawer-attack-${tag}`); await click(p, T("mech-prev")); await settle(p, 400); await shot(p, `sn1-06-drawer-ionisation-${tag}`);
    await click(p, T("mech-all")); await settle(p, 500); await shot(p, `sn1-07-drawer-all-${tag}`); await ctx.close();
  }
  // ================================ chiral SN1: opposite face is reachable and labelled; both faces ================================
  { const { ctx, p } = await open({ w: 1366, h: 768, tab: "sn1" }); await p.selectOption(T("example"), "sn1-3-bromo-3-methylhexane-S"); await settle(p, 1500); await p.evaluate(() => { globalThis.__NUC_TEST.ctl().setXi(1); }); await settle(p, 900);
    check(await p.$(T("ns-face-opposite")) !== null, "chiral SN1: the 'Opposite face' control exists (racemisation investigation only)"); await click(p, T("ns-face-opposite")); await adv(p, 1500); await settle(p, 600); await shot(p, "sn1-08-chiral-opposite-face-1366x768");
    check((await S(p)).face === -1 && (await S(p)).nuZ < -3, "opposite face: the nucleophile glides to the other side");
    await p.selectOption(T("example"), "sn1-tbuBr-water"); await settle(p, 1200); check(await p.$(T("ns-face-opposite")) === null, "achiral default: no opposite-face labelling"); await ctx.close(); }
  // ================================ tablet / phone: no overflow, controls reachable ================================
  for (const [w, h, touch] of [[820, 1180, true], [390, 844, true]]) { const { ctx, p } = await open({ w, h, touch }); const o = await overflow(p); check(o.sw <= o.iw + 1, `[${w}x${h}] no horizontal overflow (${o.sw}/${o.iw})`); await click(p, T("mechanism")); await settle(p, 500); await shot(p, `drawer-${w}x${h}`); await ctx.close(); }
} catch (e) { problems.push(`exception: ${e.stack || e.message}`); console.log(e); }
await browser.close(); await stop();
const realErrors = errors.filter((e) => !/Download the React DevTools/.test(e)); check(realErrors.length === 0, `no page errors: ${realErrors.slice(0, 3).join(" | ")}`);
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nall verified"); process.exit(problems.length ? 1 : 0);
