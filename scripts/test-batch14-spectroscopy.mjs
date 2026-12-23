#!/usr/bin/env node
// Batch 14: UI and teaching-model regression tests.
// Renders the REAL SpectroscopyStudio into jsdom (no layout, no WebGL: the molecule viewers use their SVG fallback).
// Honest limits: 3D rendering, SVG geometry, clipping, overflow, animation smoothness and frame timing are NOT checked here
// (see scripts/verify-ms-spectrometry.mjs in headless Chromium); this checks navigation, state wiring, controls, texts and the science messages.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/simulation/spectroscopy-studio", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "Node", "MouseEvent", "KeyboardEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "SVGElement"]) {
  if (dom.window[k] === undefined) continue;
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); }
}
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLCanvasElement.prototype.getContext = () => null;
dom.window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
if (!dom.window.ResizeObserver) { globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; }
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
register("./jsx-loader-hooks.mjs", import.meta.url);
register("./image-viewer-loader-hooks.mjs", import.meta.url);

const consoleErrors = []; const origErr = console.error; console.error = (...a) => { consoleErrors.push(a.map(String).join(" ").slice(0, 200)); };
const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const Studio = (await import("../src/engines/spectroscopy-studio/SpectroscopyStudio.jsx")).default;
const { SimulationSessionProvider } = await import("../src/components/interactive-shell/simulationSession.js");
const h = React.createElement;

let passed = 0; let failed = 0;
async function test(name, fn) { try { await fn(); console.log(`  ok   ${name}`); passed += 1; } catch (e) { console.log(`  FAIL ${name}\n       ${(e.stack || e.message).split("\n").slice(0, 6).join("\n       ")}`); failed += 1; } }
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const T = (id) => `[data-testid="${id}"]`;
const txt = (sel) => ($(sel)?.textContent ?? "").replace(/\s+/g, " ").trim();
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(60); };
async function until(fn, ms = 5000, label = "condition") { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error(`timed out waiting for ${label}`); }
const setRange = async (sel, v) => { const el = $(sel); assert.ok(el, `missing ${sel}`); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, String(v)); el.dispatchEvent(new window.Event("input", { bubbles: true })); el.dispatchEvent(new window.Event("change", { bubbles: true })); await tick(80); };
const go = async (n) => { await click(T(`step-${n}`)); await until(() => $(T(`step-view-${n}`)), 3000, `stage ${n}`); await tick(80); };
const { representativeSpinState, populationDifferenceDisplay } = await import("../src/engines/spectroscopy-studio/nmr/physics/rfPopulation.js");
const attr = (id, a) => $(T(id))?.getAttribute(a);
const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
root.render(h(SimulationSessionProvider, { value: "batch14:test" }, h(Studio, { standalone: true })));
await until(() => $(T("spectroscopy-workspace")) && $(T("stage-stepper")), 6000, "workspace");
const tech = async (id, count) => { await click(T("tech-" + id)); await until(() => attr("stage-stepper", "data-count") === String(count)); };
const mode = async (label) => click($$(T("mode-switch") + " button").find(b => b.textContent.trim() === label));
await test("representative spin transition is distinct from the ensemble population model", () => {
  assert.equal(representativeSpinState(40, 8), "alpha");
  assert.equal(representativeSpinState(15, 8), "alpha");
  assert.equal(representativeSpinState(0, 0.5), "alpha");
  assert.equal(representativeSpinState(0, 1.5), "beta");
  assert.ok(populationDifferenceDisplay(0, 8) > 0);
});
await tech("nmr", 6);
await test("compact navigation opens the chosen step", async () => {
  const el = $(T("compact-step-select"));
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(el, "3");
  el.dispatchEvent(new window.Event("change", { bubbles: true }));
  await until(() => $(T("rf-view")));
  assert.equal(el.value, "3");
});
await test("RF tuning demonstrates absorption and a representative alpha-to-beta transition", async () => {
  await mode("Student"); assert.ok(!$(T("rf-tune-resonance")));
  await setRange(T("rf-slider"), 40); assert.equal(attr("rf-wave", "data-spin-state"), "alpha");
  await mode("Teacher"); await click(T("rf-tune-resonance"));
  await until(() => attr("rf-wave", "data-spin-state") === "beta");
  assert.equal(attr("rf-view", "data-response"), "1.000");
  assert.match(txt(T("rf-single-state")), /higher energy/);
  assert.ok(Number(attr("irradiation", "data-d")) > 0);
  await setRange(T("rf-slider"), 40); assert.equal(attr("rf-wave", "data-spin-state"), "alpha");
});
await test("NMR whole-instrument view keeps the selected operation and changes camera only", async () => {
  await go(4); const op = attr("instrument-view", "data-op");
  await click(T("nmr-whole-instrument")); assert.equal(attr("instrument-view","data-camera"), "whole"); assert.equal(attr("instrument-view","data-op"), op);
  await click(T("next-stage")); assert.notEqual(attr("instrument-view","data-op"), op); assert.equal(attr("instrument-view","data-camera"),"whole");
  await click(T("nmr-whole-instrument")); assert.equal(attr("instrument-view","data-camera"),"stage");
  await go(6); assert.ok($(T("step-strip") + " " + T("molecule-picker")));
});
await test("IR response distinguishes frequency match from a change in dipole moment", async () => {
  await tech("ir", 9); await go(3); await mode("Student"); assert.ok(!$(T("ir-tune-mode")));
  await mode("Teacher"); await click(T("s3-mol-co2")); await click(T("s3-mode-sym")); await click(T("ir-tune-mode"));
  assert.equal(attr("absorb-view","data-state"),"match-inactive"); assert.equal(attr("absorb-view","data-absorption"),"0.000");
  assert.match(txt(T("ir-response-readout")), /Frequency match\s*100%.*Dipole change\s*No.*Relative response\s*0%/);
  await click(T("s3-mode-asym")); await click(T("ir-tune-mode"));
  assert.equal(attr("absorb-view","data-state"),"absorbed"); assert.equal(attr("absorb-view","data-absorption"),"1.000");
});
await test("MS instrument journey persists, with no unused spectrum chart at stages 1 and 2", async () => {
  await tech("ms", 6); await go(1); const journey = $(T("journey-workspace")); assert.ok(journey);
  assert.ok(!$(T("spectrum-panel"))); await click(T("ms-whole-instrument")); assert.equal(attr("journey-svg","data-camera"),"whole");
  await go(2); assert.equal($(T("journey-workspace")),journey); assert.equal(attr("journey-svg","data-camera"),"whole"); assert.ok(!$(T("spectrum-panel")));
  await click(T("ms-whole-instrument")); assert.equal(attr("journey-svg","data-camera"),"stage");
  await go(3); assert.equal($(T("journey-workspace")),journey); assert.ok($(T("spectrum-panel")));
});
await test("MS fragmentation close-up uses the same selected pathway and replays without remounting the instrument", async () => {
  const journey = $(T("journey-workspace")); await click($(T("path") + " [role=radio]"));
  const mz = attr("pathway-detail","data-mz"); assert.ok(mz);
  await click(T("fragment-detail")); assert.equal(attr("closeup-pathway","data-mz"),mz);
  assert.match(txt(T("closeup-pathway")), /Charged fragment/); assert.match(txt(T("closeup-pathway")), /Neutral product/);
  await click(T("closeup-pathway-slow")); assert.equal(attr("closeup-pathway","data-slow"),"1");
  assert.equal($(T("journey-workspace")),journey);
  await click(T("fragment-instrument")); assert.equal($(T("journey-workspace")),journey); assert.equal(attr("pathway-detail","data-mz"),mz);
});
await test("structure spectrum expansion retains notebook text, selection and view instance", async () => {
  await tech("structure", 5); await go(2);
  const note = $(T("notebook-mass")), plot = $(T("ms-plot")); assert.ok(note && plot);
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(note,"Molecular ion noted");
  note.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(80);
  await click(T("expand-spectrum")); assert.equal(attr("step-body","data-spectrum-focus"),"true");
  assert.equal($(T("notebook-mass")),note); assert.equal(note.value,"Molecular ion noted"); assert.equal($(T("ms-plot")),plot);
  await click(T("expand-spectrum")); assert.equal(attr("step-body","data-spectrum-focus"),"false");
  await click(T("expand-spectrum")); await click(T("notebook-toggle")); assert.equal(attr("step-body","data-spectrum-focus"),"false");
  await go(3); assert.equal(attr("step-body","data-spectrum-focus"),"false"); assert.equal($(T("notebook-mass")).value,"Molecular ion noted");
});
root.unmount(); dom.window.close(); console.error = origErr;
if (consoleErrors.length) console.log("React console messages:", consoleErrors.slice(0,3));
console.log(`Batch 14: ${passed} passed, ${failed} failed`); process.exitCode = failed ? 1 : 0;
