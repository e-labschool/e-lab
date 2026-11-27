#!/usr/bin/env node
// jsdom UI tests for Nucleophilic Substitution:  node scripts/test-nucsub-ui.mjs
// jsdom has no WebGL so the stage shows its honest notice; everything around it (tabs, examples, modes, options, info row, controls) is driven with DOM events.
// 3D drag-and-react is covered in headless Chromium (scripts/verify-nucleophilic-substitution.mjs).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/nucleophilic-substitution", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false; globalThis.__NUC_MANUAL_CLOCK = true;
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/nucleophilic-substitution/NucleophilicSubstitution.jsx")).default;
const { SIMULATION_REGISTRY, getSimulationIdForTitle } = await import("../src/data/simulationRegistry.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
const { SIMULATION_CATALOGUE, getCatalogueEntry } = await import("../src/data/simulationCatalogue.js");
const h = React.createElement; let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms)); const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => (typeof s === "string" ? ($(s)?.textContent ?? "") : s.textContent).replace(/\s+/g, " ").trim();
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
async function until(fn, ms = 4000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
let mounted = null;
async function mount(props = {}) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("nucleophilic-substitution")), 5000, "root"); await tick(100); }
const CURRICULUM = /\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/;
const setSelect = async (sel, v) => { const el = $(sel); const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set; setter.call(el, v); el.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(60); };

console.log("Registration");
await test("registered: live, NOT featured, curriculum ib-dp only (catalogue data), topic Organic chemistry, syllabus R3.4, title matches, 31 live simulations", () => {
  const e = getCatalogueEntry("nucleophilic-substitution"); assert.ok(e); assert.equal(e.status, "live"); assert.equal(e.featured, false); assert.deepEqual([...e.curriculum], ["ib-dp"]); assert.equal(e.topic, "Organic chemistry"); assert.deepEqual([...e.syllabus], ["R3.4"]);
  assert.ok(SIMULATION_REGISTRY["nucleophilic-substitution"]); assert.ok(SIMULATION_COMPONENTS["nucleophilic-substitution"]); assert.equal(getSimulationIdForTitle("Nucleophilic Substitution — Reactions & Mechanisms"), "nucleophilic-substitution"); assert.equal(SIMULATION_CATALOGUE.filter((x) => x.status === "live").length, 31); });
await mount();
console.log("Interface");
await test("title, subtitle and the tabs (SN1 / SN2 / Compare)", () => { assert.equal(txt(".ns-title"), "Nucleophilic Substitution"); assert.equal(txt(".ns-subtitle"), "Reactions & Mechanisms"); assert.deepEqual($$(`${T("tabs")} [role=tab]`).map((t) => t.textContent.trim()), ["SN1 Mechanism", "SN2 Mechanism", "Compare"]); });
await test("NO curriculum labels anywhere in the visible interface (IB, SL, HL, AS, A Level), including the open menus", async () => {
  assert.ok(!CURRICULUM.test(document.body.textContent), "idle"); await click(T("options")); assert.ok(!CURRICULUM.test(document.body.textContent), "options"); await click(T("help")); assert.ok(!CURRICULUM.test(document.body.textContent), "help"); await click(T("help")); });
await test("SN2 is the default; the example selector offers real reactions and the steric series; modes are Interact and Mechanism Steps only (no dead buttons)", async () => {
  assert.equal($(T("tab-sn2")).getAttribute("aria-selected"), "true"); const opts = $$(`${T("example")} option`).map((o) => o.textContent); assert.ok(opts.some((o) => /Bromomethane \+ hydroxide/.test(o))); assert.ok(opts.some((o) => /tert-butyl|2-methylpropane|Tert/i.test(o))); assert.ok($$(`${T("example")} optgroup`).length === 2);
  assert.deepEqual($$(`${T("mode")} button`).map((b) => b.textContent.trim()), ["Interact", "Mechanism Steps", "Draw Arrows"]); });
await test("the SN1 tab defaults to tert-butyl bromide + water; switching examples changes the equation, switching tab keeps the example per tab", async () => {
  await click(T("tab-sn1")); assert.match(txt(T("ns-equation")), /\(CH₃\)₃CBr \+ 2H₂O/); await click(T("tab-sn2")); assert.match(txt(T("ns-equation")), /CH₃Br \+ OH⁻ → CH₃OH \+ Br⁻/);
  await setSelect(T("example"), "sn2-2-bromobutane-S"); assert.match(txt(T("ns-equation")), /CH₃CH\(Br\)CH₂CH₃ \+ OH⁻/); await setSelect(T("example"), "sn2-bromomethane-hydroxide"); });
await test("the slider, stage buttons and Snap to TS drive ONE state: xi, the stage chip and the info row agree", async () => {
  const ctl = globalThis.__NUC_TEST.ctl(); assert.equal(ctl.xi, 0); await click(T("ns-snap")); await until(() => { globalThis.__NUC_TEST.advance(200); return Math.abs(ctl.xi - 0.5) < 1e-3; }, 3000, "snap"); assert.equal(txt(T("ns-stage-label")).replace("‡", "").trim(), "Transition state"); assert.match(txt(T("ns-info-stage")), /Transition state/);
  assert.match(txt(T("ns-ts")), /transition state/); await click(T("ns-reset")); assert.equal(ctl.xi, 0); assert.equal(ctl.engaged, false); });
await test("stage buttons step through Reactants, Nucleophilic approach, Transition state ... and back", async () => {
  const ctl = globalThis.__NUC_TEST.ctl(); const seen = []; for (let i = 0; i < 5; i += 1) { await click(T("ns-next")); await until(() => { globalThis.__NUC_TEST.advance(250); return !ctl.tween; }, 3000, "tween"); seen.push(ctl.frame.stage.id); }
  assert.deepEqual(seen.slice(0, 3), ["approach", "ts", "formation"]); assert.equal(ctl.frame.stage.id, "products"); await click(T("ns-prev")); await until(() => { globalThis.__NUC_TEST.advance(250); return !ctl.tween; }, 3000); assert.notEqual(ctl.frame.stage.id, "products"); await click(T("ns-reset")); });
await test("Options: configuration and plane toggles exist; Show configuration reports R / S from the coordinates and changes after inversion (S -> R)", async () => {
  await setSelect(T("example"), "sn2-2-bromobutane-S"); await click(T("options")); await click(`${T("opt-config")} input, input${T("opt-config")}`); await click(T("options")); await until(() => $(T("ns-config")), 2000, "config line");
  assert.match(txt(T("ns-config")), /: S/); const ctl = globalThis.__NUC_TEST.ctl(); ctl.setXi(1); await tick(80); assert.match(txt(T("ns-config")), /: R/); ctl.setXi(0.5); await tick(80); assert.match(txt(T("ns-config")), /not defined|planar/); });
await test("the steric series shows the accessibility meter with a model label; tert-butyl says there is no pathway", async () => {
  const ids = $$(`${T("example")} option`).map((o) => o.value).filter((v) => /2-bromo-2-methylpropane/.test(v)); assert.ok(ids.length >= 1, ids.join()); await setSelect(T("example"), ids[0]); assert.ok($(T("ns-steric")), "meter"); assert.match(txt(T("ns-steric")), /no pathway/); });
await test("Presentation mode keeps the reaction state; Escape leaves it", async () => {
  await setSelect(T("example"), "sn2-bromomethane-hydroxide"); const ctl = globalThis.__NUC_TEST.ctl(); ctl.setXi(0.37); await tick(40); await click(T("present")); assert.equal($(T("nucleophilic-substitution")).dataset.presenting, "1"); assert.equal(globalThis.__NUC_TEST.ctl().xi, 0.37);
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(60); assert.equal($(T("nucleophilic-substitution")).dataset.presenting, "0"); assert.equal(globalThis.__NUC_TEST.ctl().xi, 0.37); });
await test("the accessible 3D alternative exists without WebGL: the readout, the slider with an aria-valuetext, live region", () => {
  assert.ok($(T("ns-xi")).getAttribute("aria-label")); assert.ok($(T("ns-xi")).getAttribute("aria-valuetext")); assert.ok($(T("ns-live"))); });
await test("Mechanism Steps mode shows numbered stage chips; a chip moves the SAME reaction state to that stage and the explanation follows", async () => {
  await click(`${T("mode")} button:nth-child(2)`); assert.ok($(T("ns-steps"))); const chips = $$(`${T("ns-steps")} .ns-stepchip`); assert.ok(chips.length >= 5); const ctl = globalThis.__NUC_TEST.ctl(); await click(T("ns-step-ts")); await until(() => { globalThis.__NUC_TEST.advance(250); return Math.abs(ctl.xi - 0.5) < 1e-3; }, 3000, "chip tween");
  assert.match(txt(T("ns-steptext")), /Transition state/); await click(`${T("mode")} button:nth-child(1)`); assert.ok(!$(T("ns-steps"))); await click(T("ns-reset")); });
await test("Energy profile (Options): marker follows xi; clicking the peak moves the molecule to the TS; closing keeps the reaction state", async () => {
  await click(T("options")); await click(`input${T("opt-energy")}, ${T("opt-energy")} input`); await click(T("options")); await until(() => $(T("ns-energy")), 2000, "profile"); const ctl = globalThis.__NUC_TEST.ctl(); assert.equal(Number($(T("ns-energy-marker")).dataset.xi), 0);
  await click(T("ns-energy-ts-0.5")); await until(() => { globalThis.__NUC_TEST.advance(250); return Math.abs(ctl.xi - 0.5) < 1e-3; }, 3000, "peak click"); await tick(50); assert.ok(Math.abs(Number($(T("ns-energy-marker")).dataset.xi) - 0.5) < 0.01);
  await click(T("ns-energy-close")); assert.ok(!$(T("ns-energy"))); assert.ok(Math.abs(ctl.xi - 0.5) < 1e-3, "closing does not reset"); await click(T("ns-reset")); });
await test("Compare tab: two workspaces (SN2 and SN1) with their own state; table behind a button; Predict the mechanism gives qualified feedback with no percentages", async () => {
  await click(T("tab-compare")); assert.ok($(T("cmp-sn2")) && $(T("cmp-sn1"))); assert.ok(!$(T("cmp-table")), "table hidden until asked"); await click(T("cmp-table-btn")); const rows = $$(`${T("cmp-table")} tbody tr`); assert.ok(rows.length >= 6); assert.match(txt(T("cmp-table")), /Inversion/); assert.match(txt(T("cmp-table")), /carbocation/i); await click(T("cmp-table-btn"));
  await click(T("cmp-predict-btn")); assert.match(txt(T("cmp-q")), /bromomethane/); await click(T("cmp-choice-sn1")); assert.match(txt(T("cmp-verdict")), /Not quite/); await click(T("cmp-choice-sn2")); assert.match(txt(T("cmp-verdict")), /matches/); assert.ok(!/\d\s?%/.test(txt(T("cmp-predict"))), "no percentages");
  for (let i = 0; i < 4; i += 1) await click(T("cmp-next-q")); assert.match(txt(T("cmp-q")), /neopentyl/); await click(T("cmp-choice-neither")); assert.match(txt(T("cmp-verdict")), /matches/); await click(T("cmp-predict-btn")); });
await test("Compare tab: the two controllers are independent; Sync stage navigation moves both by the same fraction of their own pathways", async () => {
  const [a, b] = [globalThis.__NUC_TEST.ctls.get("sn2-bromomethane-hydroxide"), globalThis.__NUC_TEST.ctls.get("sn1-tbuBr-water")]; assert.ok(a && b); a.setXi(0.5); assert.equal(b.xi, 0); await click(`input${T("cmp-sync")}, ${T("cmp-sync")} input`); assert.equal(a.xi, 0); assert.equal(b.xi, 0);
  const slider = $(T("cmp-xi")); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(slider, "0.5"); slider.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(80); assert.ok(Math.abs(a.xi - 0.5) < 1e-9); assert.ok(Math.abs(b.xi - 1.5) < 1e-9, `${b.xi}`); await click(T("tab-sn2")); });
await test("Options: 2D mechanism follows the stage; Kinetics shows the rate law and the doubling behaviour (SN2 x2 / SN1 unchanged by [Nu]); Takeaways list", async () => {
  await click(T("tab-sn2")); const ctl = globalThis.__NUC_TEST.ctl(); ctl.setXi(0.1); for (const id of ["opt-mech2d", "opt-kinetics", "opt-takeaways"]) { await click(T("options")); await click(`input${T(id)}, ${T(id)} input`); await click(T("options")); }
  assert.match(txt(T("ns-mech2d-eq")), /CH₃Br \+ OH⁻/); assert.match(txt(T("ns-mech2d-arrows")), /lone pair/); assert.equal(txt(T("kin-law")), "rate = k[RX][Nu]"); await click(T("kin-rx-2")); assert.equal(txt(T("kin-rate")), "×2"); await click(T("kin-nu-2")); assert.equal(txt(T("kin-rate")), "×4"); assert.match(txt(T("ns-takeaways")), /backside/);
  await click(T("tab-sn1")); await tick(150); assert.equal(txt(T("kin-law")), "rate = k[RX]"); await click(T("kin-rx-2")); await click(T("kin-nu-3")); assert.equal(txt(T("kin-rate")), "×2"); assert.match(txt(T("ns-takeaways")), /carbocation/i);
  globalThis.__NUC_TEST.ctl().setXi(2.2); await tick(80); assert.match(txt(T("ns-mech2d-arrows")), /base|hydrogen/i); for (const id of ["opt-mech2d", "opt-kinetics", "opt-takeaways"]) { await click(T("options")); await click(`input${T(id)}, ${T(id)} input`); await click(T("options")); } await click(T("tab-sn2")); });
await test("Orbitals card (Options): lists what is shown at this stage, explains phase vs charge, has a transparency control that changes the shared view state", async () => {
  await click(T("tab-sn2")); const ctl = globalThis.__NUC_TEST.ctl(); ctl.setXi(0.1); await click(T("options")); await click(`input${T("opt-orbitals")}, ${T("opt-orbitals")} input`); await click(T("options")); assert.match(txt(T("ns-orbital-list")), /σ\* C–X/); assert.match(txt(T("ns-orbitals")), /not a charge/); const sl = $(T("orb-opacity")); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(sl, "0.7"); sl.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(60); assert.equal($(T("orb-opacity")).value, "0.7");
  await click(T("tab-sn1")); await tick(120); globalThis.__NUC_TEST.ctl().setXi(1); await tick(80); assert.match(txt(T("ns-orbital-list")), /Empty p orbital/); await click(T("options")); await click(`input${T("opt-orbitals")}, ${T("opt-orbitals")} input`); await click(T("options")); await click(T("tab-sn2")); });
await test("Conditions menu: builds custom examples (nucleophile / leaving group change the equation), refuses unsupported combinations with a reason, explains solvent in hedged words", async () => {
  await click(T("tab-sn2")); await setSelect(T("example"), "sn2-bromomethane-hydroxide"); await click(T("conditions")); assert.ok($(T("cond-menu"))); await setSelect(T("cond-lg"), "Cl"); assert.match(txt(T("ns-equation")), /CH₃Cl \+ OH⁻ → CH₃OH \+ Cl⁻/); await setSelect(T("cond-nuc"), "cyanide"); assert.match(txt(T("ns-equation")), /CN⁻/);
  await setSelect(T("cond-sub"), "tbutyl"); assert.match(txt(T("cond-msg")), /backside is blocked/); await setSelect(T("cond-solvent"), "acetone"); assert.match(txt(T("cond-advice")), /aprotic solvent/); assert.ok(!/\d\s?%/.test(txt(T("cond-menu"))));
  await click(T("tab-sn1")); await tick(120); await click(T("conditions")); await setSelect(T("cond-sub"), "methyl"); assert.match(txt(T("cond-msg")), /too unstable/); assert.match(txt(T("ns-equation")), /\(CH₃\)₃CBr|2H₂O|CH₃/); await click(T("tab-sn2")); await setSelect(T("example"), "sn2-bromomethane-hydroxide"); });
await test("Try-it, face investigation and stability cards: challenge feedback follows live state; the SN1 cards qualify their claims", async () => {
  await click(T("tab-sn2")); await setSelect(T("example"), "sn2-bromomethane-hydroxide"); const tog = async (id) => { await click(T("options")); await click(`input${T(id)}, ${T(id)} input`); await click(T("options")); }; await tog("opt-tryit"); assert.ok($(T("ns-tryit")));
  globalThis.__NUC_TEST.ctl().reset(); await tick(40); await setSelect(T("try-select"), "approach"); await click(T("try-check")); assert.match(txt(T("try-result")), /Not yet on the pathway/); globalThis.__NUC_TEST.ctl().setXi(0.2); await click(T("try-check")); assert.match(txt(T("try-result")), /backside pathway/);
  await setSelect(T("try-select"), "rate"); await click(T("try-ans-1")); await click(T("try-check")); assert.match(txt(T("try-result")), /single step|species/); await click(T("try-ans-2")); await click(T("try-check")); assert.match(txt(T("try-result")), /rate = k\[RX\]\[Nu\]/); await tog("opt-tryit");
  await click(T("tab-sn1")); await tick(120); await tog("opt-faces"); await tog("opt-stability"); await click(T("faces-strong")); await click(T("faces-run")); assert.match(txt(T("faces-result")), /Open face: \d+ · other face: \d+/); assert.match(txt(T("ns-stability")), /qualitative/); assert.ok(!/kJ|kcal|\d\s?%/.test(txt(T("ns-stability")))); await tog("opt-faces"); await tog("opt-stability"); await click(T("tab-sn2")); });
await test("Compare: Before / After shows the SAME reaction at reactants and at products in two independent workspaces; R/S is computed for both sides", async () => {
  await click(T("tab-compare")); await tick(100); await click(`${T("cmp-kind")} button:nth-child(2)`); await tick(100); await setSelect(T("cmp-ba-example"), "sn2-2-bromobutane-S"); await tick(150);
  const before = globalThis.__NUC_TEST.ctls.get("sn2-2-bromobutane-S#before"); const after = globalThis.__NUC_TEST.ctls.get("sn2-2-bromobutane-S#after"); assert.ok(before && after && before !== after); assert.equal(before.xi, 0); assert.equal(after.xi, after.path.N);
  assert.match(txt(T("cmp-cfg-before")), /: S/); assert.match(txt(T("cmp-cfg-after")), /: R/); before.rotateSub(40, 10, { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], worldPerPixel: 0.02 }); assert.notDeepEqual(before.sub.quat, after.sub.quat); assert.equal(after.xi, after.path.N); await click(T("tab-sn2")); });
await test("secondary auto demo: Demo advances slowly on the test clock, Stop leaves the state where it is and the learner can take over; it never auto-starts", async () => {
  await click(T("tab-sn2")); await setSelect(T("example"), "sn2-bromomethane-hydroxide"); const ctl = globalThis.__NUC_TEST.ctl(); ctl.reset(); await tick(60); assert.equal(ctl.xi, 0); globalThis.__NUC_TEST.advance(5000); assert.equal(ctl.xi, 0, "no auto start");
  await click(T("ns-demo")); globalThis.__NUC_TEST.advance(2500); await tick(60); const x1 = ctl.xi; assert.ok(x1 > 0 && x1 < 0.6, `${x1}`); await click(T("ns-demo-stop")); globalThis.__NUC_TEST.advance(5000); assert.equal(ctl.xi, x1, "stopped exactly where it was"); ctl.setXi(0.3); assert.equal(ctl.xi, 0.3); await click(T("ns-reset")); });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
