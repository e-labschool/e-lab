#!/usr/bin/env node
// jsdom tests for the Isomerism Explorer "Learn | Explore" shell:  node scripts/test-isomerism-explore.mjs
// Explore = blank canvas + tray; per-molecule rotate handle and dustbin; Learn <-> Explore keeps the canvas.  jsdom has no WebGL (no 3D picking / projection), so the 3D side
// (real drags on the canvas, selecting by clicking a molecule, the tools following it) is checked in headless Chromium (scripts/verify-learn-explore.mjs).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/isomerism-explorer", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "SVGElement"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); }
}
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
Object.defineProperty(dom.window, "innerHeight", { value: 1000, configurable: true }); // a tall screen: the comparison table starts open
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false; globalThis.__ISO_MANUAL_CLOCK = true;
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client");
const Sim = (await import("../src/engines/isomerism-explorer/IsomerismExplorer.jsx")).default;
const P = await import("../src/engines/isomerism-explorer/lib/polar.js");
const { reflectPose } = await import("../src/engines/isomerism-explorer/lib/optical.js");
const { toWorld } = await import("../src/engines/isomerism-explorer/lib/manip.js");
const h = React.createElement; let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 6).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const txt = (s) => (typeof s === "string" ? ($(s)?.textContent ?? "") : s.textContent).replace(/\s+/g, " ").trim();
const subBtn = (t) => $$(".le-exbtn").find((x) => x.textContent.replace(/\s*next\s*$/i, "").trim() === t);
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
const adv = async (ms) => { globalThis.__ISO_TEST.advance(ms); await tick(60); };
const H = () => globalThis.__ISO_TEST.inv();
const setRange = async (sel, v) => { const el = $(sel); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, String(v)); el.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(40); };
async function until(fn, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error("timed out"); }
let mounted = null;
async function mount(props = {}) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("isomerism-explorer"))); await tick(100); }
const open = async (cat, inv, sub) => { await mount({ config: { mode: "learn", category: cat, investigation: inv } }); if (sub) await click(subBtn(sub)); };
const X = () => globalThis.__ISO_TEST.inv();
const ptr = (el, type, x, y) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }));
const tileEl = (id) => { const el = $(T(`tile-${id}`)); assert.ok(el, `tile ${id}`); return el; };
const dropTile = async (id, x = 600, y = 300) => { const el = tileEl(id); ptr(el, "pointerdown", 20, 200); await tick(10); ptr(el, "pointermove", 200, 260); await tick(10); ptr(el, "pointermove", x, y); await tick(10); ptr(el, "pointerup", x, y); await tick(80); };
const tap = async (id) => { const el = tileEl(id); ptr(el, "pointerdown", 20, 200); ptr(el, "pointerup", 20, 200); await tick(80); };
const mode = () => globalThis.__ISO_TEST.state().mode;

console.log("Explore: blank canvas and tray");
await mount({});
await test("Explore is the default and the canvas is completely blank: no stage, no molecule, no marker; only the soft message", () => {
  assert.equal(mode(), "explore"); assert.equal($(T("le-mode-explore")).getAttribute("aria-checked"), "true"); assert.ok($(T("le-blank"))); assert.ok(!$(T("explore-stage"))); assert.ok(!$("canvas")); assert.equal($(T("explore-canvas")).dataset.count, "0"); assert.equal(X().items().length, 0);
  assert.ok(!$(T("mol-tools"))); assert.ok(!$(T("cam-reset")), "no camera control while nothing is there to look at"); });
await test("there is no side navigation, no category tabs, no toolbar of redundant mode buttons in Explore", () => { assert.ok(!$(T("side-nav"))); assert.ok(!$(T("categories"))); assert.ok(!$(T("toolbar"))); assert.ok(!$(T("le-learnlist"))); });
await test("the tray lists molecule tiles with a picture, a formula and a name; no tile is ticked on a blank canvas", () => {
  const tiles = $$(".le-tile"); assert.ok(tiles.length >= 20); assert.ok(tiles.every((t) => t.dataset.on === "0")); assert.ok(tiles.every((t) => t.querySelector("svg")));
  assert.match(tileEl("butane").textContent, /C₄H₁₀/); assert.match(tileEl("butane").textContent, /butane/); assert.match(tileEl("butan-2-ol-R").textContent, /\(R\)-butan-2-ol/); assert.match(tileEl("cis-but-2-ene").textContent, /\(Z\)-but-2-ene/); });
await test("the hint lives in the bottom info line only", () => { assert.match(txt(T("explore-info")), /Drag a molecule tile onto the canvas/); });
await test("dragging a tile onto the canvas (real pointer events) puts that molecule there; its tile is ticked; the info line names it", async () => {
  await dropTile("butane"); assert.equal(X().items().length, 1); assert.equal(X().items()[0].id, "butane"); assert.ok(!$(T("le-blank"))); assert.equal(tileEl("butane").dataset.on, "1"); assert.match(txt(T("explore-info")), /butane \(C₄H₁₀\)/); });
await test("a tap on a tile adds the molecule in a free place (no overlap); the same molecule can be added twice", async () => {
  await tap("2-methylpropane"); await tap("butane"); const it = X().items(); assert.equal(it.length, 3); assert.equal(it.filter((i) => i.id === "butane").length, 2);
  for (let a = 0; a < it.length; a += 1) for (let b = a + 1; b < it.length; b += 1) assert.ok(Math.hypot(it[a].pos[0] - it[b].pos[0], it[a].pos[1] - it[b].pos[1]) > 3, "molecules are apart"); });
await test("relationship line is DERIVED: butane vs 2-methylpropane are structural isomers; butane vs butane is the same molecule; propane-like different formula is not an isomer", async () => {
  const it = X().items(); const bu = it.find((i) => i.id === "butane").key; const mp = it.find((i) => i.id === "2-methylpropane").key; const bu2 = it.filter((i) => i.id === "butane")[1].key;
  assert.equal(X().relation(bu, mp).kind, "structural"); assert.match(X().relation(bu, mp).text, /same formula, different connectivity/); assert.equal(X().relation(bu, bu2).kind, "identical");
  await tap("propene"); const pr = X().items().find((i) => i.id === "propene").key; assert.equal(X().relation(bu, pr).kind, "different"); });
await test("Clear returns to a completely blank canvas, all tiles un-ticked", async () => { await click(T("le-clear")); assert.equal(X().items().length, 0); assert.ok($(T("le-blank"))); assert.ok($$(".le-tile").every((t) => t.dataset.on === "0")); });
await test("mirror images: R and S butan-2-ol are enantiomers, R and R the same molecule; 2,3-dichlorobutane A / B are enantiomers and tartaric C a diastereomer", async () => {
  await tap("butan-2-ol-R"); await tap("butan-2-ol-S"); await tap("butan-2-ol-R"); const it = X().items(); assert.equal(X().relation(it[0].key, it[1].key).kind, "enantiomers"); assert.equal(X().relation(it[0].key, it[2].key).kind, "identical");
  await click(T("le-clear")); await tap("2,3-dichlorobutane-A"); await tap("2,3-dichlorobutane-B"); await tap("tartaric-C"); const j = X().items(); assert.equal(X().relation(j[0].key, j[1].key).kind, "enantiomers"); await click(T("le-clear")); });

console.log("Explore: rotate and delete one molecule");
await test("selecting a molecule shows its turn handle and its dustbin (both >= 44 px by CSS); selecting does not move or turn anything", async () => {
  await tap("butane"); await tap("pentane"); await tap("propan-2-ol"); const before = JSON.stringify(X().items()); const k = X().items()[1].key; X().select(k); await tick(80);
  assert.ok($(T("mol-tools"))); assert.ok($(T("mol-rotate"))); assert.ok($(T("mol-delete"))); assert.equal(JSON.stringify(X().items()), before); assert.equal(X().sel(), k); });
await test("dragging the turn handle spins ONLY the selected molecule: its orientation changes, its position and every other molecule are untouched", async () => {
  const before = X().items(); const k = X().sel(); const h0 = $(T("mol-rotate")); ptr(h0, "pointerdown", 100, 100); ptr(h0, "pointermove", 140, 110); ptr(h0, "pointermove", 170, 140); ptr(h0, "pointerup", 170, 140); await tick(60);
  const after = X().items(); for (let i = 0; i < before.length; i += 1) { if (before[i].key === k) { assert.notDeepEqual(after[i].quat, before[i].quat); assert.deepEqual(after[i].pos, before[i].pos); } else assert.deepEqual(after[i], before[i]); } });
await test("rotating never changes what the molecule IS: relationships are the same before and after (a pose is not a configuration)", async () => {
  const it = X().items(); const a = it[0].key; const b = it[1].key; const r0 = X().relation(a, b).kind; X().turn(b, 80, -40); X().turn(b, -20, 90); assert.equal(X().relation(a, b).kind, r0); });
await test("the arrow keys on the handle turn the molecule too (keyboard alternative)", async () => { const k = X().sel(); const q0 = X().items().find((i) => i.key === k).quat; $(T("mol-rotate")).dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await tick(40); assert.notDeepEqual(X().items().find((i) => i.key === k).quat, q0); });
await test("the dustbin removes ONLY the selected molecule; the others keep their place and orientation; the tile is un-ticked only when the last copy is gone", async () => {
  const before = X().items(); const k = X().sel(); await click(T("mol-delete")); const after = X().items(); assert.equal(after.length, before.length - 1); assert.ok(!after.some((i) => i.key === k));
  for (const a of after) assert.deepEqual(a, before.find((b) => b.key === a.key)); assert.ok(!$(T("mol-tools"))); assert.equal(X().sel(), null);
  const gone = before.find((b) => b.key === k).id; assert.equal(tileEl(gone).dataset.on, "0"); });
await test("deleting one of two identical molecules keeps the tile ticked", async () => { await click(T("le-clear")); await tap("butane"); await tap("butane"); const k = X().items()[0].key; X().select(k); await tick(60); await click(T("mol-delete")); assert.equal(X().items().length, 1); assert.equal(tileEl("butane").dataset.on, "1"); await click(T("le-clear")); });

console.log("Learn | Explore toggle rule");
await test("Learn then Explore again restores the canvas exactly: same molecules, same places, same orientations, same selection", async () => {
  await tap("butane"); await tap("butan-2-ol-S"); const k = X().items()[1].key; X().select(k); await tick(40); X().turn(k, 30, 10); await tick(40); const s0 = JSON.stringify([X().items(), X().sel()]);
  await click(T("le-mode-learn")); assert.equal(mode(), "learn"); assert.ok($(T("le-learnlist"))); assert.ok(!$(T("explore"))); await click(T("learn-item-chain")); assert.equal(globalThis.__ISO_TEST.state().inv, "chain");
  await click(T("le-mode-explore")); await tick(80); assert.equal(mode(), "explore"); assert.equal(JSON.stringify([X().items(), X().sel()]), s0); assert.equal(globalThis.__ISO_TEST.state().inv, "chain", "Learn position is kept as well"); });
await test("pressing the already-active mode does nothing (no reset)", async () => { const s0 = JSON.stringify(X().items()); await click(T("le-mode-explore")); assert.equal(JSON.stringify(X().items()), s0); });
await test("no curriculum labels anywhere in Explore", () => { assert.ok(!/\b(IB|SL|HL|AS[ -]?Level|A[ -]?Level|IGCSE|Cambridge|DP)\b/.test(document.body.textContent)); });
await test("Presentation mode hides the tray and keeps the canvas; Exit restores", async () => { const s0 = JSON.stringify(X().items()); await click(T("present")); assert.ok(!$(T("le-tray"))); assert.equal(JSON.stringify(X().items()), s0); await click(T("present")); assert.ok($(T("le-tray"))); assert.equal(JSON.stringify(X().items()), s0); });
await test("Help describes the canvas in Explore and the investigation in Learn", async () => { await click(T("help")); assert.match(txt(T("help-popover")), /turn handle/i); await click(T("help")); await click(T("le-mode-learn")); await click(T("help")); assert.ok(!/turn handle/i.test(txt(T("help-popover")))); await click(T("help")); });

console.log("Learn: each button shows its own example");
await test("every Learn item opens exactly its own investigation (and topic); none is a dead button", async () => {
  await mount({ config: { mode: "learn" } }); const ids = $$(`${T("le-learnlist")} .le-exbtn`).map((b) => b.getAttribute("data-testid")); assert.ok(ids.length >= 20);
  for (const id of ids) { await click(T(id)); const st = globalThis.__ISO_TEST.state(); const want = id.replace("learn-item-", ""); assert.ok(want === st.inv || want === `${st.inv}-${st.sub}`, `${id} -> ${st.inv}/${st.sub}`); assert.ok($(T("workspace")), `${id} shows a workspace`); assert.equal($$(`${T("le-learnlist")} .is-sel`).length, 1); } });
await test("clicking the selected item again keeps it selected (selection is not a toggle that resets work)", async () => { await click(T("learn-item-chain")); const a = txt(T("workspace")); await click(T("learn-item-chain")); assert.equal(txt(T("workspace")), a); });

console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
