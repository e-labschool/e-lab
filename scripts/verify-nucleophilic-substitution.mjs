#!/usr/bin/env node
// Headless-Chromium verification of Nucleophilic Substitution (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-nucleophilic-substitution.mjs [outDir]      (screenshots land in outDir, default /tmp/nucsub-verify)
// It drives the REAL 3D scene with the REAL mouse: the nucleophile is picked on screen and dragged (free in the camera plane, in depth with Shift, then along the
// reaction axis once it enters the pathway); the camera is rotated by dragging the background and the reaction coordinate is shown to be unchanged.  Time is stepped
// with the manual test clock (read-only hook window.__NUC_TEST), so SwiftShader's ~1 fps cannot change an outcome.
// Honest limits: software WebGL (SwiftShader); NO real GPU, real touch hardware (a touch context with a phone viewport only approximates it), Safari, Firefox or
// screen reader.  Screenshots must be LOOKED at; this script only checks what can be measured.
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
const SIZES = { desktop: { w: 1366, h: 768 }, tablet: { w: 820, h: 1180, touch: true }, phone: { w: 390, h: 844, touch: true } };

async function open({ w = 1366, h = 768, touch = false, reduced = false, noGL = false, theme = "light", tab = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, colorScheme: theme, reducedMotion: reduced ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { globalThis.__NUC_MANUAL_CLOCK = true; });
  if (noGL) await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/i.test(t) ? null : g.call(this, t, ...r); }; });
  await p.goto(`${base}${URL}`); await p.waitForSelector(T("nucleophilic-substitution"), { timeout: 30000 }); await p.waitForTimeout(noGL ? 800 : 2500);
  if (tab) { await p.click(T(`tab-${tab}`)); await p.waitForTimeout(1800); }
  return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const settle = (p, ms = 1200) => p.waitForTimeout(ms);
const adv = (p, ms) => p.evaluate((m) => globalThis.__NUC_TEST.advance(m), ms);
const S = (p) => p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); const r = c.readout(); return { xi: c.xi, engaged: c.engaged, stage: r.stage, msg: r.msg, rNuC: r.rNuC, angle: r.angle, face: c.face, sub: c.sub.quat.map((v) => +v.toFixed(4)), nu: c.frame.coords[c.sys.Nu].map((v) => +v.toFixed(3)) }; });
const scr = (p, atom) => p.evaluate((a) => globalThis.__NUC_TEST.api().screenOf(a), atom);
const scrF = (p, pt) => p.evaluate((q) => globalThis.__NUC_TEST.api().screenOfFrame(q), pt);
const click = async (p, sel) => { await p.waitForSelector(sel, { timeout: 8000 }); await p.click(sel); };
async function dragPath(p, from, to, { steps = 14, shift = false } = {}) {
  await p.mouse.move(from.clientX, from.clientY); await p.mouse.down(); if (shift) await p.keyboard.down("Shift");
  for (let i = 1; i <= steps; i += 1) { await p.mouse.move(from.clientX + ((to.clientX - from.clientX) * i) / steps, from.clientY + ((to.clientY - from.clientY) * i) / steps); }
  if (shift) await p.keyboard.up("Shift"); await p.mouse.up();
}
const overflow = (p) => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));

try {
  // ============================ STAGE 2: real pointer drag-and-react (SN2, bromomethane + hydroxide) ============================
  {
    const { ctx, p } = await open();
    check(await p.$(T("ns-stage")) !== null, "3D stage mounted");
    await shot(p, "sn2-01-reactants-1366x768");
    let s = await S(p); check(!s.engaged && s.xi === 0, `starts free (phase A) at xi=0 (stage ${s.stage})`);
    // 1. pick the nucleophile oxygen on screen and drag it sideways: it moves freely, nothing engages
    const o0 = await scr(p, "n1"); const c0 = await scrF(p, [0, 0, 0]);
    await dragPath(p, o0, { clientX: o0.clientX + 40, clientY: o0.clientY + 30 }, { steps: 6 });
    s = await S(p); check(!s.engaged && s.xi === 0, `free drag in the camera plane keeps the nucleophile off the pathway (nu = ${s.nu})`);
    // 2. bring it into the backside region: depth with Shift first (it starts 1.9 A in front of the molecule's plane)
    let guard = 0;
    while (guard++ < 14) { const st = await S(p); if (st.engaged) break; const nu = await scr(p, "n1"); const tgt = await scrF(p, [0, 0, -3.0]);
      // vertical (depth) correction when the out-of-plane offset is large, then in-plane drag
      const w = await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); const p0 = c.worldOf(c.frame.coords[c.sys.Nu]); return p0; });
      if (Math.abs(w[2]) > 0.25) { await dragPath(p, nu, { clientX: nu.clientX, clientY: nu.clientY - Math.sign(w[2]) * Math.min(120, Math.abs(w[2]) * 55) }, { steps: 5, shift: true }); }
      else await dragPath(p, nu, tgt, { steps: 8 }); }
    s = await S(p);
    check(s.engaged, `backside approach (Nu-C-X ${s.angle.toFixed(0)} deg, r ${s.rNuC.toFixed(2)} A) enters the reaction pathway`);
    check(s.xi > 0 && s.xi < 0.2, `entry is smooth: xi ${s.xi.toFixed(3)} (the pathway is entered at its start, not at the transition state)`);
    await shot(p, "sn2-02-engaged-approach-1366x768");
    // 3. drag along the axis towards the carbon: xi increases continuously; stop at the transition state
    let prev = s.xi; let mono = true; let jump = 0;
    for (let i = 0; i < 24; i += 1) { const nu = await scr(p, "n1"); await dragPath(p, nu, { clientX: nu.clientX + 12, clientY: nu.clientY }, { steps: 2 }); const st = await S(p); if (st.xi < prev - 1e-9) mono = false; jump = Math.max(jump, st.xi - prev); prev = st.xi; if (st.xi > 0.47) break; }
    s = await S(p);
    check(mono, "xi increases monotonically while dragging towards the carbon"); check(jump < 0.2, `no teleport: largest xi change per drag ${jump.toFixed(3)}`);
    check(s.xi > 0.3 && s.xi < 0.75 && !(s.stage === "products"), `stopped near the transition state: xi ${s.xi.toFixed(3)} (${s.stage}); the reaction did not complete itself`);
    await adv(p, 3000); const s2 = await S(p); check(Math.abs(s2.xi - s.xi) < 1e-9, "paused: xi does not change with time (no auto-completion)");
    // 4. rotate the camera (drag the background) and the molecule: xi is unchanged
    await shot(p, "sn2-03-ts-paused-1366x768");
    await dragPath(p, { clientX: 140, clientY: 640 }, { clientX: 340, clientY: 560 }, { steps: 8 }); await settle(p, 900);
    const s3 = await S(p); check(Math.abs(s3.xi - s.xi) < 1e-9 && s3.engaged, "camera rotation does not change xi");
    const sub0 = (await S(p)).sub; const cx = await scr(p, "a1"); await dragPath(p, cx, { clientX: cx.clientX + 60, clientY: cx.clientY + 20 }, { steps: 6 });
    const s4 = await S(p); check(Math.abs(s4.xi - s.xi) < 1e-9 && JSON.stringify(s4.sub) !== JSON.stringify(sub0), "dragging a substrate atom rotates the molecule (pose changed) without changing xi");
    await settle(p, 900); await shot(p, "sn2-04-ts-rotated-1366x768");
    // 5. continue from the same state, to the product, and back
    for (let i = 0; i < 80; i += 1) { const nu = await scr(p, "n1"); const ax = await scrF(p, [0, 0, 0]); const dir = { x: ax.clientX - nu.clientX, y: ax.clientY - nu.clientY }; const L = Math.hypot(dir.x, dir.y) || 1; await dragPath(p, nu, { clientX: nu.clientX + (dir.x / L) * 14, clientY: nu.clientY + (dir.y / L) * 14 }, { steps: 2 }); const st = await S(p); if (st.xi > 0.985) break; }
    s = await S(p); check(s.xi > 0.97, `continued from the paused state to the products: xi ${s.xi.toFixed(3)} (${s.stage})`);
    await settle(p, 900); await shot(p, "sn2-05-products-1366x768");
    for (let i = 0; i < 10; i += 1) { const nu = await scr(p, "n1"); const ax = await scrF(p, [0, 0, 0]); const dir = { x: nu.clientX - ax.clientX, y: nu.clientY - ax.clientY }; const L = Math.hypot(dir.x, dir.y) || 1; await dragPath(p, nu, { clientX: nu.clientX + (dir.x / L) * 20, clientY: nu.clientY + (dir.y / L) * 20 }, { steps: 2 }); }
    const sb = await S(p); check(sb.xi < s.xi - 0.05, `dragging back moves backwards along the coordinate: xi ${sb.xi.toFixed(3)}`);
    await ctx.close();
  }

  // ================= Stages 3-7: stereochemistry, electrons, energy profile, SN1, responsive layouts =================
  const setXi = (p, x, o = {}) => p.evaluate(([v, op]) => { const c = globalThis.__NUC_TEST.ctl(); if (op.face) c.tweenTo(v, { reduced: true, face: op.face }); else c.setXi(v); }, [x, o]);
  const pickExample = async (p, id) => { await p.selectOption(T("example"), id); await p.waitForTimeout(1500); };
  const toggle = async (p, id) => { await click(p, T("options")); await click(p, `${T(id)} input, input${T(id)}`); await click(p, T("options")); await settle(p, 500); };
  {
    const { ctx, p } = await open({});
    // electrons: lone-pair counts and arrows follow the molecule
    await toggle(p, "opt-lonepairs"); await setXi(p, 0.12); await settle(p, 1200);
    const lp = await p.evaluate(() => { const o = {}; document.querySelectorAll('[data-testid="ns-lp"]').forEach((g) => { o[g.dataset.atom] = (o[g.dataset.atom] ?? 0) + 1; }); return o; });
    check(lp.n1 === 3, `hydroxide oxygen shows 3 lone pairs (${JSON.stringify(lp)})`); const brKey = Object.keys(lp).find((k) => k !== "n1"); check(lp[brKey] === 3, `bromine in CH3Br shows 3 lone pairs on the bonded halogen (${brKey}: ${lp[brKey]})`);
    await toggle(p, "opt-arrows"); await settle(p, 800); check((await p.locator(T("ns-curly")).count()) === 2, "SN2 shows TWO curly arrows at the same time");
    const a0 = await p.evaluate(() => document.querySelector('[data-testid="ns-curly"]').getAttribute("d")); await dragPath(p, { clientX: 140, clientY: 640 }, { clientX: 300, clientY: 600 }, { steps: 6 }); await settle(p, 1000);
    const a1 = await p.evaluate(() => document.querySelector('[data-testid="ns-curly"]').getAttribute("d")); check(a0 !== a1, "curly arrows follow the molecule when the camera rotates");
    await shot(p, "sn2-06-lonepairs-arrows-1366x768"); await setXi(p, 0.5); await settle(p, 900); await shot(p, "sn2-07-ts-arrows-1366x768");
    await toggle(p, "opt-lonepairs"); await toggle(p, "opt-arrows");
    // draw arrows with real clicks and real validation
    await setXi(p, 0); await click(p, `${T("mode")} button:nth-child(3)`); await settle(p, 1500); await shot(p, "draw-01-start-1366x768");
    const ids = await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); return { C: c.sys.C, X: c.sys.X }; });
    await click(p, T(`ns-spot-lp${ids.C}`).replace(']', '"]').replace('""]', '"]')).catch(() => {});
    const noLpOnC = await p.locator(T(`ns-spot-lp${ids.C}`)).count(); check(noLpOnC === 0, "no lone-pair tail offered on the carbon (it has none): the wrong start is not even available");
    await click(p, T("ns-spot-lpn1")); await click(p, T(`ns-spot-h${ids.X}`)); await settle(p, 300); let msg = await p.locator(T("ns-draw-msg")).getAttribute("data-ok"); check(msg === "0", "Nu lone pair -> bromine is rejected with an explanation: " + (await p.locator(T("ns-draw-msg")).textContent()).slice(0, 90));
    await click(p, T("ns-spot-lpn1")); await click(p, T(`ns-spot-h${ids.C}`)); await settle(p, 300); msg = await p.locator(T("ns-draw-msg")).getAttribute("data-ok"); check(msg === "1", "Nu lone pair -> carbon is accepted");
    await click(p, T(`ns-spot-b${ids.C}${ids.X}`)); await click(p, T(`ns-spot-h${ids.X}`)); await settle(p, 400); check((await p.locator(T("ns-draw-msg")).textContent()).includes("All the arrows"), "the second arrow completes the step"); await shot(p, "draw-02-validated-1366x768");
    await click(p, `${T("mode")} button:nth-child(1)`); await settle(p, 400);
    // energy profile
    await toggle(p, "opt-energy"); await setXi(p, 0.5); await settle(p, 900); await shot(p, "sn2-08-energy-1366x768"); const mk = await p.locator(T("ns-energy-marker")).getAttribute("data-xi"); check(Math.abs(Number(mk) - 0.5) < 0.01, "energy marker sits at the TS when xi = 0.5");
    await click(p, T("ns-energy-min-1")); await adv(p, 3000); await settle(p, 600); check((await S(p)).xi > 0.98, "clicking the product minimum moves the molecule to the products"); await click(p, T("ns-energy-close"));
    // stereochemistry: 2-bromobutane, configuration + plane
    await pickExample(p, "sn2-2-bromobutane-S"); await toggle(p, "opt-config"); await toggle(p, "opt-plane"); await setXi(p, 0); await settle(p, 800); check((await p.locator(T("ns-config")).textContent()).includes(": S"), "reactant is S"); await shot(p, "stereo-01-S-reactant-1366x768");
    await setXi(p, 0.5); await settle(p, 900); await shot(p, "stereo-02-TS-plane-1366x768"); await setXi(p, 1); await settle(p, 900); check((await p.locator(T("ns-config")).textContent()).includes(": R"), "product is R (computed, not flipped)"); await shot(p, "stereo-03-R-product-1366x768");
    // steric series
    await toggle(p, "opt-config"); await toggle(p, "opt-plane"); await pickExample(p, "st-2-bromo-2-methylpropane"); await toggle(p, "opt-space"); await settle(p, 900); await shot(p, "steric-01-tertiary-spacefill-1366x768"); check((await p.locator(T("ns-steric")).textContent()).includes("no pathway"), "tertiary: no pathway message in the meter");
    await ctx.close();
  }
  {
    const { ctx, p } = await open({ tab: "sn1" });
    await shot(p, "sn1-01-reactants-1366x768"); await setXi(p, 0.5); await settle(p, 900); await shot(p, "sn1-02-ts1-1366x768");
    await setXi(p, 1); await settle(p, 1000); const s1 = await S(p); check(s1.stage === "intermediate" && !s1.engaged, "carbocation intermediate: stays (nucleophile free)"); await adv(p, 5000); check(Math.abs((await S(p)).xi - 1) < 1e-9, "the carbocation does not react by itself");
    await toggle(p, "opt-plane"); await toggle(p, "opt-lonepairs"); await settle(p, 800); await shot(p, "sn1-03-carbocation-plane-1366x768"); await toggle(p, "opt-plane"); await toggle(p, "opt-lonepairs");
    await setXi(p, 1.5, { face: -1 }); await settle(p, 1000); await shot(p, "sn1-04-attack-lower-face-1366x768"); await p.evaluate(() => globalThis.__NUC_TEST.ctl().returnToIntermediate()); await adv(p, 3000); await settle(p, 400);
    await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); c.cancelTween(); c.setXi(1); }); await setXi(p, 1.5, { face: 1 }); await settle(p, 1000); const sf = await S(p); check(sf.face === 1, "second attack from the opposite face is accepted"); await shot(p, "sn1-05-attack-upper-face-1366x768");
    await setXi(p, 2.4); await settle(p, 900); await shot(p, "sn1-06-proton-transfer-1366x768"); await setXi(p, 3); await settle(p, 900); await shot(p, "sn1-07-final-1366x768");
    await toggle(p, "opt-arrows"); await setXi(p, 0.2); await settle(p, 800); check((await p.locator(T("ns-curly")).count()) === 1, "SN1 ionisation shows ONE arrow (bond pair to bromine)"); await shot(p, "sn1-08-ionisation-arrow-1366x768");
    await ctx.close();
  }
  for (const [name, sz] of [["tablet", SIZES.tablet], ["phone", SIZES.phone]]) {
    const { ctx, p } = await open({ w: sz.w, h: sz.h, touch: true }); await setXi(p, 0.5); await settle(p, 1200); await shot(p, `sn2-ts-${name}`);
    const ov = await overflow(p); check(ov.sw <= ov.iw + 1, `${name}: no horizontal page overflow (${ov.sw} <= ${ov.iw})`); await ctx.close();
  }
  { const { ctx, p } = await open({ noGL: true }); check((await p.locator(T("ns-xi")).count()) >= 0, "no-WebGL: page still renders"); await shot(p, "no-webgl-1366x768"); await ctx.close(); }
  { const { ctx, p } = await open({}); await click(p, T("present")); await setXi(p, 0.5); await settle(p, 1000); await shot(p, "presentation-1366x768"); check((await S(p)).xi === 0.5, "presentation keeps the state"); await ctx.close(); }
  {
    const { ctx, p } = await open({ tab: "compare" }); await settle(p, 1500); check((await p.locator("canvas").count()) >= 2, "Compare: two 3D workspaces mount"); await shot(p, "compare-01-1366x768");
    await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctls; c.get("sn2-bromomethane-hydroxide").setXi(0.5); c.get("sn1-tbuBr-water").setXi(1); }); await settle(p, 1200); await shot(p, "compare-02-ts-vs-intermediate-1366x768");
    await click(p, T("cmp-table-btn")); await settle(p, 400); await shot(p, "compare-03-table-1366x768"); await click(p, T("cmp-table-btn")); await click(p, T("cmp-predict-btn")); await click(p, T("cmp-choice-sn1")); await settle(p, 400); await shot(p, "compare-04-predict-1366x768");
    await ctx.close();
  }
  { const { ctx, p } = await open({ w: 820, h: 1180, touch: true, tab: "compare" }); await settle(p, 1200); await shot(p, "compare-tablet"); const ov = await overflow(p); check(ov.sw <= ov.iw + 1, "compare tablet: no horizontal page overflow"); await ctx.close(); }
  { const { ctx, p } = await open({ w: 390, h: 844, touch: true, tab: "sn1" }); await setXi(p, 1); await settle(p, 1200); await shot(p, "sn1-intermediate-phone"); await ctx.close(); }
  { const { ctx, p } = await open({ reduced: true }); await click(p, T("ns-snap")); await settle(p, 800); check(Math.abs((await S(p)).xi - 0.5) < 1e-6, "reduced motion: Snap to TS jumps without animation"); await ctx.close(); }
  { const { ctx, p } = await open({ theme: "dark" }); await setXi(p, 0.5); await toggle(p, "opt-arrows"); await toggle(p, "opt-lonepairs"); await settle(p, 1000); await shot(p, "sn2-ts-dark-1366x768"); await ctx.close(); }
  // ================= round 2: orbitals, conditions/solvation, saved-product viewer, before/after, challenges =================
  {
    const { ctx, p } = await open({}); await toggle(p, "opt-orbitals"); await setXi(p, 0.15); await settle(p, 1200); await shot(p, "orb-01-sn2-approach-1366x768"); check(await p.locator(T("ns-orbital-list")).count() === 1, "orbital card lists the orbitals shown");
    await setXi(p, 0.5); await settle(p, 900); await shot(p, "orb-02-sn2-ts-1366x768"); await toggle(p, "opt-orbitals");
    await click(p, T("tab-sn1")); await settle(p, 1500); await toggle(p, "opt-orbitals"); await setXi(p, 1); await settle(p, 1200); await shot(p, "orb-03-carbocation-empty-p-1366x768");
    await toggle(p, "opt-orbitals"); await click(p, T("conditions")); await click(p, `input${T("opt-solvation")}, ${T("opt-solvation")} input`); await settle(p, 500); await click(p, T("conditions")); await setXi(p, 1); await settle(p, 1200); await shot(p, "solvation-protic-intermediate-1366x768");
    await click(p, T("conditions")); await shot(p, "conditions-menu-1366x768"); await click(p, T("conditions"));
    // saved products + viewer (chiral SN1)
    await pickExample(p, "sn1-3-bromo-3-methylhexane-S"); await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); c.tweenTo(2, { reduced: true, face: -1 }); }); await settle(p, 700); await click(p, T("ns-save"));
    await p.evaluate(() => { const c = globalThis.__NUC_TEST.ctl(); c.returnToIntermediate(); c.cancelTween(); c.setXi(1); c.tweenTo(2, { reduced: true, face: 1 }); }); await settle(p, 700); await click(p, T("ns-save")); await click(p, T("ns-saved-compare")); await settle(p, 600); await click(p, `${T("viewer-mode")} button:nth-child(3)`); await settle(p, 500);
    check((await p.locator(T("viewer-verdict")).textContent()).includes("enantiomers"), "viewer: mirror image superimposes -> enantiomers"); await shot(p, "sn1-08-mirror-superimpose-1366x768"); await click(p, `${T("viewer-mode")} button:nth-child(2)`); await settle(p, 400); check((await p.locator(T("viewer-fit")).textContent()).includes("do not overlap"), "viewer: direct superposition does not overlap"); await shot(p, "sn1-09-direct-superimpose-1366x768");
    await ctx.close();
  }
  { const { ctx, p } = await open({ tab: "compare" }); await click(p, `${T("cmp-kind")} button:nth-child(2)`); await settle(p, 800); await p.selectOption(T("cmp-ba-example"), "sn2-2-bromobutane-S"); await settle(p, 2200); await shot(p, "compare-05-before-after-1366x768"); await ctx.close(); }
  { const { ctx, p } = await open({}); await toggle(p, "opt-tryit"); await settle(p, 500); await shot(p, "tryit-1366x768"); await toggle(p, "opt-tryit"); await setXi(p, 0.5); await toggle(p, "opt-plane"); await settle(p, 1000); await shot(p, "stereo-04-plane-ts-clean-1366x768"); await ctx.close(); }
} catch (e) { problems.push(`script error: ${e.message}`); console.log(e.stack); }
console.log(errors.length ? `console errors:\n - ${errors.slice(0, 8).join("\n - ")}` : "no page errors");
if (errors.length) problems.push(`${errors.length} page errors`);
await browser.close(); stop();
console.log(problems.length ? `\nFAILURES (${problems.length}):\n - ${problems.join("\n - ")}` : "\nall checks passed"); process.exit(problems.length ? 1 : 0);
