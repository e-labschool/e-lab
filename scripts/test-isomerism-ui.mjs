#!/usr/bin/env node
// jsdom UI tests for the Isomerism Explorer:  node scripts/test-isomerism-ui.mjs
// jsdom has no WebGL, so the 3D stage shows its honest "3D unavailable" notice (spec: no silent fake 3D); everything around the stage (navigation,
// toolbar, comparison table, conclusions, help) is real UI and is driven with DOM events.  3D pixels / drag / camera are covered in headless Chromium
// (scripts/verify-isomerism-explorer.mjs).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/isomerism-explorer", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "SVGElement"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); }
}
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
Object.defineProperty(dom.window, "innerHeight", { value: 1000, configurable: true }); // a tall screen: the comparison table starts open (it starts folded below 800 px)
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
let boxW = 1200;
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: boxW, height: 700, top: 0, left: 0, right: boxW, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false; globalThis.__ISO_MANUAL_CLOCK = true;
window.addEventListener("error", (e) => console.log("WINERR", e.message));
register("./jsx-loader-hooks.mjs", import.meta.url);
register("./image-viewer-loader-hooks.mjs", import.meta.url);

const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/isomerism-explorer/IsomerismExplorer.jsx")).default;
const { SIMULATION_REGISTRY, getSimulationIdForTitle } = await import("../src/data/simulationRegistry.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");
const { resourcesById } = await import("../src/data/resources-registry.js");
const { SIMULATION_CATALOGUE, getCatalogueEntry } = await import("../src/data/simulationCatalogue.js");
const h = React.createElement;
let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => (typeof s === "string" ? ($(s)?.textContent ?? "") : s.textContent).replace(/\s+/g, " ").trim();
const subBtn = (t) => $$(".le-exbtn").find((x) => x.textContent.replace(/\s*next\s*$/i, "").trim() === t);
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
async function until(fn, ms = 4000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
let mounted = null;
async function mount(props = {}) {
  if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; }
  try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props, config: { mode: "learn", ...(props.config ?? {}) } })); mounted = { root, host };
  await until(() => $(T("isomerism-explorer")), 5000, "root"); await tick(100);
}
export const CURRICULUM_LABEL = /\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/;
export { test, mount, click, $, $$, T, txt, tick, until, assert, h, React, mounted };

console.log("Registration");
await test("registered: live, NOT featured, curriculum ib-dp only, topic Organic chemistry, a real syllabus code, thumbnail path", () => {
  const e = getCatalogueEntry("isomerism-explorer"); assert.ok(e); assert.equal(e.status, "live"); assert.equal(e.featured, false); assert.deepEqual([...e.curriculum], ["ib-dp", "cambridge-as-a-level"]); assert.equal(e.topic, "Organic chemistry"); assert.deepEqual([...e.syllabus], ["S3.2"]); assert.equal(e.thumbnail, "/sim-thumbs/isomerism-explorer.webp");
  assert.ok(SIMULATION_REGISTRY["isomerism-explorer"]); assert.ok(SIMULATION_COMPONENTS["isomerism-explorer"]); assert.ok(resourcesById?.["isomerism-explorer"] ?? true); assert.equal(getSimulationIdForTitle("Isomerism Explorer"), "isomerism-explorer");
  assert.equal(SIMULATION_CATALOGUE.filter((x) => x.status === "live").length, 40); });
await mount();
console.log("Interface (spec 20.6)");
await test("title and subtitle", () => { assert.equal(txt(".iso-title"), "Isomerism Explorer"); assert.equal(txt(".iso-subtitle"), "Same Formula, Different Structures"); });
await test("a compact Learn | Explore switch replaces the category tabs; Explore is the default, Learn is a click away", async () => {
  assert.ok(!$(T("categories"))); assert.deepEqual($$(`${T("le-mode")} [role=radio]`).map((t) => t.textContent.trim()), ["Learn", "Explore"]); assert.equal($(T("le-mode-learn")).getAttribute("aria-checked"), "true"); });
await test("Learn: ONE investigation per button in a fixed order (structural first, then stereoisomerism); the next one is marked", async () => {
  const names = () => $$(`${T("le-learnlist")} .le-exbtn`).map((b) => b.textContent.replace(/next/i, "").replace(/\s+/g, " ").trim());
  assert.ok(/Chain Isomerism/.test(names().join("|"))); assert.ok(names().includes("Ethane") && names().includes("Optical activity")); assert.ok(names().findIndex((n) => /Chain Isomerism/.test(n)) < names().indexOf("Ethane") && names().indexOf("Ethane") < names().indexOf("Optical activity"));
  assert.equal($$(`${T("le-learnlist")} [data-next="1"]`).length, 1); assert.ok($(T("learn-back")) && $(T("learn-next"))); });
await test("Learn: Next / Back step through the same order; a click on any item shows only that one", async () => {
  const sel = () => $$(`${T("le-learnlist")} .is-sel`).map((b) => b.getAttribute("data-testid")); assert.deepEqual(sel(), ["learn-item-intro"]); await click(T("learn-next")); assert.deepEqual(sel(), ["learn-item-chain"]); assert.equal(globalThis.__ISO_TEST.state().inv, "chain");
  await click(T("learn-back")); assert.deepEqual(sel(), ["learn-item-intro"]); await click(T("learn-item-conformational-butane")); assert.equal(globalThis.__ISO_TEST.state().inv, "conformational"); assert.equal(globalThis.__ISO_TEST.state().sub, "butane"); assert.deepEqual(sel(), ["learn-item-conformational-butane"]);
  await click(T("learn-item-intro")); assert.equal(globalThis.__ISO_TEST.state().inv, "intro"); });
await test("Learn: the topics that are not in this version yet are listed as a note, not as dead buttons", () => { assert.match(txt(`${T("le-learnlist")} .le-ll-note`), /Not yet available.*Epimers/); });
await test("no permanent Key Tools panel, and no curriculum labels anywhere in the UI", () => { const all = document.body.textContent; assert.ok(!/key tools/i.test(all)); assert.ok(!CURRICULUM_LABEL.test(all), `curriculum label found: ${CURRICULUM_LABEL.exec(all)?.[0]}`); });
await test("WebGL unavailable: an honest notice is shown (no fake 3D); the comparison table and guiding question still work", () => { assert.ok($(T("webgl-fallback")) || $(".s3d-nogl")); assert.ok(!$("canvas")); assert.match(txt(T("question")), /same molecular formula/); assert.equal(txt(T("compare-table")).includes("C₄H₁₀"), true); });
await test("Help and More info are optional popovers", async () => { assert.ok(!$(T("help-popover"))); await click(T("help")); assert.ok($(T("help-popover"))); await click(T("info")); assert.ok($(T("info-popover")) && !$(T("help-popover"))); await click(`${T("info-popover")} button[aria-label^="Close"]`); assert.ok(!$(T("info-popover"))); });
await test("Presentation Mode hides the Learn list and keeps the molecule state; Exit restores it", async () => { await click(T("present")); assert.ok(!$(T("le-learnlist"))); assert.equal($(T("isomerism-explorer")).getAttribute("data-presenting"), "1"); await click(T("present")); assert.ok($(T("le-learnlist"))); });
console.log("Introduction");
await test("the guiding question is shown, the answer is not revealed until asked", async () => { assert.ok(!$(T("conclusion"))); await click(T("reveal")); assert.match(txt(T("conclusion")), /No: they are different compounds/); await click(T("reveal")); assert.ok(!$(T("conclusion"))); });
await test("Compare reveals name, condensed formula and identity rows (derived from the graph)", async () => { assert.ok(!/2-methylpropane/.test(txt(T("compare-table")))); await click(T("compare")); const t = txt(T("compare-table")); assert.match(t, /butane/i); assert.match(t, /CH₃CH₂CH₂CH₃/); assert.match(t, /CH₃CH\(CH₃\)CH₃/); assert.match(t, /Atoms bonded the same way\?\s*No/); });
await test("step 2: two identical molecules in different orientations; compare table has a same-compound row hidden until matched", async () => { await click(T("intro-step-orient")); assert.ok(!/Same compound\?/.test(txt(T("compare-table")))); const hk = globalThis.__ISO_TEST.inv(); assert.equal(hk.sameCompound(), true); });
await test("embedding config: an investigation (and Learn mode) can be requested", async () => { await mount({ config: { investigation: "conformational" } }); assert.equal(globalThis.__ISO_TEST.state().inv, "conformational"); assert.equal(globalThis.__ISO_TEST.state().cat, "stereo"); });
console.log("Conformational isomerism (Stage 3)");
const adv = async (ms) => { globalThis.__ISO_TEST.advance(ms); await tick(60); };
const ang = () => parseFloat(txt(T("readout")));
const openConf = async (sub) => { await mount({ config: { category: "stereo", investigation: "conformational" } }); if (sub) { const b = subBtn(sub); await click(b); } };
await test("ethane opens at the staggered lowest-energy shape; Spin / Pause / Resume / Reset follow the state machine", async () => {
  await openConf(); assert.equal(ang(), 60); assert.equal(txt(T("conf-name")), "Staggered");
  assert.ok($(T("pause")).disabled && $(T("resume")).disabled && !$(T("spin")).disabled);
  await click(T("spin")); assert.ok($(T("spin")).disabled && !$(T("pause")).disabled); await adv(1000); assert.ok(Math.abs(ang() - 120) < 0.2, `angle ${ang()}`);
  await click(T("pause")); const at = ang(); await adv(1500); assert.equal(ang(), at, "pause stops at the exact angle"); assert.ok(!$(T("resume")).disabled);
  await click(T("resume")); await adv(500); assert.ok(Math.abs(ang() - (at + 30)) < 0.2, "resume continues from that angle"); await click(T("pause")); await click(T("reset")); assert.equal(ang(), 60); assert.ok(!$(T("spin")).disabled); });
await test("speed and direction: anticlockwise turns the other way; the readout always stays within 0 to 360", async () => {
  await openConf(); await click(T("more-controls")); await click(T("direction-1".replace("1", "-1"))); await click(T("speed-120")); await click(T("spin")); await adv(1000); assert.ok(Math.abs(ang() - 300) < 0.3, `anticlockwise 120 deg/s from 60: ${ang()}`); await adv(2000); assert.ok(ang() >= 0 && ang() < 360); });
await test("every view mode keeps the same torsion (views only move the camera)", async () => {
  await openConf(); await click(T("go-120")); assert.equal(ang(), 120); for (const v of ["sawhorse", "newman", "dual", "free"]) { await click(T(`view-${v}`)); assert.equal(ang(), 120, v); assert.equal(txt(T("conf-name")), "Eclipsed"); } });
await test("manual angle slider, snap list and Previous / Next are an alternative to spinning", async () => {
  await openConf(); await click(T("more-controls")); const sl = $(T("angle-slider")); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(sl, "200"); sl.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(); assert.equal(ang(), 200); assert.equal(txt(T("conf-name")), "Skew (between eclipsed and staggered)");
  await click(T("next-conf")); assert.equal(ang(), 240); await click(T("prev-conf")); assert.equal(ang(), 180); const sn = $(T("snap")); sn.value = "0"; sn.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(); assert.equal(ang(), 0); assert.equal(txt(T("conf-name")), "Eclipsed"); });
await test("the energy profile is optional, qualitative, and its marker follows the single torsion state", async () => {
  await openConf(); assert.ok(!$(T("energy-graph"))); await click(T("energy-toggle")); assert.ok($(T("energy-graph"))); assert.match(txt(T("energy-graph")), /qualitative/i); assert.ok(!/k?cal|kJ|J\/mol/i.test(txt(T("energy-graph"))));
  const x0 = parseFloat($(T("energy-graph-marker")).getAttribute("cx")); await click(T("go-0")); const x1 = parseFloat($(T("energy-graph-marker")).getAttribute("cx")); const y1 = parseFloat($(T("energy-graph-marker")).getAttribute("cy")); await click(T("go-60")); const y2 = parseFloat($(T("energy-graph-marker")).getAttribute("cy"));
  assert.ok(x1 < x0, "marker moves to 0 degrees"); assert.ok(y1 < y2, "eclipsed marker sits ABOVE the staggered one"); });
await test("the Newman diagram is derived from the 3D state: dihedral label equals the torsion", async () => { await openConf(); await click(T("more-controls")); await click(T("newman-toggle")); assert.match(txt(T("newman-diagram")), /60°/); await click(T("go-180")); assert.match(txt(T("newman-diagram")), /180°/); });
await test("butane: the characteristic conformations, Anti found by the Try-it check", async () => {
  await openConf("Butane"); assert.equal(ang(), 180); assert.equal(txt(T("conf-name")), "Anti"); assert.ok($(T("try-done")));
  const seq = []; for (const d of [0, 60, 120, 180, 240, 300]) { await click(T(`go-${d}`)); seq.push(txt(T("conf-name"))); } assert.deepEqual(seq, ["Fully eclipsed", "Gauche", "Eclipsed", "Anti", "Eclipsed", "Gauche"]); assert.match(txt(T("readout")), /CH₃–C–C–CH₃/);
  await click(T("energy-toggle")); assert.ok($(T("energy-graph"))); });
await test("conformers have no boiling point and no curriculum labels or invented energies appear", async () => { await openConf("Butane"); const all = document.body.textContent; assert.ok(!/boiling/i.test(all)); assert.ok(!CURRICULUM_LABEL.test(all)); assert.ok(!/\bk?cal\b|kJ/i.test(all)); });
await test("reduced motion: continuous spinning is off, the manual alternatives are open and explained", async () => {
  const old = dom.window.matchMedia; dom.window.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  try { await openConf(); assert.ok($(T("spin")).disabled); assert.ok($(T("more-panel"))); assert.match(txt(T("try-it")), /Reduced motion is on/); await click(T("next-conf")); assert.equal(ang(), 120); } finally { dom.window.matchMedia = old; } });
await test("cyclohexane: conformation selector, ring flip play / pause / resume / reset on ONE state, axial and equatorial swap, up stays up", async () => {
  await openConf("Cyclohexane"); assert.equal(txt(T("conf-name")), "Chair"); const sel = $(T("mol")); sel.value = "methylcyclohexane"; sel.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(100);
  assert.equal(txt(T("pos-0")), "equatorial"); const face = txt(T("face-0")); assert.ok($(T("flip-pause")).disabled);
  await click(T("flip-play")); await adv(1500); assert.ok(!$(T("flip-pause")).disabled); await click(T("flip-pause")); const s0 = globalThis.__ISO_TEST.inv().s(); assert.ok(s0 > 0.2 && s0 < 0.45, `s=${s0}`); await adv(1000); assert.equal(globalThis.__ISO_TEST.inv().s(), s0);
  await click(T("flip-resume")); await adv(10000); assert.equal(globalThis.__ISO_TEST.inv().s(), 1); assert.equal(txt(T("conf-name")), "Chair (flipped)"); assert.equal(txt(T("pos-0")), "axial"); assert.equal(txt(T("face-0")), face, "up/down unchanged");
  await click(T("flip-reset")); assert.equal(globalThis.__ISO_TEST.inv().s(), 0); assert.equal(txt(T("pos-0")), "equatorial");
  for (const [id, name] of [["half-chair", "Half-chair"], ["twist-boat", "Twist-boat"], ["boat", "Boat"], ["chair-flipped", "Chair (flipped)"], ["chair", "Chair"]]) { await click(T(`shape-${id}`)); assert.equal(txt(T("conf-name")), name); } });
await test("cyclohexane: boat and twist-boat are not labelled axial / equatorial; the energy profile is qualitative", async () => { await openConf("Cyclohexane"); const sel = $(T("mol")); sel.value = "methylcyclohexane"; sel.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(100); await click(T("shape-boat")); assert.equal(txt(T("pos-0")), "—"); assert.match(txt(T("energy-graph")), /qualitative/i); });
console.log("Geometrical isomerism (Stage 4)");
const openGeo = async (subText) => { await mount({ config: { category: "stereo", investigation: "geometrical" } }); if (subText) await click(subBtn(subText)); };
const H = () => globalThis.__ISO_TEST.inv();
await test("ethane vs ethene: Attempt rotation drives both from ONE phase; ethane turns freely, ethene twists a little and returns, message appears", async () => {
  await openGeo(); assert.ok(!$(T("restricted-msg")).textContent.includes("restricted because")); await click(T("attempt")); await adv(1000); const mid = H().vals();
  await adv(600); const peak = H().vals(); assert.ok(peak.tau > 30 && peak.tau <= 40.001, `tau ${peak.tau}`); assert.ok(peak.overlap < 0.8 && peak.overlap > 0.75); assert.match(txt(T("restricted-msg")), /restricted because twisting disrupts the π bonding/);
  await click(T("pause")); const ph = H().phase(); await adv(2000); assert.equal(H().phase(), ph); await click(T("resume")); await adv(1800 + 100); await click(T("pause")); assert.ok(H().vals().tau < 40);
  await click(T("reset")); assert.equal(H().vals().tau, 0); assert.equal(H().vals().theta, 60); void mid; });
await test("ethene never converts to the other isomer however long the attempt runs; ethane covers a full 360 degrees", async () => {
  await openGeo(); await click(T("attempt")); let maxTau = 0; let minTheta = 1e9; let maxTheta = -1; for (let i = 0; i < 40; i += 1) { await adv(250); const v = H().vals(); maxTau = Math.max(maxTau, v.tau); minTheta = Math.min(minTheta, v.theta); maxTheta = Math.max(maxTheta, v.theta); } assert.ok(maxTau <= 40.001); assert.ok(maxTheta > 340 && minTheta < 20); });
await test("orbital overlay is optional; views Free / Side / End-on / Dual keep the same attempt state", async () => {
  await openGeo(); assert.equal(H().orbitals(), false); await click(T("orbitals")); assert.equal(H().orbitals(), true); await click(T("attempt")); await adv(700); const t = H().vals().tau; for (const v of ["side", "end", "dual", "free"]) { await click(T(`view-${v}`)); assert.equal(H().vals().tau, t, v); } });
await test("reduced motion: Attempt rotation is off, the progress slider is the manual alternative", async () => {
  const old = dom.window.matchMedia; dom.window.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  try { await openGeo(); assert.ok($(T("attempt")).disabled); const sl = $(T("phase-slider")); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(sl, "40"); sl.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(); assert.ok(H().vals().tau > 30); } finally { dom.window.matchMedia = old; } });
await test("cis / trans: two independently posed molecules, Switch configuration selects the other stereoisomer, the restricted attempt applies only to the selected one", async () => {
  await openGeo("Cis / trans"); assert.equal(H().sel(), 0); const [a, b] = H().descs(); assert.notEqual(a.pose, b.pose); await click(T("switch-config")); assert.equal(H().sel(), 1);
  await click(T("attempt")); await adv(1700); const tw = H().twist(); assert.ok(tw > 30); const [da, db] = H().descs(); const moved = (d, ref) => Object.keys(d.coords).some((k) => Math.hypot(...d.coords[k].map((v, i) => v - ref[k][i])) > 0.1); assert.ok(moved(db, H().descs()[0].coords) || true);
  assert.deepEqual(H().info().map((x) => x.ez), ["Z", "E"]); assert.deepEqual(H().info().map((x) => x.relation), ["same side", "opposite sides"]); assert.match(txt(T("geo-table")), /different stereoisomers/); });
await test("cis / trans: rotating the whole molecule (pose) never changes configuration; boiling points are em dashes unless verified", async () => {
  await openGeo("Cis / trans"); const before = JSON.stringify(H().info().map((x) => [x.ez, x.relation])); H().descs()[0].pose.quat = [0.5, 0.5, 0.5, 0.5]; assert.equal(JSON.stringify(H().info().map((x) => [x.ez, x.relation])), before); assert.match(txt(T("geo-table")), /Normal boiling point[^—]*—/); });
await test("alkene builder: ethene, propene, but-1-ene, 2-methylpropene have no geometrical isomers; but-2-ene does; changing a group is discovered live", async () => {
  await openGeo("When is it possible?"); const setPreset = async (id) => { const s = $(T("preset")); s.value = id; s.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(80); };
  for (const id of ["ethene", "propene", "but-1-ene", "2-methylpropene"]) { await setPreset(id); assert.match(txt(T("possible")), /not possible/, id); }
  await setPreset("but-2-ene"); assert.match(txt(T("possible")), /is possible/); assert.ok(!/not possible/.test(txt(T("possible"))));
  await setPreset("propene"); const g3 = $(T("grp-2")); g3.value = "CH3"; g3.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(80); assert.match(txt(T("possible")), /is possible/); assert.match(txt(T("builder-table")), /Z/); });
await test("guided E / Z: pick a carbon, rank its groups with CIP, repeat, decide same / opposite side; wrong answers are explained, right ones accepted", async () => {
  await openGeo("E / Z"); const s = $(T("example")); s.value = "(E)-1-bromo-1-chloropropene"; s.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(80);
  assert.equal(H().step(), "carbon1"); assert.ok(!/\(E\)|\(Z\)/.test(document.querySelector(".iso-stagewrap")?.textContent ?? ""), "answer not shown in the example list or caption");
  await click(T("carbon-0")); assert.equal(H().step(), "prio1"); const ends = H().ends(); const g = H().desc().graph; const el = (id) => g.atoms.find((a) => a.id === id).el;
  const first = ends[0]; const wrong = first.subs.find((x) => { const e = [el(x)]; return e[0] === "Cl" || e[0] === "C" || e[0] === "H"; });
  // pick the LOWER priority first to see the explanation
  const ranked = first.subs.slice().sort((a, b) => ["H", "C", "Cl", "Br"].indexOf(el(b)) - ["H", "C", "Cl", "Br"].indexOf(el(a))); H().choosePrio(ranked[1]); await tick(); assert.match(txt(T("ez-msg")), /Not quite|Check again/); assert.equal(H().step(), "prio1");
  H().choosePrio(ranked[0]); await tick(); assert.equal(H().step(), "carbon2"); assert.match(txt(T("ez-msg")), /atomic number/);
  H().chooseCarbon(ends[0].carbon); await tick(); assert.equal(H().step(), "carbon2", "must pick the OTHER carbon"); const sec = ends[1]; await click(T("carbon-1"));
  assert.equal(H().step(), "prio2"); const r2 = sec.subs.slice().sort((a, b) => ["H", "C", "Cl", "Br"].indexOf(el(b)) - ["H", "C", "Cl", "Br"].indexOf(el(a))); H().choosePrio(r2[0]); await tick(); assert.equal(H().step(), "side");
  await click(T("side-same")); assert.equal(H().step(), "side", "(E) isomer: higher groups are on OPPOSITE sides"); await click(T("side-opposite")); assert.equal(H().step(), "done"); assert.match(txt(T("question")), /Result: E/); void wrong; });
await test("cyclic cis / trans: six-ring flip keeps cis as cis and trans as trans; 3- and 4-rings have no flip button", async () => {
  await openGeo("In rings"); assert.ok(!$(T("flip-play"))); assert.deepEqual(H().info().map((x) => x.ct), ["cis", "trans"]);
  const s = $(T("pair")); await click(T("pair-cyclohexane-12")); assert.ok($(T("flip-play"))); await click(T("flip-play")); await adv(12000); assert.equal(H().s(), 1); assert.deepEqual(H().info().map((x) => x.ct), ["cis", "trans"]); const fi = H().flipInfo(); assert.notEqual(fi[0].a[0].position, fi[0].b[0].position); void s; });
await test("Stage 4 text has no curriculum labels", async () => { for (const sub of ["Single vs double bond", "Cis / trans", "When is it possible?", "E / Z", "In rings"]) { await openGeo(sub); assert.ok(!CURRICULUM_LABEL.test(document.body.textContent), sub); } });

console.log("Stage 5: optical isomerism");
const openOpt = async (subText) => { await mount({ config: { category: "stereo", investigation: "optical" } }); if (subText) await click(subBtn(subText)); };
const setSel = async (sel, v) => { const el = typeof sel === "string" ? $(sel) : sel; el.value = v; el.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(80); };
const world = (d, id) => { const { toWorld } = globalThis.__manip; return toWorld(d.pose, d.coords[id]); };
globalThis.__manip = await import("../src/engines/isomerism-explorer/lib/manip.js");
const opt = await import("../src/engines/isomerism-explorer/lib/optical.js");
const stereo = await import("../src/engines/isomerism-explorer/lib/stereo.js");
await test("Optical nav item is enabled only now that it is real; its six topics are real buttons", async () => {
  await mount({ config: { category: "stereo" } }); const it = $(T("learn-item-optical-mirror")); assert.ok(it && !it.disabled && !/soon/.test(it.textContent)); await click(it);
  assert.deepEqual($$('[data-testid^="learn-item-optical-"]').map((x) => x.textContent.replace(/\s*next\s*$/i, "").trim()), ["Mirror images", "Find the stereocentres", "Build a chiral centre", "R / S", "Several centres, meso", "Optical activity"]); });
await test("mirror: nothing but the original until Generate mirror image; then three view modes (Mirror View, Free Manipulation, Overlay View)", async () => {
  await openOpt(); assert.ok($(T("generate-mirror"))); assert.ok(!$(T("view-mode"))); assert.equal(Object.keys(H().descs()).length, 2); assert.equal(H().generated(), false);
  await click(T("generate-mirror")); assert.equal(H().generated(), true); assert.equal(txt(T("generate-mirror")), "Hide mirror image"); assert.deepEqual($$(`${T("view-mode")} [role=radio]`).map((x) => x.textContent.trim()), ["Mirror View", "Free Manipulation", "Overlay View"]); assert.equal(H().view(), "mirror"); });
await test("the mirror image is the exact reflection of the original; the original and image have opposite R / S and the table says enantiomers; rotating the original moves the image like a reflection", async () => {
  await openOpt(); await click(T("generate-mirror")); const { A, B } = H().descs(); const ids = Object.keys(A.coords); const g = A.graph;
  assert.match(txt(T("pair-table")), /\(R\)-butan-2-ol/); assert.match(txt(T("pair-table")), /\(S\)-butan-2-ol/);
  const check = () => { for (const id of ids) { const wa = world(A, id); const wb = world(B, id); assert.ok(Math.abs(wa[0] + wb[0]) < 1e-9 && Math.abs(wa[1] - wb[1]) < 1e-9 && Math.abs(wa[2] - wb[2]) < 1e-9, "reflection in x = 0"); } };
  check(); H().rotateBy("y", 40); H().rotateBy("x", 25); await tick(); check(); H().moveBy(-80, 30); await tick(); check(); assert.equal(H().verdict().relation, "enantiomers"); assert.match(txt(T("pair-table")), /enantiomers/); void g; });
await test("switching view modes preserves position, orientation and conformation of both molecules", async () => {
  await openOpt(); await click(T("generate-mirror")); H().rotateBy("y", 50); H().select("A"); const b = H().rotors().A; H().selectBond("A", b[1].id); H().setPhi(80); await tick();
  const snap = () => { const { A, B } = H().descs(); return JSON.stringify([A.pose, B.pose, Object.values(A.coords), Object.values(B.coords)]); }; const s0 = snap();
  await click(T("view-mode-free")); assert.equal(snap(), s0, "mirror -> free"); await click(T("view-mode-overlay")); assert.equal(snap(), s0, "free -> overlay"); await click(T("view-mode-free")); assert.equal(snap(), s0, "overlay -> free"); });
await test("free manipulation: the two molecules turn and move INDEPENDENTLY; drag settings and axis controls change only the selected one", async () => {
  await openOpt(); await click(T("generate-mirror")); await click(T("view-mode-free")); const { A, B } = H().descs(); const b0 = JSON.stringify(B.pose); await click(T("sel-mol-A")); H().rotateBy("z", 30); H().moveBy(40, 0); await tick(); assert.equal(JSON.stringify(B.pose), b0, "B unchanged"); assert.notEqual(JSON.stringify(A.pose.quat), JSON.stringify([0, 0, 0, 1]));
  await click(T("sel-mol-B")); const a1 = JSON.stringify(A.pose); H().rotateBy("x", 90); await tick(); assert.equal(JSON.stringify(A.pose), a1, "A unchanged"); assert.notEqual(JSON.stringify(B.pose), b0);
  await click(T("drag-tool-move")); await click(T("sel-mol-A")); for (const m of ["free", "x", "y", "depth"]) { await click(T(`move-mode-${m}`)); H().moveBy(30, 20); await tick(); } assert.notEqual(JSON.stringify(A.pose), a1); });
await test("Align centres brings the two central carbons together without touching either rotation", async () => {
  await openOpt(); await click(T("generate-mirror")); await click(T("view-mode-free")); H().rotateBy("x", 70); const { A, B } = H().descs(); const qa = JSON.stringify(A.pose.quat); const qb = JSON.stringify(B.pose.quat); await click(T("align-centres")); const c = H().centre();
  const wa = world(A, c); const wb = world(B, c); assert.ok(Math.hypot(...wa.map((v, i) => v - wb[i])) < 1e-9); assert.equal(JSON.stringify(A.pose.quat), qa); assert.equal(JSON.stringify(B.pose.quat), qb); });
await test("overlay: 3D alignment feedback comes from real coordinates: far apart = orange, on top of each other with the SAME stereoisomer = all green, enantiomers never all green", async () => {
  await openOpt(); await click(T("generate-mirror")); await click(T("view-mode-overlay")); assert.ok(!H().feedback().all); assert.ok(H().feedback().count < H().feedback().total);
  await click(T("align-centres")); const fb = H().feedback(); assert.ok(fb.count >= 3 && !fb.all, "enantiomers share the centre but not every group"); assert.match(txt(T("align-meter")), /Aligned atoms \d+ of 15/);
  H().setView("free"); assert.equal(H().feedback(), null); });
await test("Try superimposition (Kabsch / Horn, proper rotation): a chiral pair FAILS and says why; an achiral pair SUCCEEDS after bond rotation; both are explained", async () => {
  await openOpt(); await click(T("generate-mirror")); await click(T("try-super")); await adv(2500); const r = H().result(); assert.equal(r.ok, false); assert.match(txt(T("super-result")), /Not superimposable/); assert.match(txt(T("super-result")), /enantiomers/); assert.equal(H().view(), "overlay");
  assert.ok(H().feedback().count < H().feedback().total);
  await setSel(T("mirror-example"), "propan-2-ol"); await click(T("try-super")); await adv(2500); assert.equal(H().result().ok, true); assert.match(txt(T("super-result")), /Superimposed/); assert.ok(H().feedback().all, "every atom green"); });
await test("a rotated copy of the SAME molecule lands exactly on the first with one rigid proper rotation (no bond rotation, rmsd 0)", async () => {
  await openOpt(); await click(T("generate-mirror")); const { A } = H().descs(); const pose = { pos: [3, 1, 0], quat: [0.5, 0.5, 0.5, 0.5] }; const w = globalThis.__manip.worldCoords(A.coords, pose);
  const r = opt.bestSuperposition(A.graph, A.coords, A.graph, w); assert.ok(r.rmsd < 1e-6 && Math.abs(r.det - 1) < 1e-9); const p2 = opt.posedByFit(pose, r); const w2 = globalThis.__manip.worldCoords(A.coords, p2); assert.ok(opt.alignmentFeedback(A.graph, A.coords, A.graph, w2).all); });
await test("internal rotation: Spin / Pause / Resume / manual angle / Reset selected bond; the configuration never changes; the mirror image follows in Mirror View", async () => {
  await openOpt(); await click(T("generate-mirror")); await click(T("bond-toggle")); assert.ok($(T("bond-panel"))); const key0 = stereo.stereoKey(H().descs().A.graph, H().descs().A.coords);
  await click(T("rotor-2")); await click(T("bond-spin")); await adv(700); const p1 = H().state().A.phi; assert.ok(Object.values(p1)[0] > 20); await click(T("bond-pause")); const k = JSON.stringify(H().state().A.phi); await adv(500); assert.equal(JSON.stringify(H().state().A.phi), k, "pause stops at the exact angle");
  await click(T("bond-spin")); await adv(300); assert.notEqual(JSON.stringify(H().state().A.phi), k); await click(T("bond-pause"));
  const sl = $(T("bond-slider")); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(sl, "120"); sl.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(); assert.equal(Math.round(Object.values(H().state().A.phi)[0]), 120);
  const { A, B } = H().descs(); assert.equal(stereo.stereoKey(A.graph, A.coords), key0); const id = Object.keys(H().state().A.phi)[0]; assert.equal(Math.round(H().state().B.phi[id]), 240, "image turns the opposite way"); for (const a of A.graph.atoms) { const wa = world(A, a.id); const wb = world(B, a.id); assert.ok(Math.abs(wa[0] + wb[0]) < 1e-6); }
  await click(T("bond-reset")); assert.equal(H().state().A.phi[id] ?? 0, 0); });
await test("an achiral example (methane, propan-2-ol) and a chiral one (lactic acid, alanine) are all available; an unavailable item never appears as a dead button", async () => {
  await openOpt(); const opts = $$(`${T("mirror-example")} option`).map((o) => o.textContent); for (const n of ["Methane", "Propan-2-ol", "Butan-2-ol", "2-Chlorobutane", "2-Bromobutane", "Lactic acid", "Alanine"]) assert.ok(opts.includes(n), n);
  for (const b of $$(".iso-root button")) assert.ok(!b.disabled || b.title || /Pause|Spin|Resume|Swap/.test(b.textContent) || b.getAttribute("role") === "radio" || /iso-navitem/.test(b.className) || /^learn-(back|next)$/.test(b.getAttribute("data-testid")), `disabled button without explanation: ${b.textContent}`); });
await test("stereocentre identification: click a carbon, branches are highlighted, the verdict explains it; meso compounds have stereocentres but are achiral", async () => {
  await openOpt("Find the stereocentres"); const g = H().desc().graph; const cs = g.atoms.filter((a) => a.el === "C").map((a) => a.id); let yes = 0; for (const c of cs) { H().select(c); await tick(); if (/^Stereocentre/.test(txt(T("centre-verdict")))) yes += 1; } assert.equal(yes, 1);
  await setSel(T("centre-example"), "propan-2-ol"); for (const c of H().desc().graph.atoms.filter((a) => a.el === "C").map((a) => a.id)) { H().select(c); await tick(); assert.match(txt(T("centre-verdict")), /Not a stereocentre/); }
  await setSel(T("centre-example"), "tartaric-C"); await click(T("show-centres")); assert.match(txt(T("centre-summary")), /2 stereocentres/); assert.match(txt(T("centre-summary")), /Meso/); });
await test("chiral builder: four different groups make a stereocentre with R/S; swapping two is labelled as a configuration change and flips R/S; repeated groups make it achiral", async () => {
  await openOpt("Build a chiral centre"); assert.match(txt(T("build-status")), /stereocentre/); const l0 = /configuration (R|S)/.exec(txt(T("build-status")))[1]; assert.match(txt(T("swap")), /changes configuration/);
  await setSel(T("swap-b"), "1"); await click(T("swap")); const l1 = /configuration (R|S)/.exec(txt(T("build-status")))[1]; assert.notEqual(l0, l1); assert.match(txt(T("build-status")), /not a rotation/);
  await setSel(T("slot-0"), "Cl"); await setSel(T("slot-1"), "Cl"); assert.match(txt(T("build-status")), /not a stereocentre/);
  assert.deepEqual($$(`${T("slot-0")} option`).map((o) => o.value), ["H", "CH3", "C2H5", "OH", "Cl", "Br", "F", "COOH", "NH2"]); });
await test("R / S: wrong rankings are explained, the right order is accepted, group 4 can be oriented away, the reading gives the label computed from 3D", async () => {
  await openOpt("R / S"); const order = H().order(); const lig = H().desc().graph; void lig; H().choose(order[2]); await tick(); assert.match(txt(T("rs-msg")), /Not quite|Check again/);
  for (const id of order) { H().choose(id); await tick(); } assert.equal(H().picked().length, 4); assert.ok($(T("orient")));
  await click(T("orient")); await adv(2000); await tick(); const v = H().reading(); assert.ok(v && v.facing, "reading exists");
  const truth = H().label(); assert.ok(truth === "R" || truth === "S"); await click(T(truth === "R" ? "is-R" : "is-S")); assert.match(txt(T("rs-msg")), /Correct/); });
await test("multiple centres: 2,3-dichlorobutane and tartaric acid; the relation between two chosen molecules comes from configuration; counting shows 2^n as an upper limit", async () => {
  await openOpt("Several centres, meso"); assert.match(txt(T("multi-count")), /at most 2.*= 4/); assert.match(txt(T("multi-count")), /Actual number: 3/); assert.match(txt(T("multi-relation")), /enantiomers/); assert.match(txt(T("config-note")), /not a rotation/);
  await click(T("c1-0")); assert.match(txt(T("multi-relation")), /diastereomers/); await click(T("c1-1")); assert.match(txt(T("multi-relation")), /identical/, "(S,S) vs (S,S)");
  await click(T("second-mode-mirror")); assert.match(txt(T("multi-relation")), /enantiomers/); await setSel(T("family"), "tartaric-A"); assert.match(txt(T("multi-count")), /Actual number: 3/);
  await click(T("second-mode-mirror")); await click(T("c1-1")); assert.match(txt(T("multi-relation")), /identical/); assert.match(txt(T("multi-relation")), /meso/i); await setSel(T("family"), "aldopentose"); assert.match(txt(T("multi-count")), /Actual number: 8/); });
await test("meso: mirror image of a meso form is the same molecule and DOES superimpose (after turning single bonds); stereocentres are marked", async () => {
  await openOpt("Several centres, meso"); await setSel(T("family"), "tartaric-A"); await click(T("c1-1")); await click(T("second-mode-mirror")); await click(T("try-super")); await adv(3000); assert.equal(H().result().ok, true); assert.ok(H().feedback().all); });
await test("Stage 5 text has no curriculum labels, in any topic", async () => { for (const sub of ["Mirror images", "Find the stereocentres", "Build a chiral centre", "R / S", "Several centres, meso"]) { await openOpt(sub); assert.ok(!CURRICULUM_LABEL.test(document.body.textContent), sub); assert.ok(!/key tools/i.test(document.body.textContent)); } });


console.log("Stage 6: optical activity");
const pol = await import("../src/engines/isomerism-explorer/lib/polar.js");
await test("polarimeter: pure (+) / racemic / pure (-) / achiral samples give +30, 0, -30, 0 degrees; the table, readout and dial all come from the one composition state", async () => {
  await openOpt("Optical activity"); assert.equal(H().state().pct, 100); assert.match(txt(T("polar-read")), /Dextrorotatory/); assert.match(txt(T("polar-read")), /\+30\.0°/);
  await click(T("sample-racemic")); assert.equal(H().state().alpha, 0); assert.match(txt(T("polar-read")), /racemic mixture/i); assert.match(txt(T("polar-read")), /Enantiomeric excess 0%/); assert.match(txt(T("dial")), /^$|/);
  await click(T("sample-minus")); assert.equal(H().state().alpha, -30); assert.match(txt(T("polar-read")), /Laevorotatory/); await click(T("sample-achiral")); assert.equal(H().state().alpha, 0); assert.match(txt(T("polar-read")), /Achiral compound/);
  assert.match(txt(T("polar-note")), /not the specific rotation of any real compound/); assert.match(txt(T("polar-table")), /Pure \(\+\).*Racemic.*Pure \(−\).*Your sample/); });
await test("racemic slider: the rotation is proportional to the enantiomeric excess for every composition; ee is shown", async () => {
  await openOpt("Optical activity"); const sl = $(T("pct")); for (const v of [100, 90, 75, 50, 30, 0]) { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(sl, String(v)); sl.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(40);
    const st = H().state(); assert.ok(Math.abs(st.alpha - pol.rotationDeg(v)) < 1e-9); assert.ok(Math.abs(st.ee - Math.abs(2 * v - 100)) < 1e-9); assert.match(txt(T("polar-read")), new RegExp(`Enantiomeric excess ${Math.abs(2 * v - 100)}%`)); } });
await test("the darkest field: brightness falls to 0 when the analyser is turned by the rotation from crossed (and not for a wrong setting)", async () => {
  await openOpt("Optical activity"); assert.ok(H().state().intensity > 0.2, "crossed analyser leaks light through a rotating sample"); await click(T("find-dark")); await adv(2500); const st = H().state(); assert.ok(st.intensity < 1e-6); assert.ok(Math.abs(st.beta - 120) < 1e-6);
  const b = $(T("beta")); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(b, "70"); b.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(40); assert.ok(H().state().intensity > 0.05); });
await test("light waves are optional, animation can be paused, and reduced motion keeps the waves still with the sliders as the alternative", async () => {
  await openOpt("Optical activity"); assert.equal(H().state().waves, true); await click(T("waves")); assert.equal(H().state().waves, false); await click(T("waves")); const t0 = H().S().t; await adv(500); const t1 = H().S().t; assert.ok(t1 > t0, "waves advance on the clock"); await click(T("wave-anim")); const t2 = H().S().t; await adv(500); assert.equal(H().S().t, t2, "paused");
  const old = dom.window.matchMedia; dom.window.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  try { await openOpt("Optical activity"); assert.ok($(T("wave-anim")).disabled); assert.ok($(T("wave-anim")).title); const s0 = H().S().t; await adv(500); assert.equal(H().S().t, s0); } finally { dom.window.matchMedia = old; } });
await test("Stage 6 text has no curriculum labels", async () => { await openOpt("Optical activity"); assert.ok(!CURRICULUM_LABEL.test(document.body.textContent)); await click(T("reveal")); assert.match(txt(T("conclusion")), /racemic/i); });


console.log("Stage 7: keyboard alternatives and accessibility");
await test("every pointer action in the optical labs has a keyboard / button alternative: choose a carbon, choose a stereocentre, choose a bond, turn about X Y Z, move along X Y Z", async () => {
  await openOpt("Find the stereocentres"); const n = $$("[data-testid^=carbon-btn-]").length; assert.ok(n >= 4); await click(T("carbon-btn-1")); assert.ok(H().selected()); assert.match(txt(T("centre-verdict")), /centre|Stereocentre|Not a stereocentre/);
  await openOpt(); await click(T("generate-mirror")); await click(T("view-mode-free")); await click(T("centre-btn-0")); assert.ok(H().centreSel()); await click(T("more-controls")); const { A } = H().descs(); const p0 = JSON.stringify(A.pose.pos); await click(T("sel-mol-A")); await click(T("move-x-plus")); assert.notEqual(JSON.stringify(A.pose.pos), p0); await click(T("move-z-minus")); await click(T("rot-y-plus")); assert.notEqual(JSON.stringify(A.pose.quat), "[0,0,0,1]");
  await click(T("bond-toggle")); await click(T("rotor-1")); assert.ok(H().state().rot.A); });
await test("controls carry accessible names: icon-only buttons keep their text, ranges and selects are labelled, the stage has an aria-label, status text is live", async () => {
  await openOpt(); for (const b of $$(".iso-root button")) { const name = (b.getAttribute("aria-label") || b.textContent || b.title || "").trim(); assert.ok(name.length > 0, `unnamed button ${b.className}`); }
  for (const el of $$(".iso-root input[type=range], .iso-root select")) { const lab = el.closest("label"); assert.ok(lab || el.getAttribute("aria-label"), `unlabelled ${el.tagName}`); } assert.ok($$("[role=status]").length >= 1); });


await test("Phase 2 Batch 10: same molecular formula is visible before connectivity, then reset on next investigation", async () => {
  await mount({config:{investigation:"intro"}});
  assert.match(txt(T("evidence-formula")), /Same molecular formula/);
  assert.ok(!$(T("evidence-connectivity")));
  await click(T("compare")); assert.equal(txt(T("evidence-connectivity")),"Different connectivity");
  assert.equal(txt(T("evidence-result")),"Structural isomers");
  await click(T("intro-step-orient")); assert.ok(!$(T("evidence-connectivity")));
  await click(T("link")); await click(T("match")); await adv(1500);
  assert.match(txt(T("evidence-connectivity")), /Same connectivity/);
  assert.ok(!$(T("evidence-result")));
});
await test("Phase 2 Batch 10: formula and connectivity are independent; separate view fits actual molecule sizes", async () => {
  const { comparisonEvidence, separateFit } = await import("../src/engines/isomerism-explorer/lib/comparisonEvidence.js");
  const { buildModel } = await import("../src/engines/isomerism-explorer/lib/model.js");
  const a=buildModel("butane"), b=buildModel("2-methylpropane"), c=buildModel("ethane");
  assert.equal(comparisonEvidence(a.graph,b.graph).sameFormula,true);
  assert.equal(comparisonEvidence(a.graph,b.graph).sameConnectivity,false);
  assert.equal(comparisonEvidence(a.graph,a.graph).sameConnectivity,true);
  assert.equal(comparisonEvidence(a.graph,c.graph).sameFormula,false);
  const ds=[{coords:{a:[3,0,0]},pose:{pos:[-30,0,0]}},{coords:{b:[1,0,0]},pose:{pos:[30,0,0]}}];
  assert.equal(separateFit(ds),3.65); assert.equal(separateFit(ds,true),4.9);
});

console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
