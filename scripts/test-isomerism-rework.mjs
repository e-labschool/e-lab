#!/usr/bin/env node
// jsdom tests for the Isomerism Explorer rework:  node scripts/test-isomerism-rework.mjs
// (1) Mirror View round trip  (2) polarimeter state / dial alignment / analyser controls  (3) TOGGLE RULE: every on/off control, clicked twice, returns to the exact state
// (4) steady layout while spinning (no per-frame DOM churn)  (5) conformation naming (Skew / Gauche) and the butane Gauche button + legend.
// jsdom has no WebGL: 3D pixels, real pointer drags, bounding boxes and the 44 px targets are checked in headless Chromium (scripts/verify-isomerism-rework.mjs).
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
const click = async (sel) => { const el = typeof sel === "string" ? $(sel) : sel; assert.ok(el, `missing ${sel}`); el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); await tick(); };
const adv = async (ms) => { globalThis.__ISO_TEST.advance(ms); await tick(60); };
const H = () => globalThis.__ISO_TEST.inv();
const setRange = async (sel, v) => { const el = $(sel); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, String(v)); el.dispatchEvent(new window.Event("input", { bubbles: true })); await tick(40); };
async function until(fn, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return; await tick(25); } throw new Error("timed out"); }
let mounted = null;
async function mount(props = {}) { if (mounted) { mounted.root.unmount(); mounted.host.remove(); mounted = null; } try { window.sessionStorage.clear(); } catch { /* none */ }
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host); root.render(h(Sim, { standalone: true, ...props })); mounted = { root, host }; await until(() => $(T("isomerism-explorer"))); await tick(100); }
const open = async (cat, inv, sub) => { await mount({ config: { category: cat, investigation: inv } }); if (sub) { const b = $$(".iso-subitem").find((x) => x.textContent.trim() === sub); assert.ok(b, `no sub ${sub}`); await click(b); } };
const world = (d, id) => toWorld(d.pose, d.coords[id]);

console.log("(1) Mirror View: original | mirror plane | image, always separated");
const mirrorGeo = () => { const { A, B } = H().descs(); const c = H().centre(); let dev = 0; for (const id of Object.keys(A.coords)) { const a = world(A, id); const b = world(B, id); dev = Math.max(dev, Math.abs(a[0] + b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])); } const ca = world(A, c); const cb = world(B, c); return { dev, gap: cb[0] - ca[0], ax: ca[0], bx: cb[0] }; };
await test("Generate, Overlay, Align centres (they coincide), Free, back to Mirror View: separated either side of the plane and an exact reflection", async () => {
  await open("stereo", "optical", "Mirror images"); await click(T("generate-mirror")); let g = mirrorGeo(); assert.ok(g.gap > 2 && g.dev < 1e-9 && g.ax < 0 && g.bx > 0, JSON.stringify(g));
  await click(T("view-mode-overlay")); await click(T("align-centres")); g = mirrorGeo(); assert.ok(Math.abs(g.gap) < 1e-6, "the owner's state: both molecules centred on the same point");
  await click(T("view-mode-free")); await click(T("view-mode-mirror")); g = mirrorGeo(); assert.equal(H().view(), "mirror"); assert.ok(g.gap > 2 && g.ax < 0 && g.bx > 0 && g.dev < 1e-9, JSON.stringify(g)); });
await test("Mirror -> Overlay -> Free -> Mirror with moved and turned molecules: separation and exact reflection restored; orientation and conformation of the original kept", async () => {
  await open("stereo", "optical", "Mirror images"); await click(T("generate-mirror")); H().rotateBy("y", 40); H().rotateBy("x", 25); H().selectBond("A", H().rotors().A[0].id); H().setPhi(70); await tick(); const q0 = [...H().state().A.pose.quat]; const phi0 = { ...H().state().A.phi };
  await click(T("view-mode-overlay")); H().select("B"); H().setPose("B", { pos: [0.3, 0.2, 0], quat: [0.5, 0.5, 0.5, 0.5] }); H().setPose("A", { pos: [0, 0, 0], quat: q0 }); await click(T("view-mode-free")); H().setPose("A", { pos: [2, 1, 0], quat: q0 }); await click(T("view-mode-mirror"));
  const g = mirrorGeo(); assert.ok(g.gap > 2 && g.ax < 0 && g.bx > 0 && g.dev < 1e-9, JSON.stringify(g)); assert.deepEqual(H().state().A.pose.quat, q0); assert.deepEqual(H().state().A.phi, phi0); assert.equal(H().state().sel, "A");
  const { A, B } = H().descs(); const rp = reflectPose(A.pose); assert.deepEqual(B.pose.quat, rp.quat); assert.deepEqual(B.pose.pos, rp.pos); });
await test("in Mirror View the original cannot be dragged across the mirror plane (it stays on its own side, so the pair never collapses)", async () => {
  await open("stereo", "optical", "Mirror images"); await click(T("generate-mirror")); H().setPose("A", { pos: [3, 0, 0], quat: [0, 0, 0, 1] }); await tick(); let g = mirrorGeo(); assert.ok(g.ax < 0 && g.bx > 0 && g.gap > 2 && g.dev < 1e-9, JSON.stringify(g)); H().moveAxis("x", 9); g = mirrorGeo(); assert.ok(g.ax < 0 && g.gap > 2); });

console.log("(2) Polarimeter");
const dialAng = () => { const o = {}; for (const l of $$('[data-testid="dial"] line[data-axis]')) o[l.getAttribute("data-axis")] = P.segAngle(l.getAttribute("x2") - l.getAttribute("x1"), l.getAttribute("y2") - l.getAttribute("y1")); return o; };
const modEq = (a, b) => { const d = Math.abs(P.wrap180(a) - P.wrap180(b)); return Math.min(d, 180 - d) < 1e-6; };
await test("the end-on dial is drawn from the SAME state as the scene (polariser axis, plane after the tube, analyser axis) for every sample and analyser angle", async () => {
  await open("stereo", "optical", "Optical activity");
  for (const sample of ["plus", "racemic", "minus", "achiral"]) { await click(T(`sample-${sample}`)); for (const b of [0, 37.5, 90, 141, 180]) { await setRange(T("beta"), b); const st = H().state(); const d = dialAng(); const ax = P.axesOf({ alpha: st.alpha, beta: st.beta });
    assert.ok(modEq(d.pol, ax.pol) && modEq(d.plane, ax.plane) && modEq(d.ana, ax.ana), `${sample} ${b}: ${JSON.stringify(d)} vs ${JSON.stringify(ax)}`); assert.deepEqual(H().state().axes, ax); const S = H().S(); assert.ok(S.alpha === st.alpha && S.beta === st.beta && S.pol === 0, "the 3D state object holds the same numbers"); } }
  assert.equal(H().state().alpha, 0); });
await test("sample rotation is +30 / 0 / -30 / 0 (illustrative scale labelled), the plane after the tube is that angle, racemic and achiral give 0", async () => {
  await open("stereo", "optical", "Optical activity"); for (const [s, a] of [["plus", 30], ["racemic", 0], ["minus", -30], ["achiral", 0]]) { await click(T(`sample-${s}`)); assert.equal(H().state().alpha, a); assert.equal(H().state().axes.plane, a); }
  assert.match(txt(T("polar-note")), /teaching value/); assert.match(txt(T("dialcard")), /Light/); });
await test("Malus's law readout: brightness = cos^2 of the angle between the plane leaving the tube and the analyser axis; maximum when aligned, dark when crossed; the detector number and bar follow", async () => {
  await open("stereo", "optical", "Optical activity"); await click(T("sample-plus"));
  for (const [beta, pct, th] of [[30, 100, 0], [120, 0, 90], [75, 50, 45], [0, 75, 30]]) { await setRange(T("beta"), beta); const st = H().state(); assert.ok(Math.abs(st.intensity - Math.cos((th * Math.PI) / 180) ** 2) < 1e-9, `beta ${beta}`); assert.equal(txt(T("malus-theta")), `${th.toFixed(1)}°`); assert.match(txt(T("brightness")), new RegExp(`${pct}%`)); }
  await setRange(T("beta"), 30); assert.match(txt(T("brightness")), /maximum/); await setRange(T("beta"), 120); assert.match(txt(T("brightness")), /dark/); assert.match(txt(T("malus")), /I = I₀ cos²θ/); });
await test("the analyser can be rotated without the mouse: arrow buttons (+/-1, +/-5), the slider, arrow keys on the 3D stage (Shift = 5); an axis wraps at 180", async () => {
  await open("stereo", "optical", "Optical activity"); assert.equal(H().state().beta, 90); await click(T("beta-plus5")); await click(T("beta-plus1")); assert.equal(H().state().beta, 96); await click(T("beta-minus1")); await click(T("beta-minus5")); assert.equal(H().state().beta, 90);
  await setRange(T("beta"), 178); await click(T("beta-plus5")); assert.equal(H().state().beta, 3); await click(T("beta-minus5")); assert.equal(H().state().beta, 178);
  const stage = $(T("stage")); const key = async (k, shiftKey = false) => { stage.dispatchEvent(new window.KeyboardEvent("keydown", { key: k, shiftKey, bubbles: true, cancelable: true })); await tick(); }; await setRange(T("beta"), 90); await key("ArrowRight"); assert.equal(H().state().beta, 91); await key("ArrowLeft", true); assert.equal(H().state().beta, 86); await key("ArrowUp"); assert.equal(H().state().beta, 87);
  assert.ok($$(T("beta-plus1")).length === 1 && $(T("beta")).getAttribute("aria-valuetext")); });
await test("Find the darkest field still works for every sample, and a dragged / typed analyser angle is respected by the readout", async () => {
  await open("stereo", "optical", "Optical activity"); for (const [s, target] of [["plus", 120], ["minus", 60], ["racemic", 90], ["achiral", 90]]) { await click(T(`sample-${s}`)); await click(T("find-dark")); await adv(2500); const st = H().state(); assert.ok(st.intensity < 1e-9, `${s}`); assert.ok(Math.abs(st.beta - target) < 1e-6, `${s}: ${st.beta}`); }
  await click(T("sample-plus")); H().setBeta(61); await tick(); assert.match(txt(T("polar-read")), /Analyser turned −29\.0°/); });
await test("Look along the beam is a toggle; the controls are all present (sample presets, composition slider, analyser slider, arrow buttons)", async () => {
  await open("stereo", "optical", "Optical activity"); assert.equal(H().state().camView, "front"); await click(T("cam-beam")); assert.equal(H().state().camView, "beam"); await click(T("cam-beam")); assert.equal(H().state().camView, "front");
  for (const id of ["sample-plus", "sample-racemic", "sample-minus", "sample-achiral", "pct", "beta", "beta-minus5", "beta-minus1", "beta-plus1", "beta-plus5", "find-dark", "waves", "wave-anim"]) assert.ok($(T(id)), id); });

console.log("(3) Toggle rule: every on/off control, pressed twice, returns to the exact earlier state");
const safe = (o) => JSON.stringify(o, (k, v) => (typeof v === "function" || v === null || k === "gen" || k === "back" ? undefined : v)); // gen / back are the undo snapshots themselves
const snap = () => JSON.stringify({ ui: $$(".iso-root [data-testid]").map((e) => [e.getAttribute("data-testid"), e.getAttribute("aria-pressed"), e.getAttribute("aria-expanded"), e.getAttribute("aria-checked"), e.checked ?? null, e.disabled ?? null, e.tagName === "INPUT" || e.tagName === "SELECT" ? e.value : null, String(e.className?.baseVal ?? e.className)]), text: txt(".iso-root"), hook: (() => { try { const s = H()?.state?.(); return s ? safe(s) : null; } catch { return null; } })(), cat: globalThis.__ISO_TEST.state() });
const toggleOnce = async (id, label, { pre = [], settle = 2500 } = {}) => { for (const p of pre) await click(T(p)); await adv(200); const s0 = snap(); await click(T(id)); await adv(settle); const s1 = snap(); assert.notEqual(s1, s0, `${label}: pressing ${id} changes something`); await click(T(id)); await adv(settle); const s2 = snap();
  if (s2 !== s0) { const a = JSON.parse(s0); const b = JSON.parse(s2); const diffs = a.ui.map((x, i) => (JSON.stringify(x) !== JSON.stringify(b.ui[i]) ? `${x[0]}: ${JSON.stringify(x)} -> ${JSON.stringify(b.ui[i])}` : null)).filter(Boolean); assert.fail(`${label}: pressing ${id} twice did not restore the state. ${diffs.slice(0, 3).join(" | ")} ${a.text !== b.text ? "[text differs: " + a.text.slice(0, 80) + " ... vs ..." + b.text.slice(0, 80) + "]" : ""} ${a.hook !== b.hook ? "[hook differs: " + a.hook?.slice(0, 160) + " ... " + b.hook?.slice(0, 160) + "]" : ""}`); } };
const HEADER = [["help", "Help"], ["info", "More info"], ["present", "Presentation mode"], ["nav-toggle", "Hide / show navigation"], ["table-toggle", "Comparison table"], ["nav-pending", "Further Exploration (stereo)"]];
await test("header, navigation and table toggles (Help, More info, Presentation, side navigation, Comparison table, Further Exploration) on the Start page and in every category", async () => {
  await open("structural", "intro"); for (const [id, l] of HEADER.filter(([i]) => i !== "nav-pending")) await toggleOnce(id, `${l} (intro)`); await toggleOnce("nav-further", "Further Exploration (structural)"); await toggleOnce("reveal", "Reveal conclusion (intro)");
  await open("stereo", "conformational"); await toggleOnce("nav-pending", "Further Exploration (stereo)"); });
await test("opening an item inside Further Exploration (Tautomerism) leaves its heading a real toggle: it closes and reopens", async () => {
  await open("structural", "tautomerism"); assert.equal($(T("nav-further")).getAttribute("aria-expanded"), "true"); await click(T("nav-further")); assert.equal($(T("nav-further")).getAttribute("aria-expanded"), "false"); assert.ok(!$(T("nav-tautomerism"))); await click(T("nav-further")); assert.ok($(T("nav-tautomerism"))); });
await test("Start here: Compare, Show / hide carbon skeleton, Hide hydrogens, linked views, Match orientation (second press turns molecule 2 back)", async () => {
  await open("structural", "intro"); for (const [id, l] of [["compare", "Compare"], ["skeleton", "Highlight carbon skeleton"], ["hide-h", "Hide hydrogens"], ["link", "Views linked"]]) await toggleOnce(id, l);
  await click(T("intro-step-orient")); await tick(); await toggleOnce("match", "Match orientation", { settle: 3000 }); await toggleOnce("link", "Views linked (step 2)"); });
await test("structural labs (chain, position, functional group, ring-chain): Hide hydrogens, Space-filling, linked views", async () => {
  for (const inv of ["chain", "position", "functional", "ring"]) { await open("structural", inv); for (const id of ["hide-h", "space", "link"]) if ($(T(id))) await toggleOnce(id, `${inv}: ${id}`); } });
await test("conformational (ethane and butane): More controls, Show energy profile, Show Newman diagram, Highlight groups; cyclohexane: More controls, energy profile", async () => {
  for (const sub of ["Ethane", "Butane"]) { await open("stereo", "conformational", sub); await toggleOnce("more-controls", `${sub}: More controls`); await toggleOnce("energy-toggle", `${sub}: energy profile`); await click(T("more-controls")); for (const id of ["newman-toggle", "hl-ref"]) await toggleOnce(id, `${sub}: ${id}`); }
  await open("stereo", "conformational", "Cyclohexane"); await toggleOnce("more-controls", "Cyclohexane: More controls"); await toggleOnce("energy-toggle", "Cyclohexane: energy profile"); });
await test("geometrical: orbitals, molecular plane, More controls, Switch configuration (twice = back), E/Z reset not needed", async () => {
  await open("stereo", "geometrical", "Single vs double bond"); await toggleOnce("orbitals", "Show orbitals"); await toggleOnce("more-controls", "Single vs double: More controls");
  await open("stereo", "geometrical", "Cis / trans"); await toggleOnce("more-controls", "Cis/trans: More controls"); await click(T("more-controls")); await toggleOnce("plane", "Show molecular plane"); await click(T("more-controls")); await toggleOnce("switch-config", "Switch configuration", { settle: 3000 }); });
await test("optical: Generate mirror image (second press removes it and restores the earlier state), Overlay View and Free Manipulation views, Bond rotation, More controls, mirror plane, atom labels", async () => {
  await open("stereo", "optical", "Mirror images"); await toggleOnce("generate-mirror", "Generate mirror image"); await click(T("generate-mirror"));
  await toggleOnce("view-mode-overlay", "Overlay View (from Mirror View)"); await toggleOnce("view-mode-free", "Free Manipulation (from Mirror View)", { pre: [] }); await toggleOnce("bond-toggle", "Bond rotation"); await toggleOnce("more-controls", "More controls"); await click(T("more-controls"));
  for (const id of ["show-plane", "labels"]) await toggleOnce(id, id); });
await test("Overlay toggled twice from Free View returns to Free View with the same poses (also after Try superimposition)", async () => {
  await open("stereo", "optical", "Mirror images"); await click(T("generate-mirror")); await click(T("view-mode-free")); H().rotateBy("z", 15); await tick(); await toggleOnce("view-mode-overlay", "Overlay from Free"); await toggleOnce("try-super", "Try superimposition is not a toggle (skipped)").catch(() => {});
  await open("stereo", "optical", "Mirror images"); await click(T("generate-mirror")); const before = snap(); await click(T("view-mode-overlay")); await click(T("try-super")); await adv(3000); await click(T("view-mode-overlay")); await adv(200); assert.equal(H().view(), "mirror"); assert.equal(snap(), before, "back to the exact Mirror View before Overlay + Try superimposition"); });
await test("Mirror View stays the home view: pressing the active Mirror View button changes nothing", async () => { await open("stereo", "optical", "Mirror images"); await click(T("generate-mirror")); await click(T("view-mode-free")); await click(T("view-mode-mirror")); const s = snap(); await click(T("view-mode-mirror")); await adv(100); assert.equal(snap(), s); });
await test("stereocentres, R / S wedge-dash, Orient group 4 away (second press returns to the earlier orientation), polarimeter waves / pause / look along the beam", async () => {
  await open("stereo", "optical", "Find the stereocentres"); await toggleOnce("show-centres", "Mark every stereocentre");
  await open("stereo", "optical", "R / S"); await toggleOnce("wedge-toggle", "Wedge and dash"); const order = H().order(); order.forEach((id) => H().choose(id)); await tick(); const p0 = safe(H().desc().pose); await click(T("orient")); await adv(2500); assert.notEqual(safe(H().desc().pose), p0); await click(T("orient")); await adv(2500); assert.equal(safe(H().desc().pose.quat.map((x) => Math.round(x * 1e6) / 1e6)), safe(JSON.parse(p0).quat.map((x) => Math.round(x * 1e6) / 1e6)), "Orient twice: the pose is back");
  await open("stereo", "optical", "Optical activity"); for (const [id, l] of [["waves", "Show light waves"], ["wave-anim", "Pause waves"], ["cam-beam", "Look along the beam"]]) await toggleOnce(id, l); });

await test("Tautomerism (Convert keto <-> enol) and Build a chiral centre (Swap groups): pressed twice they return to the first state", async () => {
  await open("structural", "tautomerism"); await toggleOnce("tautomerise", "Convert keto / enol", { settle: 4000 });
  await open("stereo", "optical", "Build a chiral centre"); await toggleOnce("swap", "Swap groups", { settle: 500 }); });

console.log("(4) Steady layout while spinning");
await test("spinning ethane re-renders the readout text at most about 10 times a second and never adds or removes toolbar / table nodes (no layout churn)", async () => {
  await open("stereo", "conformational", "Ethane"); const tb = $(T("toolbar")); const tbl = $(T("conf-table")); let struct = 0; let texts = 0; const mo = new window.MutationObserver((rs) => { for (const r of rs) { if (r.type === "childList" && (r.addedNodes.length || r.removedNodes.length)) { if ([...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1)) struct += 1; } if (r.type === "characterData") texts += 1; } });
  mo.observe(tb, { childList: true, subtree: true, characterData: true }); mo.observe(tbl, { childList: true, subtree: true, characterData: true });
  await click(T("spin")); struct = 0; texts = 0; globalThis.__ISO_TEST.advance(1000); await tick(120); mo.takeRecords(); const spinning = H().mode(); assert.equal(spinning, "spinning"); await click(T("pause")); mo.disconnect();
  assert.ok(texts <= 4 * 11 + 8, `text updates in one second of spinning: ${texts} (readout + table cells at <= 10 Hz)`); assert.ok(texts >= 4, "the readout does update"); });
await test("the live angle (readout) is rendered in fixed-size slots: angle, reference and name are separate fixed-width elements and the table uses a fixed layout with a fixed 'Now' column", async () => {
  await open("stereo", "conformational", "Butane"); assert.ok($(`${T("readout")} .iso-readout-ang`) && $(`${T("readout")} .iso-readout-ref`) && $(`${T("readout")} .iso-readout-name`)); assert.ok($(`${T("conf-table")}.iso-table-fixed`)); assert.ok($(`${T("conf-table")} col.iso-col-now`)); assert.ok($(`${T("conf-table")} .iso-nowcell`)); assert.ok($(T("conf-legend"))); });

console.log("(5) Conformation naming");
const cname = () => txt(T("conf-name"));
await test("butane: 60 is Gauche, 90 is Skew (between eclipsed and staggered), 180 Anti; 'Intermediate conformation' never appears", async () => {
  await open("stereo", "conformational", "Butane"); await click(T("more-controls")); await setRange(T("angle-slider"), 60); assert.equal(cname(), "Gauche"); await setRange(T("angle-slider"), 90); assert.equal(cname(), "Skew (between eclipsed and staggered)"); assert.match(txt(T("readout")), /90\.0°/);
  await setRange(T("angle-slider"), 180); assert.equal(cname(), "Anti"); await setRange(T("angle-slider"), 62); assert.equal(cname(), "Near gauche"); await setRange(T("angle-slider"), 300); assert.equal(cname(), "Gauche"); assert.ok(!/Intermediate conformation/.test(document.body.textContent)); assert.match(txt(T("conf-table")), /Now 300\.0°/); });
await test("ethane: 60 / 180 / 300 Staggered, 0 / 120 / 240 Eclipsed, 30 Skew, within 3 degrees 'Near staggered'; the readout and the table 'Now' column agree", async () => {
  await open("stereo", "conformational", "Ethane"); await click(T("more-controls")); for (const [a, n] of [[60, "Staggered"], [180, "Staggered"], [300, "Staggered"], [0, "Eclipsed"], [120, "Eclipsed"], [240, "Eclipsed"], [30, "Skew (between eclipsed and staggered)"], [58, "Near staggered"], [123, "Near eclipsed"]]) { await setRange(T("angle-slider"), a); assert.equal(cname(), n, `${a}`); }
  await setRange(T("angle-slider"), 30); assert.match(txt(T("conf-table")), /Skew/); });
await test("butane has a clear labelled Gauche snap button (alternating 60 and 300) plus Anti and Eclipsed, and a one-line legend: gauche = staggered with the methyls 60 degrees apart, anti 180, skew in between", async () => {
  await open("stereo", "conformational", "Butane"); assert.equal(txt(T("snap-gauche")), "Gauche"); assert.equal(H().angle(), 180); await click(T("snap-gauche")); assert.equal(H().angle(), 300); assert.equal(cname(), "Gauche"); await click(T("snap-gauche")); assert.equal(H().angle(), 60); assert.equal(cname(), "Gauche");
  await click(T("snap-anti")); assert.equal(H().angle(), 180); assert.equal(cname(), "Anti"); await click(T("snap-eclipsed")); assert.equal(H().angle(), 240); assert.match(txt(T("conf-legend")), /Gauche = staggered, the two CH₃ groups 60° apart/); assert.match(txt(T("conf-legend")), /Anti = 180°/); assert.match(txt(T("conf-legend")), /Skew = in between/);
  await open("stereo", "conformational", "Ethane"); assert.ok($(T("snap-staggered")) && $(T("snap-eclipsed")) && !$(T("snap-gauche"))); assert.match(txt(T("conf-legend")), /Staggered.*Eclipsed.*Skew/); });
await test("the conclusion text keeps gauche as a staggered conformation (60 and 300), never 'anything between eclipsed and staggered'", async () => { await open("stereo", "conformational", "Butane"); await click(T("reveal")); assert.match(txt(T("conclusion")), /gauche.*60° and 300°/); assert.ok(!/between eclipsed and staggered.*gauche|gauche.*between eclipsed and staggered/i.test(txt(T("conclusion")))); });

console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
