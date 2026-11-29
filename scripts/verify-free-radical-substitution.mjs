#!/usr/bin/env node
// Headless-Chromium verification of Free Radical Substitution (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-free-radical-substitution.mjs [outDir]      (screenshots land in outDir, default /tmp/frs-verify;  PREVIEW_DIST=<dir> reuses a build)
// It drives the REAL 3D scene: a halogen radical is picked on screen with a REAL pointer drag and carried onto a hydrogen (engagement, transition state, commit); touch pointer events
// are dispatched on the canvas; stages, UV, photon, fission, selectivity, energy profile, presentation mode and a tablet-size layout are exercised.
// Honest limits: software WebGL (SwiftShader, ~1 fps); NO real GPU, real touch / pen hardware, Safari, Firefox or screen reader.  Screenshots must be LOOKED at.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/frs-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
const URL = "/simulation/free-radical-substitution";
async function open({ w = 1366, h = 768, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`${base}${URL}`); await p.waitForSelector(T("free-radical-substitution"), { timeout: 30000 }); await p.waitForTimeout(3500); return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const ev = (p, f, a) => p.evaluate(f, a);
const atomScreen = (p, id) => ev(p, (i) => globalThis.__FRS_TEST.api().screenOf(globalThis.__FRS_TEST.scene().frame.coords[i]), id);
const data = (p, k) => p.getAttribute(T("fr-workspace"), `data-${k}`);
const firstOf = (p, el) => ev(p, (e) => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === e)?.id, el);

try {
  console.log("Layout and first view");
  { const { ctx, p } = await open(); await shot(p, "01-initiation");
    check((await p.locator(`${T("tabs")} [role=tab]`).count()) === 2, "exactly two main tabs");
    const small = await ev(p, () => [...document.querySelectorAll(".fr-root button, .fr-root select")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5; }).map((e) => `${e.tagName}:${(e.textContent || e.getAttribute("aria-label") || "").slice(0, 20)}:${Math.round(e.getBoundingClientRect().height)}`));
    check(small.length === 0, `every visible button and select is at least 44 px tall${small.length ? " (small: " + small.join("; ") + ")" : ""}`);
    check(await p.locator("canvas").count() >= 1, "a WebGL canvas is rendered (software GL)");
    console.log("Initiation with UV and a photon");
    await p.click(T("fr-uv")); await p.waitForTimeout(800); await shot(p, "02-uv-on"); check(await ev(p, () => globalThis.__FRS_TEST.scene().uvTargets().length) === 1, "the beam is aimed at the Cl–Cl molecule");
    await p.click(T("fr-photon")); await p.waitForTimeout(400); check((await data(p, "engaged")) === "1", "a photon engages the bond (it can now break)");
    await ev(p, () => globalThis.__FRS_TEST.scene().setXi(0, 0.5)); await p.locator(T("options")).click(); await p.locator(T("opt-electrons")).evaluate((e) => e.click()); await p.locator(T("opt-arrows")).evaluate((e) => e.click()); await p.keyboard.press("Escape"); await p.waitForTimeout(1200); await shot(p, "03-fission-arrows");
    check(await ev(p, () => document.querySelectorAll(".fr-curly").length) === 2, "two fishhook arrows during homolytic fission");
    await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); s.setXi(0, 1); s.endDrag(); }); await p.waitForTimeout(500); check(/Cl•\s+·\s+Cl•/.test(await p.textContent(T("fr-species"))), "two chlorine radicals result");
    console.log("Propagation 1 by a REAL pointer drag");
    await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1200);
    const cl = await firstOf(p, "Cl"); const from = await atomScreen(p, cl);
    const hid = await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); const co = s.frame.coords; let best = null; for (const a of s.displayGraph().atoms) if (a.el === "H" && (!best || co[a.id][0] > co[best][0])) best = a.id; return best; }); const to = await atomScreen(p, hid);
    await p.mouse.move(from.clientX, from.clientY); await p.mouse.down(); for (let i = 1; i <= 30; i += 1) await p.mouse.move(from.clientX + ((to.clientX + 30 - from.clientX) * i) / 30, from.clientY + ((to.clientY - from.clientY) * i) / 30);
    await p.waitForTimeout(500); check((await data(p, "engaged")) === "1", "dragging the Cl radical in along the C–H line engages hydrogen abstraction"); await shot(p, "04-drag-engaged");
    await p.mouse.up(); await p.waitForTimeout(600); check(/HCl/.test(await p.textContent(T("fr-species"))) && /CH₃•/.test(await p.textContent(T("fr-species"))), "released at the end: HCl and CH3• are separate species");
    check(await ev(p, () => globalThis.__FRS_TEST.scene().events.at(-1).conserved), "the event conserved atoms, charge and electrons");
    console.log("Continuous geometry in the browser");
    await p.click(T("fr-stage-prop1")); await p.waitForTimeout(900); const cl2 = await firstOf(p, "Cl"); const h2 = await ev(p, () => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === "H").id);
    await ev(p, ([a, b]) => { const s = globalThis.__FRS_TEST.scene(); s.toggleSelect(a); s.toggleSelect(b); }, [cl2, h2]); await p.click(T("fr-bring")); await p.waitForTimeout(1800); check((await data(p, "kind")) === "hat", "Bring together engages a hydrogen abstraction without precise dragging");
    for (const x of [0.2, 0.46, 0.8]) { await ev(p, (v) => globalThis.__FRS_TEST.scene().setXi(0, v), x); await p.waitForTimeout(700); await shot(p, `05-hat-${x}`); }
    const angles = await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); const cs = []; for (const xi of [0.05, 0.5, 0.95]) { s.setXi(0, xi); const co = s.frame.coords; const c = s.displayGraph().atoms.find((a) => a.el === "C").id; const hs = s.displayGraph().bonds.filter((b) => b.a === c || b.b === c).map((b) => (b.a === c ? b.b : b.a)).filter((i) => s.displayGraph().atoms.find((a) => a.id === i).el === "H"); const ang = (u, v) => { const a = [0, 1, 2].map((k) => co[u][k] - co[c][k]); const b = [0, 1, 2].map((k) => co[v][k] - co[c][k]); const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return (Math.acos(d / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI; }; const sp = s.frame.cxs[0]; const mine = hs.filter((i) => !sp.sites?.includes?.(i)); cs.push(+ang(mine[0] ?? hs[0], mine[1] ?? hs[1]).toFixed(1)); } return cs; });
    check(angles[0] < angles[2] + 25 && angles[2] > 100, `the H–C–H angle changes smoothly from tetrahedral towards planar (${angles.join("°, ")}°)`);
    await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); s.setXi(0, 1); s.endDrag(); }); await p.waitForTimeout(500);
    console.log("Propagation 2 and Termination");
    await p.click(T("fr-stage-prop2")); await p.waitForTimeout(1200); await shot(p, "06-prop2");
    await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); const g = s.displayGraph(); const rc = g.atoms.find((a) => a.el === "C" && (a.rad ?? 0) > 0).id; const x2 = g.atoms.find((a) => a.el === "Cl" && s.bodyOfAtom(a.id).atoms.length === 2 && s.bodyOfAtom(a.id).atoms.every((i) => s.attrs(i).el === "Cl")).id; s.toggleSelect(rc); s.toggleSelect(x2); });
    await p.click(T("fr-bring")); await p.waitForTimeout(1800); check((await data(p, "kind")) === "transfer", "Bring together engages the halogen transfer"); await p.click(T("fr-complete")); await p.waitForTimeout(2500); check(/CH₃Cl/.test(await p.textContent(T("fr-species"))) && /Cl•/.test(await p.textContent(T("fr-species"))), "CH3Cl and a regenerated Cl• result"); await shot(p, "07-prop2-done");
    await p.click(T("fr-stage-termination")); await p.waitForTimeout(1200); await shot(p, "08-termination");
    for (const [label, pick] of [["R•+R•", (s) => s.radicalAtoms().filter((i) => s.attrs(i).el === "C")], ["R•+X•", (s) => [s.radicalAtoms().find((i) => s.attrs(i).el === "C"), s.radicalAtoms().find((i) => s.attrs(i).el === "Cl")]], ["X•+X•", (s) => s.radicalAtoms().filter((i) => s.attrs(i).el === "Cl")]]) {
      await p.click(T("fr-stage-termination")); await p.waitForTimeout(900); await ev(p, `(() => { const s = globalThis.__FRS_TEST.scene(); const pick = ${pick.toString()}; const [a, b] = pick(s); s.toggleSelect(a); s.toggleSelect(b); })()`); await p.click(T("fr-bring")); await p.waitForTimeout(1600); await p.click(T("fr-complete")); await p.waitForTimeout(2200);
      check((await ev(p, () => globalThis.__FRS_TEST.scene().events.at(-1)?.kind)) === "recombine", `termination ${label} recombines`); }
    await ctx.close(); }
  console.log("Bond fission tab, selectivity, energy profile");
  { const { ctx, p } = await open(); await p.click(T("tab-fission")); await p.waitForTimeout(3500); await ev(p, () => globalThis.__FRS_TEST.fission().setXi(0, 0.6)); await p.locator(T("options")).click(); await p.locator(T("opt-electrons")).evaluate((e) => e.click()); await p.locator(T("opt-arrows")).evaluate((e) => e.click()); await p.keyboard.press("Escape"); await p.waitForTimeout(1200); await shot(p, "10-fission-homolytic");
    await p.click(`${T("fr-fmode")} >> text=Heterolytic`); await p.waitForTimeout(2800); await ev(p, () => globalThis.__FRS_TEST.fission().setXi(0, 0.85)); await p.waitForTimeout(1000); await shot(p, "11-fission-heterolytic"); check(await ev(p, () => document.querySelectorAll(".fr-curly").length) === 1, "one full-headed arrow for heterolytic fission");
    await p.click(`${T("fr-fmode")} >> text=Compare`); await p.waitForTimeout(3000); await ev(p, () => { const f = globalThis.__FRS_TEST.fission(); f.cxs.forEach((_, i) => f.setXi(i, 1)); }); await p.waitForTimeout(1000); await shot(p, "12-compare");
    await p.click(T("tab-frs")); await p.waitForTimeout(2500); await p.selectOption(T("substrate"), "propane"); await p.waitForTimeout(1500); await p.click(T("opt-selectivity")); await p.waitForTimeout(500); await shot(p, "13-selectivity");
    check((await p.textContent(T("fr-env-count-0"))) === "6" && (await p.textContent(T("fr-env-count-1"))) === "2", "propane: 6 primary and 2 secondary hydrogens"); await p.click(T("opt-selectivity"));
    await p.click(T("fr-stage-prop1")); await p.click(T("opt-energy")); await p.waitForTimeout(600); await shot(p, "14-energy"); await p.selectOption(T("halogen"), "Br"); await p.waitForTimeout(900); check(/\+48/.test(await p.textContent(T("fr-energy-est"))), "bromine abstraction estimate is endothermic (+48 kJ/mol)"); await p.click(T("opt-energy"));
    await p.selectOption(T("substrate"), "methane"); await p.click(T("series-4")); await p.waitForTimeout(1500); await shot(p, "15-ccl4"); check(/no C–H bond/.test(await p.textContent(T("fr-noch"))), "CCl4: no C–H, no reaction offered");
    await ctx.close(); }
  console.log("Touch, tablet, presentation");
  { const { ctx, p } = await open({ touch: true }); await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1000); const cl = await firstOf(p, "Cl"); const from = await atomScreen(p, cl); const hid = await ev(p, () => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === "H").id); const to = await atomScreen(p, hid); const before = await ev(p, (i) => [...globalThis.__FRS_TEST.scene().frame.coords[i]], cl);
    await ev(p, ([f, t]) => { const c = document.querySelector("canvas"); const mk = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", clientX: x, clientY: y, isPrimary: true, buttons: type === "pointerup" ? 0 : 1 })); mk("pointerdown", f.clientX, f.clientY); for (let i = 1; i <= 20; i += 1) mk("pointermove", f.clientX + ((t.clientX - f.clientX) * i) / 20, f.clientY + ((t.clientY - f.clientY) * i) / 20); }, [from, to]); await p.waitForTimeout(600);
    const after = await ev(p, (i) => [...globalThis.__FRS_TEST.scene().frame.coords[i]], cl); check(Math.hypot(...after.map((v, k) => v - before[k])) > 0.5, "synthetic touch pointer events on the canvas move the radical (this is NOT real touch hardware)"); await ev(p, () => document.querySelector("canvas").dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7, pointerType: "touch" }))); await ctx.close(); }
  { const { ctx, p } = await open({ w: 820, h: 1100 }); await shot(p, "20-tablet"); const over = await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2); check(!over, "no horizontal overflow at tablet width"); await ctx.close(); }
  { const { ctx, p } = await open({ w: 1920, h: 1080 }); await p.click(T("present")); await p.waitForTimeout(1200); await shot(p, "21-present"); check((await p.getAttribute(T("free-radical-substitution"), "data-presenting")) === "1", "presentation mode"); await p.keyboard.press("Escape"); await p.waitForTimeout(400); check((await p.getAttribute(T("free-radical-substitution"), "data-presenting")) === "0", "Escape leaves presentation mode"); await ctx.close(); }
} finally { await stop(); await browser.close(); }
check(errors.length === 0, `no page or console errors${errors.length ? ": " + errors.slice(0, 5).join(" | ") : ""}`);
console.log(`\n${problems.length ? problems.length + " problem(s)" : "all checks passed"}; screenshots in ${out}`); process.exit(problems.length ? 1 : 0);
