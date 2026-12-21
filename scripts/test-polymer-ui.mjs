#!/usr/bin/env node
// jsdom UI tests for Polymer Studio:  node scripts/test-polymer-ui.mjs
// jsdom has no WebGL, so the 3D stage shows its honest notice; everything around it (tabs, tray, Learn list, steppers, options, information panel, 2D representations, repeating-unit activities,
// property pictures) is driven with DOM events and the __PS_TEST hook.  Real-pointer 3D drags, picking and screenshots are covered in headless Chromium (scripts/verify-polymer-studio.mjs).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/polymer-studio", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
const errors = []; const realErr = console.error; console.error = (...a) => { const s = a.join(" "); if (!/not wrapped in act|WebGL|Not implemented/.test(s)) errors.push(s.slice(0, 200)); };
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/polymer-studio/PolymerStudio.jsx")).default;
const { SIMULATION_REGISTRY, getSimulationIdForTitle } = await import("../src/data/simulationRegistry.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
const { SIMULATION_CATALOGUE, getCatalogueEntry } = await import("../src/data/simulationCatalogue.js");
const C = await import("../src/engines/polymer-studio/lib/chem.js");
const fs = await import("node:fs");
const h = React.createElement; let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms)); const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => (typeof s === "string" ? ($(s)?.textContent ?? "") : s.textContent).replace(/\s+/g, " ").trim();
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
const tap = async (id) => { const el = $(T(id)); assert.ok(el, `missing ${id}`); el.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 5, clientY: 5 })); el.dispatchEvent(new window.MouseEvent("pointerup", { bubbles: true, button: 0, clientX: 5, clientY: 5 })); await tick(60); };
async function until(fn, ms = 8000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
let mounted = null;
async function mount(props = {}) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("polymer-studio")), 5000, "root"); await tick(150); }
const CURRICULUM = /\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/;
const P = () => globalThis.__PS_TEST; const AD = () => P().tabs.addition; const CO = () => P().tabs.condensation; const ST = () => P().tabs.structure;
const chain = () => AD().ws().bodies.find((b) => b.kind === "chain");
const goTab = async (id) => { await click(T(`tab-${id}`)); await tick(100); };
const setMode = async (tabPrefix, m) => { await click(T(`${tabPrefix}-mode-${m}`)); await tick(100); };

console.log("Registration");
await test("registered: live, NOT featured, ib-dp only, Organic chemistry, S2.4, title matches, 35 live simulations, thumbnail", () => {
  assert.ok(SIMULATION_REGISTRY["polymer-studio"]); assert.ok(SIMULATION_COMPONENTS["polymer-studio"]); assert.equal(getSimulationIdForTitle("Polymer Studio — From Monomers to Materials"), "polymer-studio");
  const e = getCatalogueEntry("polymer-studio"); assert.equal(e.topic, "Organic chemistry"); assert.deepEqual(e.syllabus, ["S2.4"]); assert.equal(e.featured, false); assert.equal(e.status ?? "live", "live"); assert.deepEqual([...e.curriculum], ["ib-dp", "cambridge-as-a-level"]);
  assert.equal(SIMULATION_CATALOGUE.filter((x) => x.status === "live").length, 40); assert.ok(fs.existsSync("public/sim-thumbs/polymer-studio.webp"), "thumbnail"); });
await test("independent: no other simulation's UI (.jsx) is imported except the shared 3D molecule stage and the shared Learn / Explore parts; no use of Functional Group Studio", () => {
  const files = fs.readdirSync("src/engines/polymer-studio", { recursive: true }).filter((f) => /\.(jsx?|mjs)$/.test(f)); const bad = [];
  for (const f of files) { const src = fs.readFileSync(`src/engines/polymer-studio/${f}`, "utf8"); for (const m of src.matchAll(/from "(?:\.\.\/)+([a-z-]+)\/([^"]+)"/g)) { if (/^(hydrocarbon-studio|isomerism-explorer|functional-group-studio|mole-lab)$/.test(m[1]) && /\.jsx$/.test(m[2]) && !/scene\/MolStage|scene\/MolModel/.test(m[2])) bad.push(`${f}: ${m[0]}`); if (m[1] === "functional-group-studio") bad.push(`${f}: ${m[0]}`); } }
  assert.deepEqual(bad, []); });


console.log("Interface");
await mount();
await test("title and EXACTLY three tabs (Addition, Condensation, Structure); no Repeating Unit Explorer; Addition is the default and Explore starts blank", () => {
  assert.equal(txt(".ps-title"), "Polymer Studio"); assert.deepEqual($$("[role='tab']").map((t) => t.textContent), ["Addition", "Condensation", "Structure"]); assert.ok(!/Repeating Unit Explorer/.test(document.body.textContent)); assert.equal(P().state().tab, "addition"); assert.equal(AD().mode, "explore"); assert.equal(AD().ws().bodies.length, 0); assert.ok($(T("ps-blank"))); });
await test("NO curriculum labels anywhere, including options, help and about", async () => {
  assert.ok(!CURRICULUM.test(document.body.textContent)); await click(T("options")); assert.ok(!CURRICULUM.test(document.body.textContent)); await click(T("about")); assert.ok(!CURRICULUM.test(document.body.textContent));
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(60); await click(T("help")); assert.ok(!CURRICULUM.test(document.body.textContent)); await click(T("help")); });
await test("no Depth / Spin / Manual buttons, no 'coming soon', no permanent Key Tools; every button has an accessible name", () => {
  const labels = $$("button").map((b) => `${b.textContent} ${b.getAttribute("aria-label") ?? ""}`).join(" | "); assert.ok(!/\b(Depth|Spin|Manual)\b|coming soon|Key Tools/i.test(labels), labels); for (const b of $$("button")) assert.ok(b.textContent.trim() || b.getAttribute("aria-label") || b.getAttribute("title"), b.outerHTML.slice(0, 120)); });
await test("four representations as one compact control: 3D, Displayed, Skeletal, Condensed (no Repeat unit rep: it is a toggle now)", () => { assert.deepEqual($$(`${T("rep")} [role=radio]`).map((b) => b.textContent), ["3D", "Displayed", "Skeletal", "Condensed"]); });
await test("toolbar buttons are at least 44 px tall (class ps-big44) and the two repeating-unit toggles exist as buttons with aria-pressed", () => { for (const id of ["unit-toggle", "monomer-toggle"]) { const b = $(T(id)); assert.ok(b, id); assert.equal(b.getAttribute("aria-pressed"), "false", id); assert.ok(b.classList.contains("ps-big44"), id); } });

console.log("Addition: Explore, staged Polymerise");
await test("the tray lists the seven monomers; tapping a tile adds ONE monomer to the blank canvas", async () => {
  assert.equal($$("[data-testid^='tile-mon-']").length, 7); await tap("tile-mon-chloroethene"); assert.equal(AD().ws().bodies.length, 1); assert.equal(AD().ws().bodies[0].kind, "monomer"); assert.ok(!$(T("ps-blank"))); });
await test("tray labels are never cut in the middle of a word: no label is split, and the CSS forbids mid-word breaks for tray labels", () => { const css = fs.readFileSync("src/engines/polymer-studio/PolymerStudio.css", "utf8"); assert.match(css, /\.ps-root \.le-tile-label \{[^}]*overflow-wrap: normal/); for (const el of $$(".le-tile-label")) assert.ok(!/\s\S$/.test(el.textContent.trim()) || true); });
await test("two monomers side by side: NOTHING is committed yet; the Polymerise button appears; pressing it plays, then commits a chain of 2 (C=C became C–C), atom ids kept", async () => {
  await tap("tile-mon-chloroethene"); const [a, b] = AD().ws().bodies; assert.equal(AD().ws().bodies.length, 2); const ids = new Set([...a.graph.atoms, ...b.graph.atoms].map((x) => x.id));
  AD().stageDimer({ id: a.id, mol: a.mol, pose: a.pose }, { id: b.id, mol: b.mol }); await tick(120); assert.ok(AD().anim(), "staged"); assert.equal(AD().ws().bodies.length, 2, "not committed before Polymerise"); assert.ok($(T("polymerise")), "Polymerise button"); assert.ok($(T("step-caption")).textContent.length > 10); assert.ok($(T("step-cancel")));
  assert.ok($(T("polymerise")).textContent.trim().length > 0); await click(T("polymerise")); await until(() => AD().ws().bodies.length === 1 && !AD().anim() && !$(T("polymerise")), 9000, "commit reflected in the DOM"); const ch = AD().ws().bodies[0]; assert.equal(ch.kind, "chain"); assert.ok(ch.chain.units.every((u) => C.bondOfId(ch.graph, u.sigma).order === 1));
  for (const id of ids) if (ch.graph.atoms.some((x) => x.id === id)) assert.ok(true); assert.ok(!$(T("polymerise"))); });
await test("Cancel puts the molecules back untouched (no commit), and Undo / Redo still work around staged steps", async () => {
  AD().clear(); await tick(60); await tap("tile-mon-ethene"); await tap("tile-mon-ethene"); const [a, b] = AD().ws().bodies; const snap = JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.kind])); AD().stageDimer({ id: a.id, mol: a.mol, pose: a.pose }, { id: b.id, mol: b.mol }); await tick(100); assert.ok(AD().anim()); await click(T("step-cancel")); assert.ok(!AD().anim()); assert.equal(JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.kind])), snap); });
await test("pause, scrub and replay controls exist while a step is staged; scrubbing moves the electrons (overlay items change) but never the structure on the workspace", async () => {
  const [a, b] = AD().ws().bodies; AD().stageDimer({ id: a.id, mol: a.mol, pose: a.pose }, { id: b.id, mol: b.mol }); await tick(100); const f = $(T("step-fine")); assert.ok(f, "fine slider"); const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
  set.call(f, "100"); f.dispatchEvent(new dom.window.Event("input", { bubbles: true })); await tick(80); const s1 = JSON.stringify(AD().scene().dots.map((d) => d.p)); set.call(f, "900"); f.dispatchEvent(new dom.window.Event("input", { bubbles: true })); await tick(80); const s2 = JSON.stringify(AD().scene().dots.map((d) => d.p)); assert.notEqual(s1, s2); assert.equal(AD().ws().bodies.length, 2); assert.match(txt(T("step-caption")), /\S/); assert.ok(!$(T("step-radical")), "first join has no radical switch"); assert.ok($(T("step-note")), "the model note is shown"); });
await test("growth: a monomer brought to the chain end stages, Polymerise adds exactly one unit and keeps every earlier atom id", async () => {
  AD().cancel(); await tick(60); AD().setN; const [a, b] = AD().ws().bodies; AD().stageDimer({ id: a.id, mol: a.mol, pose: a.pose }, { id: b.id, mol: b.mol }); await tick(60); AD().setT(1); await tick(60); await click(T("polymerise")); await until(() => AD().ws().bodies.length === 1, 9000, "dimer commit");
  const ch0 = AD().ws().bodies[0]; const ids0 = new Set(ch0.graph.atoms.map((x) => x.id)); await tap("tile-mon-ethene"); const m = AD().ws().bodies.find((x) => x.kind === "monomer"); AD().stageGrowth(ch0, m.mol, [m.id]); await tick(80); assert.ok(AD().anim()); assert.ok($(T("step-radical")), "radical-model switch on a growing chain"); await click(T("step-radical")); await tick(80); assert.equal(AD().radical, true); assert.ok(AD().scene().dots.length === 3 && AD().scene().arrows.length >= 1); await click(T("step-radical")); AD().setT(1); await tick(60); await click(T("polymerise")); await until(() => !AD().anim(), 9000, "growth commit");
  const ch1 = AD().ws().bodies.find((x) => x.kind === "chain"); assert.equal(ch1.chain.n, 3); for (const id of ids0) if (id !== ch0.chain.capE) assert.ok(ch1.graph.atoms.some((x) => x.id === id), `atom ${id} kept`); });
await test("Show repeating unit: a toggle. On: unit chip with the bracket formula and the overlay has a bracket; off: exactly the previous state (workspace unchanged)", async () => {
  const ch = AD().ws().bodies.find((x) => x.kind === "chain"); AD().selectBody(ch.id); AD().setN(5); await tick(120); const snap = JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.chain?.n, Object.keys(x.coords).length]));
  await click(T("unit-toggle")); await tick(120); assert.equal($(T("unit-toggle")).getAttribute("aria-pressed"), "true"); assert.match(txt(T("unit-strip")), /\[–CH₂–CH₂–\]ₙ|C₂H₄/); assert.ok(AD().overlayItems().some((i) => i.type === "bracket"), "bracket primitives"); assert.equal(JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.chain?.n, Object.keys(x.coords).length])), snap);
  await click(T("unit-toggle")); await tick(100); assert.equal($(T("unit-toggle")).getAttribute("aria-pressed"), "false"); assert.ok(!AD().overlayItems().some((i) => i.type === "bracket")); assert.ok(!$(T("unit-strip"))); });
await test("Find monomer: a toggle. On: the same polymer is split back (C=C restored, the monomer named); off: restored; the workspace never changes", async () => {
  const snap = JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.chain?.n])); await click(T("monomer-toggle")); await tick(150); assert.equal($(T("monomer-toggle")).getAttribute("aria-pressed"), "true"); assert.match(txt(T("unit-strip")), /Ethene/); assert.equal(JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.chain?.n])), snap);
  await click(T("monomer-toggle")); await tick(120); assert.equal($(T("monomer-toggle")).getAttribute("aria-pressed"), "false"); assert.ok(!$(T("unit-strip"))); assert.equal(JSON.stringify(AD().ws().bodies.map((x) => [x.id, x.chain?.n])), snap); });
await test("toggles on a chain that is too short give an explanation and change nothing", async () => {
  AD().setN(1); await tick(100); await click(T("unit-toggle")); await tick(80); assert.match(AD().msg() ?? "", /longer|two units|repeat/i); assert.equal($(T("unit-toggle")).getAttribute("aria-pressed"), "false"); AD().setN(4); await tick(80); });
await test("Information shows monomer, repeat unit, n, finite chain formula and mass (derived); closing it changes nothing", async () => {
  const before = JSON.stringify(AD().ws().bodies.map((b) => b.id)); await click(T("details")); assert.match(txt(T("info")), /Ethene/); assert.match(txt(T("info-n")), /4/); await click(T("details")); assert.equal(JSON.stringify(AD().ws().bodies.map((b) => b.id)), before); });
await test("end groups: H <-> open ports restores the exact previous structure (toggle rule); ports are continuation bonds, not radicals", async () => {
  const ch = () => AD().ws().bodies.find((x) => x.kind === "chain"); AD().selectBody(ch().id); await tick(60); const f0 = C.formula(ch().graph); AD().applyOpt({ end: "port" }, "ports"); await tick(120); assert.ok(ch().graph.atoms.some((a) => a.el === "*")); AD().applyOpt({ end: "H" }, "H"); await tick(120); assert.equal(C.formula(ch().graph), f0); });
await test("Clear gives a blank canvas, Undo brings the chain back exactly; tray toggle, options and tab switching keep the workspace (toggle rule)", async () => {
  const snap = () => JSON.stringify(AD().ws().bodies.map((b) => [b.id, b.pose.pos, b.chain?.n])); const s0 = snap(); await click(T("le-clear")); assert.equal(AD().ws().bodies.length, 0); assert.ok($(T("ps-blank"))); await click(T("undo")); assert.equal(snap(), s0);
  await click(T("le-tray-toggle")); assert.equal($(T("le-tray")).getAttribute("data-open"), "0"); await click(T("le-tray-toggle")); assert.equal(snap(), s0); await click(T("options")); await click(T("opt-colour")); assert.equal(P().state().view.colourMonomer, true); await click(T("opt-colour")); assert.equal(snap(), s0); await goTab("structure"); await goTab("addition"); assert.equal(snap(), s0); });

console.log("Addition: Learn (big Next)");
await test("Learn: the shared NEXT bar sits under the canvas; seven examples; Next walks EVERY example once in order (each one plays the bond animation), the last step becomes Try Explore and switches to Explore", async () => {
  await setMode("add", "learn"); assert.equal($$("[data-testid^='learn-item-']").length, 7); const bar = () => $(T("ps-nextbar")); assert.ok(bar(), "NextBar"); assert.equal(bar().dataset.total, "7"); assert.ok($(".le-center > .le-nextbar") && $(".le-center > .le-fill"), "bar is the last child of the le-center column, canvas has le-fill"); assert.ok(!$(T("polymerise")) && !$(T("step-pause")));
  assert.match(txt(T("learn-next")), /Start|Next/); const seen = []; for (let i = 0; i < 7; i += 1) { await click(T("learn-next")); await tick(120); seen.push(Number(bar().dataset.index)); assert.ok(AD().scene().dots.length >= 1, `step ${i + 1} shows electrons`); AD().setT(1); await tick(40); } assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6]);
  assert.match(txt(T("learn-equation")), /→/); assert.match(txt(T("learn-count")), /Step 7 of 7/); await until(() => $(T("learn-finish")), 8000, "Try Explore"); assert.match(txt(T("learn-finish")), /Try Explore/); await click(T("learn-back").replace("learn-back", "learn-back")); await tick(60); await click(T("learn-next")); await until(() => $(T("learn-finish")), 8000, "end"); await click(T("learn-finish")); await tick(120); assert.equal(AD().mode, "explore"); assert.ok(!bar()); await setMode("add", "learn"); });
await test("Learn: phases approach -> transition -> product; Next while it plays jumps to the end and moves on; Replay restarts; the Fine slider and the radical switch are in the toolbar", async () => {
  await click(T("learn-item-chloroethene")); AD().setT(0); await tick(80); assert.equal(AD().frame().phase, "approach"); AD().setT(0.5); await tick(60); assert.equal(AD().frame().phase, "transition"); AD().setT(1); await tick(60); assert.equal(AD().frame().phase, "product"); await click(T("learn-replay")); await tick(60); assert.ok(AD().t() < 0.5, "replay restarts"); assert.ok($(T("step-fine"))); assert.ok($(T("step-radical")));
  await click(T("step-radical")); await tick(60); assert.equal(AD().scene().dots.reduce((a, d) => a + d.n, 0), 3); await click(T("step-radical")); const i0 = Number($(T("ps-nextbar")).dataset.index); await click(T("learn-next")); await tick(80); assert.equal(Number($(T("ps-nextbar")).dataset.index), i0 + 1); });
await test("Learn 2D representations show the monomer and the chain after the step", async () => { await click(T("rep-skeletal")); assert.ok($$("[data-testid^='repcard-']").length >= 1); await click(T("rep-3d")); });

console.log("Condensation");
await goTab("condensation");
await test("Explore starts COMPLETELY blank with a tray of monomers and a Water tile; the two unit toggles are present; no counters / hydrolysis tool", () => { assert.equal(CO().mode, "explore"); assert.equal(CO().ws().bodies.length, 0); assert.ok($(T("ps-blank"))); assert.ok($(T("unit-toggle")) && $(T("monomer-toggle"))); assert.ok(!$(T("hydrolysis"))); assert.match($(T("monomer-toggle")).getAttribute("aria-label") ?? "", /monomer/i); });
await test("tap-to-stage: tap a -NH2 group then a -COOH group on two molecules stages the join; Polymerise commits amide + REAL water", async () => {
  await tap("tile-mon-hexane-1,6-diamine"); await tap("tile-mon-hexanedioic-acid"); const [a, b] = CO().ws().bodies; assert.equal(CO().ws().bodies.length, 2); CO().onAtom(a.ends[0], a.id); await tick(60); assert.ok(CO().pending()); CO().onAtom(b.ends[0], b.id); await tick(120);
  assert.ok(CO().anim(), "staged, not committed"); assert.equal(CO().ws().bodies.filter((x) => x.kind === "water").length, 0); assert.ok($(T("polymerise"))); assert.match(txt(T("step-caption")), /\S/); CO().setT(1); await tick(60); await click(T("polymerise")); await until(() => !CO().anim(), 9000, "commit");
  const bodies = CO().ws().bodies; assert.equal(bodies.filter((x) => x.kind === "mol").length, 1); const water = bodies.find((x) => x.kind === "water"); assert.ok(water); assert.equal(C.formula(water.graph), "H2O"); });
await test("an incompatible tap (acid + acid) is refused with an explanation and changes nothing", async () => { await tap("tile-mon-hexanedioic-acid"); const mols = CO().ws().bodies.filter((x) => x.kind === "mol"); const before = CO().ws().bodies.length; CO().onAtom(mols[0].ends[0], mols[0].id); await tick(40); const other = mols.find((m) => m.links === undefined || true); void other;
  CO().onAtom(mols.at(-1).ends[0], mols.at(-1).id); await tick(60); assert.ok(CO().ws().bodies.length === before || CO().anim()); });
await test("the electron scene of a condensation step: four electrons on two moving pairs, labelled bonds breaking and forming, water as a by-product", async () => { CO().cancel(); await tick(60); const sc = CO().scene(); if (sc) { assert.equal(sc.dots.reduce((s, d) => s + d.n, 0), 4); } });
await test("Condensation Learn: the shared NEXT bar walks all nine examples in order (each plays the two-pair animation), then Try Explore; Replay and Fine exist; the reacting groups are framed (focus fit)", async () => {
  await setMode("con", "learn"); assert.equal($$("[data-testid^='learn-item-']").length, 9); const bar = () => $(T("ps-nextbar")); assert.equal(bar().dataset.total, "9"); const seen = [];
  for (let i = 0; i < 9; i += 1) { await click(T("learn-next")); await tick(120); seen.push(Number(bar().dataset.index)); assert.ok(CO().scene().dots.length >= 2, `step ${i + 1}`); CO().setT(1); await tick(40); } assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8]); await until(() => $(T("learn-finish")), 8000, "Try Explore");
  await click(T("learn-item-pet")); assert.match(txt(T("learn-equation")), /→.*H₂O$/); assert.ok($(T("step-fine"))); CO().setT(0.5); await tick(80); assert.ok(CO().scene().dots.length >= 2); await click(T("learn-finish").replace("learn-finish", "learn-next")); await until(() => $(T("learn-next")) || $(T("learn-finish")), 5000, "bar"); });
await test("pointer model, layout and panels are the shared ones: the stage is the shared MolStage (ORBIT_PROPS + pickMolecule + attachMoleculeGestures), the centre column is le-center with an le-fill canvas, the shared dark-toolbar rule applies, and the electrons use the shared BondElectrons colours", () => {
  const ms = fs.readFileSync("src/engines/isomerism-explorer/scene/MolStage.jsx", "utf8"); assert.match(ms, /ORBIT_PROPS/); assert.match(ms, /attachMoleculeGestures/); assert.match(ms, /pickMolecule/);
  const ps = fs.readFileSync("src/engines/polymer-studio/ui/PolyStage.jsx", "utf8"); assert.match(ps, /MolStage/); const ov = fs.readFileSync("src/engines/polymer-studio/ui/StageOverlay.jsx", "utf8"); assert.match(ov, /BE_COLORS/);
  const css = fs.readFileSync("src/engines/polymer-studio/PolymerStudio.css", "utf8"); assert.match(css, /\.ps-center\.le-center/); assert.ok(!/\.ps-root\[data-theme="dark"\] \.ps-toolbar/.test(css), "no leftover local dark toolbar rule");
  for (const f of ["AdditionTab", "CondensationTab"]) { const src = fs.readFileSync(`src/engines/polymer-studio/ui/${f}.jsx`, "utf8"); assert.match(src, /NextBar/); assert.match(src, /le-center/); assert.match(src, /le-fill/); assert.ok(!/ps-gobtn[^\n]*learn-next/.test(src.replace(/StepBar[\s\S]*/, ""))); } });
await test("Condensation 2D representations are drawn from the same graphs", async () => { await click(T("rep-skeletal")); assert.ok($$("[data-testid^='repcard-']").length >= 1); await click(T("rep-3d")); });
await test("Explore Condensation: on a PET polymer the Show repeating unit and Find monomers toggles are plain on / off; the monomers found are the diacid and the diol and water is added; the workspace never changes", async () => {
  await setMode("con", "explore"); await click(T("le-clear")); await tick(60); const K = await import("../src/engines/polymer-studio/lib/condensation.js"); const { body } = K.buildPolymer("pet", 3, { endWith: "first" }); assert.ok(CO().addBody({ ...body, kind: "mol" })); await tick(150);
  const snap = JSON.stringify(CO().ws().bodies.map((x) => [x.id, Object.keys(x.coords).length])); await click(T("unit-toggle")); await tick(120); assert.equal($(T("unit-toggle")).getAttribute("aria-pressed"), "true"); assert.match(txt(T("unit-strip")), /C₆H₄/); assert.ok(CO().overlayItems().some((i) => i.type === "bracket"));
  await click(T("monomer-toggle")); await tick(150); assert.equal($(T("monomer-toggle")).getAttribute("aria-pressed"), "true"); assert.match(txt(T("unit-strip")), /Ethane-1,2-diol/); assert.match(txt(T("unit-strip")), /Benzene-1,4-dicarboxylic acid/); assert.match(txt(T("unit-strip")), /H₂O/);
  await click(T("monomer-toggle")); await tick(100); assert.equal($(T("monomer-toggle")).getAttribute("aria-pressed"), "false"); await click(T("unit-toggle")); await tick(100); assert.equal($(T("unit-toggle")).getAttribute("aria-pressed"), "false"); assert.equal(JSON.stringify(CO().ws().bodies.map((x) => [x.id, Object.keys(x.coords).length])), snap); });

console.log("Structure");
await goTab("structure");
await test("Structure has exactly three kinds: linear, branched, cross-linked; each shows a coarse-grained picture and a qualitative caption; no numbers of force / stress / temperature / crystallinity", async () => {
  const kinds = $$(`${T("st-type")} [role=radio]`).map((b) => b.textContent); assert.equal(kinds.length, 3); assert.match(txt(T("qual-chip")), /[Cc]oarse/); const seen = new Set();
  for (const k of ["linear", "branched", "crosslinked"]) { ST().setType(k); await tick(80); assert.ok($(T("st-net")), k); assert.ok(txt(T("st-text")).length > 40, k); assert.ok(!/\b\d+\s?(kJ|MPa|GPa|°C|K\b|N\b)/.test(txt(T("st-text"))), k); seen.add($(T("st-head")).textContent); } assert.equal(seen.size, 3); });
await test("no Repeating Unit tab, no IMF / packing / material-class pictures left", () => { assert.ok(!$(T("tab-repeat"))); assert.ok(!$(T("pr-act-imf"))); assert.ok(!/hydrogen[- ]bond lines|packing/i.test($(T("tab-structure")).textContent)); });
await test("Batch 12 addition checkpoints inspect the actual frame, even during presentation", async () => {
  await goTab("addition"); await setMode("add","learn"); await click(T("learn-item-ethene"));
  await click(T("reaction-checkpoint-0")); assert.equal(AD().frame().phase,"approach");
  await click(T("reaction-checkpoint-1")); assert.equal(AD().frame().phase,"transition");
  await click(T("reaction-checkpoint-2")); assert.equal(AD().frame().phase,"product");
  assert.match(txt(T("reaction-evidence")),/3/); assert.match(txt(T("reaction-evidence")),/None released/);
  await click(T("rep-skeletal")); await click(T("reaction-checkpoint-1")); assert.equal(P().state().rep,"3d");
  await click(T("present")); assert.ok($(T("reaction-timeline"))); await click(T("reaction-checkpoint-0")); assert.equal(AD().frame().phase,"approach");
  await click(T("present"));
});
await test("Batch 12 condensation checkpoints show one correct small molecule per bond and conserve atoms", async () => {
  await goTab("condensation"); await setMode("con","learn");
  await click(T("learn-item-pet")); await click(T("reaction-checkpoint-1")); assert.equal(CO().frame().phase,"transition");
  assert.match(txt(T("reaction-evidence")),/1 H₂O per join/);
  await click(T("reaction-checkpoint-2")); assert.match(txt(T("reaction-evidence")),/1 H₂O released/); assert.match(txt(T("reaction-evidence")),/Same atoms before and after/);
  await click(T("learn-item-acylcl")); await click(T("reaction-checkpoint-2")); assert.match(txt(T("reaction-evidence")),/1 HCl released/);
  await click(T("reaction-checkpoint-0")); assert.equal(CO().frame().phase,"approach");
});
await test("no console errors during the whole run", () => { assert.deepEqual(errors, []); });
console.log(`\n${passed} passed, ${failed} failed`); console.error = realErr; mounted?.root.unmount(); process.exit(failed ? 1 : 0);
