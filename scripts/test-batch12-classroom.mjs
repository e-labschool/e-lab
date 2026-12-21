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
const {default: Redox} = await import("../src/engines/redox-basics/RedoxBasics.jsx");
const {default: Displacement} = await import("../src/engines/displacement-lab/DisplacementLab.jsx");
const {FocusedExperiment, exchangeCounts} = await import("../src/engines/displacement-lab/FocusedExperiment.jsx");
const {REACTIONS, analyse, HALVES, solve} = await import("../src/engines/redox-basics/model.js");
const {STRIPS, test: modelTest} = await import("../src/engines/displacement-lab/model.js");
const {reactionCheckpoint, reactionEvidence} = await import("../src/engines/polymer-studio/ui/ReactionTimeline.jsx");
const {additionTransition, additionDimerTransition, condensationTransition, T1,T2} = await import("../src/engines/polymer-studio/lib/transition.js");
const {buildChain,monomerGraph,ADDITION} = await import("../src/engines/polymer-studio/lib/addition.js");
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], T = id => `[data-testid="${id}"]`;
const tick = (n=45) => new Promise(r => setTimeout(r,n));
let host, root, passed = 0, failed = 0;
const errs = []; const orig = console.error; console.error = (...args) => { errs.push(args.join(" ")); orig(...args); };
async function run(name,fn) { try { await fn(); console.log("ok  ",name); ++passed; } catch(e) { console.log("FAIL",name,e.stack); ++failed; } }
async function click(s) { const el = typeof s === "string" ? $(s) : s; assert.ok(el,`missing ${s}`); assert.ok(!el.disabled,"disabled"); el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true})); await tick(); }
async function pick(s,val) { const el=$(s); assert.ok(el,s); el.value=val; el.dispatchEvent(new Event("change",{bubbles:true})); await tick(); }
function txt(id) { return $(T(id))?.textContent ?? ""; }
async function mount(Sim,id) { if(root){root.unmount();host.remove();} host=document.createElement("div");document.body.append(host);root=createRoot(host);root.render(h(Sim,{standalone:true})); for(let i=0;i<50&&!$(T(id));i++)await tick(); assert.ok($(T(id))); await tick(120); }
await run("real Redox Learn stage reveals oxidation numbers, comparison, electron ledger and agents in order",async()=>{
  await mount(Redox,"redox-basics");
  assert.equal($$("[data-testid^=os-]").length,0);
  assert.ok(!$(T("sums"))); assert.ok(!$(T("bookkeeping")));
  await click(T("learn-next")); assert.ok(!$(T("sums")));
  await click(T("learn-next")); assert.ok($(T("sums"))); assert.ok($$("[data-testid^=os-]").length>0); assert.ok(!$(T("bookkeeping")));
  await click(T("learn-next")); assert.ok($(T("bookkeeping"))); assert.ok(!$(T("electron-count-slider")));
  await click(T("learn-next")); assert.match(txt("electron-balance"),/2 lost = 2 gained/);
  await click(T("electron-count-step")); assert.match(txt("electron-balance"),/0 of 2/);
  await click(T("electron-count-step")); assert.match(txt("electron-balance"),/1 of 2/);
  await click(T("electron-count-step")); assert.match(txt("electron-balance"),/2 lost = 2 gained/);
  await click(T("learn-next")); assert.match(txt("stage-agents"),/H₂/);
  await click(T("learn-back")); assert.ok(!$(T("stage-agents")));
});
await run("focus mode allows reaction choice; all five ledgers count the exact balanced electrons",async()=>{
  await click(T("ec-mode-explore"));
  await click(".ec-focusbtn"); assert.equal($(T("redox-basics")).dataset.classroomFocus,"1");
  for(const rx of REACTIONS) {
    await pick("select[aria-label='Choose reaction']",rx.id);
    const a=analyse(rx); assert.match(txt("electron-balance"),new RegExp(`${a.electrons} lost = ${a.electronsGained} gained`));
    assert.equal($$(".rb-ledger-ox .rb-dots span").length,a.electrons); assert.equal($$(".rb-ledger-re .rb-dots span").length,a.electronsGained);
  }
  await click(T("electron-count-step")); await click(T("reset")); assert.match(txt("electron-balance"),/lost =/);
  await click(T("tab-balance")); assert.ok($(T("focus-checker")));
  await click(T("ec-mode-learn"));
  for(const half of HALVES) {
    await pick("select[aria-label='Choose half-equation']",half.id);
    for(let i=1;i<solve(half).length;i++) await click(T("learn-next"));
    assert.match(txt("rb-done"),/atoms and charge balanced/); assert.ok($(T("rb-combine")));
  }
});
await run("selected displacement experiment goes before → contact → product, then back without losing results",async()=>{
  await mount(Displacement,"displacement-lab");
  assert.equal($(T("focused-experiment")).dataset.phase,"0");
  assert.ok(!$(T("focused-electrons")));
  await click(T("displacement-phase-1")); assert.equal($(T("focused-experiment")).dataset.phase,"1"); assert.match(txt("focused-electrons"),/2 e⁻ lost = 2 e⁻ gained/);
  await click(T("displacement-phase-2")); assert.match(txt("focused-net"),/Mg\(s\).*Cu²⁺/);
  await click(T("displacement-phase-0")); assert.ok(!$(T("focused-electrons")));
  assert.equal(globalThis.__EC_DISPLACE.getState().results.Mg.Cu,true);
  await click(T("chip-Zn")); await pick(T("focus-material"),"Ag"); await click(T("displacement-phase-2"));
  assert.match(txt("focused-net"),/2Ag⁺/); assert.match(txt("focused-electrons"),/2 e⁻/);
  await pick(T("focus-material"),"Mg"); await click(T("displacement-phase-2")); assert.ok(!$(T("focused-electrons"))); assert.match(txt("focused-evidence"),/No net displacement/);
  await pick(T("focus-material"),"Zn"); await click(T("displacement-phase-2")); assert.match(txt("focused-evidence"),/Same metal/);
});
await run("all 64 selected metal/solution pairs conserve charge in the close-up; no inverse reaction",()=>{
  for(const m of STRIPS) for(const n of STRIPS) {
    const c=exchangeCounts(m.id,n.id), r=modelTest(m.id,n.id);
    if(r.react){assert.equal(c.released*m.z,c.electrons);assert.equal(c.deposited*n.z,c.electrons);}
    else assert.deepEqual(c,{released:0,deposited:0,electrons:0});
    const html=renderToStaticMarkup(h(FocusedExperiment,{tab:"salt",stripId:m.id,ionId:n.id,phase:2,showEvidence:true,showEquation:true,reduced:true}));
    assert.equal(html.includes('data-testid="focused-net"'),r.react);
  }
});
await run("comparison tests all eight; acid close-up prevents false positive hydrogen test; focus can still choose metals",async()=>{
  await click(T("drop-all")); assert.ok($(T("stage-tubes"))); assert.equal(Object.keys(globalThis.__EC_DISPLACE.getState().results.Zn).length,7);
  await click(T("view-selected")); await click(".ec-focusbtn"); await pick("select[aria-label='Select metal strip']","Al");
  assert.equal(globalThis.__EC_DISPLACE.getState().strip,"Al");
  await click(T("tab-acid")); await pick(T("focus-material"),"Cu");
  const acidBtn=()=>$$(".dl-checkpoints button").find(b=>/Add dilute HCl/.test(b.textContent));
  await click(acidBtn()); assert.ok($$(".dl-checkpoints button").find(b=>/Hydrogen test/.test(b.textContent)).disabled);
  assert.ok(!$(T("focused-electrons")));
  await pick(T("focus-material"),"Zn"); assert.match(txt("focused-net"),/H₂/);
  await click($$(".dl-checkpoints button").find(b=>/Hydrogen test/.test(b.textContent))); assert.match($(".dl-checkpoints").textContent,/Squeaky pop/);
});
await run("guided displacement reverses and restores stage; evidence appears before equations",async()=>{
  await mount(Displacement,"displacement-lab");
  await click(T("ec-mode-learn"));
  await click(T("learn-next")); assert.equal($(T("focused-experiment")).dataset.phase,"0");
  await click(T("learn-next")); assert.equal($(T("focused-experiment")).dataset.phase,"1"); assert.ok(!$(T("focused-electrons"))); assert.match(txt("focused-evidence"),/deposit/);
  await click(T("learn-next")); assert.ok($(T("focused-electrons"))); assert.ok(!$(T("focused-net")));
  await click(T("learn-next")); assert.ok($(T("focused-net")));
  await click(T("learn-back")); assert.ok(!$(T("focused-net")));
});
await run("polymer checkpoints follow exact trajectory boundaries; all addition models retain atom accounting",()=>{
  assert.deepEqual([reactionCheckpoint(0),reactionCheckpoint(T1),reactionCheckpoint(T2),reactionCheckpoint(1)],[0,1,2,2]);
  for(const m of ADDITION) {
    const {transition}=additionTransition(buildChain(m.id,2),monomerGraph(m.id));
    assert.equal(reactionEvidence(transition).conserved,true);
    const d=additionDimerTransition(monomerGraph(m.id),monomerGraph(m.id));
    assert.equal(reactionEvidence(d.transition).addedCaps,true);
  }
});
await run("no browser-DOM errors",()=>assert.deepEqual(errs,[]));
root?.unmount(); dom.window.close(); console.error=orig;
console.log(`${passed} passed, ${failed} failed`);process.exitCode=failed?1:0;
