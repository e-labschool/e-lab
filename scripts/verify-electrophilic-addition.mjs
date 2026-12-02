#!/usr/bin/env node
// Headless-Chromium verification of Electrophilic Addition (temp production build + vite preview; dist/ is not touched).
// Usage: node scripts/verify-electrophilic-addition.mjs [outDir]      (screenshots land in outDir, default /tmp/ea-verify;  PREVIEW_DIST=<dir> reuses a build)
// It drives the REAL 3D scene with REAL mouse input: Explore starts BLANK, tiles are dragged out of the tray onto the canvas, the reagent is dragged by an atom to a carbon of the alkene (the carbon decides
// the route), engages, is carried along the approach, released and committed; the select / turn / delete tools, the camera, every Learn button (only its own species), the Mechanism drawer and the
// Options toggles are exercised, and every visible control is measured against the 44 px smartboard target.
// Honest limits: software WebGL (SwiftShader, ~1 fps); NO real GPU, real touch / pen hardware, Safari, Firefox or screen reader.  Screenshots must be LOOKED at.
import fs from "node:fs";
import path from "node:path";
import { startPreview } from "./harness/preview.mjs";
import { launch } from "./harness/browser.mjs";

const out = process.argv[2] || "/tmp/ea-verify"; fs.mkdirSync(out, { recursive: true });
const problems = []; const errors = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); };
const T = (id) => `[data-testid="${id}"]`;
const { base, stop } = await startPreview(); const browser = await launch();
async function open({ w = 1366, h = 768 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/Supabase|Failed to load resource|net::|WebGL|GPU stall|ERR_TUNNEL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`${base}/simulation/electrophilic-addition`); await p.waitForSelector(T("electrophilic-addition"), { timeout: 40000 }); await p.waitForTimeout(3000); return { ctx, p };
}
const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 });
const ev = (p, f, a) => p.evaluate(f, a);
const until = async (p, fn, a, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(p, fn, a)) return true; await p.waitForTimeout(250); } return false; };
const S = (p) => ev(p, () => { const s = globalThis.__EA_TEST.scene(); return { species: s.species().map((x) => x.display).sort().join(" | "), names: s.species().map((x) => x.name), events: s.events.map((e) => e.kind), cx: s.cxs.length, xi: s.cxs[0]?.xi ?? null, bodies: s.bodies.size, hint: s.hint?.text ?? null, playing: !!s.playing }; });
const snapJson = (p) => ev(p, () => { const s = globalThis.__EA_TEST.scene(); return JSON.stringify({ c: s.frame.coords, e: s.events.length, x: s.cxs.map((c) => c.xi) }); });
const scr = (p, w) => ev(p, (w) => globalThis.__EA_TEST.api().screenOf(w), w);
const world = (p, id) => ev(p, (i) => globalThis.__EA_TEST.scene().frame.coords[i], id);
const dragPath = async (p, from, to, steps = 22, hold = null) => { await p.mouse.move(from.clientX, from.clientY); await p.mouse.down(); for (let i = 1; i <= steps; i += 1) { await p.mouse.move(from.clientX + ((to.clientX - from.clientX) * i) / steps, from.clientY + ((to.clientY - from.clientY) * i) / steps); if (hold && hold.at === i) await hold.fn(); } await p.mouse.up(); };
async function dragTile(p, tileId, to, steps = 22) { await p.locator(T(tileId)).scrollIntoViewIfNeeded(); const box = await p.locator(T(tileId)).boundingBox(); const x0 = box.x + box.width / 2; const y0 = box.y + box.height / 2; await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= steps; i += 1) await p.mouse.move(x0 + ((to.x - x0) * i) / steps, y0 + ((to.y - y0) * i) / steps); const ghost = await p.locator(T("tray-ghost")).count(); await p.mouse.up(); return ghost; }
const stageBox = (p) => p.locator(`${T("ea-stage")} canvas`).first().boundingBox();
const atomsOf = (p, display) => ev(p, (d) => { const s = globalThis.__EA_TEST.scene(); const g = s.displayGraph(); const sp = s.species().find((x) => x.display === d); return sp ? sp.ids.map((id) => ({ id, el: g.atoms.find((a) => a.id === id).el, nH: g.bonds.filter((b) => (b.a === id || b.b === id)).filter((b) => g.atoms.find((a) => a.id === (b.a === id ? b.b : b.a)).el === "H").length })) : null; }, display);
const small = (p) => ev(p, () => [...document.querySelectorAll(".ea-root button, .ea-root select, .ea-root input, .ea-root [role=button], .ea-root [role=tab], .ea-root [role=radio]")].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && (r.height < 43.5 || r.width < 43.5) && !e.closest(".s3d-keyhint"); }).map((e) => `${(e.getAttribute("data-testid") || e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 28)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));

/** Real drag of `grab` (an atom of a free molecule) so that it lands at world point `target` (same depth). */
async function dragAtomTo(p, grab, target, steps = 24) { const w = await world(p, grab); const a = await scr(p, w); const b = await scr(p, [target[0], target[1], w[2]]); await dragPath(p, a, b, steps); }

try {
  console.log("Explore: BLANK canvas");
  { const { ctx, p } = await open(); await shot(p, "01-explore-blank");
    const b = await ev(p, () => { const s = globalThis.__EA_TEST.scene(); return { blank: s.isBlank(), atoms: s.graph.atoms.length, tiles: [...document.querySelectorAll("[data-testid^='tile-']")].length, used: document.querySelectorAll(".le-tile.is-on").length, labels: document.querySelectorAll(".ea-atomlbl, .ea-delta, .ea-ts").length, mech: document.querySelector('[data-testid="mechanism"]').disabled, resets: document.querySelectorAll('[data-testid="cam-reset"]').length }; });
    check(b.blank && b.atoms === 0 && b.used === 0 && b.labels === 0 && b.mech && b.resets === 1, `Explore starts completely blank: nothing on the canvas, no stray labels, nothing ticked, Mechanism disabled, one Reset view (${JSON.stringify(b)})`);
    check(await ev(p, () => !!document.querySelector(".ea-stage canvas")), "a WebGL canvas is rendered (software GL)");
    const sm = await small(p); check(sm.length === 0, `every visible control is at least 44 px (small: ${sm.join("; ") || "none"})`);
    const txt = await ev(p, () => document.body.innerText); check(!/\b(IB|SL|HL|AS Level|A Level)\b/.test(txt) && !/Depth|Spin|Draw Arrows/.test(txt), "no curriculum labels, no Depth / Spin / Draw Arrows anywhere");
    await ctx.close(); }

  console.log("Explore: tiles dragged out of the tray, real drags to a carbon, the carbon decides the route");
  { const { ctx, p } = await open(); const sb = await stageBox(p);
    const g1 = await dragTile(p, "tile-alk-propene", { x: sb.x + sb.width * 0.45, y: sb.y + sb.height * 0.6 }); await p.waitForTimeout(1500); let s = await S(p); check(g1 === 1 && s.bodies === 1 && s.species === "CH₃CH=CH₂", `a tile follows the finger (ghost) and a drop puts propene on the canvas (${s.species})`);
    const pos1 = await ev(p, () => [...globalThis.__EA_TEST.scene().bodies.values()][0].pos); const sc1 = await scr(p, pos1); check(Math.hypot(sc1.clientX - (sb.x + sb.width * 0.45), sc1.clientY - (sb.y + sb.height * 0.6)) < 120, `it landed under the pointer (${Math.round(sc1.clientX)},${Math.round(sc1.clientY)})`);
    await dragTile(p, "tile-re-HBr", { x: sb.x + sb.width * 0.2, y: sb.y + sb.height * 0.3 }); await p.waitForTimeout(1500); s = await S(p); check(s.bodies === 2 && s.species === "CH₃CH=CH₂ | HBr", `HBr dropped too (${s.species}) and nothing reacted yet (cx ${s.cx})`);
    await shot(p, "02-two-tiles-dropped");
    const alk = await atomsOf(p, "CH₃CH=CH₂"); const hbr = await atomsOf(p, "HBr"); const CH2 = alk.find((a) => a.el === "C" && a.nH === 2).id; const Hid = hbr.find((a) => a.el === "H").id;
    // wrong way round first: bring the BROMINE end to the carbon: no reaction, a hint on the info line
    const Brid = hbr.find((a) => a.el === "Br").id; const cw = await world(p, CH2); await dragAtomTo(p, Brid, [cw[0] + 1.9, cw[1] + 1.9]); await p.waitForTimeout(600); s = await S(p);
    check(s.cx === 0 && !!s.hint && /Hydrogen first/.test(s.hint), `Br end to the carbon does not react; the info line says why (${s.hint})`); check((await ev(p, () => document.querySelector('[data-testid="ea-info"]').textContent)).includes("Hydrogen first"), "the hint is in the bottom info line");
    // now the hydrogen end: carried to the upper right of the CH2 carbon (H leading, from above the plane)
    const cw2 = await world(p, CH2); let engaged = false; for (const [dx, dy] of [[1.9, 1.9], [2.1, 1.5], [1.6, 2.1], [2.2, 2.0]]) { const hw = await world(p, Hid); void hw; await dragAtomTo(p, Hid, [cw2[0] + dx, cw2[1] + dy]); await p.waitForTimeout(500); s = await S(p); if (s.cx === 1) { engaged = true; break; } }
    check(engaged, `dragging the hydrogen to the CH₂ carbon engages the protonation (xi ${s.xi?.toFixed?.(2)}; hint ${s.hint})`); await shot(p, "03-engaged");
    // carry it forward with the real mouse along the approach axis; hold at the middle for a TS screenshot
    const ax = await ev(p, () => { const sc = globalThis.__EA_TEST.scene(); const e = sc.cxs[0]; const a = sc.axisOf(e); return { probe: e.plan.probe, u: a.u, L: a.L }; }); const hw = await world(p, ax.probe); const a0 = await scr(p, hw); const a1 = await scr(p, hw.map((v, i) => v + ax.u[i] * ax.L * 1.06));
    await p.mouse.move(a0.clientX, a0.clientY); await p.mouse.down(); const N = 20; let mid = null; const trace = []; for (let i = 1; i <= N; i += 1) { await p.mouse.move(a0.clientX + ((a1.clientX - a0.clientX) * i) / N, a0.clientY + ((a1.clientY - a0.clientY) * i) / N); trace.push(((await S(p)).xi ?? -1).toFixed(2)); if (i === N) console.log('xi trace', trace.join(' '), JSON.stringify([a0, a1])); if (i === 10) { await p.waitForTimeout(1200); mid = await S(p); await ev(p, () => globalThis.__EA_TEST.setView({ arrows: true })); await p.waitForTimeout(1500); await shot(p, "04-mid-step-TS-arrows"); await ev(p, () => globalThis.__EA_TEST.setView({ arrows: false })); } }
    const beforeUp = await S(p); await p.mouse.up(); await p.waitForTimeout(1200); s = await S(p);
    check(mid && mid.xi > 0.2 && mid.xi < 0.8, `mid-drag the reaction coordinate is in the middle (xi ${mid?.xi?.toFixed(2)}) and the screenshot shows the transition state`); check(beforeUp.xi >= 0.95 && s.events.join() === "protonation" && s.cx === 0, `released at the end: the step is committed (${s.events.join()}; ${s.species})`);
    check(s.names.some((n) => /propan-2-yl cation/.test(n ?? "")), `the CH₂ carbon was protonated: a SECONDARY carbocation (${s.names.join(" | ")})`); await shot(p, "05-cation-bromide");
    // capture: bring the bromide ion above the cation carbon from above the plane
    const cat = await atomsOf(p, "CH₃CH⁺CH₃"); const Cp = cat.find((a) => a.el === "C" && a.nH === 1).id; const bromide = await atomsOf(p, "Br⁻"); const Brm = bromide[0].id;
    const planeN = await ev(p, (id) => { const sc = globalThis.__EA_TEST.scene(); const g = sc.displayGraph(); const co = sc.frame.coords; const nb = g.bonds.filter((b) => b.a === id || b.b === id).map((b) => (b.a === id ? b.b : b.a)); const u = [0, 1, 2].map((k) => co[nb[1]][k] - co[nb[0]][k]); const v = [0, 1, 2].map((k) => co[nb[2]][k] - co[nb[0]][k]); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); return n.map((x) => x / l); }, Cp);
    const cp = await world(p, Cp); const up = Math.sign(planeN[1]) || 1; let cap = false; for (const dist of [2.9, 3.1, 2.7]) { await dragAtomTo(p, Brm, [cp[0] + planeN[0] * up * dist, cp[1] + planeN[1] * up * dist]); await p.waitForTimeout(500); s = await S(p); if (s.cx === 1) { cap = true; break; } }
    check(cap, `the bromide dragged onto the empty p orbital (above the plane of the carbocation) engages the capture (${s.hint})`); await shot(p, "06-capture-engaged");
    if (cap) { await ev(p, () => globalThis.__EA_TEST.scene().setXi(0, 1)); await p.mouse.move(5, 5); await ev(p, () => globalThis.__EA_TEST.scene().endDrag()); await p.waitForTimeout(800); s = await S(p); check(s.events.join() === "protonation,capture" && s.species === "CH₃CHBrCH₃", `capture committed: ${s.species}`); }
    await ev(p, () => globalThis.__EA_TEST.setDrawer(true)); await p.waitForTimeout(1500); await shot(p, "07-explore-mechanism-drawer"); const dr = await ev(p, () => ({ count: document.querySelector('[data-testid="mech-count"]')?.textContent, frames: document.querySelectorAll('[data-testid^="mech-frame-"]').length })); check(/Step 2 of 2/.test(dr.count ?? ""), `Explore: the drawer lists the steps of the session (${dr.count})`);
    const j0 = await snapJson(p); await p.click(T("mech-prev")); await p.waitForTimeout(500); const j1 = await snapJson(p); check(j0 === j1, "viewing another mechanism step does not change the 3D state"); await p.click(T("mech-close")); await ctx.close(); }

  console.log("Explore: the OTHER route (hydrogen dragged to the CH carbon) is explorable and gives a primary carbocation");
  { const { ctx, p } = await open(); const sb = await stageBox(p);
    await p.click(T("tile-alk-propene")); await p.waitForTimeout(800); await p.click(T("tile-re-HBr")); await p.waitForTimeout(1200); let s = await S(p); check(s.bodies === 2, `tapping tiles (the alternative to dragging) adds both molecules (${s.species})`);
    const alk = await atomsOf(p, "CH₃CH=CH₂"); const hbr = await atomsOf(p, "HBr"); const CH = alk.find((a) => a.el === "C" && a.nH === 1).id; const Hid = hbr.find((a) => a.el === "H").id; const cw = await world(p, CH); let eng = false;
    for (const [dx, dy] of [[1.9, 1.9], [2.1, 1.5], [1.6, 2.1]]) { await dragAtomTo(p, Hid, [cw[0] + dx, cw[1] + dy]); await p.waitForTimeout(500); s = await S(p); if (s.cx === 1) { eng = true; break; } }
    check(eng, "the hydrogen dragged to the CH carbon also engages (both routes explorable)"); if (eng) { await ev(p, () => { const sc = globalThis.__EA_TEST.scene(); sc.setXi(0, 1); sc.endDrag(); }); await p.waitForTimeout(600); s = await S(p); check(s.names.some((n) => /^propyl cation/.test(n ?? "")) || s.names.some((n) => /propyl cation/.test(n ?? "") && !/propan-2-yl/.test(n ?? "")), `a PRIMARY carbocation (${s.names.join(" | ")}): the dragged-to carbon decided the route`); await shot(p, "08-other-route-primary"); }
    await ctx.close(); }

  console.log("Per-molecule tools: select, turn, delete never advance a reaction");
  { const { ctx, p } = await open(); await p.click(T("tile-alk-ethene")); await p.waitForTimeout(700); await p.click(T("tile-re-HBr")); await p.waitForTimeout(1500);
    const ids = await ev(p, () => { const s = globalThis.__EA_TEST.scene(); return [...s.bodies.values()].map((b) => ({ id: b.id, atom: b.atoms.find((a) => s.displayGraph().atoms.find((x) => x.id === a).el !== "H") ?? b.atoms[0], quat: b.quat })); });
    const p0 = await scr(p, await world(p, ids[0].atom)); await p.mouse.click(p0.clientX, p0.clientY); await p.waitForTimeout(1200); const tools = await ev(p, () => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }; return { bar: !!document.querySelector('[data-testid="mol-tools"]'), rot: r('[data-testid="mol-rotate"]'), del: r('[data-testid="mol-delete"]') }; });
    check(tools.bar && tools.rot && tools.rot[0] >= 44 && tools.rot[1] >= 44 && tools.del && tools.del[0] >= 44 && tools.del[1] >= 44, `selecting a molecule shows the turn handle and the dustbin, both >= 44 px (${JSON.stringify(tools)})`); await shot(p, "09-selected-tools");
    const q0 = await ev(p, () => [...globalThis.__EA_TEST.scene().bodies.values()].map((b) => b.quat)); const rb = await p.locator(T("mol-rotate")).boundingBox(); await dragPath(p, { clientX: rb.x + rb.width / 2, clientY: rb.y + rb.height / 2 }, { clientX: rb.x + rb.width / 2 + 90, clientY: rb.y + rb.height / 2 + 40 }, 10); await p.waitForTimeout(600);
    const q1 = await ev(p, () => [...globalThis.__EA_TEST.scene().bodies.values()].map((b) => b.quat)); const s = await S(p); check(JSON.stringify(q0[0]) !== JSON.stringify(q1[0]) && JSON.stringify(q0[1]) === JSON.stringify(q1[1]) && s.cx === 0 && s.events.length === 0, "the turn handle turns ONLY the selected molecule; no reaction starts");
    await p.click(T("mol-delete")); await p.waitForTimeout(700); const s2 = await S(p); check(s2.bodies === 1 && s2.cx === 0 && s2.events.length === 0, `the dustbin removes only that molecule (${s2.species})`); await ctx.close(); }

  console.log("Camera: drag empty space rotates, wheel zooms, Reset view restores; none changes the chemistry");
  { const { ctx, p } = await open(); await p.click(T("tile-alk-propene")); await p.waitForTimeout(1500); const sb = await stageBox(p); const j0 = await snapJson(p); const v0 = await ev(p, () => globalThis.__EA_TEST.api().saveView().pos);
    await dragPath(p, { clientX: sb.x + 60, clientY: sb.y + sb.height - 60 }, { clientX: sb.x + 260, clientY: sb.y + sb.height - 120 }, 14); await p.waitForTimeout(600); const v1 = await ev(p, () => globalThis.__EA_TEST.api().saveView().pos);
    await p.mouse.move(sb.x + sb.width / 2, sb.y + 80); await p.mouse.wheel(0, -400); await p.waitForTimeout(800); const v2 = await ev(p, () => globalThis.__EA_TEST.api().saveView().pos); const d = (v) => Math.hypot(v[0], v[1] - 0.8, v[2]);
    check(Math.hypot(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]) > 0.5, "dragging empty space turns the camera"); check(d(v2) < d(v1) - 0.2, "the wheel zooms the camera"); check((await snapJson(p)) === j0, "camera moves leave every molecule exactly where it was"); await shot(p, "10-camera-rotated-zoomed");
    await p.click(T("cam-reset")); await p.waitForTimeout(1500); const v3 = await ev(p, () => globalThis.__EA_TEST.api().saveView().pos); check(Math.hypot(v3[0] - v0[0], v3[1] - v0[1], v3[2] - v0[2]) < 1.0, "Reset view returns the camera"); await ctx.close(); }

  console.log("Learn: every button shows only its own reaction; real clicks");
  { const { ctx, p } = await open(); await p.click(T("le-mode-learn")); await p.waitForTimeout(800); await shot(p, "11-learn-nothing-chosen");
    const blank = await ev(p, () => globalThis.__EA_TEST.scene().isBlank()); check(blank, "Learn with no button pressed: nothing on the canvas");
    const plan = [["pi", null], ["add", "hx"], ["add", "x2"], ["add", "hyd"], ["mark", null]]; const seen = [];
    for (const [tab, ctxId] of plan) { await p.click(T(`tab-${tab}`)); if (ctxId) await p.click(T(`ctx-${ctxId}`)); await p.waitForTimeout(500); const ids = await ev(p, () => [...document.querySelectorAll("[data-testid^='learn-item-']")].map((b) => b.getAttribute("data-testid").replace("learn-item-", "")));
      for (const id of ids) { await ev(p, () => { globalThis.__EA_TEST.scenes.learn.tween.fast = true; }); await p.click(T(`learn-item-${id}`)); const done = await until(p, () => !globalThis.__EA_TEST.scene().playing && globalThis.__EA_TEST.scene().lessonId, null, 40000); await p.waitForTimeout(400);
        const r = await ev(p, (id) => { const t = globalThis.__EA_TEST; const l = t.lessons.find((x) => x.id === id); const s = t.scenes.learn; return { id, steps: l.steps.length, events: s.events.length, lessonId: s.lessonId, bodies: s.bodies.size, atoms: s.graph.atoms.length, expectAtoms: l.species.length, species: s.species().map((x) => x.display).join(" | "), conserved: s.events.every((e) => e.conserved), next: document.querySelectorAll("[data-next='1']").length }; }, id); seen.push(r);
        check(done && r.events === r.steps && r.conserved, `${id}: played ${r.events}/${r.steps} steps, conserved; ends with ${r.species}`); }
      await shot(p, `12-learn-${tab}${ctxId ? "-" + ctxId : ""}-last`); }
    check(seen.length >= 20, `${seen.length} Learn buttons exercised`);
    // one reaction in REAL time: only its two species at the start, the mid-state with arrows, then the end
    await ev(p, () => { globalThis.__EA_TEST.scenes.learn.tween.fast = false; globalThis.__EA_TEST.setView({ arrows: true }); }); await p.click(T("tab-add")); await p.click(T("ctx-x2")); await p.waitForTimeout(500); await p.click(T("learn-item-x2-cyclohexene")); await p.waitForTimeout(300);
    const st = await S(p); check(st.species === "Br₂ | C₆H₁₀" && st.bodies === 2, `at the start ONLY cyclohexene and Br₂ are on the canvas (${st.species})`); await until(p, () => !globalThis.__EA_TEST.scene().playing, null, 90000); await p.waitForTimeout(800); await shot(p, "13-cyclohexene-trans-product");
    const fin = await S(p); check(/trans-1,2-dibromocyclohexane/.test(fin.names.join()), `cyclohexene + Br₂ real-time run ends with ${fin.names.join(" | ")}`);
    await ev(p, () => globalThis.__EA_TEST.setView({ arrows: false })); await p.click(T("mechanism")); await p.waitForTimeout(1500); await shot(p, "14-cyclohexene-mechanism-drawer"); const dj0 = await snapJson(p); await p.click(T("mech-prev")); await p.waitForTimeout(1200); await shot(p, "15-drawer-step1-halonium-ring");
    check((await snapJson(p)) === dj0 && /Step 1 of 2/.test(await p.locator(T("mech-count")).innerText()), "paging to step 1 shows the bromonium step and leaves the 3D (final product) untouched"); await p.click(T("mech-close"));
    await ctx.close(); }

  console.log("Options: toggles restore state; panels; stereochemistry; Markovnikov cards");
  { const { ctx, p } = await open(); await p.click(T("le-mode-learn")); await p.click(T("tab-add")); await p.click(T("ctx-x2")); await p.waitForTimeout(400); await ev(p, () => { globalThis.__EA_TEST.scenes.learn.tween.fast = true; }); await p.click(T("learn-item-x2-cis-a")); await until(p, () => !globalThis.__EA_TEST.scene().playing, null, 40000); await p.waitForTimeout(500);
    const j0 = await snapJson(p); await p.click(T("options")); for (const id of ["opt-orbitals", "opt-pi", "opt-arrows", "opt-energy", "opt-stereo", "opt-fine"]) await p.click(T(id)); await p.waitForTimeout(1500); await shot(p, "16-options-many-on");
    check(/\(2[RS],3[RS]\)/.test(await p.locator(T("stereo-card")).innerText()), "stereo card: cis-but-2-ene gives a (2R,3R)/(2S,3S) enantiomer, labels computed from the 3D model");
    for (const id of ["opt-orbitals", "opt-pi", "opt-arrows", "opt-energy", "opt-stereo", "opt-fine"]) await p.click(T(id)); await p.click(T("options")); await p.waitForTimeout(500); check((await snapJson(p)) === j0, "all toggles off again: the scene is exactly as before"); 
    await p.click(T("tab-mark")); await p.waitForTimeout(500); await p.click(T("options")); await p.click(T("opt-compare")); await p.click(T("opt-discover")); await p.click(T("discover-reveal")); await p.waitForTimeout(1200); await shot(p, "17-markovnikov-cards"); await p.click(T("options"));
    check(/MORE hydrogen/.test(await p.locator(T("discover-card")).innerText()) && /1-bromopropane/.test(await p.locator(T("compare-card")).innerText()), "Compare the two routes and Discover the rule cards");
    await ctx.close(); }

  console.log("Pi bond tab, hydration and a smaller screen");
  { const { ctx, p } = await open(); await p.click(T("le-mode-learn")); await p.click(T("tab-pi")); await p.waitForTimeout(500); await ev(p, () => { globalThis.__EA_TEST.scenes.learn.tween.fast = true; }); for (const id of ["pi-sigma", "pi-porb", "pi-bond"]) { await p.click(T(`learn-item-${id}`)); await p.waitForTimeout(1800); await shot(p, `18-${id}`); }
    await p.click(T("tab-add")); await p.click(T("ctx-hyd")); await p.waitForTimeout(500); await p.click(T("learn-item-hyd-propene")); await until(p, () => !globalThis.__EA_TEST.scene().playing, null, 40000); await p.waitForTimeout(500); await ev(p, () => globalThis.__EA_TEST.setDrawer(true)); await p.waitForTimeout(1500); await shot(p, "19-hydration-final-with-drawer");
    const names = (await S(p)).names; check(names.some((n) => /propan-2-ol/.test(n ?? "")) && names.some((n) => /oxonium/.test(n ?? "")), `hydration ends with propan-2-ol and the regenerated catalyst (${names.join(" | ")})`);
    await ctx.close(); }
  for (const [w, h] of [[1024, 768], [820, 1100]]) { const { ctx, p } = await open({ w, h }); await p.click(T("tile-alk-ethene")); await p.waitForTimeout(1200); await shot(p, `20-${w}x${h}`); const sm = await small(p); check(sm.length === 0, `${w}x${h}: every visible control >= 44 px (${sm.join("; ") || "none"})`); const ov = await ev(p, () => document.documentElement.scrollWidth <= window.innerWidth + 2); check(ov, `${w}x${h}: no horizontal overflow`); await ctx.close(); }
} catch (e) { problems.push(`script error: ${e.stack}`); console.log(e.stack); } finally {
  check(errors.length === 0, `no page errors / console errors (${errors.slice(0, 4).join(" | ")})`); await browser.close(); stop();
  console.log(problems.length ? `\n${problems.length} PROBLEM(S):\n - ${problems.join("\n - ")}` : "\nALL CHECKS PASSED"); console.log(`Screenshots: ${out}`); process.exit(problems.length ? 1 : 0); }
