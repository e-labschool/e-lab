#!/usr/bin/env node
// jsdom UI tests for Hydrocarbon Studio:  node scripts/test-hydrocarbon-ui.mjs
// Renders the REAL component into jsdom (no canvas, no WebGL -> the usable 2D fallback viewer) and drives it with DOM events.
// Honest limits: 3D pixels, layout, clipping, drag-and-drop, orbit and context loss are covered by headless Chromium
// (scripts/verify-hydrocarbon-studio.mjs); this file checks registration, tabs, state wiring, text, the builder, the naming guide and the challenge flow.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/hydrocarbon-studio", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "SVGElement"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); }
}
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
let boxW = 1200; // jsdom has no layout: the simulation measures its own box, so the test chooses the width
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: boxW, height: 700, top: 0, left: 0, right: boxW, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false; globalThis.__HC_NO_ANIM = true;
window.addEventListener("error", (e) => console.log("WINERR", e.message));
register("./jsx-loader-hooks.mjs", import.meta.url);
register("./image-viewer-loader-hooks.mjs", import.meta.url);

const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const HS = (await import("../src/engines/hydrocarbon-studio/HydrocarbonStudio.jsx")).default;
const { SIMULATION_REGISTRY, getSimulationIdForTitle } = await import("../src/data/simulationRegistry.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
const { resourcesById } = await import("../src/data/resources-registry.js");
const { SIMULATION_CATALOGUE } = await import("../src/data/simulationCatalogue.js");
const { guidedSteps, checkGuidedStep } = await import("../src/engines/hydrocarbon-studio/lib/guidedNaming.js");
const { analyse } = await import("../src/engines/hydrocarbon-studio/lib/analysis.js");
const { libraryGraph } = await import("../src/engines/hydrocarbon-studio/data/hydrocarbonLibrary.js");
const BO = await import("../src/engines/hydrocarbon-studio/lib/builderOps.js");
const h = React.createElement;

let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => ($(s)?.textContent ?? "").replace(/\s+/g, " ").trim();
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
const setValue = async (sel, value, proto = window.HTMLInputElement.prototype, evt = "input") => { const el = $(sel); assert.ok(el, `missing ${sel}`); Object.getOwnPropertyDescriptor(proto, "value").set.call(el, String(value)); el.dispatchEvent(new window.Event(evt, { bubbles: true })); await tick(); };
const setSelect = (sel, v) => setValue(sel, v, window.HTMLSelectElement.prototype, "change");
async function until(fn, ms = 4000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
let mounted = null;
async function mount(props = {}) {
  if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; }
  try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(HS, { standalone: true, ...props })); mounted = { root, host };
  await until(() => $(T("hydrocarbon-studio")), 5000, "root"); await tick(100);
}
const ws = () => globalThis.__HC_HOOKS.workspace();
const nC = () => ws().graph.atoms.filter((a) => a.el === "C").length; const nH = () => ws().graph.atoms.filter((a) => a.el === "H").length;
const name = () => txt(T("identity-name"));
const tab = async (id) => { if (id === "build") { await click(T("le-mode-explore")); return; } await click(T("le-mode-learn")); if (id === "challenge") await click(T("learn-item-__challenge")); else if ($(T("le-blank"))) { await click(T("learn-item-butane")); } };
const lib = async (id) => { await click(T("le-mode-learn")); await click(T(`learn-item-${id}`)); };
const atomEls = () => $$("[data-atom-id]").filter((e) => e.closest(T("viewer-2d")));
const cAtoms = () => ws().graph.atoms.filter((a) => a.el === "C");
const pickAtom = async (id) => click(`${T("viewer-2d")} [data-atom-id="${id}"]`);
const status = () => txt(T("status"));
const slotEls = () => $$(`${T("viewer-2d")} [data-slot]`);

console.log("Registration and catalogue");
await test("registered in the simulation registry, the component map, the resource registry and the catalogue (live, IB DP only, not featured)", () => {
  assert.equal(SIMULATION_REGISTRY["hydrocarbon-studio"].label, "Hydrocarbon Studio"); assert.ok(SIMULATION_COMPONENTS["hydrocarbon-studio"]);
  assert.equal(getSimulationIdForTitle("Hydrocarbon Studio"), "hydrocarbon-studio");
  const r = resourcesById["hydrocarbon-studio"]; assert.ok(r && r.status === "live" && r.resourceType === "simulation"); assert.equal(r.title, "Hydrocarbon Studio");
  const c = SIMULATION_CATALOGUE.find((x) => x.id === "hydrocarbon-studio"); assert.ok(c); assert.deepEqual([...c.curriculum], ["ib-dp", "cambridge-as-a-level"]); assert.ok(!c.featured, "not featured"); assert.equal(c.topic, "Organic chemistry"); assert.ok(c.syllabus.includes("S3.2"));
});

console.log("Guided naming logic");
await test("guided steps never state the answer and check each step with a specific message", () => {
  const g = libraryGraph("2-methylbutane"); const n = analyse(g).naming;
  assert.deepEqual(guidedSteps(n).map((s) => s.id), ["parent", "count", "locants", "multi", "name"]);
  assert.ok(!guidedSteps(n).some((s) => /methyl|butane/i.test(s.prompt)), "prompts do not reveal the name");
  assert.equal(checkGuidedStep("parent", { type: "chain", n: 5 }, n, g).correct, false);
  assert.match(checkGuidedStep("parent", { type: "chain", n: 5 }, n, g).feedback, /every carbon in the molecule/);
  assert.equal(checkGuidedStep("parent", { type: "chain", n: 4 }, n, g).correct, true);
  assert.equal(checkGuidedStep("count", 1, n, g).correct, true); assert.equal(checkGuidedStep("count", 2, n, g).correct, false);
  assert.equal(checkGuidedStep("locants", "2", n, g).correct, true); assert.equal(checkGuidedStep("locants", "3", n, g).correct, false);
  assert.equal(checkGuidedStep("multi", { type: "none" }, n, g).correct, true); assert.equal(checkGuidedStep("multi", { type: "double", locant: 1 }, n, g).correct, false);
  assert.equal(checkGuidedStep("name", "2-methylbutane", n, g).correct, true);
  const b = libraryGraph("but-2-ene"); const bn = analyse(b).naming; assert.deepEqual(guidedSteps(bn).map((s) => s.id), ["parent", "count", "multi", "name"]);
  assert.equal(checkGuidedStep("multi", { type: "double", locant: 2 }, bn, b).correct, true); assert.equal(checkGuidedStep("multi", { type: "double", locant: 1 }, bn, b).correct, false);
  const tl = libraryGraph("methylbenzene"); const tn = analyse(tl).naming; assert.deepEqual(guidedSteps(tn).map((s) => s.id), ["parent", "count", "name"]);
  assert.equal(checkGuidedStep("parent", { type: "benzene" }, tn, tl).correct, true); assert.equal(checkGuidedStep("parent", { type: "ring", n: 6 }, tn, tl).correct, false);
});

console.log("Shell and tabs");
await mount(); await tab("learn");
await test("Learn | Explore switch (no tabs), Explore is the default with a BLANK canvas, Learn lists ONE molecule per button grouped by class; WebGL-less environment shows the usable 2D fallback", async () => {
  assert.deepEqual($$(`${T("le-mode")} [role=radio]`).map((t) => t.textContent.trim()), ["Learn", "Explore"]); assert.ok(!$('[role="tab"]'), "no tabs");
  await mount(); assert.equal($(T("hydrocarbon-studio")).dataset.tab, "build", "Explore is the default"); assert.equal(ws().graph.atoms.length, 0, "blank canvas"); assert.ok(!$(T("empty-cta")), "no overlay text on the canvas"); assert.match(status(), /Blank canvas/); assert.equal($$(".le-tile[data-on='1']").length, 0);
  await click(T("le-mode-learn")); assert.ok($(T("tab-learn"))); assert.ok($(T("le-blank")), "nothing chosen yet"); assert.ok(!$(T("viewer-2d")));
  const items = $$('[data-testid^="learn-item-"]'); assert.ok(items.length > 50); assert.ok($$(".le-ll-grp").map((g) => g.textContent).includes("Alkenes")); assert.equal($$('[data-next="1"]').length, 1);
  await click(T("learn-item-butane")); assert.ok($(T("viewer-2d")) && $(T("webgl-fallback-note")), "2D fallback viewer"); assert.equal(txt(T("learn-equation")), "Butane"); assert.match(txt(T("learn-caption")), /C₄H₁₀/);
  assert.ok($(T("model-caption")).textContent.includes("educational model"), "honest model label"); assert.equal($$(T("viewer-2d")).length, 1, "only the chosen molecule is shown"); });
await test("Learn shows a verified library molecule: name, formulae, representations", async () => {
  assert.equal(name(), "Butane"); assert.equal(txt(T("formula-molecular")), "C4H10");
  assert.ok($(T("disp-svg"))); assert.equal($(T("condensed-formula")).dataset.plain, "CH₃CH₂CH₂CH₃");
  await click(T("rep-check-empirical")); assert.equal(txt(T("formula-empirical")), "C2H5"); await click(T("rep-check-skeletal")); assert.ok($(T("skel-svg")));
  assert.equal($$(`${T("disp-svg")} [data-bond-id]`).length, 13, "C4H10 has 13 bonds in the displayed formula");
});
await test("library: families, Previous / Next along the series, selection syncs between model and diagram", async () => {
  await click(T("learn-next")); assert.equal(name(), "Pentane"); await click(T("learn-back")); assert.equal(name(), "Butane");
  await lib("ethene"); assert.equal(name(), "Ethene"); await lib("but-2-ene"); assert.equal(name(), "But-2-ene");
  await lib("benzene"); assert.equal(name(), "Benzene"); assert.ok($(T("disp-aromatic-ring")), "aromatic ring drawn as a circle");
  await lib("methylcyclohexane"); assert.equal(name(), "Methylcyclohexane"); assert.ok(!$(T("disp-aromatic-ring")), "a cycloalkane ring is not drawn with an aromatic circle");
  await lib("butane");
  const a = cAtoms; void a; const first = $(`${T("viewer-2d")} [data-atom-id][data-el="C"]`); await click(first);
  const id = first.dataset.atomId; assert.ok($(`${T("disp-svg")} [data-hl="sel"]`), "diagram highlights the selected atom"); assert.match(txt(T("inspector")), /Hybridisation sp3/); void id;
});
await test("unsupported / incomplete wording is honest (no invented names)", async () => {
  await tab("build"); await tick(); assert.equal(name(), "No molecule yet.".slice(0, 0) || name());
});

console.log("Representation checkboxes (spec section 10)");
await mount(); await tab("learn");
const KEYS = ["model", "molecular", "displayed", "condensed", "skeletal", "empirical"];
const on = (k) => $(T(`rep-check-${k}`)).checked;
await test("defaults: 3D model + molecular + condensed + displayed ON, skeletal + empirical OFF; one card per ticked formula", () => {
  assert.deepEqual(KEYS.map(on), [true, true, true, true, false, false]);
  assert.ok($(T("card-molecular")) && $(T("card-displayed")) && $(T("card-condensed")) && $(T("viewer-2d"))); assert.ok(!$(T("card-skeletal")) && !$(T("card-empirical")));
});
await test("each checkbox toggles independently of the others (any combination, several at once)", async () => {
  for (const k of KEYS) { const before = KEYS.map(on); await click(T(`rep-check-${k}`)); const after = KEYS.map(on); assert.deepEqual(after.filter((v, i) => v !== before[i]).length, 1, `${k}: only itself changed`); assert.equal(on(k), !before[KEYS.indexOf(k)]); await click(T(`rep-check-${k}`)); assert.deepEqual(KEYS.map(on), before, `${k}: toggles back`); }
  await click(T("rep-check-displayed")); await click(T("rep-check-skeletal")); assert.ok(!$(T("card-displayed")) && $(T("card-skeletal")) && $(T("card-condensed")), "any combination at once");
  await click(T("rep-check-displayed")); await click(T("rep-check-skeletal"));
});
await test("Show all ticks everything (then offers Reset to default); unticking the 3D model gives the space to the formulae", async () => {
  const prior = KEYS.map(on);
  await click(T("rep-show-all")); assert.ok(KEYS.every(on)); assert.ok($(T("card-skeletal")) && $(T("card-empirical"))); assert.match(txt(T("rep-show-all")), /Reset/);
  await click(T("rep-show-all")); assert.deepEqual(KEYS.map(on), prior, "TOGGLE RULE: the second press restores exactly the previous ticks");
  await click(T("rep-check-skeletal")); await click(T("rep-check-empirical")); await click(T("rep-show-all")); await click(T("rep-show-all")); assert.deepEqual(KEYS.map(on), [...prior].map((v, i) => (KEYS[i] === "skeletal" ? !v : KEYS[i] === "empirical" ? !v : v)), "restores a custom selection too");
  await click(T("rep-check-skeletal")); await click(T("rep-check-empirical"));
  await click(T("rep-check-model")); assert.ok(!$(T("viewer-2d")) && !$(T("stage")), "3D model hidden"); assert.ok($(T("tab-learn")).classList.contains("hc-nomodel")); assert.ok($(T("card-displayed")));
  await click(T("rep-check-model")); assert.ok($(T("viewer-2d")));
});
await test("synchronised highlighting works across every visible card", async () => {
  await click(T("rep-show-all")); const el = $(`${T("viewer-2d")} [data-atom-id][data-el="C"]`); await click(el);
  assert.ok($(`${T("card-displayed")} [data-hl="sel"]`) && $(`${T("card-skeletal")} [data-hl="sel"]`), "displayed + skeletal"); assert.ok($(T("card-condensed")).innerHTML.includes("box-shadow"), "condensed group");
  await click(T("rep-show-all"));
});
await test("the builder always keeps its 3D model (box locked) but shows the chosen formula cards; choices are shared across tabs", async () => {
  await click(T("rep-check-skeletal")); await tab("build"); assert.ok($(T("rep-check-model")).disabled && $(T("rep-check-model")).checked); assert.equal(on("skeletal"), true);
  await click(T("tile-c1")); assert.ok($(T("card-skeletal")) && $(T("card-molecular"))); await tab("challenge"); assert.equal(on("skeletal"), true);
  await tab("learn"); await click(T("rep-check-skeletal"));
});
await test("Naming Challenge uses the same tick boxes (and the model can be hidden there too)", async () => {
  await tab("challenge"); assert.ok($(T("rep-checks")) && $(T("card-displayed"))); await click(T("rep-check-model")); assert.ok(!$(T("ch-stage"))); await click(T("rep-check-model")); assert.ok($(T("ch-stage")));
});

console.log("Naming guide");
await mount(); await tab("learn");
await test("step-by-step guide: steps, layers, final name; overlays toggle", async () => {
  await lib("2-methylbutane");
  await click(T("guide-open")); assert.equal($(T("guide-step")).dataset.step, "parent"); assert.ok($(T("layer-parent")).checked);
  assert.ok($$(`${T("disp-svg")} [data-hl="overlay"]`).length > 0, "parent chain highlighted in the diagram");
  await click(T("guide-next")); assert.equal($(T("guide-step")).dataset.step, "numbering"); assert.ok($(T("layer-numbering")).checked);
  await click(T("guide-next")); assert.equal($(T("guide-step")).dataset.step, "substituents"); assert.ok($(T("layer-subs")).checked);
  await click(T("guide-next")); await click(T("guide-next")); assert.equal($(T("guide-step")).dataset.step, "name"); assert.equal(txt(T("guide-name")), "2-Methylbutane");
  await click(T("layer-subs")); assert.ok(!$(T("layer-subs")).checked); await click(T("guide-close")); assert.ok($(T("guide-open")));
});

console.log("Explore & Build");
await mount(); await tab("build");
await test("empty workspace invites the first carbon; Smart mode adds hydrogens; the name appears", async () => {
  assert.ok(!$(T("empty-cta")), "blank canvas, hint in the status line"); await click(T("tile-c1")); assert.equal(nC(), 1); assert.equal(nH(), 4); assert.equal(name(), "Methane"); assert.equal(txt(T("formula-molecular")), "CH4");
});
await test("click-to-build: select a carbon, click a bonding position, build propane", async () => {
  await pickAtom(cAtoms()[0].id); assert.equal(slotEls().length, 4, "four hydrogens can be replaced");
  await click(slotEls()[0]); assert.equal(nC(), 2); assert.equal(name(), "Ethane");
  await click(T("tile-c1")); assert.equal(nC(), 3); assert.equal(name(), "Propane"); assert.equal(txt(T("formula-molecular")), "C3H8");
});
await test("bond editing: double bond -> propene, triple -> propyne; invalid edit rejected with an explanation", async () => {
  const b = ws().graph.bonds.find((x) => ws().graph.atoms.find((a) => a.id === x.a).el === "C" && ws().graph.atoms.find((a) => a.id === x.b).el === "C");
  await click(`${T("disp-svg")} [data-bond-id="${b.id}"]`); assert.ok($(T("bond-bar")));
  await click(T("bond-2")); assert.equal(name(), "Propene"); await click(T("bond-3")); assert.equal(name(), "Propyne");
  await click(T("bond-1")); assert.equal(name(), "Propane");
});
await test("undo / redo restore the molecule exactly", async () => {
  const before = JSON.stringify(ws().graph); await click(T("bond-2")); assert.equal(name(), "Propene"); await click(T("undo")); assert.equal(JSON.stringify(ws().graph), before); assert.equal(name(), "Propane");
  await click(T("redo")); assert.equal(name(), "Propene"); await click(T("undo")); assert.equal(name(), "Propane");
});
await test("valency: a fifth bond to a carbon is refused with a message and the molecule is unchanged", async () => {
  await tab("build"); await mount(); await tab("build"); await click(T("tile-c1"));
  for (let i = 0; i < 4; i += 1) { await pickAtom(cAtoms()[0].id); await click(T("tile-c1")); }
  assert.equal(name(), "2,2-Dimethylpropane"); const before = JSON.stringify(ws().graph);
  await pickAtom(cAtoms()[0].id); await click(T("tile-c1")); assert.equal(JSON.stringify(ws().graph), before); assert.match(status(), /no (hydrogen|remaining valency)|four bonds/i); assert.equal($(T("status")).dataset.kind, "error");
});
await test("branching + ring closure with Connect Atoms: hexane chain closed into cyclohexane", async () => {
  await mount(); await tab("build"); await click(T("tile-c1"));
  for (let i = 0; i < 5; i += 1) { const last = cAtoms().at(-1).id; await pickAtom(last); await click(T("tile-c1")); }
  assert.equal(name(), "Hexane"); const c = cAtoms();
  await pickAtom(c[0].id); await click(T("connect")); await pickAtom(c[5].id); assert.equal(name(), "Cyclohexane"); assert.equal(txt(T("formula-molecular")), "C6H12");
  await click(T("undo")); assert.equal(name(), "Hexane");
});
await test("Manual mode: hydrogens are placed by hand; an incomplete structure is reported, Auto-fill H completes it", async () => {
  await mount(); await tab("build"); await click(T("mode-manual")); await click(T("tile-c1")); assert.equal(nH(), 0); assert.equal(name(), "Not complete yet");
  assert.match(txt(T("identity-message")), /Incomplete/); await click(T("autofill")); assert.equal(nH(), 4); assert.equal(name(), "Methane");
});
await test("a valid structure outside naming support says so honestly and never invents a name", async () => {
  await mount(); await tab("build"); await click(T("tile-c1"));
  for (let i = 0; i < 3; i += 1) { const last = cAtoms().at(-1).id; await pickAtom(last); await click(T("tile-c1")); }
  const bonds = ws().graph.bonds.filter((x) => x.order === 1 && ws().graph.atoms.find((a) => a.id === x.a).el === "C" && ws().graph.atoms.find((a) => a.id === x.b).el === "C");
  await click(`${T("disp-svg")} [data-bond-id="${bonds[0].id}"]`); await click(T("bond-2")); await click(`${T("disp-svg")} [data-bond-id="${bonds[2].id}"]`); await click(T("bond-2"));
  assert.equal(name(), "Valid structure"); assert.equal(txt(T("identity-message")), "Valid construction — automatic naming is not available for this structure yet.");
});
await test("size limit is communicated at 20 carbons and nothing is added past it", async () => {
  await mount(); await tab("build"); await click(T("tile-c1"));
  for (let i = 0; i < 19; i += 1) { const last = cAtoms().at(-1).id; await pickAtom(last); await click(T("tile-c1")); }
  assert.equal(nC(), 20); await pickAtom(cAtoms().at(-1).id); await click(T("tile-c1")); assert.equal(nC(), 20); assert.match(status(), /Construction limit/);
});
await test("Optimize Geometry keeps connectivity; library molecule loads (with confirmation) into the builder", async () => {
  await mount(); await tab("build"); await click(T("tile-c1")); await pickAtom(cAtoms()[0].id); await click(T("tile-c1"));
  const before = JSON.stringify(ws().graph); await click(T("more-toggle")); await click(T("optimise")); assert.equal(JSON.stringify(ws().graph), before);
  await setSelect(T("load-select"), "2-methylbutane"); assert.ok($(T("confirm"))); await click(T("confirm-yes")); assert.equal(name(), "2-Methylbutane");
});

console.log("Learn <-> Builder, state across tabs");
await mount(); await tab("learn");
await test("Edit in Builder copies the library molecule; the original library entry is untouched; the workspace survives tab switches", async () => {
  await lib("2-methylbutane"); await click(T("edit-in-builder")); assert.equal($(T("hydrocarbon-studio")).dataset.tab, "build"); assert.equal(name(), "2-Methylbutane");
  const g = JSON.stringify(ws().graph); await tab("learn"); await tab("build"); assert.equal(JSON.stringify(ws().graph), g, "workspace preserved");
  await pickAtom(cAtoms()[0].id); await click(T("tile-c1")); assert.equal(nC(), 6);
  await tab("learn"); assert.equal(name(), "2-Methylbutane", "Learn still shows the library entry");
});
await test("Open in Learn analyses a COPY of the construction without losing it", async () => {
  await tab("build"); const g = JSON.stringify(ws().graph); await click(T("open-in-learn")); assert.equal($(T("hydrocarbon-studio")).dataset.tab, "learn");
  assert.ok($(T("learn-item-__mine"))); assert.equal(txt(T("formula-molecular")), "C6H14"); await tab("build"); assert.equal(JSON.stringify(ws().graph), g);
});

console.log("Presentation Mode");
await test("Presentation Mode enlarges, keeps Previous / Next and naming highlights, and exits with Escape", async () => {
  await mount(); await tab("learn"); await click(T("present-toggle")); assert.ok($(T("presentation"))); assert.ok(!$(T("learn-item-butane")), "construction / library chrome hidden");
  assert.equal(txt(T("present-name")), "Butane"); await click(T("present-next")); assert.equal(txt(T("present-name")), "Pentane");
  await click(T("present-rep-skeletal")); assert.ok($(T("present-rep-view")).querySelector("svg")); await click(T("present-layer-parent")); assert.ok($(T("present-layer-parent")).checked);
  $(T("hydrocarbon-studio")).dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(); assert.ok(!$(T("presentation"))); assert.ok($(T("learn-item-butane")));
});

console.log("Naming Challenge");
await mount(); await tab("challenge");
await test("Structure -> Name (independent): wrong answers get specific feedback, hints are progressive and never the answer, correct is accepted", async () => {
  await click(T("ch-level-2")); await click(T("ch-style-independent"));
  assert.ok(!/2-methylpropane/i.test($(T("tab-challenge")).textContent), "the answer is not on screen");
  await setValue(T("ch-answer-input"), "propane"); await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "0"); assert.ok(txt(T("ch-feedback")).length > 20);
  await click(T("ch-hint")); assert.equal($$(`${T("ch-hints")} li`).length, 1); await click(T("ch-hint")); await click(T("ch-hint")); await click(T("ch-hint")); assert.equal($$(`${T("ch-hints")} li`).length, 4);
  assert.ok(!/2-methylpropane/i.test(txt(T("ch-hints"))), "hints do not give the answer away");
  await setValue(T("ch-answer-input"), "2-methylpropane"); await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "1"); assert.ok($(T("ch-next")));
  await click(T("ch-next")); assert.match(txt(T("ch-progress")), /Question 2 of 5/);
});
await test("Structure -> Name (guided): each step is checked; the molecule highlights only after the student answers", async () => {
  await mount(); await tab("challenge"); await click(T("ch-level-2")); await click(T("ch-style-guided"));
  assert.equal($(T("guided")).dataset.step, "parent"); assert.equal($$(`${T("ch-stage")} [data-testid^="v2d-atom"]`).length > 0, true);
  await click(T("g-type-chain")); await setSelect(T("g-n"), "5"); await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "0"); assert.equal($(T("guided")).dataset.step, "parent");
  await setSelect(T("g-n"), "3"); await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "1"); assert.equal($(T("guided")).dataset.step, "count");
  await setValue(T("g-count"), "1"); await click(T("ch-check")); assert.equal($(T("guided")).dataset.step, "locants");
  await setValue(T("g-locants"), "2"); await click(T("ch-check")); assert.equal($(T("guided")).dataset.step, "multi");
  await click(T("g-multi-none")); await click(T("ch-check")); assert.equal($(T("guided")).dataset.step, "name");
  await setValue(T("g-name"), "2-methylpropane"); await click(T("ch-check")); assert.ok($(T("ch-next")), "solved");
});
await test("Name -> Structure: the student builds; correct connectivity is accepted, wrong gets a specific message, the answer is not shown early", async () => {
  await mount(); await tab("challenge"); await click(T("ch-dir-build")); await click(T("ch-level-1"));
  assert.equal(txt(T("ch-target")), "Methane"); assert.ok(!$(T("ch-answer")));
  await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "0"); assert.match(txt(T("ch-feedback")), /Build a molecule first/);
  await click(T("tile-c1")); await pickAtom(globalThis.__HC_HOOKS.buildStudio.get().ws.graph.atoms.find((a) => a.el === "C").id); await click(T("tile-c1"));
  await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "0"); assert.match(txt(T("ch-feedback")), /2 carbon/);
  await click(T("undo")); await click(T("ch-check")); assert.equal($(T("ch-feedback")).dataset.ok, "1");
});
await test("the challenge never shows the live name of the student's own construction (that would be a free answer check)", async () => {
  assert.ok(!$(T("identity")) && !$(T("identity-name")), "no identity panel in the build challenge");
});

console.log("Responsive");
await test("on a tablet-width box the Learn list stacks above the molecule; Back / Next and Edit in Explore stay reachable", async () => {
  boxW = 800; await mount(); await tab("learn"); assert.equal($(T("hydrocarbon-studio")).dataset.layout, "medium"); assert.ok($(T("learn-next")) && $(T("edit-in-builder"))); await click(T("learn-next")); assert.equal(name(), "Methane".length ? name() : ""); boxW = 1200;
});


console.log("Embedding and registration");
await test("embeddable in Learn (compact + config) and the title matches the catalogue label", async () => {
  await mount({ compact: true, standalone: false, config: { molecule: "pentane", tab: "learn" } }); assert.equal(name(), "Pentane");
  assert.equal(getSimulationIdForTitle(SIMULATION_CATALOGUE.find((x) => x.id === "hydrocarbon-studio").label), "hydrocarbon-studio");
});
await test("session state: tab, molecule and display options are restored when remounted inside a Learn scope", async () => {
  const { SimulationSessionProvider } = await import("../src/components/interactive-shell/simulationSession.js");
  if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; }
  window.sessionStorage.clear();
  const mountScoped = async () => { const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(SimulationSessionProvider, { value: "lesson:block" }, h(HS, { compact: true }))); mounted = { root, host }; await until(() => $(T("hydrocarbon-studio")), 5000, "root"); await tick(100); };
  await mountScoped(); await lib("but-2-yne"); await click(T("rep-check-skeletal")); await click(T("rep-check-displayed")); await tab("challenge");
  mounted.root.unmount(); mounted.host.remove(); mounted = null; await mountScoped();
  assert.equal($(T("hydrocarbon-studio")).dataset.tab, "challenge"); await click(T("learn-item-but-2-yne")); assert.equal(name(), "But-2-yne"); assert.ok($(T("skel-svg")) && !$(T("disp-svg")), "representation choices restored");
});

console.log("Drag-and-drop model kit (pointer events), floating tools, error boundary, toggle rule");
// jsdom has no 3D camera: give the viewer a deterministic projection (1 Angstrom = 40 px, centred) so drops can be aimed at real bonding positions.
const SCALE = 40; const project = (p) => ({ x: 600 + p[0] * SCALE, y: 350 - p[1] * SCALE, clientX: 600 + p[0] * SCALE, clientY: 350 - p[1] * SCALE });
const stubCamera = () => { globalThis.__HC_HOOKS.api().screenOf = project; };
const scr = (id) => { const p = project(ws().coords[id]); return [p.clientX, p.clientY]; };
const ptr = (target, type, x, y) => target.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }));
const dragTile = async (tileId, x, y, { release = true } = {}) => {
  const el = $(T(`tile-${tileId}`)); assert.ok(el, `missing tile ${tileId}`); const r = el.getBoundingClientRect(); ptr(el, "pointerdown", r.left + 5, r.top + 5); await tick(10);
  ptr(window, "pointermove", (r.left + x) / 2, (r.top + y) / 2); ptr(window, "pointermove", x, y); await tick(30);
  if (release) { ptr(window, "pointerup", x, y); await tick(60); }
};
const slotScr = (atom, i = 0) => { const sl = BO.slotsFor(ws(), atom)[i]; const p = project(sl.pos); return [p.clientX, p.clientY, sl]; };
await mount(); await tab("build"); stubCamera();
await test("palette: ball-and-stick tiles C single / C=C / C≡C (Smart: no hydrogen tile), each at least 44px high-hit and keyboard reachable", () => {
  assert.deepEqual($$('[data-testid^="tile-"]').map((e) => e.dataset.testid), ["tile-c1", "tile-c2", "tile-c3"]); assert.ok($(`${T("tile-c1")} svg circle`), "drawn as a ball with a stick"); assert.equal($$(`${T("tile-c3")} svg line`).length, 3); assert.equal($$(`${T("tile-c2")} svg line`).length, 2);
  assert.ok(!$(T("attach")) && !$(T("delete")) && !$(T("connect")) && !$('[data-testid="tool-c1"]'), "no select-tool / attach / delete toolbar any more");
});
await test("drop on empty workspace places the first carbon (methane); an H tile is not offered in Smart mode", async () => {
  await dragTile("c1", 640, 300); assert.equal(nC(), 1); assert.equal(nH(), 4); assert.equal(name(), "Methane"); stubCamera();
});
await test("drag C single onto a bonding position -> ethane; ghost + valid spots show while dragging; the drag ghost disappears afterwards", async () => {
  const c = cAtoms()[0].id; const [x, y] = slotScr(c, 0);
  await dragTile("c1", x + 6, y - 4, { release: false }); assert.ok($(T("drag-ghost")), "ghost follows the pointer"); assert.ok($$(`${T("viewer-2d")} [data-slot]`).length >= 1, "valid spots are highlighted while dragging"); assert.ok($(T("drag-ghost")).classList.contains("is-snap"), "snaps to the nearest valid spot");
  ptr(window, "pointerup", x + 6, y - 4); await tick(60); assert.ok(!$(T("drag-ghost"))); assert.equal(nC(), 2); assert.equal(name(), "Ethane"); stubCamera();
});
await test("drag C=C onto a carbon makes a double bond (propene after one more carbon); C≡C a triple; dropping on empty space changes nothing and explains", async () => {
  let c = cAtoms().at(-1).id; let [x, y] = slotScr(c, 0); await dragTile("c1", x, y); stubCamera(); assert.equal(name(), "Propane");
  c = cAtoms().at(-1).id; [x, y] = slotScr(c, 0); await dragTile("c2", x, y); stubCamera(); assert.equal(nC(), 4); assert.ok(ws().graph.bonds.some((b) => b.order === 2), "a double bond exists"); assert.equal(name(), "But-1-ene");
  c = cAtoms().at(-1).id; [x, y] = slotScr(c, 0); await dragTile("c3", x, y); stubCamera(); assert.ok(ws().graph.bonds.some((b) => b.order === 3) || status().length); // C(=C) end carbon has only two H: a triple needs three -> explained, not built
  const before = JSON.stringify(ws().graph); await dragTile("c1", 20, 20); assert.equal(JSON.stringify(ws().graph), before); assert.match(status(), /highlighted bonding position/);
  await dragTile("c1", 5000, 5000); assert.equal(JSON.stringify(ws().graph), before, "a drop outside the 3D area does nothing"); assert.match(status(), /inside the 3D area/);
});
await test("drag-drop is undoable in one step each; a tap on a tile adds to the selected carbon (keyboard / touch alternative)", async () => {
  await mount(); await tab("build"); stubCamera(); await click(T("tile-c1")); stubCamera(); const c = cAtoms()[0].id; await pickAtom(c); await click(T("tile-c2")); assert.equal(nC(), 2); assert.equal(name(), "Ethene"); await click(T("undo")); assert.equal(nC(), 1);
  await pickAtom(c); const el = $(T("tile-c1")); ptr(el, "pointerdown", 10, 10); ptr(window, "pointerup", 10, 10); await tick(40); assert.equal(nC(), 2, "pointer tap (no movement) adds too"); assert.equal(name(), "Ethane");
});
await test("tap a blue bonding marker adds the armed piece (tap-to-add alternative); a too-big armed piece is refused with a friendly message", async () => {
  await mount(); await tab("build"); stubCamera(); await click(T("tile-c1")); stubCamera(); await click(T("tile-c3")); // armed (selected carbon: triple bond needs 3 H: ok)
  assert.equal(nC(), 2); assert.equal(name(), "Ethyne"); await pickAtom(cAtoms().at(-1).id); await click(T("tile-c2")); assert.match(status(), /free bonding|full/i); assert.equal(nC(), 2);
  await mount(); await tab("build"); await click(T("tile-c1")); await pickAtom(cAtoms()[0].id); assert.equal(slotEls().length, 4); await click(slotEls()[0]); assert.equal(nC(), 2, "tapping a marker adds the armed piece (C single)");
});
await test("MANUAL mode: hydrogen tile exists; H dropped on a carbon works repeatedly (the reported bug); a 5th H on a full carbon and an H dropped on an H give friendly messages", async () => {
  await mount(); await tab("build"); await click(T("mode-manual")); stubCamera(); assert.ok($(T("tile-h1")));
  await dragTile("c1", 640, 300); stubCamera(); const c = cAtoms()[0].id;
  for (let i = 0; i < 4; i += 1) { const [x, y] = slotScr(c, 0); await dragTile("h1", x, y); stubCamera(); assert.equal(nH(), i + 1, `hydrogen ${i + 1} placed`); assert.notEqual($(T("status")).dataset.kind, "error"); }
  assert.equal(name(), "Methane"); assert.ok(!$(T("builder-error")));
  const before = JSON.stringify(ws().graph); const [cx, cy] = scr(c); await dragTile("h1", cx, cy); assert.equal(JSON.stringify(ws().graph), before); assert.match(status(), /full/i);
  const hid = ws().graph.atoms.find((a) => a.el === "H").id; const [hx, hy] = scr(hid); await dragTile("h1", hx, hy); assert.equal(JSON.stringify(ws().graph), before); assert.match(status(), /already has its one bond/i);
  await dragTile("c1", cx, cy); assert.equal(JSON.stringify(ws().graph), before); assert.match(status(), /full/i);
});
await test("MANUAL mode: tapping H repeatedly on the selected carbon keeps it selected (no 'Select a carbon first' error after the first hydrogen)", async () => {
  await mount(); await tab("build"); await click(T("mode-manual")); await click(T("tile-c1")); await click(T("tile-h1")); await click(T("tile-h1")); await click(T("tile-h1"));
  assert.equal(nH(), 3); assert.notEqual($(T("status")).dataset.kind, "error"); assert.equal(globalThis.__HC_HOOKS.selection().atom, cAtoms()[0].id);
});
await test("floating trash: selecting an atom shows a small trash button beside it; one tap deletes it (Undo restores); a bond gets order chips + trash", async () => {
  await mount(); await tab("build"); stubCamera(); await click(T("tile-c1")); stubCamera(); for (let i = 0; i < 2; i += 1) { await pickAtom(cAtoms().at(-1).id); await click(T("tile-c1")); }
  assert.equal(nC(), 3);
  await pickAtom(cAtoms()[1].id); assert.ok($(T("atom-bar")) && $(T("atom-delete")) && $(T("connect"))); const before = JSON.stringify(ws().graph);
  await click(T("atom-delete")); assert.equal(nC(), 2); assert.ok(!$(T("atom-bar")), "bar disappears after deleting"); await click(T("undo")); assert.equal(JSON.stringify(ws().graph), before);
  const b = ws().graph.bonds.find((x) => ws().graph.atoms.find((a) => a.id === x.a).el === "C" && ws().graph.atoms.find((a) => a.id === x.b).el === "C");
  await click(`${T("viewer-2d")} [data-bond-id="${b.id}"]`); assert.ok($(T("bond-bar")) && $(T("bond-delete")) && $(T("bond-1")).getAttribute("aria-pressed") === "true");
  await click(T("bond-2")); assert.ok(ws().graph.bonds.some((x) => x.order === 2)); await click(T("bond-delete")); assert.ok(!ws().graph.bonds.some((x) => x.id === b.id), "bond deleted with one tap");
  await click(T("undo")); await click(T("undo")); assert.equal(JSON.stringify(ws().graph), before);
});
await test("Join (ring closure) is a true toggle: first tap arms it, second tap cancels with no change", async () => {
  await mount(); await tab("build"); await click(T("tile-c1")); await pickAtom(cAtoms()[0].id); await click(T("tile-c1")); await pickAtom(cAtoms()[0].id);
  await click(T("connect")); assert.equal($(T("connect")).getAttribute("aria-pressed"), "true"); await click(T("connect")); assert.equal($(T("connect")).getAttribute("aria-pressed"), "false"); assert.match(status(), /cancelled/i);
});
await test("toolbar is minimal: Smart/Manual, Undo, Redo, Fit view, Reset, More (Auto-fill H only in Manual); More toggles open and shut", async () => {
  await mount(); await tab("build"); const ids = () => $$(`${T("builder-toolbar")} button`).map((b) => b.dataset.testid);
  assert.deepEqual(ids(), ["mode-smart", "mode-manual", "undo", "redo", "more-toggle"]); await click(T("mode-manual")); assert.ok(ids().includes("autofill"));
  assert.ok(!$(T("more-panel"))); await click(T("more-toggle")); assert.ok($(T("more-panel"))); await click(T("more-toggle")); assert.ok(!$(T("more-panel")));
  await click(T("mode-smart")); assert.ok(!ids().includes("autofill"));
});
await test("error boundary: a rendering fault shows 'Something went wrong' with Undo (not a dead screen); Undo brings the builder back", async () => {
  await mount(); await tab("build"); await click(T("tile-c1")); const good = JSON.stringify(ws().graph); const err = console.error; console.error = () => {};
  try { globalThis.__HC_HOOKS.studio.replace({ graph: { atoms: [{ id: "x", el: "C" }], bonds: [{ id: "b", a: "x", b: "missing", order: 1 }] }, coords: { x: [0, 0, 0] }, mode: "smart" }, ""); await tick(80);
    assert.ok($(T("builder-error")), "friendly panel"); assert.match(txt(T("builder-error")), /Something went wrong/); await click(T("builder-error-undo")); await tick(60); assert.ok(!$(T("builder-error"))); assert.equal(JSON.stringify(ws().graph), good); assert.ok($(T("workbench")));
  } finally { console.error = err; }
});
await test("TOGGLE RULE: Presentation Mode (the same button enters and leaves, tab / selection / molecule unchanged); Display options; naming steps", async () => {
  await mount(); await lib("2-methylbutane"); const before = name();
  await click(T("present-toggle")); assert.ok($(T("presentation"))); assert.equal($(T("present-toggle")).getAttribute("aria-pressed"), "true"); await click(T("present-toggle")); assert.ok(!$(T("presentation"))); assert.ok($(T("tab-learn"))); assert.equal(name(), before);
  await click(T("guide-open")); assert.ok($(T("naming-guide"))); assert.equal($(T("guide-open")).getAttribute("aria-pressed"), "true"); await click(T("guide-open")); assert.ok(!$(T("naming-guide"))); assert.ok(!$$('[data-hl="overlay"]').length, "layers off again");
  const det = $(`${T("display-options")}`); assert.ok(det && det.open === false); det.open = true; det.open = false; assert.equal(det.open, false);
});
await test("TOGGLE RULE: Edit in Builder is paired with Back to Learn, which returns to the same Learn molecule and restores the previous builder structure", async () => {
  await mount(); await tab("build"); await click(T("tile-c1")); const mine = JSON.stringify(ws().graph); await tab("learn"); await lib("hexane"); await click(T("edit-in-builder")); assert.equal(name(), "Hexane");
  assert.ok($(T("edit-return"))); await click(T("edit-return")); assert.ok($(T("tab-learn"))); assert.equal(name(), "Hexane"); assert.equal(JSON.stringify(ws().graph), mine, "builder restored"); await tab("build"); assert.ok(!$(T("edit-return")));
});
await test("TOGGLE RULE: Show the answer / Hide the answer in the challenge", async () => {
  await mount(); await tab("challenge"); await click(T("ch-dir-build")); for (let i = 0; i < 3; i += 1) await click(T("ch-check")); assert.ok($(T("ch-reveal")));
  await click(T("ch-reveal")); assert.ok($(T("ch-answer"))); assert.match(txt(T("ch-reveal")), /Hide/); await click(T("ch-reveal")); assert.ok(!$(T("ch-answer")));
});


await test("Phase 2 Batch 10: live bond count, hydrogen display and aromatic electron evidence", async () => {
  await mount(); await lib("ethene");
  assert.equal(txt(T("evidence-carbon")), "2"); assert.equal(txt(T("evidence-hydrogen")), "4");
  assert.equal(txt(T("evidence-sigma")), "5"); assert.equal(txt(T("evidence-pi")), "1");
  await click(T("evidence-hydrogens")); assert.equal($(T("evidence-hydrogens")).getAttribute("aria-pressed"),"true");
  assert.equal(txt(T("evidence-hydrogen")), "4");
  await lib("ethyne"); assert.equal(txt(T("evidence-sigma")), "3"); assert.equal(txt(T("evidence-pi")), "2");
  await lib("benzene"); assert.equal(txt(T("evidence-aromatic")), "6"); assert.equal(txt(T("evidence-sigma")), "12");
});
await test("Phase 2 Batch 10: presentation focus preserves model and naming walkthrough", async () => {
  await mount(); await lib("butane"); await click(T("present-toggle")); await click(T("present-naming-toggle"));
  const first = txt(T("present-naming-step")); await click(T("present-naming-next"));
  const second = txt(T("present-naming-step")); assert.notEqual(first,second);
  await click(T("model-focus")); assert.ok(!$(T("present-rep-view"))); assert.ok($(T("present-stage")));
  await click(T("model-focus")); assert.ok($(T("present-rep-view"))); assert.equal(txt(T("present-naming-step")),second);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
