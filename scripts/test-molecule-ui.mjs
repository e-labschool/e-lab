// jsdom tests for the "Draw a structure" answer box and its read-only viewer:  node scripts/test-molecule-ui.mjs
import { JSDOM } from "jsdom"; import { register } from "node:module";
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://localhost/", pretendToBeVisual: true });
for (const k of ["window", "document", "HTMLElement", "HTMLInputElement", "Node", "MouseEvent", "Event", "MutationObserver", "getComputedStyle"]) { try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); } }
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
register("./jsx-loader-hooks.mjs", import.meta.url);
const React = (await import("react")).default; const { createRoot } = await import("react-dom/client"); const { renderToStaticMarkup } = await import("react-dom/server");
const { default: MoleculeDrawer } = await import("../src/components/answer/MoleculeDrawer.jsx"); const { default: MoleculeView } = await import("../src/components/answer/MoleculeView.jsx");
const M = await import("../src/lib/molecule.js");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("  ok  ", m); } else { fail++; console.log("  FAIL", m); } };
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const root = createRoot(document.getElementById("root")); let value = null;
const render = () => root.render(React.createElement(MoleculeDrawer, { value, onChange: (v) => { value = v; render(); } }));
render(); await wait();
const svg = () => document.querySelector('[data-testid="mol-canvas"]');
svg().getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 380 });
svg().setPointerCapture = () => {};
const ptr = async (type, x, y) => { const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperty(e, "pointerId", { value: 1 }); svg().dispatchEvent(e); await wait(); };
const tap = async (x, y) => { await ptr("pointerdown", x, y); await ptr("pointerup", x, y); };
const dragTo = async (x1, y1, x2, y2) => { await ptr("pointerdown", x1, y1); await ptr("pointermove", x2, y2); await ptr("pointerup", x2, y2); };
const el = (x) => document.querySelector(`[data-testid="el-${x}"]`); const fx = () => document.querySelector('[data-testid="mol-formula"]').textContent;
const click = async (e) => { e.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); await wait(); };

await tap(200, 200); ok(value.atoms.length === 1 && value.atoms[0].x % 40 === 0, "a click places one carbon, snapped to the grid");
ok(fx() === "CH4", `a lone carbon reads CH4 (${fx()})`);
await dragTo(200, 200, 240, 200); ok(value.atoms.length === 2 && value.bonds.length === 1, "dragging from an atom to empty space adds an atom and a bond");
ok(fx() === "C2H6", `two bonded carbons read ${fx()}`);
await click(el("O")); await dragTo(240, 200, 280, 200); ok(value.atoms.length === 3 && value.atoms[2].el === "O" && fx() === "C2H6O", `dragging with O chosen gives ethanol (${fx()})`);
await click(el("C")); await tap(260, 200); // click on the bond between atom 2 (240) and atom 3 (280)
ok(value.bonds.find((b) => b.a === 2 && b.b === 3).order === 2 && /C2H4O/.test(fx()), `clicking a bond makes it double (${fx()})`);
await click(document.querySelector('[data-testid="mol-undo"]')); ok(value.bonds.find((b) => b.a === 2 && b.b === 3).order === 1, "undo puts the single bond back");
await click(document.querySelector('[data-testid="tool-erase"]')); await tap(280, 200); ok(value.atoms.length === 2 && value.bonds.length === 1, "erase removes an atom with its bond");
await click(document.querySelector('[data-testid="mol-clear"]')); ok(value.atoms.length === 0, "clear empties the board");
// five bonds on one carbon -> warning
await click(document.querySelector('button[aria-label="Draw"]'));
await tap(320, 120); const c0 = value.atoms[0]; for (const [x, y] of [[360, 120], [280, 120], [320, 160], [320, 80]]) await dragTo(320, 120, x, y);
await dragTo(320, 120, 360, 160); ok(document.querySelector('[data-testid="mol-issues"]')?.textContent.includes("C can only make 4"), "a carbon with five bonds shows a warning");
const note = document.querySelector('[data-testid="mol-note"]'); Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(note, "ethanol"); note.dispatchEvent(new dom.window.Event("input", { bubbles: true })); await wait();
ok(value.note === "ethanol" && value.atoms.length > 0, "typed name is kept alongside the drawing");
// viewer
// Self-contained ethanol fixture; the original external developer file is not part of the project.
let eth = M.emptyMolecule();
for (const [el,x] of [["C",200],["C",240],["O",280]]) eth=M.addAtom(eth,el,x,200);
eth=M.bondAtoms(eth,eth.atoms[0].id,eth.atoms[1].id);
eth=M.bondAtoms(eth,eth.atoms[1].id,eth.atoms[2].id);
const html = renderToStaticMarkup(React.createElement(MoleculeView, { molecule: eth }));
ok(html.includes("<svg") && html.includes(">OH<"), "viewer draws ethanol with an OH label");
ok(renderToStaticMarkup(React.createElement(MoleculeView, { molecule: { atoms: [], bonds: [] } })) === "" && renderToStaticMarkup(React.createElement(MoleculeView, { molecule: "junk" })) === "", "viewer shows nothing for an empty or invalid drawing");
console.log(`\nmolecule-ui: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
