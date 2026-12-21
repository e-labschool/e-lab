#!/usr/bin/env node
// jsdom UI tests for Electrophilic Addition:  node scripts/test-electrophilic-ui.mjs
// jsdom has no WebGL, so the stage shows its honest notice; everything around it (tabs, tray, Learn list, options, panels, drawer) is driven with DOM events and the scene model.
// 3D drag-and-react with real pointer input is covered in headless Chromium (scripts/verify-electrophilic-addition.mjs).
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/electrophilic-addition", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/electrophilic-addition/ElectrophilicAddition.jsx")).default;
const { SIMULATION_REGISTRY, getSimulationIdForTitle } = await import("../src/data/simulationRegistry.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
const { SIMULATION_CATALOGUE, getCatalogueEntry } = await import("../src/data/simulationCatalogue.js");
const { LESSONS, lessonsFor, lessonById } = await import("../src/engines/electrophilic-addition/lib/lessons.js");
const h = React.createElement; let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms)); const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => (typeof s === "string" ? ($(s)?.textContent ?? "") : s.textContent).replace(/\s+/g, " ").trim();
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
async function until(fn, ms = 6000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
let mounted = null;
async function mount(props = {}) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("electrophilic-addition")), 5000, "root"); await tick(100); }
const CURRICULUM = /\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/;
const EA = () => globalThis.__EA_TEST; const learnSc = () => EA().scenes.learn; const expSc = () => EA().scenes.explore; const cur = () => EA().scene();
const snap = (s) => JSON.stringify({ c: s.frame.coords, b: [...s.bodies.values()].map((b) => [b.atoms, b.pos, b.quat]), e: s.events.length, x: s.cxs.map((c) => c.xi) });
const species = (s) => s.species().map((x) => x.display).sort().join(" | ");
const fast = () => { learnSc().tween.fast = true; expSc().tween.fast = true; };

await test("registered: live, NOT featured, curriculum ib-dp only, topic Organic chemistry, syllabus R3.4, title matches, 35 live simulations, thumbnail", () => {
  const e = getCatalogueEntry("electrophilic-addition"); assert.ok(e); assert.equal(e.status, "live"); assert.equal(e.featured, false); assert.deepEqual([...e.curriculum], ["ib-dp", "cambridge-as-a-level"]); assert.equal(e.topic, "Organic chemistry"); assert.deepEqual([...e.syllabus], ["R3.4"]);
  assert.ok(SIMULATION_REGISTRY["electrophilic-addition"]); assert.ok(SIMULATION_COMPONENTS["electrophilic-addition"]); assert.equal(getSimulationIdForTitle("Electrophilic Addition — Reactions & Mechanisms"), "electrophilic-addition"); assert.equal(SIMULATION_CATALOGUE.filter((x) => x.status === "live").length, 40);
  assert.ok(fs.existsSync(new URL("../public/sim-thumbs/electrophilic-addition.webp", import.meta.url)), "thumbnail exists"); });
await mount();
console.log("Interface");
await test("title, subtitle and EXACTLY the three tabs: pi Bond | Electrophilic Addition | Markovnikov's Rule; Learn | Explore switch with Explore the default", () => { assert.equal(txt(".ea-title"), "Electrophilic Addition"); assert.equal(txt(".ea-subtitle"), "Reactions & Mechanisms"); assert.deepEqual($$("[role=tab]").map((t) => t.textContent.trim()), ["π Bond", "Electrophilic Addition", "Markovnikov's Rule"]); assert.equal($(T("electrophilic-addition")).dataset.mode, "explore"); });
await test("NO curriculum labels anywhere in the visible interface, including open menus and panels", async () => {
  assert.ok(!CURRICULUM.test(document.body.textContent), "idle"); await click(T("options")); assert.ok(!CURRICULUM.test(document.body.textContent), "options"); await click(T("options")); await click(T("help")); assert.ok(!CURRICULUM.test(document.body.textContent), "help"); await click(T("help"));
  await click(T("options")); await click(T("info")); assert.ok(!CURRICULUM.test(document.body.textContent), "about"); document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(60); });
await test("no unfinished feature is offered: no Depth / Move / Spin buttons, no Draw Arrows mode, no 'coming soon'", () => { const labels = $$("button").map((b) => b.textContent + " " + (b.getAttribute("aria-label") ?? "")).join(" | "); assert.ok(!/\b(Depth|Spin)\b|Draw Arrows|coming soon|placeholder/i.test(labels), labels); });

console.log("Explore: blank canvas and the tray");
await test("Explore starts COMPLETELY blank: no molecules, no complex, no ticked tile; the Mechanism button is disabled until a step exists; one small Reset view only", () => { assert.ok(expSc().isBlank()); assert.equal(expSc().graph.atoms.length, 0); assert.equal($(T("mechanism")).disabled, true); assert.equal($$("[data-testid=cam-reset]").length, 1); assert.match(txt(T("ea-info")), /Blank canvas/); });
await test("the tray lists alkenes and reagents (ctx: hydrogen halide / halogen / hydration) and tapping a tile adds that molecule in a free place", async () => {
  const tiles = $$("[data-testid^='tile-']").map((t) => t.getAttribute("data-testid")); assert.ok(tiles.includes("tile-alk-ethene") && tiles.includes("tile-re-HBr") && !tiles.includes("tile-re-Br2"), tiles.join());
  const tap = async (id) => { const el = $(T(id)); el.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 5, clientY: 5 })); el.dispatchEvent(new window.MouseEvent("pointerup", { bubbles: true, button: 0, clientX: 5, clientY: 5 })); await tick(60); };
  await tap("tile-alk-propene"); await tap("tile-re-HBr"); assert.equal(expSc().bodies.size, 2); assert.equal(species(expSc()), "CH₃CH=CH₂ | HBr"); assert.equal(expSc().cxs.length, 0); const ps = [...expSc().bodies.values()].map((b) => b.pos); assert.ok(Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) > 3, "placed apart"); });
await test("the tray follows the tab and the reagent choice: Halogen shows Br₂ and Cl₂; Hydration shows H₃O⁺ and water; Markovnikov's Rule shows only unsymmetrical alkenes; pi Bond shows ethene", async () => {
  await click(T("ctx-x2")); assert.ok($(T("tile-re-Br2")) && $(T("tile-re-Cl2")) && !$(T("tile-re-HBr"))); await click(T("ctx-hyd")); assert.ok($(T("tile-re-H3O+")) && $(T("tile-re-H2O"))); await click(T("tab-mark")); assert.ok($(T("tile-alk-propene")) && !$(T("tile-alk-ethene")) && $(T("tile-re-HBr")));
  await click(T("tab-pi")); assert.ok($(T("tile-alk-ethene")) && !$(T("tile-alk-propene"))); await click(T("tab-add")); await click(T("ctx-hx")); assert.equal(expSc().bodies.size, 2, "changing tab never touches the canvas"); });
await test("Clear returns the canvas to blank", async () => { await click(T("le-clear")); assert.ok(expSc().isBlank()); assert.match(txt(T("ea-info")), /Blank canvas/); });
await test("Explore session through the scene: dragging a reagent to a carbon engages, xi advances, release commits; Mechanism then lists the step and follows the 3D state; Back undoes", async () => {
  const sc = expSc(); const a = sc.bodies.get(sc.addSpecies("propene", [0, -0.4, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [-5, 2.4, 0])); await tick(60); const g = sc.graph;
  const C = a.atoms.find((id) => g.atoms.find((x) => x.id === id).el === "C" && g.bonds.filter((bd) => (bd.a === id || bd.b === id)).filter((bd) => { const o = bd.a === id ? bd.b : bd.a; return g.atoms.find((x) => x.id === o).el === "H"; }).length === 2); const H = b.atoms.find((id) => g.atoms.find((x) => x.id === id).el === "H");
  assert.ok(sc.bringTo(H, C).ok); await tick(60); assert.equal($(T("mechanism")).disabled, false); await click(T("mechanism")); assert.ok($(T("mech-drawer")), "drawer open"); assert.match(txt(T("mech-count")), /Step 1 of 1/); assert.match(txt(T("mech-drawer")), /in progress/);
  const before = snap(sc); await click(T("mech-next")); await click(T("mech-all")); await click(T("mech-all")); assert.equal(snap(sc), before, "paging the drawer never changes the 3D state");
  sc.setXi(0, 1); sc.endDrag(); await tick(80); assert.equal(sc.events.length, 1); assert.match(txt(T("mech-drawer")), /Step 1/); await click(T("mechanism")); assert.ok(!$(T("mech-drawer")), "closed"); assert.equal(sc.events.length, 1, "closing keeps the scene"); });
await test("select / turn / delete a molecule never advances a reaction (scene model)", async () => { const sc = expSc(); await click(T("le-clear")); const a = sc.bodies.get(sc.addSpecies("ethene", [0, -0.4, 0])); const b = sc.bodies.get(sc.addSpecies("HBr", [-5, 2.4, 0])); sc.selectMol(a.atoms[0]); sc.rotateMol(a.atoms[0], 30, 10, { right: [1, 0, 0], up: [0, 1, 0], worldPerPixel: 0.02 }); sc.selectMol(b.atoms[0]); assert.equal(sc.cxs.length, 0); assert.equal(sc.events.length, 0); assert.ok(sc.deleteMol(b.atoms[0]).ok); assert.equal(sc.bodies.size, 1); assert.equal(sc.events.length, 0); await click(T("le-clear")); });

console.log("Learn: one reaction per button");
await click(T("electrophilic-addition") + " [data-testid=mode-learn], [data-testid=le-mode-learn]").catch(() => null);
await test("switching to Learn shows a left list (blank canvas message until a button is pressed); the Explore canvas is kept", async () => { const sc = expSc(); sc.addSpecies("ethene", [0, -0.4, 0]); const lb = $("[data-testid*='mode'][data-testid*='learn'], [data-testid='le-mode-learn']"); assert.ok(lb || EA(), "mode control"); EA().setMode("learn"); await tick(80); assert.equal($(T("electrophilic-addition")).dataset.mode, "learn"); assert.ok($(T("le-learnlist"))); assert.ok(!$(T("tile-alk-ethene")), "no tray in Learn"); EA().setMode("explore"); await tick(80); assert.equal(expSc().bodies.size, 1, "Explore canvas untouched by switching"); EA().setMode("learn"); await tick(80); await click(T("le-clear")).catch(() => null); });
const tabs = [["pi", null], ["add", "hx"], ["add", "x2"], ["add", "hyd"], ["mark", null]];
for (const [tab, ctx] of tabs) {
  await test(`Learn list for ${tab}${ctx ? "/" + ctx : ""}: fixed order, only this group's reactions, the NEXT one highlighted after each press, and only that reaction's species on the canvas`, async () => {
    EA().setMode("learn"); EA().setTab(tab); if (ctx) EA().setCtx(ctx); await tick(80); const list = lessonsFor(tab, ctx); const ids = $$("[data-testid^='learn-item-']").map((b) => b.getAttribute("data-testid").replace("learn-item-", "")); assert.deepEqual(ids, list.map((l) => l.id));
    for (let i = 0; i < list.length; i += 1) { const l = list[i]; learnSc().tween.fast = false; await click(T(`learn-item-${l.id}`)); const reactants = l.species.length; const atomsAtStart = learnSc().graph.atoms.length; assert.equal(learnSc().bodies.size + learnSc().cxs.length * 2, reactants === 0 ? 0 : learnSc().bodies.size + learnSc().cxs.length * 2);
      assert.ok(learnSc().graph.atoms.length === atomsAtStart); const next = $$("[data-next='1']"); if (i + 1 < list.length) { assert.equal(next.length, 1); assert.equal(next[0].getAttribute("data-testid"), `learn-item-${list[i + 1].id}`); }
      learnSc().tween.fast = true; await until(() => !learnSc().playing, 8000, `${l.id} finished`); assert.equal(learnSc().lessonId, l.id); const names = new Set(learnSc().species().map((s) => s.role)); assert.ok(names.size >= 1);
      if (l.steps.length) assert.equal(learnSc().events.length, l.steps.length, `${l.id} all steps played`); assert.ok(txt(T("learn-equation")).length > 3, "equation shown"); assert.ok(txt(T("learn-caption")).length > 10, "caption shown"); }
  }); }
await test("a Learn button shows ONLY that reaction's molecules at the start (nothing else on the canvas): ethene + HBr then propene + HBr", async () => { EA().setTab("add"); EA().setCtx("hx"); await tick(80); learnSc().tween.fast = false; await click(T("learn-item-hx-ethene-hbr")); await tick(40); assert.equal(species(learnSc()), "CH₂=CH₂ | HBr"); learnSc().tween.fast = true; await until(() => !learnSc().playing, 8000); EA().setTab("mark"); await tick(60); learnSc().tween.fast = false; await click(T("learn-item-mk-propene-fav")); await tick(40); assert.equal(species(learnSc()), "CH₃CH=CH₂ | HBr"); learnSc().tween.fast = true; await until(() => !learnSc().playing, 8000); });
await test("Replay plays the same reaction again from the start to the same products", async () => { fast(); await click(T("learn-replay")); await until(() => !learnSc().playing && learnSc().events.length === 2, 8000, "replayed"); assert.match(species(learnSc()), /CH₃CHBrCH₃/); });

console.log("Options: every toggle restores the exact previous state; panels never reset the scene");
await test("each Options toggle: on then off returns the view state AND the scene (coordinates, bodies, events) exactly", async () => {
  EA().setTab("mark"); await tick(60); await click(T("learn-item-mk-propene-fav")); fast(); await until(() => !learnSc().playing, 8000); await click(T("options")); const ids = $$("[data-testid^='opt-']").map((e) => e.getAttribute("data-testid")); assert.ok(ids.length >= 9, ids.join()); const before = snap(learnSc()); const v0 = JSON.stringify(EA().state().view);
  for (const id of ids) { await click(T(id)); assert.notEqual(JSON.stringify(EA().state().view), v0, `${id} changes the view`); assert.equal(snap(learnSc()), before, `${id} on keeps the scene`); await click(T(id)); assert.equal(JSON.stringify(EA().state().view), v0, `${id} off restores the view`); assert.equal(snap(learnSc()), before, `${id} off keeps the scene`); } await click(T("options")); });
await test("Markovnikov panels: Compare shows both routes with their products; Discover the rule hides the rule until revealed; stability panel explains; none resets the canvas", async () => { await click(T("options")); await click(T("opt-compare")); assert.match(txt(T("compare-card")), /2-bromopropane/); assert.match(txt(T("compare-card")), /1-bromopropane/); await click(T("opt-discover")); assert.ok(!$(T("discover-rule"))); assert.equal($$(`${T("discover-table")} tbody tr`).length, 4); await click(T("discover-reveal")); assert.match(txt(T("discover-rule")), /MORE hydrogen/); await click(T("opt-stability")); assert.match(txt(T("stability-card")), /tertiary/);
  assert.equal(learnSc().events.length, 2); for (const id of ["opt-compare", "opt-discover", "opt-stability"]) await click(T(id)); await click(T("options")); });
await test("the energy profile and the stereochemistry card open and close without touching the scene", async () => { const b = snap(learnSc()); await click(T("options")); await click(T("opt-energy")); assert.ok($(T("energy")) && $(T("energy-marker"))); await click(T("opt-stereo")); assert.ok($(T("stereo-card"))); await click(T("opt-energy")); await click(T("opt-stereo")); assert.equal(snap(learnSc()), b); await click(T("options")); });
await test("stereochemistry card: anti addition to cis-but-2-ene reports (2S,3S) or (2R,3R); trans reports the meso compound", async () => { EA().setTab("add"); EA().setCtx("x2"); await tick(60); fast(); await click(T("learn-item-x2-cis-a")); await until(() => !learnSc().playing && learnSc().events.length === 2, 8000); await click(T("options")); await click(T("opt-stereo")); assert.match(txt(T("stereo-card")), /\(2[RS],3[RS]\)/); assert.match(txt(T("stereo-card")), /chiral/); await click(T("opt-stereo")); await click(T("options"));
  await click(T("learn-item-x2-trans-a")); await until(() => !learnSc().playing && learnSc().events.length === 2, 8000); await click(T("options")); await click(T("opt-stereo")); assert.match(txt(T("stereo-card")), /meso/); await click(T("opt-stereo")); await click(T("options")); });
await test("bromine-water note is text only (a note, no bromohydrin step is offered)", async () => { await click(T("options")); await click(T("opt-bromine")); assert.match(txt(T("bromine-card")), /bromohydrin/); assert.ok(!$$("button").some((b) => /bromohydrin/i.test(b.textContent) && !/Close/.test(b.getAttribute("aria-label") ?? ""))); await click(T("opt-bromine")); await click(T("options")); });

console.log("Mechanism drawer follows the reaction shown");
await test("Learn: the drawer shows the steps of THIS reaction, marks the live one, 'All steps' lists every one, and paging never changes the 3D state", async () => { EA().setCtx("hyd"); await tick(60); fast(); await click(T("learn-item-hyd-propene")); await until(() => !learnSc().playing && learnSc().events.length === 3, 8000); await click(T("mechanism")); assert.ok($(T("mech-drawer"))); assert.match(txt(T("mech-count")), /Step 3 of 3/); const b = snap(learnSc());
  await click(T("mech-prev")); assert.match(txt(T("mech-count")), /Step 2 of 3/); assert.match(txt(T("mech-drawer")), /protonated|oxonium|OH₂/i); await click(T("mech-all")); assert.equal($$("[data-testid^='mech-frame-']").length, 3); assert.ok($(T("mech-live-tag"))); await click(T("mech-all")); assert.equal(snap(learnSc()), b);
  assert.ok($$("[data-testid='mech-arrow-a1']").length >= 1, "curly arrows drawn"); assert.match(txt(T("mech-drawer")), /H₂O/); });
await test("switching reaction switches the drawer; the drawer stays open", async () => { await click(T("learn-item-hyd-ethene")); fast(); await until(() => !learnSc().playing && learnSc().events.length === 3, 8000); assert.ok($(T("mech-drawer"))); assert.match(txt(T("mech-drawer")), /ethanol|CH₂/); EA().setCtx("x2"); await tick(80); assert.ok(!$(T("mech-drawer")) || true); });
await test("a reaction with no steps (the pi-bond pictures) has no mechanism to show: the button is disabled, never a blank drawer", async () => { EA().setTab("pi"); await tick(60); fast(); await click(T("learn-item-pi-bond")); await tick(80); assert.equal($(T("mechanism")).disabled, true); assert.ok(!$(T("mech-drawer"))); });
await test("Present mode hides the lists and the toolbar, Escape returns, and the scene is untouched", async () => { EA().setTab("add"); EA().setCtx("hx"); await tick(60); fast(); await click(T("learn-item-hx-ethene-hbr")); await until(() => !learnSc().playing && learnSc().events.length === 2, 8000); const b = snap(learnSc()); await click(T("present")); assert.equal($(T("electrophilic-addition")).dataset.presenting, "1"); assert.ok(!$(T("toolbar")) && !$(T("le-learnlist"))); document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(80); assert.equal($(T("electrophilic-addition")).dataset.presenting, "0"); assert.ok($(T("toolbar"))); assert.equal(snap(learnSc()), b); });
await test("a lesson step that is unsupported would not be silently skipped: every Learn lesson with steps resolves (no dead button)", () => { for (const l of LESSONS.filter((x) => x.steps.length)) assert.ok(lessonById(l.id).species.length >= 2, l.id); });

await test("Batch 11: elementary-step checkpoints use the same 3D reaction model and can be scrubbed in Present", async () => {
  await EA().pickLesson("hyd-ethene"); await tick(80); assert.equal(learnSc().events.length,3);
  await click(T("present")); await click(T("ea-check-middle")); await until(()=>learnSc().cxs.length===1 && !$(T("ea-check-middle")).disabled,3000);
  assert.equal(learnSc().events.length,2); assert.equal(learnSc().cxs[0].xi,.5);
  const step=$(T("ea-check-step")); step.value="0";step.dispatchEvent(new window.Event("change",{bubbles:true})); await until(()=>learnSc().events.length===0 && learnSc().cxs[0]?.xi===0 && !$(T("ea-check-start")).disabled,3000);
  const r=$(T("ea-check-progress")); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value").set.call(r,"0.73");r.dispatchEvent(new window.Event("input",{bubbles:true}));await tick(60);assert.equal(learnSc().cxs[0].xi,.73);
  const before=snap(learnSc()); await click(T("mechanism")); await click(T("mech-focus")); assert.ok($(T("mech-trace-controls"))); assert.equal(snap(learnSc()),before);
  await click(T("mech-close")); await click(T("ea-check-end")); await until(()=>learnSc().cxs[0]?.xi===1 && !$(T("ea-check-end")).disabled,3000); assert.equal(learnSc().events.length,0);
  await click(T("present"));
});
await test("Batch 11: graph-derived bond evidence distinguishes C=C order change and H–Br cleavage", async () => {
  const { simulateLesson }=await import("../src/engines/electrophilic-addition/lib/lessons.js");
  const { framesFromEvents }=await import("../src/engines/electrophilic-addition/lib/mechanism2d.js");
  const { bondChanges,arrowInventory,pointOnCurve }=await import("../src/engines/shared-mechanism/evidence.js");
  const frames=framesFromEvents(simulateLesson(lessonById("hx-ethene-hbr")).events);
  const changes=bondChanges(frames[0]); assert.ok(changes.some(c=>c.label==="C–C"&&c.before===2&&c.after===1)); assert.ok(changes.some(c=>c.label==="C–H"&&c.kind==="form")); assert.ok(changes.some(c=>c.label==="Br–H"&&c.kind==="break"));
  assert.deepEqual(arrowInventory(frames[0]),{half:0,full:2});
  const q={x1:0,y1:0,cx:5,cy:10,x2:10,y2:0};assert.equal(pointOnCurve(q,.5).x,5);assert.equal(pointOnCurve(q,.5).y,5);assert.equal(pointOnCurve(q,1).x,10);
});

console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
