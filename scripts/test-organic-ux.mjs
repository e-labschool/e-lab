#!/usr/bin/env node
// Tests for the GLOBAL ORGANIC UX PASS (docs/SHARED_ORGANIC_UX.md):  node scripts/test-organic-ux.mjs
//   pure   pickMolecule (the pointer model's hit test), bondElectronState (BondElectrons homolytic / heterolytic animation states), the 2D mechanism figure's bond electrons
//   jsdom  the big NEXT bar: pressing NEXT walks the WHOLE Learn sequence of Electrophilic Addition, Nucleophilic Substitution, Hydrocarbon Studio and Isomerism Explorer
//          (Free Radical Substitution's walk is in test-radical-ui.mjs), the last step becomes "Try Explore" and switches to Explore
// Real pointer drags, canvas sizes and sticky panels need a browser: scripts/verify-organic-ux.mjs (headless Chromium).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { width: 1200, height: 700, top: 0, left: 0, right: 1200, bottom: 700, x: 0, y: 0, toJSON() {} }; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
register("./jsx-loader-hooks.mjs", import.meta.url); register("./image-viewer-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client"); const { renderToStaticMarkup } = await import("react-dom/server"); const h = React.createElement;
const { pickMolecule, isGrabEvent, ORBIT_PROPS } = await import("../src/engines/shared-3d/pointerModel.js");
const { bondElectronState, dotRadius, BE_COLORS } = await import("../src/engines/shared-3d/bondElectrons.js");
const { default: MechanismFigure } = await import("../src/engines/shared-mechanism/MechanismFigure.jsx");
const { fissionFrames } = await import("../src/engines/free-radical-substitution/lib/mechanism2d.js");
const { SIMULATION_COMPONENTS } = await import("../src/data/simulationEngineComponents.js");

let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 5).join("\n       ")}`); failed += 1; } }
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms)); const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)]; const T = (id) => `[data-testid="${id}"]`;
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(40); };
async function until(fn, ms = 6000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e; const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

console.log("Pointer model (pickMolecule)");
// two molecules side by side: A (atoms at x = -3 and -1.5, bonded) and B (one atom at x = +3); the camera looks down -z from z = 10
const mols = [{ id: "A", atoms: [{ id: "a1", pos: [-3, 0, 0], r: 0.4 }, { id: "a2", pos: [-1.5, 0, 0], r: 0.4 }, { id: "a3", pos: [-2.2, 1.2, 0], r: 0.3 }], bonds: [["a1", "a2"]] }, { id: "B", atoms: [{ id: "b1", pos: [3, 0, 0], r: 0.5 }] }];
const ray = (x, y) => ({ origin: [x, y, 10], dir: [0, 0, -1] });
await test("a ray through an atom grabs that atom's molecule; through a bond (between its atoms) grabs it too", () => {
  assert.deepEqual(pickMolecule(ray(-3, 0), mols), { molId: "A", atom: "a1", kind: "atom", depth: 10 });
  const b = pickMolecule(ray(-2.25, 0.05), mols); assert.equal(b.molId, "A"); assert.equal(b.kind, "bond");
  assert.equal(pickMolecule(ray(3.1, 0.1), mols).molId, "B"); });
await test("the molecule's silhouette (its bounding sphere) grabs it: pressing the gap inside a molecule moves it, not the camera", () => {
  const g = pickMolecule(ray(-2.6, -0.8), mols); assert.equal(g?.molId, "A"); assert.equal(g.kind, "body"); });
await test("empty canvas picks NOTHING (so the press orbits the view); far from every molecule and behind the camera likewise", () => {
  assert.equal(pickMolecule(ray(0.2, 4), mols), null); assert.equal(pickMolecule(ray(0.2, -5), mols), null); assert.equal(pickMolecule({ origin: [0, 0, -10], dir: [0, 0, -1] }, mols), null); });
await test("the nearest molecule to the camera wins where two overlap on screen; a direct atom hit beats another molecule's silhouette", () => {
  const two = [{ id: "far", atoms: [{ id: "f", pos: [0, 0, -2], r: 0.5 }] }, { id: "near", atoms: [{ id: "n", pos: [0, 0, 2], r: 0.5 }] }]; assert.equal(pickMolecule(ray(0, 0), two).molId, "near");
  const big = [{ id: "big", atoms: [{ id: "x", pos: [-3, 0, 0], r: 0.5 }, { id: "y", pos: [3, 0, 0], r: 0.5 }] }, { id: "small", atoms: [{ id: "s", pos: [0, 0, 0], r: 0.4 }] }]; assert.equal(pickMolecule(ray(0, 0), big).molId, "small"); });
await test("only a plain primary press grabs: Shift / Ctrl / Meta, right and middle buttons are camera gestures; OrbitControls pans with right / middle / two fingers", () => {
  assert.equal(isGrabEvent({ pointerType: "mouse", button: 0 }), true); assert.equal(isGrabEvent({ pointerType: "touch", button: 0 }), true);
  for (const e of [{ pointerType: "mouse", button: 2 }, { pointerType: "mouse", button: 1 }, { pointerType: "mouse", button: 0, shiftKey: true }, { pointerType: "mouse", button: 0, ctrlKey: true }]) assert.equal(isGrabEvent(e), false);
  assert.equal(ORBIT_PROPS.mouseButtons.LEFT, 0); assert.equal(ORBIT_PROPS.mouseButtons.RIGHT, 2); assert.equal(ORBIT_PROPS.mouseButtons.MIDDLE, 2); assert.equal(ORBIT_PROPS.touches.TWO, 2); assert.equal(ORBIT_PROPS.touches.ONE, 0); assert.equal(ORBIT_PROPS.enableZoom, true); });

console.log("BondElectrons (shared model)");
const A = [0, 0, 0]; const B = [1.5, 0, 0]; const rA = 0.4; const rB = 0.4; const view = [0, 0, -1];
await test("intact (t = 0): the two electrons are two distinct dots ON the bond, touching at its centre, amber and blue, each at least 0.18 of the bond length across", () => {
  const s = bondElectronState({ A, B, mode: "homolytic", t: 0, rA, rB, view }); assert.equal(s.stage, "intact"); assert.equal(s.dots.length, 2); assert.deepEqual(s.dots.map((d) => d.color), BE_COLORS); assert.notEqual(BE_COLORS[0], BE_COLORS[1]);
  for (const d of s.dots) { assert.ok(near(d.pos[1], 0) && near(d.pos[2], 0), "on the bond axis"); assert.ok(d.pos[0] > rA && d.pos[0] < 1.5 - rB, "between the two atoms"); assert.equal(d.atom, null); }
  assert.ok(dist(s.dots[0].pos, s.dots[1].pos) > 0.9 * 2 * s.radius, "distinct positions (not stacked)"); assert.ok(s.dots[0].pos[0] < s.dots[1].pos[0], "dot 0 sits on the A side");
  for (const L of [1.0, 1.09, 1.5, 1.94, 2.2]) assert.ok(2 * dotRadius(L) >= 0.18 * L - 1e-9, `diameter >= 0.18 of a ${L} bond`); });
await test("homolytic: the dots SEPARATE at the bond centre, one travels to EACH atom (one electron each, no charges)", () => {
  const mid = bondElectronState({ A, B, mode: "homolytic", t: 0.5, rA, rB, view }); assert.equal(mid.stage, "separating"); assert.ok(mid.dots[0].pos[0] < mid.dots[1].pos[0] - 0.2, "moving apart");
  const end = bondElectronState({ A, B, mode: "homolytic", t: 1, rA, rB, view }); assert.equal(end.stage, "separated"); assert.deepEqual(end.dots.map((d) => d.atom), ["a", "b"]); assert.ok(end.dots[0].pos[0] < 0.6 && end.dots[1].pos[0] > 0.9, "one at each atom");
  assert.deepEqual(end.charges, { a: 0, b: 0 }); const x = [0, 0.5, 1].map((t) => bondElectronState({ A, B, mode: "homolytic", t, rA, rB, view }).dots[0].pos[0]); assert.ok(x[0] > x[1] && x[1] > x[2], "dot 0 travels towards A monotonically"); });
await test("heterolytic: BOTH dots travel TOGETHER to the one atom that takes the pair, which gets the negative charge (the other the positive); they never fly apart", () => {
  for (const to of ["a", "b"]) { const mid = bondElectronState({ A, B, mode: "heterolytic", to, t: 0.5, rA, rB, view }); const pair = dist(mid.dots[0].pos, mid.dots[1].pos); assert.ok(pair < 4 * mid.radius, `pair stays together (${pair})`);
    const end = bondElectronState({ A, B, mode: "heterolytic", to, t: 1, rA, rB, view }); assert.equal(end.stage, "separated"); assert.deepEqual(end.dots.map((d) => d.atom), [to, to]); const at = to === "a" ? A : B; assert.ok(end.dots.every((d) => dist(d.pos, at) < 0.55), "both dots at the receiving atom");
    assert.ok(dist(end.dots[0].pos, end.dots[1].pos) > 1.5 * end.radius, "the pair is drawn as two separate dots, side by side across the bond"); assert.deepEqual(end.charges, { a: to === "a" ? -1 : 1, b: to === "b" ? -1 : 1 });
    assert.deepEqual(bondElectronState({ A, B, mode: "heterolytic", to, t: 0.5, rA, rB, view }).charges, { a: 0, b: 0 }, "no charge until the bond has broken"); } });
await test("forming a bond is the same animation run backwards (t = 1 - progress): the states at progress 0 and 1 are the broken and intact ones", () => {
  const f0 = bondElectronState({ A, B, mode: "homolytic", t: 1 - 0, rA, rB, view }); const f1 = bondElectronState({ A, B, mode: "homolytic", t: 1 - 1, rA, rB, view }); assert.equal(f0.stage, "separated"); assert.equal(f1.stage, "intact"); });

console.log("BondElectrons in the 2D mechanism figure (same colours, same two-dots-on-the-bond picture)");
await test("Bond Fission frames carry the bond electrons (homolytic: split; heterolytic: both to one atom) and the figure draws two coloured dots ON the bond", () => {
  const fr = fissionFrames(); const hom = fr.find((f) => f.id === "homolytic"); const het = fr.find((f) => f.id === "heterolytic");
  assert.ok(Array.isArray(hom.be) && hom.be.length >= 1 && hom.be[0].mode === "homolytic", "homolytic be"); assert.ok(Array.isArray(het.be) && het.be[0].mode === "heterolytic" && het.be[0].to, "heterolytic be names the receiving atom");
  for (const f of [hom, het]) { const html = renderToStaticMarkup(h(MechanismFigure, { frame: f })); for (const c of BE_COLORS) assert.ok(html.includes(c), `${f.id}: figure uses ${c}`); assert.ok(/data-testid="be-dot/.test(html) || (html.match(/<circle/g) ?? []).length >= 2, `${f.id}: dots drawn`); } });

console.log("NEXT walks the whole Learn sequence");
let mounted = null;
async function mountSim(id) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); window.localStorage.clear(); } catch { /* none */ }
  const Sim = SIMULATION_COMPONENTS[id]; const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true })); mounted = { root, host }; await until(() => $(`[role=radio]`), 8000, `${id} mounted`); await tick(200); }
const toLearn = async () => { const r = $$("[role=radio]").find((b) => /^Learn$/.test(b.textContent.trim())); assert.ok(r, "Learn switch"); await click(r); await tick(200); };
const isExplore = () => $$("[role=radio]").find((b) => /^Explore$/.test(b.textContent.trim()))?.getAttribute("aria-checked") === "true";
const mechTest = () => test("the Mechanism drawer's 2D figures draw the same two bond electrons (amber + blue) in Electrophilic Addition and Nucleophilic Substitution", async () => {
  for (const [id, step] of [["electrophilic-addition", 1], ["nucleophilic-substitution", 1]]) { await mountSim(id); await toLearn(); for (let i = 0; i < step; i += 1) await click(T("learn-next")); await tick(300);
    const mech = $(T("mechanism")); assert.ok(mech, `${id}: Mechanism button`); await click(mech); await until(() => $(T("mech-drawer")), 3000, `${id} drawer`); const svg = $(T("mech-drawer")).innerHTML;
    for (const c of BE_COLORS) assert.ok(svg.toLowerCase().includes(c), `${id}: the drawer figure draws ${c}`); await click(T("mechanism")); } });
async function walk(id, barId, minSteps) {
  await mountSim(id); await toLearn(); const bar = () => $(T(barId)); assert.ok(bar(), `${id}: the Next bar is under the canvas in Learn`); const total = Number(bar().dataset.total); const start = Number(bar().dataset.index); assert.ok(total >= minSteps, `${id}: ${total} steps`); // start = -1: nothing shown yet (Next says Start); Isomerism Explorer opens on its first investigation (0)
  const nb = $(T("learn-next")); assert.ok(nb, "a Next button"); assert.ok(/Start|Next/.test(nb.textContent)); assert.ok($(T("learn-back")), "a Back button"); const seen = [];
  for (let i = start + 1; i < total; i += 1) { const btn = $(T("learn-next")) ?? $(T("learn-finish")); assert.ok(btn, `${id}: Next exists before step ${i + 1}`); if (!$(T("learn-next"))) throw new Error(`${id}: the end button appeared early (step ${i + 1} of ${total})`); await click(btn); await until(() => bar().dataset.index === String(i), 4000, `${id} index ${i}`); seen.push(Number(bar().dataset.index)); await until(() => bar().dataset.busy === "0" || true, 100); }
  assert.deepEqual(seen, [...Array(total).keys()].slice(start + 1), `${id}: Next visited every step once, in order`);
  await until(() => $(T("learn-finish")) || ($(T("learn-next")) && bar().dataset.busy === "0" && false), 15000, `${id} end button`); const fin = $(T("learn-finish")); assert.ok(fin, `${id}: at the end the big button is Try Explore`); assert.match(fin.textContent, /Try Explore/); assert.ok(!$(T("learn-next")), "Next is replaced");
  assert.match((bar().textContent), /Explore/, "the caption says what to do next"); await click(fin); await until(() => isExplore(), 3000, `${id} switched to Explore`); assert.ok(!bar(), "no Next bar in Explore"); return total; }
await mechTest();
await test("Electrophilic Addition: Next steps every lesson of the tab in order, then Try Explore", async () => { await walk("electrophilic-addition", "ea-nextbar", 3); });
await test("Nucleophilic Substitution: Next steps every example (SN2, steric series, SN1, Compare) in order, then Try Explore", async () => { await walk("nucleophilic-substitution", "ns-nextbar", 5); });
await test("Hydrocarbon Studio: Next steps every molecule, ends with the naming challenge, then Try Explore", async () => { const n = await walk("hydrocarbon-studio", "hc-nextbar", 20); assert.ok(n >= 20); });
await test("Isomerism Explorer: Next steps every investigation (structural, conformational, geometrical, optical) in order, then Try Explore", async () => { const n = await walk("isomerism-explorer", "iso-nextbar", 15); assert.ok(n >= 15); });
await test("Back goes one step back and is disabled on the first step (Hydrocarbon Studio)", async () => { await mountSim("hydrocarbon-studio"); await toLearn(); await click(T("learn-next")); assert.ok($(T("learn-back")).disabled); await click(T("learn-next")); assert.ok(!$(T("learn-back")).disabled); await click(T("learn-back")); assert.equal($(T("hc-nextbar")).dataset.index, "0"); });
await test("Next / Back / Replay are big targets in the stylesheet (Next >= 56 px, others >= 44 px)", async () => {
  const fs = await import("node:fs"); const css = fs.readFileSync(new URL("../src/engines/shared-learn-explore/learnExplore.css", import.meta.url), "utf8");
  assert.match(css, /\.le-nextbar \.le-nextbtn \{[^}]*min-height:\s*(5[6-9]|[6-9]\d)px/s); assert.match(css, /\.le-nextbar \.le-btn \{[^}]*min-height:\s*(4[4-9]|[5-9]\d)px/s); });

await test("Batch 11: displayed bonding electrons remain distinct; half-heads and unique marker references are real SVG", () => {
  const f=fissionFrames()[0];
  const html=renderToStaticMarkup(h("div",null,h(MechanismFigure,{frame:f,trace:.5}),h(MechanismFigure,{frame:f})));
  const container=document.createElement("div");container.innerHTML=html;
  const marks=[...container.querySelectorAll("marker")].map(m=>m.id);assert.equal(marks.length,new Set(marks).size);
  const bond=container.querySelector("[data-be-bond]"); const [a,b]=bond.querySelectorAll("circle");
  assert.ok(Math.hypot(Number(a.getAttribute("cx"))-Number(b.getAttribute("cx")),Number(a.getAttribute("cy"))-Number(b.getAttribute("cy")))>18,"the two dots do not visually overlap");
  const half=container.querySelector("marker[id^=mech-half] path");assert.equal(half.getAttribute("fill"),"none");
  assert.equal(container.querySelectorAll("[data-electrons='1']").length,2);
});
if (mounted) { mounted.root.unmount(); mounted.host.remove(); }
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
