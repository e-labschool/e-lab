#!/usr/bin/env node
// jsdom tests for the compact block list of the admin Lesson Editor (src/components/admin/CompactRow.jsx, editor/LessonDetails.jsx):
//   every block is ONE slim row of the same height class, eye = inline preview toggle (+ Expand all / Collapse all that restores the previous state),
//   the lesson details collapse into a strip with an "Edit details" toggle, drag & drop reorder (mouse HTML5 + touch pointer events) with a drop indicator,
//   up / down buttons, "insert here" between rows, and the shared CompactRow in the other admin lists.
// Runs against the in-memory fake Supabase. Honest limits: jsdom has no layout or CSS, so real row height / visible-row counts are measured in Chromium
// by scripts/verify-typography-compact.mjs; the "uniform height" check here is on the height utility class every row carries.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://localhost/admin/learn-content/p1", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "HTMLTextAreaElement", "HTMLAnchorElement", "Node", "Element", "MouseEvent", "KeyboardEvent", "PointerEvent", "Event", "MutationObserver", "getComputedStyle", "SVGElement", "XMLSerializer", "requestAnimationFrame", "cancelAnimationFrame"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); }
}
for (const k of ["sessionStorage", "localStorage", "navigator"]) Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true });
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
dom.window.Element.prototype.scrollIntoView = function () {};
dom.window.scrollBy = () => {};
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
const errors = [];
console.error = (...a) => { errors.push(a.join(" ")); };
const origWarn = console.warn; console.warn = (...a) => { if (!/Three\.js/.test(a.join(" "))) origWarn(...a); };

register("./jsx-loader-hooks.mjs", import.meta.url);
register("./image-viewer-loader-hooks.mjs", import.meta.url);
register("./resource-folders-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { MemoryRouter, Routes, Route } = await import("react-router-dom");
const { createLearnFake } = await import("./learn-fake-supabase.mjs");
const { default: LessonEditor } = await import("../src/pages/admin/learn/LessonEditor.jsx");
const { rowSummary, inlineText } = await import("../src/pages/admin/learn/editor/editorUtils.js");
const { finalIndex } = await import("../src/components/admin/CompactRow.jsx");
const { default: AdminQuestionBank } = await import("../src/pages/admin/questions/AdminQuestionBank.jsx");

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const norm = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const click = async (el) => { assert.ok(el, "click target missing"); el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); await wait(15); };
const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await wait(15); } return false; };
const setVal = (el, v) => { const proto = el.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement : dom.window.HTMLInputElement; Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, v); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); };

const page = { id: "p1", parent_topic: "S1.1", lesson_code: "S1.1.1", syllabus_codes: ["S1.1.1"], title: "Test lesson", level: "SL/HL", status: "draft", display_order: 1, display_order_sl: 1, display_order_hl: 1 };
const mkb = (id, position, block_type, content) => ({ id, page_id: "p1", position, block_type, visible: true, content: { audience: "both", ...content } });
const LONG = `${"A very long paragraph about equilibrium and rates. ".repeat(30)}TAIL-MARKER`;
const blocks = () => [
  mkb("b1", 0, "rich_text", { title: "Intro", html: "<p>Sulfuric acid, H<sub>2</sub>SO<sub>4</sub>, gives SO<sub>4</sub><sup>2&minus;</sup> ions.</p>" }),
  mkb("b2", 1, "image", { url: "https://x/files/titration-curve.png", alt: "", caption: "Cap", alignment: "center", width: "large", wrap: "none" }),
  mkb("b3", 2, "rich_text", { html: `<p>${LONG}</p>` }),
  mkb("b4", 3, "key_idea", { text: "One mole contains 6.02 x 10^23 particles" }),
  mkb("b5", 4, "simulation", { simulationId: "ideal-gas-simulation" }),
  mkb("b6", 5, "definition", { term: "Molar mass", definition: "Mass of one mole" }),
  mkb("b7", 6, "common_mistake", { text: "Confusing n and c" }),
  mkb("b8", 7, "page_break", { label: "Part 2" }),
  mkb("b9", 8, "equation", { markup: "2H_2 + O_2 -> 2H_2O" }),
  mkb("b10", 9, "worked_example", { question: "Calculate the mass", solution: "m = nM" }),
  mkb("b11", 10, "rich_text", { title: "Summary", html: "<p>Done.</p>" }),
  mkb("b12", 11, "video", { url: "https://x/v.mp4", caption: "Technique" }),
];
let root, fake, n = 0;
async function mount(data = {}) {
  fake = createLearnFake({ pages: [page], blocks: blocks(), ...data });
  globalThis.__rfSupabase = fake; globalThis.__rfAuth = { isConfigured: true, user: { id: "admin-1" }, profile: { role: "admin", level: "HL" } };
  errors.length = 0; sessionStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById("root"));
  root.render(React.createElement(MemoryRouter, { initialEntries: ["/admin/learn-content/p1"] }, React.createElement(Routes, null, React.createElement(Route, { path: "/admin/learn-content/:pageId", element: React.createElement(LessonEditor) }))));
  await until(() => $("[data-plain-block]"), 4000);
  await wait(40);
}
const unmount = async () => { root?.unmount(); root = null; await wait(20); };
async function t(name, fn) { try { await fn(); n += 1; console.log(`  ok   ${name}`); } catch (e) { console.log(`  FAIL ${name}\n       ${e.stack?.split("\n").slice(0, 10).join("\n       ")}`); process.exitCode = 1; } finally { await unmount(); } }
const ids = () => $$("[data-plain-block]").map((e) => e.dataset.plainBlock);
const row = (id) => $(`[data-plain-block="${id}"]`);
const rbtn = (id, label) => $$("button", row(id)).find((b) => b.getAttribute("aria-label") === label);
const dbOrder = () => fake.db.learn_blocks.filter((b) => b.page_id === "p1").sort((a, b) => a.position - b.position).map((b) => b.id);

console.log("compact rows (jsdom)");

await t("helpers: finalIndex, inline summaries (sub/sup stay attached, entities decoded, file name / alt / simulation title)", async () => {
  assert.equal(finalIndex(0, 2, "before"), 1); assert.equal(finalIndex(0, 2, "after"), 2); assert.equal(finalIndex(3, 1, "before"), 1); assert.equal(finalIndex(3, 1, "after"), 2); assert.equal(finalIndex(2, 2, "after"), 2);
  assert.equal(inlineText("<p>H<sub>2</sub>SO<sub>4</sub> and SO<sub>4</sub><sup>2&minus;</sup> 6.02 &times; 10<sup>23</sup></p>"), "H2SO4 and SO42− 6.02 × 1023");
  assert.equal(rowSummary(blocks()[1]).title, "titration-curve.png"); assert.equal(rowSummary({ ...blocks()[1], content: { ...blocks()[1].content, alt: "Curve" } }).title, "Curve");
  assert.equal(rowSummary(blocks()[1]).thumb, "https://x/files/titration-curve.png");
  assert.equal(rowSummary(blocks()[4], { simulationTitle: "Ideal Gas" }).title, "Ideal Gas");
  assert.ok(rowSummary(blocks()[2]).summary.length <= 141 && !rowSummary(blocks()[2]).summary.includes("TAIL-MARKER"), "long text is cut to one line");
});

await t("every block is ONE slim row with the same height class, whatever its content (12 mixed blocks incl. a 1500-character paragraph)", async () => {
  await mount();
  assert.equal(ids().length, 12);
  const mains = $$("[data-compact-row-main]");
  assert.equal(mains.length, 12);
  for (const m of mains) { assert.ok(m.classList.contains("h-10"), "uniform height class h-10"); assert.ok(!m.classList.contains("flex-wrap"), "never wraps to a second line"); }
  for (const id of ids()) {
    const r = row(id);
    assert.ok($('[data-drag-handle]', r), `${id}: drag handle`); assert.ok($('[data-testid="row-chip"]', r), `${id}: type chip`);
    assert.ok($('[data-testid="row-summary"]', r).className.includes("truncate"), `${id}: one-line truncated summary`);
    for (const l of ["Edit", "Move up", "Move down", "Duplicate", "Preview", "Delete"]) assert.ok(rbtn(id, l), `${id}: ${l}`);
    assert.ok(!$('[data-testid="row-preview"]', r), `${id}: collapsed by default`);
  }
  assert.ok($('[data-testid="row-thumb"]', row("b2")), "image row has a thumbnail"); assert.ok(!$('[data-testid="row-thumb"]', row("b4")));
  assert.match($('[data-testid="row-summary"]', row("b2")).textContent, /titration-curve\.png/);
  assert.match($('[data-testid="row-summary"]', row("b5")).textContent, /Ideal Gas/i, "simulation title");
  assert.match($('[data-testid="row-summary"]', row("b1")).textContent, /Intro .*H2SO4.*SO42−/, "rich text: title then first words, no stray spaces / raw entities");
  assert.ok(!document.body.textContent.includes("TAIL-MARKER"), "the long paragraph is not in the DOM when collapsed");
  assert.ok(!/&minus;/.test(row("b1").textContent));
  assert.equal(norm($('[data-testid="block-count"]').textContent), "(12)");
});

await t("eye toggles an inline preview for just that row; a second click collapses it again; the rows around it are untouched", async () => {
  await mount();
  await click(rbtn("b1", "Preview"));
  const pv = $('[data-testid="row-preview"]', row("b1")); assert.ok(pv, "preview opened");
  assert.match(pv.textContent, /Sulfuric acid/); assert.ok($("sub", pv), "rich text rendered with real <sub>");
  assert.equal($$('[data-testid="row-preview"]').length, 1);
  assert.equal(rbtn("b1", "Hide preview").getAttribute("aria-pressed"), "true");
  await click(rbtn("b2", "Preview")); assert.ok($('[data-testid="row-preview-image"]', row("b2")), "image shown big"); assert.equal($$('[data-testid="row-preview"]').length, 2);
  await click(rbtn("b1", "Hide preview")); assert.ok(!$('[data-testid="row-preview"]', row("b1")), "second click returns to collapsed"); assert.equal($$('[data-testid="row-preview"]').length, 1);
  await click(rbtn("b2", "Hide preview")); assert.equal($$('[data-testid="row-preview"]').length, 0);
  await click(rbtn("b5", "Preview")); assert.match($('[data-testid="row-preview"]', row("b5")).textContent, /not run inside the editor/, "simulation is described, not started");
  assert.deepEqual(ids().slice(0, 3), ["b1", "b2", "b3"]);
});

await t("Expand all / Collapse all: a second click restores the previous state exactly (toggle rule)", async () => {
  await mount();
  await click(rbtn("b3", "Preview")); // one row opened by hand first
  await click($('[data-testid="expand-all"]'));
  assert.equal($$('[data-testid="row-preview"]').length, 12, "all expanded");
  assert.match($('[data-testid="expand-all"]').textContent, /Collapse all/);
  await click($('[data-testid="expand-all"]'));
  assert.deepEqual($$('[data-testid="row-preview"]').map((e) => e.closest("[data-plain-block]").dataset.plainBlock), ["b3"], "back to exactly what was open before");
  await click(rbtn("b3", "Hide preview")); await click($('[data-testid="expand-all"]')); await click($('[data-testid="expand-all"]'));
  assert.equal($$('[data-testid="row-preview"]').length, 0, "default state (all collapsed) comes back");
});

await t("Edit opens the editor under the row and closes again; preview is hidden while editing; Edit / Close toggles", async () => {
  await mount();
  await click(rbtn("b1", "Preview")); await click(rbtn("b1", "Edit")); await wait(40);
  assert.ok($$("input,textarea,[contenteditable]", row("b1")).length > 2); assert.ok(!$('[data-testid="row-preview"]', row("b1")));
  assert.equal($('[data-compact-row-main]', row("b1")).classList.contains("h-10"), true, "the line itself stays slim while editing");
  await click(rbtn("b1", "Close")); assert.ok($('[data-testid="row-preview"]', row("b1")), "preview state comes back as it was"); assert.ok(!$('[data-testid="block-tags-review"]'));
});

await t("lesson details: a compact strip by default (code, title, status, level); Edit details opens the fields; a second click closes them", async () => {
  await mount();
  const strip = $('[data-testid="lesson-details-strip"]'); assert.ok(strip);
  assert.match(norm(strip.textContent), /S1\.1\.1/); assert.match(norm(strip.textContent), /Test lesson/); assert.match(norm(strip.textContent), /draft/);
  assert.ok(!$('[data-testid="lesson-details-fields"]'), "fields hidden by default"); assert.equal($('[data-testid="lesson-details"]').dataset.open, "false");
  assert.ok(strip.querySelectorAll("input,select,textarea").length === 0, "no form controls in the strip");
  await click($('[data-testid="edit-details"]'));
  const f = $('[data-testid="lesson-details-fields"]'); assert.ok(f); assert.equal($('[data-testid="edit-details"]').getAttribute("aria-expanded"), "true");
  const title = $$("input", f).find((i) => i.value === "Test lesson"); assert.ok(title); setVal(title, "Renamed"); await wait(30);
  assert.match(norm($('[data-testid="strip-title"]').textContent), /Renamed/, "strip follows the field");
  assert.ok($('[data-testid="lesson-review-box"]', f), "Guide version and review is inside the details");
  await click($('[data-testid="edit-details"]')); assert.ok(!$('[data-testid="lesson-details-fields"]'), "second click returns to compact");
  assert.equal(ids().length, 12, "blocks still listed");
});

await t("a brand-new lesson opens with the details fields visible (you must fill them in)", async () => {
  fake = createLearnFake({ pages: [], blocks: [] });
  globalThis.__rfSupabase = fake; globalThis.__rfAuth = { isConfigured: true, user: { id: "admin-1" }, profile: { role: "admin", level: "HL" } };
  sessionStorage.clear(); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById("root"));
  root.render(React.createElement(MemoryRouter, { initialEntries: ["/admin/learn-content/new"] }, React.createElement(Routes, null, React.createElement(Route, { path: "/admin/learn-content/new", element: React.createElement(LessonEditor) }))));
  await until(() => $('[data-testid="lesson-details"]'), 3000);
  assert.ok($('[data-testid="lesson-details-fields"]'));
});

await t("up / down buttons reorder and persist; ends are disabled", async () => {
  await mount();
  assert.ok(rbtn("b1", "Move up").disabled && rbtn("b12", "Move down").disabled);
  await click(rbtn("b3", "Move up")); assert.deepEqual(ids().slice(0, 3), ["b1", "b3", "b2"]);
  await click(rbtn("b3", "Move down")); assert.deepEqual(ids().slice(0, 3), ["b1", "b2", "b3"]);
  await click(rbtn("b1", "Move down")); await wait(560);
  assert.deepEqual(dbOrder().slice(0, 2), ["b2", "b1"], "order saved");
});

// ---- drag & drop ----
const rectOf = (el) => { const i = ids().indexOf(el.dataset.plainBlock); return { top: i * 44, bottom: i * 44 + 42, height: 42, left: 0, right: 800, width: 800, x: 0, y: i * 44 }; };
function stubRects() { for (const li of $$("[data-plain-block]")) li.getBoundingClientRect = () => rectOf(li); }
function dragEvt(type, init = {}) {
  const e = new dom.window.Event(type, { bubbles: true, cancelable: true });
  const store = {}; Object.defineProperty(e, "dataTransfer", { value: { setData: (k, v) => { store[k] = v; }, getData: (k) => store[k] ?? "", effectAllowed: "" } });
  Object.defineProperty(e, "clientY", { value: init.clientY ?? 0 }); Object.defineProperty(e, "clientX", { value: init.clientX ?? 0 });
  return e;
}
const handle = (id) => $("[data-drag-handle]", row(id));

await t("mouse drag & drop (HTML5, armed by pressing the grip): shows a drop line, drops the row at the new place, persists order, Undo restores", async () => {
  await mount(); stubRects();
  assert.ok(!row("b2").draggable, "rows are not draggable until the grip is pressed");
  handle("b2").dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); await wait(20);
  assert.ok(row("b2").draggable, "grip press arms the row");
  const dt = dragEvt("dragstart"); row("b2").dispatchEvent(dt); await wait(20);
  assert.equal(row("b2").dataset.dragging, "true");
  // over the lower half of b5 (index 4, y 176..218) => after b5
  row("b5").dispatchEvent(dragEvt("dragover", { clientY: 176 + 35 })); await wait(20);
  assert.equal(row("b5").dataset.drop, "after", "drop indicator below b5");
  row("b5").dispatchEvent(dragEvt("dragover", { clientY: 176 + 5 })); await wait(20);
  assert.equal(row("b5").dataset.drop, "before", "indicator flips above b5 in the upper half");
  const drop = dragEvt("drop", { clientY: 176 + 35 }); row("b5").dispatchEvent(drop); await wait(30);
  assert.deepEqual(ids().slice(0, 6), ["b1", "b3", "b4", "b5", "b2", "b6"], "b2 now sits after b5");
  assert.equal($$("[data-drop]").length, 0, "indicator cleared"); assert.equal($$("[data-dragging]").length, 0);
  await wait(560); assert.deepEqual(dbOrder().slice(0, 6), ["b1", "b3", "b4", "b5", "b2", "b6"], "saved");
  const undo = $$("button").find((b) => norm(b.textContent) === "Undo"); await click(undo); await wait(60);
  assert.deepEqual(ids().slice(0, 3), ["b1", "b2", "b3"], "Undo restores the order");
});

await t("dropping on itself or a no-op position changes nothing", async () => {
  await mount(); stubRects();
  handle("b2").dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); row("b2").dispatchEvent(dragEvt("dragstart")); await wait(10);
  row("b3").dispatchEvent(dragEvt("dragover", { clientY: 88 + 5 })); await wait(10); // before b3 == where b2 already is
  row("b3").dispatchEvent(dragEvt("drop", { clientY: 88 + 5 })); await wait(20);
  assert.deepEqual(ids().slice(0, 4), ["b1", "b2", "b3", "b4"]);
});

await t("touch / pen drag via pointer events on the grip: ghost line while dragging, drop moves the row, Escape cancels", async () => {
  await mount(); stubRects();
  const at = (y) => { const i = Math.max(0, Math.min(11, Math.floor(y / 44))); return [row(ids()[i])]; };
  document.elementsFromPoint = (x, y) => at(y);
  const pe = (type, x, y) => new dom.window.PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: "touch", button: 0 });
  handle("b1").dispatchEvent(pe("pointerdown", 10, 20));
  dom.window.dispatchEvent(pe("pointermove", 10, 60)); dom.window.dispatchEvent(pe("pointermove", 10, 3 * 44 + 30)); await wait(20);
  assert.equal(row("b4").dataset.drop, "after", "indicator under b4 while the finger is down");
  dom.window.dispatchEvent(pe("pointerup", 10, 3 * 44 + 30)); await wait(30);
  assert.deepEqual(ids().slice(0, 5), ["b2", "b3", "b4", "b1", "b5"], "b1 dropped after b4");
  // Escape cancels
  handle("b5").dispatchEvent(pe("pointerdown", 10, 4 * 44 + 20)); dom.window.dispatchEvent(pe("pointermove", 10, 4 * 44 + 60)); dom.window.dispatchEvent(pe("pointermove", 10, 20)); await wait(10);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); dom.window.dispatchEvent(pe("pointerup", 10, 20)); await wait(30);
  assert.deepEqual(ids().slice(0, 5), ["b2", "b3", "b4", "b1", "b5"], "Escape left the order alone");
  assert.equal($$("[data-drop]").length, 0);
  // a plain tap (no movement) is not a drag
  handle("b2").dispatchEvent(pe("pointerdown", 10, 20)); dom.window.dispatchEvent(pe("pointerup", 10, 20)); await wait(20);
  assert.deepEqual(ids().slice(0, 2), ["b2", "b3"]);
  delete document.elementsFromPoint;
});

await t("insert here: a small + between two rows opens a compact menu and puts the new block right after that row; Add block (header) and Add at the end still work", async () => {
  await mount();
  const slot = $('[data-insert-slot="b2"]'); assert.ok(slot);
  await click($("button", slot)); const menu = $('[data-testid="add-block-menu"]'); assert.ok(menu);
  assert.ok($$('[role="menuitem"]', menu).length >= 15, "all block types in a compact grid");
  await click($$('[role="menuitem"]', menu).find((b) => /Key Idea/.test(b.textContent))); await wait(80);
  assert.equal(ids().length, 13); assert.deepEqual(ids().slice(0, 3), ["b1", "b2", ids()[2]]); assert.ok(ids()[2].startsWith("new-"), "new block sits right after b2"); assert.equal(ids()[3], "b3");
  await click($('[data-testid="add-block"]')); assert.ok($('[data-testid="add-block-menu"]'));
  await click($('[data-testid="add-block"]')); assert.ok(!$('[data-testid="add-block-menu"]'), "second click closes the menu");
  await click($('[data-testid="add-block-end"]')); await click($$('[role="menuitem"]').find((b) => /Definition/.test(b.textContent))); await wait(80);
  assert.equal(ids().length, 14); assert.ok(ids().at(-1).startsWith("new-"));
});

await t("Undo / Redo, Defaults for new blocks (toggle), Content overview and the sticky action bar are all still there", async () => {
  await mount();
  const txt = (l) => $$("button").find((b) => norm(b.textContent) === l);
  assert.ok(txt("Undo") && txt("Redo") && txt("Defaults for new blocks") && txt("Content overview"));
  await click(txt("Defaults for new blocks")); assert.ok(norm(document.body.textContent).includes("Defaults for new Learn blocks"));
  await click(txt("Defaults for new blocks")); assert.ok(!norm(document.body.textContent).includes("Defaults for new Learn blocks"), "second click closes it");
  const bar = $('[data-testid="action-bar"]'); assert.ok(bar.className.includes("sticky") && bar.className.includes("bottom-0"));
  assert.ok($$("button", bar).some((b) => norm(b.textContent) === "Save Draft") && $$("button", bar).some((b) => b.getAttribute("aria-label") === "Preview as Student") && $$("button", bar).some((b) => norm(b.textContent) === "Publish"));
});

await t("eye is a PREVIEW toggle now; hiding a block from students is its own button (Hide from students / Show to students) and still works", async () => {
  await mount();
  await click(rbtn("b4", "Hide from students")); await wait(40);
  assert.ok(rbtn("b4", "Show to students")); assert.match(row("b4").textContent, /Hidden/);
  assert.equal(fake.db.learn_blocks.find((b) => b.id === "b4").visible, false);
  await click(rbtn("b4", "Preview")); assert.match($('[data-testid="row-preview"]', row("b4")).textContent, /Hidden from students/);
  await click(rbtn("b4", "Show to students")); await wait(30); assert.equal(fake.db.learn_blocks.find((b) => b.id === "b4").visible, true);
});

await t("question bank: the shared CompactRow is used (same height class, one-line summary); the eye expands the full question inline and collapses again", async () => {
  fake = createLearnFake({ pages: [], blocks: [] });
  const q = (id, text) => ({ id, topic_code: "S1.4", topic_title: "Amount", concept: "Mole", level: "SL", paper: "Paper 1A", question_type: "MCQ", difficulty: "Easy", marks: 1, status: "published", question_content: text, visual_data: null, options: [{ id: "A", text: "0.05" }, { id: "B", text: "0.20" }], tags: [], updated_at: "2026-11-01T00:00:00Z" });
  fake.db.questions = [q("Q-1", `${"What is the amount of H2SO4 in solution? ".repeat(20)}END-MARK`), q("Q-2", "Short one"), q("Q-3", "Third")];
  globalThis.__rfSupabase = fake; globalThis.__rfAuth = { isConfigured: true, user: { id: "admin-1" }, profile: { role: "admin" } };
  errors.length = 0; sessionStorage.clear(); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById("root"));
  root.render(React.createElement(MemoryRouter, { initialEntries: ["/admin/question-bank"] }, React.createElement(Routes, null, React.createElement(Route, { path: "/admin/question-bank", element: React.createElement(AdminQuestionBank) }))));
  await until(() => $$("[data-question-row]").length === 3, 4000);
  const rows = $$("[data-question-row]"); assert.equal(rows.length, 3);
  for (const r of rows) { assert.ok($("[data-compact-row-main]", r).classList.contains("h-10"), "uniform height class"); assert.ok($('[data-testid="row-summary"]', r).className.includes("truncate")); }
  assert.ok(!document.body.textContent.includes("END-MARK") || $('[data-testid="row-summary"]', rows[0]).textContent.includes("END-MARK"), "text only in the (CSS-truncated) summary");
  const eye = (id) => $$("button", $(`[data-question-row="${id}"]`)).find((b) => /^(Show|Hide) /.test(b.getAttribute("aria-label")));
  assert.equal(eye("Q-2").getAttribute("aria-label"), "Show Q-2"); await click(eye("Q-2"));
  assert.ok($('[data-testid="row-preview"]', $('[data-question-row="Q-2"]')), "inline preview open"); assert.equal(eye("Q-2").getAttribute("aria-label"), "Hide Q-2");
  assert.match($('[data-testid="row-preview"]').textContent, /Short one/); assert.match($('[data-testid="row-preview"]').textContent, /A\. 0\.05/);
  await click(eye("Q-2")); assert.equal($$('[data-testid="row-preview"]').length, 0, "second click collapses");
});

console.log(`\n${n} compact row tests passed${process.exitCode ? " (WITH FAILURES)" : ""}`);
if (errors.length) console.log("console errors:", errors.slice(0, 3));
process.exit(process.exitCode || 0);
