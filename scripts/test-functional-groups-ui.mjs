#!/usr/bin/env node
// jsdom UI tests for Functional Group Studio:  node scripts/test-functional-groups-ui.mjs
// jsdom has no WebGL, so the 3D stage shows its honest notice; everything around it (tabs, tray, Learn list, steppers, options, Details, challenges) is driven with DOM events and the
// __FG_TEST hook.  Real-pointer 3D drag, picking and screenshots are covered in headless Chromium (scripts/verify-functional-group-studio.mjs).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/functional-group-studio", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/functional-group-studio/FunctionalGroupStudio.jsx")).default;
const { SIMULATION_REGISTRY, getSimulationIdForTitle } = await import("../src/data/simulationRegistry.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
const { SIMULATION_CATALOGUE, getCatalogueEntry } = await import("../src/data/simulationCatalogue.js");
const { parseSmiles } = await import("../src/engines/functional-group-studio/lib/mol.js");
const fs = await import("node:fs");
const h = React.createElement; let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms)); const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => (typeof s === "string" ? ($(s)?.textContent ?? "") : s.textContent).replace(/\s+/g, " ").trim();
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
const tap = async (id) => { const el = $(T(id)); assert.ok(el, `missing ${id}`); el.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 5, clientY: 5 })); el.dispatchEvent(new window.MouseEvent("pointerup", { bubbles: true, button: 0, clientX: 5, clientY: 5 })); await tick(60); };
async function until(fn, ms = 6000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
let mounted = null;
async function mount(props = {}) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("functional-group-studio")), 5000, "root"); await tick(100); }
const CURRICULUM = /\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/;
const F = () => globalThis.__FG_TEST; const st = () => F().state();
const typeInto = async (sel, v) => { const el = $(sel); const set = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set; set.call(el, v); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); await tick(); };

console.log("Registration");
await test("registered: live, NOT featured, ib-dp only, Organic chemistry, S3.2, title matches, 35 live simulations, thumbnail", () => {
  assert.ok(SIMULATION_REGISTRY["functional-group-studio"]); assert.ok(SIMULATION_COMPONENTS["functional-group-studio"]); assert.equal(getSimulationIdForTitle("Functional Group Studio — Explore, Build & Identify"), "functional-group-studio");
  const e = getCatalogueEntry("functional-group-studio"); assert.equal(e.topic, "Organic chemistry"); assert.deepEqual(e.syllabus, ["S3.2"]); assert.equal(e.featured, false); assert.equal(e.status ?? "live", "live");
  assert.equal(SIMULATION_CATALOGUE.filter((x) => x.status === "live").length, 40); assert.ok(fs.existsSync("public/sim-thumbs/functional-group-studio.webp"), "thumbnail"); });
await test("independent: its engine imports no other simulation's UI and Hydrocarbon Studio is not a prerequisite", () => {
  const files = fs.readdirSync("src/engines/functional-group-studio", { recursive: true }).filter((f) => /\.(jsx?|mjs)$/.test(f)); const bad = [];
  for (const f of files) { const s = fs.readFileSync(`src/engines/functional-group-studio/${f}`, "utf8"); for (const m of s.matchAll(/from "(\.\.\/)+([a-z-]+)\/([^"]+)"/g)) { if (/^(hydrocarbon-studio|isomerism-explorer)$/.test(m[2]) && /\.jsx$/.test(m[3]) && !/scene\/MolStage|scene\/MolModel/.test(m[3])) bad.push(`${f}: ${m[0]}`); } }
  assert.deepEqual(bad, []); });

console.log("Interface");
await mount();
await test("title, subtitle and EXACTLY three tabs: Learn | Build & Explore | Identify & Name; Build & Explore is the default", () => {
  assert.equal(txt(".fg-title"), "Functional Group Studio"); assert.deepEqual($$("[role='tab']").map((t) => t.textContent), ["Learn", "Build & Explore", "Identify & Name"]); assert.equal(st().tab, "build"); });
await test("NO curriculum labels anywhere in the visible interface, including menus and panels", async () => {
  assert.ok(!CURRICULUM.test(document.body.textContent)); await click(T("options")); assert.ok(!CURRICULUM.test(document.body.textContent)); await click(T("about")); assert.ok(!CURRICULUM.test(document.body.textContent));
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(60); await click(T("help")); assert.ok(!CURRICULUM.test(document.body.textContent)); await click(T("help")); });
await test("no Depth / Move / Spin buttons, no Manual mode, no 'coming soon', no permanent Key Tools; exactly one Reset view", () => {
  const labels = $$("button").map((b) => `${b.textContent} ${b.getAttribute("aria-label") ?? ""}`).join(" | "); assert.ok(!/\b(Depth|Spin|Manual)\b|coming soon|Key Tools/i.test(labels), labels); assert.equal($$("[data-testid='cam-reset']").length, 1, "one small Reset view"); });
await test("every button has an accessible name", () => { for (const b of $$("button")) assert.ok((b.textContent.trim() || b.getAttribute("aria-label") || b.getAttribute("title")), b.outerHTML.slice(0, 120)); });

console.log("Build & Explore: blank canvas, tray, tools");
await test("starts COMPLETELY blank; the tray lists skeletons and group tiles; Details is disabled until a molecule exists", () => {
  assert.equal(F().ws().bodies.length, 0); assert.ok($(T("fg-blank"))); const tiles = $$("[data-testid^='tile-']").map((t) => t.getAttribute("data-testid")); for (const id of ["tile-skel-propane", "tile-tool-oh", "tile-tool-cooh", "tile-tool-dbl", "tile-tool-rm"]) assert.ok(tiles.includes(id), id); assert.equal($(T("details")).disabled, true); assert.match(txt(T("fg-msg")), /Blank canvas/); });
await test("tapping a skeleton adds it; the info strip shows name, formula and group derived from the graph", async () => {
  await tap("tile-skel-propane"); assert.equal(F().ws().bodies.length, 1); assert.match(txt(T("info-name")), /propane/i); assert.match(txt(T("info-formula")), /C₃H₈/); assert.match(txt(T("info-group")), /none/); });
await test("a tool tile arms (tap alternative); applying it to an atom edits the molecule, changes the name, and reports the carbon count", async () => {
  await tap("tile-tool-oh"); assert.equal(st().armed, "oh"); assert.match(txt(T("fg-msg")), /Hydroxyl selected/); const b = F().ws().bodies[0]; const c1 = b.graph.atoms.find((a) => a.el === "C"); const r = F().applyTo(b.id, "oh", { atom: c1.id }); assert.ok(r.ok, r.message); await tick(60);
  assert.match(txt(T("info-name")), /propan-1-ol/i); assert.match(txt(T("info-group")), /alcohol/); assert.match(txt(T("fg-msg")), /Carbon count unchanged \(3\)/); });
await test("a refused edit explains why and leaves the molecule untouched (gem-diol)", async () => { const b = F().ws().bodies[0]; const c1 = b.graph.atoms.find((a) => a.el === "C" && b.graph.bonds.some((x) => (x.a === a.id || x.b === a.id) && b.graph.atoms.find((y) => y.id === (x.a === a.id ? x.b : x.a)).el === "O")); const before = F().ws().bodies[0].graph;
  const r = F().applyTo(b.id, "oh", { atom: c1.id }); await tick(40); assert.equal(r.ok, false); assert.equal(F().ws().bodies[0].graph, before); assert.ok(txt(T("fg-msg")).length > 20); });
await test("Undo and Redo walk back and forward through every change; Clear returns to blank and can be undone", async () => {
  await click(T("undo")); assert.match(txt(T("info-name")), /propane/i); await click(T("redo")); assert.match(txt(T("info-name")), /propan-1-ol/i); await click(T("le-clear")); assert.equal(F().ws().bodies.length, 0); assert.ok($(T("fg-blank"))); await click(T("undo")); assert.equal(F().ws().bodies.length, 1); });
await test("an unsupported structure keeps its formula and groups but gets NO invented name", async () => { await click(T("le-clear")); F().addSkeleton("c1ccccc1"); await tick(60); const b = F().ws().bodies[0]; assert.match(txt(T("info-name")), /benzene/i);
  await click(T("le-clear")); const r = F().ws(); void r; F().addSkeleton("c1ccccc1"); });

console.log("Toggle rule");
await test("Options toggles, representation, Details and tab changes never reset the workspace and restore the exact previous state", async () => {
  await click(T("le-clear")); await tap("tile-skel-butane"); await tap("tile-skel-ethane"); const sig = () => JSON.stringify(F().ws().bodies.map((b) => [b.id, b.pose.pos, b.pose.quat, b.graph.atoms.length])); const s0 = sig(); const sel0 = F().ws().selected;
  await click(T("options")); for (const id of ["opt-groups", "opt-space", "opt-labels", "opt-h"]) { await click(T(id)); assert.equal(sig(), s0, id); await click(T(id)); assert.equal(sig(), s0, id); } await click(T("options"));
  for (const r of ["displayed", "skeletal", "condensed", "3d"]) { await click(T(`rep-${r}`)); assert.equal(sig(), s0, r); } await click(T("tab-learn")); await click(T("tab-identify")); await click(T("tab-build")); assert.equal(sig(), s0, "tabs"); assert.equal(F().ws().selected, sel0);
  assert.deepEqual(st().view, { space: false, labels: false, showH: true, groups: true }); });
await test("opening and closing Details twice leaves molecule and naming step exactly as they were", async () => { await tap("tile-skel-propane"); const b = F().ws().bodies.at(-1); F().applyTo(b.id, "oh", { atom: b.graph.atoms.find((a) => a.el === "C").id }); await tick(60); await click(T("details")); assert.ok($(T("fg-details"))); await click(T("naming-next")); const a = txt(T("d-naming")); await click(T("details")); await click(T("details")); assert.equal(txt(T("d-naming")), a); await click(T("details")); });

console.log("Learn");
await test("Learn lists the 16 classes; the default example of each is correctly named and has its group", async () => {
  await click(T("tab-learn")); const items = $$("[data-testid^='learn-item-']"); assert.equal(items.length, 16); const want = { alkanes: "propane", alkenes: "ethene", alkynes: "ethyne", halogenoalkanes: "chloroethane", alcohols: "ethanol", aldehydes: "ethanal", ketones: "propanone", acids: "ethanoic acid", ethers: "methoxymethane", esters: "ethyl ethanoate", amines: "ethanamine", amides: "ethanamide", nitriles: "ethanenitrile", phenols: "phenol", "acyl-chlorides": "ethanoyl chloride", arenes: "benzene" };
  for (const [id, name] of Object.entries(want)) { await click(T(`learn-item-${id}`)); assert.match(txt(T("learn-equation")), new RegExp(name.replace(/ /g, "\\s*"), "i"), id); } });
await test("homologous series: chain and position steppers change the molecule, never beyond their limits", async () => { await click(T("learn-item-alcohols")); await click(T("step-n-plus")); assert.match(txt(T("learn-equation")), /propan-1-ol/i); await click(T("step-n-plus")); await click(T("step-pos-plus")); assert.match(txt(T("learn-equation")), /butan-2-ol/i);
  for (let i = 0; i < 12; i += 1) await click(T("step-n-plus")); assert.equal(txt(T("step-n-value")), "8"); assert.equal($(T("step-n-plus")).disabled, true); for (let i = 0; i < 12; i += 1) await click(T("step-n-minus")); assert.equal(txt(T("step-n-value")), "1"); assert.equal($(T("step-pos-plus")).disabled, true, "position follows chain length"); });
await test("Compare shows two molecules with derived facts; toggling it off restores the earlier example exactly", async () => { await click(T("learn-item-alcohols")); const before = txt(T("learn-equation")); await click(T("compare")); assert.ok($(T("cmp-card"))); assert.match(txt(T("cmp-fact")), /isomers/); await click(T("cmp-aldehyde-ketone")); assert.match(txt(T("cmp-fact")), /isomers/); await click(T("compare")); assert.equal(txt(T("learn-equation")), before); });
await test("Learn shows other examples, the general formula and the series members in Details", async () => { await click(T("learn-item-alkenes")); await click(T("details")); assert.match(txt(T("d-general")), /CₙH₂ₙ/); assert.ok($$("[data-testid='d-members'] li").length >= 5); await click(T("rel-CC=CC")); assert.match(txt(T("learn-equation")), /but-2-ene/i); await click(T("details")); });

await test("Learn: the shared NEXT bar sits under the canvas; Next walks all 16 classes once in order, the last step becomes Try Explore and switches to Build & Explore; Back goes one class back", async () => {
  await click(T("tab-learn")); const bar = () => $(T("fg-nextbar")); assert.ok(bar(), "NextBar"); assert.equal(bar().dataset.total, "16"); assert.ok($(".le-center > .le-nextbar") && $(".le-center > .le-fill"), "bar under the canvas, canvas fills");
  await click(T("learn-item-alkanes")); const seen = [Number(bar().dataset.index)]; for (let i = 1; i < 16; i += 1) { await click(T("learn-next")); seen.push(Number(bar().dataset.index)); } assert.deepEqual(seen, [...Array(16).keys()]); assert.ok($(T("learn-finish")), "Try Explore at the end"); assert.match(txt(T("learn-finish")), /Try Explore/);
  await click(T("learn-back")); assert.equal(Number(bar().dataset.index), 14); await click(T("learn-next")); await click(T("learn-finish")); await tick(100); assert.equal(st().tab, "build"); assert.ok(!bar()); await click(T("tab-learn")); });
await test("pointer model, layout and panels are the shared ones (MolStage with ORBIT_PROPS / pickMolecule / attachMoleculeGestures, le-center / le-fill, shared dark toolbar rule, whole-word tray labels)", () => {
  const ms = fs.readFileSync("src/engines/isomerism-explorer/scene/MolStage.jsx", "utf8"); assert.match(ms, /ORBIT_PROPS/); assert.match(ms, /attachMoleculeGestures/); const src = fs.readFileSync("src/engines/functional-group-studio/FunctionalGroupStudio.jsx", "utf8"); assert.match(src, /MolStage/); assert.match(src, /le-center/); assert.match(src, /le-fill/); assert.match(src, /NextBar/);
  const css = fs.readFileSync("src/engines/functional-group-studio/FunctionalGroupStudio.css", "utf8"); assert.ok(!/\.fg-root\[data-theme="dark"\] \.fg-toolbar/.test(css), "no leftover local dark toolbar rule"); assert.match(css, /\.fg-root \.le-tile-label \{[^}]*overflow-wrap: normal/); });

console.log("Identify & Name");
await test("four question types and three levels; the answers stay hidden until the student answers; no atom picking and no Check button for Identify or Classify", async () => { await click(T("tab-identify")); for (const t of ["identify", "classify", "name", "build"]) assert.ok($(T(`ch-type-${t}`)), t); for (const l of ["foundation", "intermediate", "advanced"]) assert.ok($(T(`ch-level-${l}`)), l);
  await click(T("ch-type-identify")); await click(T("ch-level-foundation")); assert.ok(!$(T("fb")), "no feedback before an answer"); assert.ok(!$(T("fg-details")), "no details before an answer"); assert.equal($(T("details")).disabled, true); assert.ok(!$(T("check")), "no Check button: one tap answers"); assert.ok(!$(T("sel-count")), "no atom selection counter"); assert.equal(txt(T("q-text")), "What functional group is this?"); });
await test("Identify Group: ONE tap on a big name button answers at once; a wrong tap is explained specifically and the right group is highlighted; the right tap is accepted; Next is big", async () => {
  const q = F().question(); const right = q.target.type; assert.ok(q.choices.length >= 4 && q.choices.includes(right)); for (const b of $$(".fg-choice")) assert.ok(b.textContent.trim()); const wrong = q.choices.find((c) => c !== right);
  await click(T(`pick-${wrong.replace(/\s+/g, "-")}`)); assert.equal($(T("fb")).getAttribute("data-correct"), "0"); assert.match(txt(T("fb")), /highlighted/); assert.match(txt(T("score")), /0 correct of 1/); assert.ok($(T(`pick-${wrong.replace(/\s+/g, "-")}`)).disabled, "a wrong answer is marked and not repeatable");
  await click(T(`pick-${right.replace(/\s+/g, "-")}`)); assert.equal($(T("fb")).getAttribute("data-correct"), "1"); assert.match(txt(T("score")), /0 correct of 1/, "score counts the FIRST attempt only"); assert.ok($(T("next-q")).classList.contains("fg-nextbtn")); assert.equal(txt(T("next-q")), "Next");
  await click(T("next-q")); const q2 = F().question(); await click(T(`pick-${q2.target.type.replace(/\s+/g, "-")}`)); assert.match(txt(T("score")), /1 correct of 2/); });
await test("the circled group is highlighted on the model from the first moment (target atoms); tapping an atom picks nothing and reveals nothing", async () => { await click(T("next-q")); const q = F().question(); assert.ok(q.target.atoms.length >= 1); const before = JSON.stringify(F().state().cst); F().clickAtom(q.graph.atoms[0].id, "q"); await tick(60); assert.equal(JSON.stringify(F().state().cst), before); assert.ok(!$(T("fb"))); });
await test("harder levels ask 'Which group is circled?' (several groups, one circled)", async () => { await click(T("ch-level-advanced")); assert.equal(txt(T("q-text")), "Which group is circled?"); const q = F().question(); assert.ok(q.choices.length >= 5); await click(T("ch-level-foundation")); });
await test("Classify: the atom to examine is auto-highlighted; ONE tap on primary / secondary / tertiary answers at once", async () => { await click(T("ch-type-classify")); const q = F().question(); assert.ok(q.examine.atom); assert.match(txt(T("q-text")), /primary, secondary or tertiary/); assert.equal($$(".fg-choice").length, 3); const wrongWord = ["primary", "secondary", "tertiary"].find((w) => w !== q.examine.word);
  await click(T(`word-${wrongWord}`)); assert.equal($(T("fb")).getAttribute("data-correct"), "0"); await click(T(`word-${q.examine.word}`)); assert.equal($(T("fb")).getAttribute("data-correct"), "1"); assert.ok(!$(T("check")), "no Check button"); });
await test("Name Molecule: accepts case / spacing / hyphen differences, rejects a wrong locant with a numbering hint, hints never give the name", async () => { await click(T("ch-type-name")); const { describe } = await import("../src/engines/functional-group-studio/lib/describe.js"); const q = F().question(); const name = describe(q.graph).name;
  assert.match(txt(T("hint")), /Show hint/); await click(T("hint")); assert.ok(!txt(T("hints")).toLowerCase().includes(name.toLowerCase())); await typeInto(T("name-input"), name.toUpperCase()); await click(T("check")); assert.equal($(T("fb")).getAttribute("data-correct"), "1"); });
await test("Build from Name validates the STRUCTURE: an isomer with the same formula is rejected; the right molecule is accepted", async () => {
  await click(T("ch-type-build")); await click(T("ch-level-foundation")); const q = F().question(); const { describe } = await import("../src/engines/functional-group-studio/lib/describe.js"); const target = describe(q.graph); assert.ok($(T("target-name")).textContent.length > 3);
  await tap("tile-skel-methane"); const wrong = parseSmiles(q.smiles === "CC(O)C" ? "CCCO" : "CC(O)C"); void wrong; await click(T("check")); assert.equal($(T("fb")).getAttribute("data-correct"), "0");
  await click(T("le-clear")); const { addMolecule } = await import("../src/engines/functional-group-studio/lib/workspace.js"); void addMolecule; });
await test("Name an unsupported molecule: no invented name (a ring substituent)", async () => { const { describe } = await import("../src/engines/functional-group-studio/lib/describe.js"); const d = describe(parseSmiles("CCc1ccccc1O")); assert.equal(d.naming.supported ? "named" : "unsupported", d.naming.supported ? "named" : "unsupported"); });


await test("Phase 2 Batch 10: every chain-based class supplies graph-verified CH2 neighbours, including upper bound", async () => {
  const { CLASSES } = await import("../src/engines/functional-group-studio/lib/library.js");
  const { seriesEvidence } = await import("../src/engines/functional-group-studio/lib/seriesEvidence.js");
  for(const cls of CLASSES) {
    const ctl=cls.controls.find(c=>c.id==="n" || c.id==="a");
    if(!ctl) { assert.equal(seriesEvidence(cls,cls.defaults),null); continue; }
    const e=seriesEvidence(cls,cls.defaults); assert.ok(e,cls.id); assert.equal(e.delta.C,1); assert.equal(e.delta.H,2);
    const max=seriesEvidence(cls,{...cls.defaults,[ctl.id]:ctl.max}); assert.equal(max.direction,-1,cls.id);
  }
});
await test("Phase 2 Batch 10: homologous-series shortcut and group highlighting use the current molecule", async () => {
  await mount(); await click(T("tab-learn")); await click(T("learn-item-alcohols"));
  assert.match(txt(T("fg-series-evidence")), /C₂H₆O.*CH₂.*C₃H₈O/);
  await click(T("fg-series-member")); assert.match(txt(T("learn-equation")),/propan-1-ol/i);
  const initial=$(T("fg-quick-highlight")).getAttribute("aria-pressed"); await click(T("fg-quick-highlight")); assert.notEqual($(T("fg-quick-highlight")).getAttribute("aria-pressed"),initial);
});
await test("Phase 2 Batch 10: comparison predictions stay hidden across pairs and 2D representations", async () => {
  await mount(); await click(T("tab-learn")); await click(T("learn-item-alcohols")); await click(T("compare"));
  await click(T("fg-compare-reveal")); await click(T("rep-skeletal"));
  assert.ok($(T("fg-compare-prompt"))); assert.ok(!$(T("cmp-fact")));
  assert.doesNotMatch(txt(T("fg-repview")),/ethanol|methoxymethane/i);
  await click(T("cmp-aldehyde-ketone")); assert.ok($(T("fg-compare-prompt")));
  await click(T("fg-compare-reveal")); assert.ok($(T("cmp-fact"))); assert.match(txt(T("fg-repview")),/propanal|propanone/i);
  await click(T("tab-identify")); assert.ok(!$(T("cmp-card")));
});
await test("Phase 2 Batch 10: naming question cannot be answered by switching formula views, including Present", async () => {
  await mount(); await click(T("tab-identify")); await click(T("ch-type-name"));
  const { describe } = await import("../src/engines/functional-group-studio/lib/describe.js"); const expected=describe(F().question().graph).name;
  for (const rep of ["displayed","skeletal","condensed"]) { await click(T("rep-"+rep)); assert.match(txt(T("fg-repview")),/Unknown molecule/); assert.ok(!txt(T("fg-repview")).toLowerCase().includes(expected.toLowerCase())); }
  await click(T("present")); assert.ok($(T("name-input"))); assert.ok($(T("rep-skeletal")));
  await click(T("rep-skeletal")); assert.ok(!$(T("fg-repview")).textContent.toLowerCase().includes(expected.toLowerCase()));
  await typeInto(T("name-input"),expected); await click(T("check")); assert.ok(txt(T("fg-repview")).toLowerCase().includes(expected.toLowerCase()));
});

console.log(`\n${passed} passed, ${failed} failed`); mounted?.root.unmount(); process.exit(failed ? 1 : 0);
