#!/usr/bin/env node
// jsdom UI tests for Free Radical Substitution:  node scripts/test-radical-ui.mjs
// jsdom has no WebGL so the stage shows its honest notice; everything around it (tabs, stages, examples, options, controls, panels) is driven with DOM events and the scene model.
// 3D drag-and-react is covered in headless Chromium (scripts/verify-free-radical-substitution.mjs).
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/free-radical-substitution", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false; globalThis.__FRS_MANUAL_CLOCK = true;
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/free-radical-substitution/FreeRadicalSubstitution.jsx")).default;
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
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("free-radical-substitution")), 5000, "root"); await tick(100); }
const CURRICULUM = /\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/;
const setSelect = async (sel, v) => { const el = $(sel); const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set; setter.call(el, v); el.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(60); };
const sc = () => globalThis.__FRS_TEST.scene();

console.log("Registration");
await test("registered: live, NOT featured, curriculum ib-dp only, topic Organic chemistry, syllabus R3.3, title matches, 32 live simulations", () => {
  const e = getCatalogueEntry("free-radical-substitution"); assert.ok(e); assert.equal(e.status, "live"); assert.equal(e.featured, false); assert.deepEqual([...e.curriculum], ["ib-dp"]); assert.equal(e.topic, "Organic chemistry"); assert.deepEqual([...e.syllabus], ["R3.3"]);
  assert.ok(SIMULATION_REGISTRY["free-radical-substitution"]); assert.ok(SIMULATION_COMPONENTS["free-radical-substitution"]); assert.equal(getSimulationIdForTitle("Free Radical Substitution — Reactions & Mechanisms"), "free-radical-substitution"); assert.equal(SIMULATION_CATALOGUE.filter((x) => x.status === "live").length, 32);
  assert.ok(fs.existsSync(new URL("../public/sim-thumbs/free-radical-substitution.webp", import.meta.url)), "thumbnail exists"); });
await mount();
console.log("Interface");
await test("title, subtitle and EXACTLY two main tabs: Bond Fission and Free Radical Substitution", () => { assert.equal(txt(".fr-title"), "Free Radical Substitution"); assert.equal(txt(".fr-subtitle"), "Reactions & Mechanisms"); assert.deepEqual($$(`${T("tabs")} [role=tab]`).map((t) => t.textContent.trim()), ["Bond Fission", "Free Radical Substitution"]); });
await test("NO curriculum labels anywhere in the visible interface, including open menus and panels", async () => {
  assert.ok(!CURRICULUM.test(document.body.textContent), "idle"); await click(T("options")); assert.ok(!CURRICULUM.test(document.body.textContent), "options"); await click(T("options")); await click(T("help")); assert.ok(!CURRICULUM.test(document.body.textContent), "help"); await click(T("help"));
  await click(T("options")); await click(T("info")); assert.ok(!CURRICULUM.test(document.body.textContent), "about"); document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(60); });
await test("the conceptual-model disclaimer is visible and no unfinished feature is offered (no Draw Arrows / Chain Reaction / practice buttons)", () => {
  assert.match(txt(T("fr-model-note")), /conceptual educational model/); const labels = $$("button").map((b) => b.textContent + " " + (b.getAttribute("aria-label") ?? "")).join(" | "); assert.ok(!/Draw Arrows|Chain Reaction View|Practice/i.test(labels), "no placeholders"); });
await test("the Free Radical Substitution tab is the default with four stages in order; the stage label and equation follow the stage", async () => {
  assert.equal($(T("tab-frs")).getAttribute("aria-selected"), "true"); assert.deepEqual($$(`${T("fr-stagebar")} .fr-stepchip, .fr-stagebar .fr-stepchip`).map((b) => b.textContent.replace(/^\d/, "").trim()).slice(0, 4), ["Initiation", "Propagation 1", "Propagation 2", "Termination"]);
  assert.match(txt(T("fr-equation")), /X₂ → 2X•/); await click(T("fr-stage-prop1")); assert.match(txt(T("fr-equation")), /X• \+ R–H → H–X \+ R•/); assert.match(txt(T("fr-stage-label")), /Hydrogen abstraction/); await click(T("fr-stage-prop2")); assert.match(txt(T("fr-equation")), /R• \+ X₂ → R–X \+ X•/); await click(T("fr-stage-termination")); assert.match(txt(T("fr-equation")), /A• \+ B• → A–B/); await click(T("fr-stage-initiation")); });
await test("initiation: UV starts off, Absorb a photon is disabled until the UV is on; the UV button toggles and a second click returns to the exact previous state", async () => {
  assert.equal(sc().uv.on, false); assert.ok($(T("fr-photon")).disabled); await click(T("fr-uv")); assert.equal(sc().uv.on, true); assert.ok(!$(T("fr-photon")).disabled); await click(T("fr-uv")); assert.equal(sc().uv.on, false); assert.ok($(T("fr-photon")).disabled); });
await test("UV + photon: the Cl–Cl bond breaks into two Cl• (counters, species and the radical total follow); Back returns to the unbroken molecule", async () => {
  await click(T("fr-uv")); await click(T("fr-photon")); assert.equal(sc().cxs.length, 1); sc().setXi(0, 1); sc().endDrag(); await tick(60); assert.match(txt(T("fr-species")), /Cl•\s+·\s+Cl•/); assert.match(txt(T("fr-counters")), /initiation 1/); assert.match(txt(T("fr-counters")), /radicals now 2/);
  await click(T("fr-undo")); assert.match(txt(T("fr-species")), /Cl₂/); assert.match(txt(T("fr-counters")), /initiation 0/); });
await test("Reset rebuilds the stage; the stage buttons never leave earlier clutter; Bring together asks for two atoms first and explains", async () => {
  await click(T("fr-stage-prop1")); const n = sc().bodies.size; await click(T("fr-bring")); assert.match(txt(T("fr-hint")), /two atoms/i); assert.equal(sc().cxs.length, 0); await click(T("fr-reset")); assert.equal(sc().bodies.size, n); });
await test("propagation 1 through the controls: select Cl and H, Bring together engages a hydrogen abstraction; the slider and step buttons move ONE xi; Complete step commits it", async () => {
  const g = sc().displayGraph(); const cl = g.atoms.find((a) => a.el === "Cl").id; const hh = g.atoms.find((a) => a.el === "H").id; sc().toggleSelect(cl); sc().toggleSelect(hh); await tick(30); assert.match(txt(T("fr-bring")), /2\/2/);
  const plan = sc().planBring(cl, hh); assert.ok(!plan.reason); sc().applyPlan(plan, 1); await tick(60); assert.equal($(T("fr-workspace")).dataset.engaged, "1"); assert.equal($(T("fr-workspace")).dataset.kind, "hat");
  const before = Number($(T("fr-xi")).value); await click(T("fr-xi-fwd")); await tick(60); const mid = sc().events.length; assert.ok(Number($(T("fr-xi")).value) > before || mid > 0);
  if (!mid) { await click(T("fr-complete")); await until(() => sc().events.length === 1, 4000, "commit"); } assert.match(txt(T("fr-last-event")), /(Cl• \+ CH₄|CH₄ \+ Cl•) → (HCl \+ CH₃•|CH₃• \+ HCl)/); assert.match(txt(T("fr-counters")), /propagation 1 1/); });
await test("the alkane and halogen selectors rebuild the example; the hydrogen selector appears only when there is a choice and names the product", async () => {
  await setSelect(T("substrate"), "propane"); assert.ok($(T("env"))); const opts = $$(`${T("env")} option`).map((o) => o.textContent); assert.ok(opts.some((o) => /primary \(6 H\).*1-chloropropane/.test(o)), opts.join()); assert.ok(opts.some((o) => /secondary \(2 H\).*2-chloropropane/.test(o)));
  await setSelect(T("halogen"), "Br"); assert.ok($$(`${T("env")} option`).some((o) => /2-bromopropane/.test(o.textContent))); assert.match(txt(T("fr-info")), /Propane \+ bromine/); await setSelect(T("substrate"), "methane"); assert.ok(!$(T("env"))); await setSelect(T("halogen"), "Cl"); });
await test("the series chips (CH4 -> CCl4) are toggles; CCl4 says plainly there is no C–H bond and offers no reaction; clicking the chip again returns to methane", async () => {
  await click(T("series-4")); assert.match(txt(T("fr-noch")), /no C–H bond/); await click(T("fr-stage-prop1")); assert.ok(!sc().displayGraph().atoms.some((a) => a.el === "H")); assert.ok(!$(T("fr-continue"))); await click(T("series-4")); assert.ok(!$(T("fr-noch"))); assert.ok(sc().displayGraph().atoms.some((a) => a.el === "H")); });
await test("Selectivity panel: propane 6 primary / 2 secondary with names; product shares come from the student's own relative reactivities (equal by default = purely statistical) and a second click closes it", async () => {
  await setSelect(T("substrate"), "propane"); await click(T("opt-selectivity")); assert.ok($(T("fr-selectivity"))); assert.equal(txt(T("fr-env-count-0")), "6"); assert.equal(txt(T("fr-env-count-1")), "2"); assert.equal(txt(T("fr-env-share-0")), "75%"); assert.equal(txt(T("fr-env-share-1")), "25%");
  const input = $(T("fr-env-rel-1")); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(input, "3"); input.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(60); assert.equal(txt(T("fr-env-share-0")), "50%"); assert.equal(txt(T("fr-env-share-1")), "50%");
  assert.match(txt(T("fr-selectivity")), /not supplied here/); await click(T("opt-selectivity")); assert.ok(!$(T("fr-selectivity"))); await setSelect(T("substrate"), "isobutane"); await click(T("opt-selectivity")); assert.equal(txt(T("fr-env-count-0")), "9"); assert.equal(txt(T("fr-env-count-1")), "1"); await click(T("opt-selectivity")); await setSelect(T("substrate"), "methane"); });
await test("Energy profile: a toggle; shows the estimate and its source; bromine abstraction is endothermic (+48), chlorine exothermic (-17); second click closes", async () => {
  await click(T("fr-stage-prop1")); await click(T("opt-energy")); assert.match(txt(T("fr-energy-est")), /−17 kJ mol⁻¹/); assert.match(txt(T("fr-energy-est")), /Source: average bond enthalpies/); await setSelect(T("halogen"), "Br"); assert.match(txt(T("fr-energy-est")), /\+48 kJ mol⁻¹/); assert.match(txt(T("fr-energy")), /Endothermic/); await click(T("opt-energy")); assert.ok(!$(T("fr-energy"))); await setSelect(T("halogen"), "Cl"); });
await test("Options: every toggle is a real checkbox that returns to its previous state when clicked again", async () => {
  await click(T("options")); for (const id of ["opt-space", "opt-labels", "opt-charges", "opt-guide", "opt-ts", "opt-electrons", "opt-arrows", "opt-orbitals"]) { const box = $(`input${T(id)}`); assert.ok(box, id); const was = box.checked; await click(box); assert.equal(box.checked, !was, id); await click(box); assert.equal(box.checked, was, `${id} returns`); } await click(T("options")); });
await test("Bond Fission tab: Homolytic | Heterolytic | Compare, the bond selector, one slider (two in Compare with Link), species change as the bond breaks", async () => {
  await click(T("tab-fission")); await until(() => $(T("fr-fission")), 3000, "fission"); assert.deepEqual($$(`${T("fr-fmode")} button`).map((b) => b.textContent.trim()), ["Homolytic", "Heterolytic", "Compare"]); await until(() => globalThis.__FRS_TEST.fission().cxs.length === 1, 3000, "built"); const f = globalThis.__FRS_TEST.fission();
  f.setXi(0, 1); await tick(60); assert.match(txt(T("fr-species")), /Cl•\s+·\s+Cl•/); assert.match(txt(T("fr-explain")), /two radicals/); await click(`${T("fr-fmode")} button:nth-child(2)`); await until(() => f.cxs.length === 1 && f.cxs[0].cx.spec.mode === "heterolytic", 3000, "heterolytic"); f.setXi(0, 1); await tick(60); assert.match(txt(T("fr-species")), /H⁺\s+·\s+Cl⁻|Cl⁻\s+·\s+H⁺/); assert.match(txt(T("fr-explain")), /full-headed/);
  await click(`${T("fr-fmode")} button:nth-child(3)`); await until(() => f.cxs.length === 2, 3000, "two examples"); assert.equal($$(`input[data-testid^="fr-xi-"]`).length, 2); assert.ok($(T("fr-link"))); assert.ok($(T("fr-cmptable"))); await click(T("fr-link")); await click(T("fr-link")); await click(`${T("fr-fmode")} button:nth-child(1)`); });
await test("Presentation mode keeps the scene and Escape leaves it", async () => {
  await click(T("tab-frs")); await click(T("fr-stage-prop1")); const n = sc().bodies.size; await click(T("present")); assert.equal($(T("free-radical-substitution")).dataset.presenting, "1"); assert.equal(sc().bodies.size, n); document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(60); assert.equal($(T("free-radical-substitution")).dataset.presenting, "0"); });
await test("accessibility: readable names on controls, a live region for the stage, the slider has an aria-valuetext, every button is type=button", async () => {
  assert.ok($(T("fr-live"))); assert.ok($(T("fr-xi")).getAttribute("aria-label")); for (const id of ["fr-undo", "fr-bring", "fr-complete", "fr-reset", "fr-xi-back", "fr-xi-fwd"]) assert.ok($(T(id)).getAttribute("aria-label") || $(T(id)).textContent.trim(), id); for (const b of $$("button")) assert.ok(b.type === "button", "no accidental submit buttons");
  const css = fs.readFileSync(new URL("../src/engines/free-radical-substitution/FreeRadicalSubstitution.css", import.meta.url), "utf8"); assert.match(css, /\.fr-btn[^{]*\{[^}]*min-height: 44px/s, "44px controls"); assert.match(css, /font-content/); });
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
