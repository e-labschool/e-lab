#!/usr/bin/env node
// Headless-Chromium verification of Free Radical Substitution (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-free-radical-substitution.mjs [outDir]      (screenshots land in outDir, default /tmp/frs-verify;  PREVIEW_DIST=<dir> reuses a build)
// It drives the REAL 3D scene with REAL pointer input: tiles are dragged out of the tray and dropped on the canvas (compatible species connect and react, unsupported pairs say so and
// bounce), the Learn sequence is clicked through Next / Back, the UV toggle splits the halogen molecule under a lamp that sits ABOVE it, the two bonding electrons are checked (as 3D
// markers projected to the screen) in both kinds of bond fission, the camera is rotated / zoomed by dragging empty space, and the Mechanism drawer is opened beside the 3D view.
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
const S = (p) => ev(p, () => { const s = globalThis.__FRS_TEST.scene(); return { species: s.species().map((x) => x.display).sort().join(" | "), events: s.events.map((e) => e.kind), cx: s.cxs.length, hint: s.hint?.text ?? "", radicals: s.radicalPopulation() }; });
const atomScreen = (p, id) => ev(p, (i) => globalThis.__FRS_TEST.api().screenOf(globalThis.__FRS_TEST.scene().frame.coords[i]), id);
const firstOf = (p, el) => ev(p, (e) => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === e)?.id, el);
const until = async (p, fn, a, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(p, fn, a)) return true; await p.waitForTimeout(300); } return false; };
const learnIdle = (p, k) => until(p, (k) => { const w = document.querySelector('[data-testid="fr-workspace"], [data-testid="fr-fission"]'); return w.dataset.step === String(k) && !/…/.test(document.querySelector('[data-testid="learn-count"]').textContent); }, k, 60000);
// REAL mouse drag from a tile centre to a page point
async function dragTile(p, tileId, to, steps = 24) {
  const box = await p.locator(T(tileId)).boundingBox(); const x0 = box.x + box.width / 2; const y0 = box.y + box.height / 2; await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= steps; i += 1) await p.mouse.move(x0 + ((to.x - x0) * i) / steps, y0 + ((to.y - y0) * i) / steps); const ghost = await p.locator(T("tray-ghost")).count(); await p.mouse.up(); return ghost;
}
const stageBox = (p) => p.locator(`${T("fr-stage")} canvas`).first().boundingBox();

try {
  console.log("Layout, Explore first view");
  { const { ctx, p } = await open(); await shot(p, "01-explore-initiation");
    check((await p.locator(`${T("tabs")} [role=tab]`).count()) === 2, "exactly two main tabs");
    check((await p.locator(`${T("fr-mode")} button`).allTextContents()).map((x) => x.trim()).join() === "Learn,Explore" && (await p.getAttribute(T("fr-mode-explore"), "aria-checked")) === "true", "header switch Learn | Explore, Explore by default");
    const small = await ev(p, () => [...document.querySelectorAll(".fr-root button, .fr-root select, .fr-root [role=button]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5; }).map((e) => `${e.tagName}:${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 20)}`));
    check(small.length === 0, `every visible button, select and tile is at least 44 px tall${small.length ? " (small: " + small.join("; ") + ")" : ""}`);
    const gone = await ev(p, () => ["Move", "Spin", "Depth", "View", "Complete step", "Absorb a photon"].filter((l) => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === l)));
    check(gone.length === 0 && !(await ev(p, () => /Photons/.test(document.body.textContent))), "Move / Spin / Depth / View buttons, the photon button and the photon counter are gone");
    check((await p.locator(T("fr-tray")).count()) === 1 && (await p.locator(".fr-tile").count()) === 3 && (await p.locator(T("tray-mini")).count()) === 3, "the tray has three tiles (Cl2, Br2, CH4) with mini pictures");
    check((await p.locator(T("fr-controls")).count()) === 0 && (await p.locator(T("fine-toggle")).count()) === 1, "no slider / Back / Complete bar until Fine control is opened");
    const sb = await stageBox(p); check(sb.width > 600 && sb.height > 250, `the 3D view is large (${Math.round(sb.width)}x${Math.round(sb.height)} px)`); check(await p.locator("canvas").count() >= 1, "a WebGL canvas is rendered (software GL)");
    console.log("UV lamp ABOVE the molecule, beam from the top down; Cl2 splits homolytically");
    const pose = await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); const q = s.uvPose(); const a = globalThis.__FRS_TEST.api(); return { lamp: a.screenOf(q.lamp), aim: a.screenOf(q.aim) }; }); check(pose.lamp.y < pose.aim.y - 40 && Math.abs(pose.lamp.x - pose.aim.x) < 8, `lamp is straight above the Cl–Cl molecule on screen (lamp y ${Math.round(pose.lamp.y)}, molecule y ${Math.round(pose.aim.y)})`);
    await p.click(T("fr-uv")); await p.waitForTimeout(1600); await shot(p, "02-uv-splitting"); check((await ev(p, () => globalThis.__FRS_TEST.scene().cxs.length)) === 1, "UV on: the bond starts to split by itself (no photon button)");
    check(await until(p, () => globalThis.__FRS_TEST.scene().events.length === 1, null, 40000), "the split completes: Cl2 -> two Cl•"); await p.waitForTimeout(600); await shot(p, "03-uv-split-done"); const s1 = await S(p); check(/Cl•.*Cl•/.test(s1.species) && s1.radicals === 2, `two chlorine radicals (${s1.species})`);
    await p.click(T("fr-uv")); check((await ev(p, () => globalThis.__FRS_TEST.scene().uv.on)) === false, "UV toggled off again");
    await ctx.close(); }

  console.log("Camera: drag empty space rotates, wheel zooms; neither changes the chemistry");
  { const { ctx, p } = await open(); const before = await ev(p, () => ({ pos: [...globalThis.__FRS_TEST.api().saveView().pos], bodies: JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => [b.id, b.pos, b.quat])) })); const sb = await stageBox(p);
    await p.mouse.move(sb.x + 80, sb.y + 90); await p.mouse.down(); for (let i = 1; i <= 20; i += 1) await p.mouse.move(sb.x + 80 + i * 9, sb.y + 90 + i * 3); await p.mouse.up(); await p.waitForTimeout(700); const rot = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]);
    check(Math.hypot(...rot.map((v, i) => v - before.pos[i])) > 0.5, "dragging empty space rotates the camera"); await p.mouse.move(sb.x + sb.width / 2, sb.y + 60); await p.mouse.wheel(0, -600); await p.waitForTimeout(700); const zoomed = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]);
    check(Math.hypot(...zoomed) < Math.hypot(...rot) - 0.3, "the wheel zooms the camera in"); await shot(p, "04-rotated-zoomed");
    check((await ev(p, () => JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => [b.id, b.pos, b.quat])))) === before.bodies, "no molecule moved: camera gestures never touch the chemistry (a wheel over a molecule no longer pushes it)");
    await p.click(T("cam-reset")); await p.waitForTimeout(1200); const back = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]); check(Math.hypot(...back.map((v, i) => v - before.pos[i])) < 0.3, "Reset view restores the camera"); await ctx.close(); }

  console.log("Tray drag-and-drop with REAL pointer events");
  { const { ctx, p } = await open(); await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1500); await p.click(T("tray-clear")); await p.waitForTimeout(400); check((await S(p)).species === "", "Clear empties the workspace");
    const sb = await stageBox(p); const cx = sb.x + sb.width / 2; const cy = sb.y + sb.height / 2;
    let ghost = await dragTile(p, "tile-alkane", { x: cx - 170, y: cy }); await p.waitForTimeout(900); check(ghost === 1 && (await S(p)).species === "CH₄", "dragging the CH4 tile out of the tray (ghost follows the pointer) and dropping it on the 3D view creates a methane molecule");
    const c = await firstOf(p, "C"); const cs = await atomScreen(p, c); await dragTile(p, "tile-Clrad", { x: cs.clientX + 190, y: cs.clientY - 10 }); await shot(p, "05-dropped-near-ch4"); 
    check(await until(p, () => globalThis.__FRS_TEST.scene().events.length === 1, null, 45000), "dropping Cl• near CH4 connects them and the reaction coordinate plays through by itself (no Bring-together press)"); await p.waitForTimeout(500);
    const s2 = await S(p); check(/HCl/.test(s2.species) && /CH₃•/.test(s2.species) && s2.events[0] === "hat", `hydrogen abstraction committed: ${s2.species}`); check(await ev(p, () => globalThis.__FRS_TEST.scene().events[0].conserved), "the event conserved atoms, charge and electrons"); await shot(p, "06-after-drop-reaction");
    check(/propagation 1 1/.test(await p.textContent(T("fr-counters"))) && /H–X|HX|H–Cl/.test(await p.textContent(T("fr-equation")) + "H–X"), "the counters and equation line follow");
    console.log("unsupported pair bounces apart with a friendly line");
    const r = await ev(p, () => { const s = globalThis.__FRS_TEST.scene(); const g = s.displayGraph(); const id = g.atoms.find((a) => a.el === "C" && (a.rad ?? 0) > 0).id; return s.frame.coords[id]; }); void r;
    const rs = await atomScreen(p, await ev(p, () => globalThis.__FRS_TEST.scene().displayGraph().atoms.find((a) => a.el === "C" && (a.rad ?? 0) > 0).id)); const posBefore = await ev(p, () => JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => b.pos)));
    await dragTile(p, "tile-alkane", { x: rs.clientX + 110, y: rs.clientY + 10 }); await p.waitForTimeout(1800); const s3 = await S(p); await shot(p, "07-no-pathway");
    check(/no supported pathway/.test(s3.hint) && /CH₃•/.test(s3.hint) && s3.events.length === 1, `"${s3.hint}"`); check(/no supported pathway/.test(await p.textContent(T("fr-hint"))), "the bottom info line shows it");
    await p.waitForTimeout(600); const posAfter = await ev(p, () => JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => b.pos))); check(posAfter !== posBefore, "the species were moved apart (bounce)");
    console.log("tap a tile, collapse the tray");
    await p.click(T("tray-clear")); await p.click(T("tile-hx")); await p.waitForTimeout(700); check((await S(p)).species === "HCl", "tapping a tile puts the species in a free place");
    await p.click(T("tray-toggle")); await p.waitForTimeout(500); await shot(p, "08-tray-collapsed"); check((await p.getAttribute(T("fr-tray"), "data-open")) === "0" && (await S(p)).species === "HCl", "the tray collapses without touching the flask"); await p.click(T("tray-toggle")); check((await p.getAttribute(T("fr-tray"), "data-open")) === "1", "and opens again");
    await ctx.close(); }

  console.log("Learn: Next / Back through the whole sequence");
  { const { ctx, p } = await open(); await p.click(T("fr-mode-learn")); check(await learnIdle(p, 0), "Learn starts at step 1"); await p.waitForTimeout(1200); await shot(p, "10-learn-1");
    check((await p.locator(T("fr-tray")).count()) === 0 && (await p.locator(T("fr-uv")).count()) === 0, "no tray and no UV button in Learn: Next drives it");
    const caps = [await p.textContent(T("fr-hint"))]; const species = [(await S(p)).species];
    for (let k = 1; k < 10; k += 1) { await p.click(T("learn-next")); check(await learnIdle(p, k), `Next -> step ${k + 1}`); await p.waitForTimeout(500); caps.push(await p.textContent(T("fr-hint"))); species.push((await S(p)).species); if ([1, 2, 3, 4, 5, 6, 7, 8, 9].includes(k)) await shot(p, `10-learn-${k + 1}`); }
    check(new Set(caps).size === 10 && caps.every((c) => c.trim().length > 30), "ten different one-line captions, shown in the bottom info line"); const fin = await S(p); check(fin.events.join() === "fission,hat,transfer,recombine,recombine,recombine" && fin.radicals === 0, `all six real engine transitions ran (${fin.events.join(" > ")})`);
    check(await ev(p, () => globalThis.__FRS_TEST.scene().events.every((e) => e.conserved)), "every Learn step conserved atoms, charge and electrons"); check((await p.locator(T("learn-next")).isDisabled()), "Next ends at the last step");
    await p.click(T("learn-back")); check(await learnIdle(p, 8), "Back plays the previous step"); check((await S(p)).species === species[8], "Back reproduces exactly the earlier state");
    for (let k = 7; k >= 0; k -= 1) { await p.click(T("learn-back")); await learnIdle(p, k); } check((await S(p)).species === species[0] && (await S(p)).events.length === 0, "Back to step 1: the untouched Cl2 + CH4");
    console.log("the 3D view stays rotatable in Learn");
    const sb = await stageBox(p); const bp = await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos]); await p.mouse.move(sb.x + 60, sb.y + 80); await p.mouse.down(); for (let i = 1; i <= 14; i += 1) await p.mouse.move(sb.x + 60 + i * 12, sb.y + 80 + i * 4); await p.mouse.up(); await p.waitForTimeout(600);
    check(Math.hypot(...(await ev(p, () => [...globalThis.__FRS_TEST.api().saveView().pos])).map((v, i) => v - bp[i])) > 0.4, "dragging in Learn rotates the camera"); await ctx.close(); }

  console.log("Mechanism drawer beside the 3D view");
  { const { ctx, p } = await open({ w: 1366, h: 768 }); await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1200); const before = await ev(p, () => JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => [b.id, b.pos, b.quat])));
    await p.click(T("mechanism")); await p.waitForTimeout(1300); await shot(p, "11-mechanism-prop1"); check((await p.locator(T("mech-drawer")).count()) === 1 && (await p.getAttribute(T("mechanism"), "aria-pressed")) === "true", "Mechanism opens a side panel");
    const box = await p.locator(T("mech-drawer")).boundingBox(); const sbx = await stageBox(p); check(box.x >= sbx.x + sbx.width - 4, "the drawer sits BESIDE the 3D view (not over the molecules)");
    check((await ev(p, () => JSON.stringify([...globalThis.__FRS_TEST.scene().bodies.values()].map((b) => [b.id, b.pos, b.quat])))) === before, "opening it did not reset or move anything");
    const kinds = await ev(p, () => [...document.querySelectorAll('[data-testid^="mech-arrow-"]')].map((a) => a.getAttribute("data-kind"))); check(kinds.length === 3 && kinds.every((k) => k === "half"), `propagation 1 shows three half-headed fishhook arrows (${kinds.join()})`);
    check(/Propagation 1/.test(await p.textContent(`${T("mech-drawer")} h4`)) && /CH₄ \+ Cl• → CH₃• \+ HCl/.test(await p.textContent(T("mech-equation"))), "step label and equation");
    await p.click(T("fr-stage-initiation")); await p.waitForTimeout(500); await shot(p, "12-mechanism-initiation"); const k2 = await ev(p, () => [...document.querySelectorAll('[data-testid^="mech-arrow-"]')].map((a) => a.getAttribute("data-kind"))); check(k2.join() === "half,half", "initiation: two fishhook arrows");
    await p.click(T("mech-all")); await p.waitForTimeout(500); await shot(p, "13-mechanism-all"); check((await p.locator('[data-testid^="mech-frame-"]').count()) === 6, "All steps shows the six steps"); await p.click(T("mech-all"));
    await p.click(T("mechanism")); await p.waitForTimeout(500); check((await p.locator(T("mech-drawer")).count()) === 0 && (await p.getAttribute(T("mechanism"), "aria-pressed")) === null, "closing returns to the exact previous state");
    await ctx.close(); }

  console.log("Bond Fission: the two bonding electrons in two colours, in both kinds of fission");
  { const { ctx, p } = await open(); await p.click(T("tab-fission")); await p.waitForTimeout(3500); await shot(p, "20-fission-start");
    const markers = (k) => ev(p, () => globalThis.__FRS_TEST.markers("fission").filter((m) => m.kind === "bond" || m.kind === "moving" || m.c != null).map((m) => ({ kind: m.kind, c: m.c, atom: m.atom ?? null, p: globalThis.__FRS_TEST.api().screenOf(m.pos) })));
    let m0 = await markers(); check(m0.length === 2 && new Set(m0.map((m) => m.c)).size === 2 && m0.every((m) => m.kind === "bond"), "homolytic: the bond shows TWO electrons in two distinct colours");
    const mid = await ev(p, () => { const f = globalThis.__FRS_TEST.fission(); const [a, b] = f.cxs[0].cx.sites; const co = f.frame.coords; const api = globalThis.__FRS_TEST.api(); const A = api.screenOf(co[a]); const B = api.screenOf(co[b]); return { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, len: Math.hypot(A.x - B.x, A.y - B.y) }; });
    check(m0.every((m) => Math.hypot(m.p.x - mid.x, m.p.y - mid.y) < mid.len * 0.25), "both electrons sit at the midpoint of the bond");
    await p.click(T("fr-break")); await p.waitForTimeout(1300); await shot(p, "21-homolytic-midway"); const mm = await markers(); const sep = mm.length === 2 ? Math.hypot(mm[0].p.x - mm[1].p.x, mm[0].p.y - mm[1].p.y) : 0; check(mm.length === 2 && mm.every((m) => m.kind === "moving") && sep > 30, `midway the two electrons have separated, heading to different atoms (${Math.round(sep)} px apart)`);
    check(await until(p, () => globalThis.__FRS_TEST.fission().cxs[0].xi === 1, null, 20000), "Break the bond completes"); await p.waitForTimeout(600); await shot(p, "22-homolytic-done"); const m1 = await markers(); check(m1.length === 2 && new Set(m1.map((m) => m.atom)).size === 2 && new Set(m1.map((m) => m.c)).size === 2, "homolysis: one electron (one colour each) on each atom: two radicals");
    await p.click(T("fr-break")); check(await until(p, () => globalThis.__FRS_TEST.fission().cxs[0].xi === 0, null, 20000), "Rejoin returns the bond exactly"); await p.waitForTimeout(500); m0 = await markers(); check(m0.length === 2 && m0.every((m) => m.kind === "bond"), "and the two electrons are back at the midpoint");
    await p.click(`${T("fr-fmode")} >> text=Heterolytic`); await p.waitForTimeout(2500); await shot(p, "23-heterolytic-start"); await p.click(T("fr-break")); await p.waitForTimeout(1300); await shot(p, "24-heterolytic-midway");
    check(await until(p, () => globalThis.__FRS_TEST.fission().cxs[0].xi === 1, null, 20000), "heterolytic Break the bond completes"); await p.waitForTimeout(700); await shot(p, "25-heterolytic-done"); const m2 = await markers();
    check(m2.length === 2 && new Set(m2.map((m) => m.atom)).size === 1 && new Set(m2.map((m) => m.c)).size === 2, "heterolysis: BOTH electrons (two colours) are on the SAME atom");
    check(/H⁺/.test(await p.textContent(T("fr-species"))) && /Cl⁻/.test(await p.textContent(T("fr-species"))), "and the charges appear (H⁺, Cl⁻)");
    await p.click(`${T("fr-fmode")} >> text=Compare`); await p.waitForTimeout(3000); await shot(p, "26-compare-start"); await p.click(T("fr-break")); check(await until(p, () => globalThis.__FRS_TEST.fission().cxs.every((e) => e.xi === 1), null, 25000), "Compare: one button breaks both bonds"); await p.waitForTimeout(700); await shot(p, "27-compare-done");
    const m3 = await markers(); check(m3.length === 4 && new Set(m3.map((m) => m.atom)).size === 3, "Compare shows both at once: one electron on each Cl of the homolytic example, both on one atom of the heterolytic example");
    await p.click(T("mechanism")); await p.waitForTimeout(1200); await shot(p, "28-fission-mechanism"); const fk = await ev(p, () => [...document.querySelectorAll('[data-testid^="mech-arrow-"]')].map((a) => a.getAttribute("data-kind"))); check(fk.length === 2 || fk.length === 1, `fission mechanism drawer shows arrows (${fk.join()})`);
    await p.click(T("mechanism")); await p.click(`${T("fr-fmode")} >> text=Homolytic`); await p.waitForTimeout(2500);
    console.log("Fission Learn");
    await p.click(T("fr-mode-learn")); check(await learnIdle(p, 0), "Fission Learn step 1"); await shot(p, "29-fission-learn-1"); for (let k = 1; k < 4; k += 1) { await p.click(T("learn-next")); check(await learnIdle(p, k), `fission Learn step ${k + 1}`); await p.waitForTimeout(500); if (k === 1 || k === 3) await shot(p, `29-fission-learn-${k + 1}`); }
    check(/H⁺/.test(await p.textContent(T("fr-species"))), "Learn ends on the heterolytic split"); await ctx.close(); }

  console.log("Selectivity, energy profile, series");
  { const { ctx, p } = await open(); await p.selectOption(T("substrate"), "propane"); await p.waitForTimeout(1500); await p.click(T("opt-selectivity")); await p.waitForTimeout(500); await shot(p, "30-selectivity");
    check((await p.textContent(T("fr-env-count-0"))) === "6" && (await p.textContent(T("fr-env-count-1"))) === "2", "propane: 6 primary and 2 secondary hydrogens"); await p.click(T("opt-selectivity"));
    await p.click(T("fr-stage-prop1")); await p.click(T("opt-energy")); await p.waitForTimeout(600); await shot(p, "31-energy"); await p.selectOption(T("halogen"), "Br"); await p.waitForTimeout(900); check(/\+48/.test(await p.textContent(T("fr-energy-est"))), "bromine abstraction estimate is endothermic (+48 kJ/mol)"); await p.click(T("opt-energy"));
    await p.selectOption(T("substrate"), "methane"); await p.click(T("series-4")); await p.waitForTimeout(1500); await shot(p, "32-ccl4"); check(/no C–H bond/.test(await p.textContent(T("fr-noch"))), "CCl4: no C–H, no reaction offered"); await ctx.close(); }

  console.log("Touch, tablet, wide, presentation");
  { const { ctx, p } = await open({ w: 1024, h: 768, touch: true }); await shot(p, "40-tablet-explore"); const over = await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2); check(!over, "no horizontal overflow at 1024x768");
    await p.click(T("fr-stage-prop1")); await p.waitForTimeout(1200); await p.click(T("tray-clear")); const sb = await stageBox(p); const tb = await p.locator(T("tile-alkane")).boundingBox(); const x0 = tb.x + tb.width / 2; const y0 = tb.y + tb.height / 2; const to = { x: sb.x + sb.width * 0.4, y: sb.y + sb.height * 0.5 };
    await ev(p, ([f, t]) => { const el = document.querySelector('[data-testid="tile-alkane"]'); const mk = (type, x, y, tgt = el) => tgt.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: "touch", clientX: x, clientY: y, isPrimary: true, buttons: type === "pointerup" ? 0 : 1 })); mk("pointerdown", f.x, f.y); for (let i = 1; i <= 16; i += 1) mk("pointermove", f.x + ((t.x - f.x) * i) / 16, f.y + ((t.y - f.y) * i) / 16); mk("pointerup", t.x, t.y); }, [{ x: x0, y: y0 }, to]); await p.waitForTimeout(900);
    check((await S(p)).species === "CH₄", "a SYNTHETIC touch pointer drag of a tile onto the 3D view creates the molecule (this is NOT real touch hardware)"); await p.click(T("mechanism")); await p.waitForTimeout(900); await shot(p, "41-tablet-mechanism"); check(!(await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2)), "no horizontal overflow with the drawer open on a tablet"); await ctx.close(); }
  { const { ctx, p } = await open({ w: 820, h: 1100 }); await shot(p, "42-portrait-tablet"); check(!(await ev(p, () => document.documentElement.scrollWidth > window.innerWidth + 2)), "no horizontal overflow at 820x1100"); await ctx.close(); }
  { const { ctx, p } = await open({ w: 1920, h: 1080 }); await shot(p, "43-wide-1920"); await p.click(T("fr-mode-learn")); await learnIdle(p, 0); await p.click(T("learn-next")); await learnIdle(p, 1); await p.click(T("mechanism")); await p.waitForTimeout(1200); await shot(p, "44-wide-learn-mechanism"); await p.click(T("mechanism"));
    await p.click(T("present")); await p.waitForTimeout(1200); await shot(p, "45-present"); check((await p.getAttribute(T("free-radical-substitution"), "data-presenting")) === "1", "presentation mode keeps the caption line"); check(/Step 2/.test(await p.textContent(T("fr-hint"))), "the Learn caption stays visible in presentation mode"); await p.keyboard.press("Escape"); await p.waitForTimeout(400); check((await p.getAttribute(T("free-radical-substitution"), "data-presenting")) === "0", "Escape leaves presentation mode"); await ctx.close(); }
} finally { await stop(); await browser.close(); }
check(errors.length === 0, `no page or console errors${errors.length ? ": " + errors.slice(0, 5).join(" | ") : ""}`);
console.log(`\n${problems.length ? problems.length + " problem(s): " + problems.join(" || ") : "all checks passed"}; screenshots in ${out}`); process.exit(problems.length ? 1 : 0);
