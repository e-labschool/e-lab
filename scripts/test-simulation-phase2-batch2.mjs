#!/usr/bin/env node
// Model observation + React interaction regressions. jsdom verifies state,
// semantics and mounted controls only; no claim about browser pixel layout.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
import { createGasTrace, arrowFor, motionRate, nextMotionRate, drawGasObservation } from "../src/components/simulation/gas-observation/motion.js";
import { makeParticleView, particleCtl } from "../src/engines/mixture-separation-explorer/model/particleSpec.js";
import { MIXTURE_BY_ID, sampleOf } from "../src/engines/mixture-separation-explorer/model/mixtures.js";
import { createRun } from "../src/engines/mixture-separation-explorer/model/runs.js";
let passed = 0, failed = 0;
async function test(name,fn) { try { await fn(); passed++; console.log("  ok  ",name); } catch(e) { failed++; console.error("  FAIL",name,"\n",e.stack); } }

await test("Gas trace follows the same real particle, is bounded, and freezes with model time",()=>{
  const trace=createGasTrace(), a={id:1,x:1,y:2,vx:2,vy:3,alpha:1,fade:0}, b={...a,id:2};
  for(let i=0;i<120;i++) {
    const found=trace.sample([{...a,x:i},b],i/60,true);
    assert.equal(found.particle.id,1);
    assert.ok(found.points.length<=24);
  }
  const stopped=trace.sample([a,b],119/60,true);
  assert.deepEqual(trace.sample([a,b],119/60,true).points,stopped.points);
  const fallback=trace.sample([{...a,fade:-1},b],2,true);
  assert.equal(fallback.particle.id,2);assert.equal(fallback.points.length,1);
  assert.equal(trace.sample([a,b],2,false),null);
  assert.equal(trace.sample([a,b],0,true).points.length,1);
  assert.equal(trace.sample([],1,true),null);
});
await test("Velocity direction is transformed correctly; playback speed is display-only and bounded",()=>{
  const a=arrowFor({vx:3,vy:4},1,3);
  assert.ok(a.dx>0&&a.dy<0); assert.ok(Math.abs(a.dy/a.dx+4/3)<1e-8);
  assert.equal(arrowFor({vx:0,vy:0},1,3),null);
  assert.deepEqual([nextMotionRate(1),nextMotionRate(.5),nextMotionRate(.25)],[.5,.25,1]);
  assert.equal(motionRate("bad"),1);
});
await test("Gas observation renderer does not mutate gas model or particle state",()=>{
  const sim={display:{observeParticle:true},particles:[{id:1,x:4,y:6,vx:12,vy:10,fade:0,alpha:1}],time:1};
  const before=structuredClone(sim);
  const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
  drawGasObservation(ctx,createGasTrace(),sim,{x0:0,floorY:100,s:2},4,false);
  assert.deepEqual(sim,before);
});
await test("Decanting shows settling and transfer, never a filter or removal of solid in the ideal schematic",()=>{
  const sample=sampleOf(MIXTURE_BY_ID["muddy-water"]), pv=makeParticleView("decanting",sample);
  const run=createRun("decanting",sample);
  assert.equal(pv.kind,"settle");
  assert.ok(!pv.legend.some(p=>p.id==="fibre"));
  const sand=pv.particles.filter(p=>p.type==="grain");
  const n=pv.particles.length;
  for(let i=0;i<160;i++){run.step(.1,{tilt:false});pv.step(.1,particleCtl("decanting",run));}
  assert.ok(sand.every(p=>p.y>.8&&p.x<.7));
  for(let i=0;i<300&&!run.done;i++){run.step(.1,{tilt:true,pour:.5});pv.step(.1,particleCtl("decanting",run));}
  assert.equal(pv.particles.length,n);
  assert.ok(pv.particles.some(p=>p.type==="water"&&p.x>.7));
  assert.ok(sand.every(p=>p.x<.7));
  assert.ok(pv.stats().inside);
});

const dom=new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>",{url:"http://localhost/",pretendToBeVisual:true});
for(const k of ["window","document","HTMLElement","HTMLInputElement","Node","MouseEvent","KeyboardEvent","Event","MutationObserver","getComputedStyle","XMLSerializer"]) {
  try {globalThis[k]=dom.window[k];}catch{Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});}
}
Object.defineProperty(globalThis,"navigator",{value:dom.window.navigator,configurable:true});
globalThis.localStorage=dom.window.localStorage;
globalThis.sessionStorage=dom.window.sessionStorage;
globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
dom.window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
const noop=()=>{};
dom.window.HTMLCanvasElement.prototype.getContext=function(type){return type==="2d"?new Proxy({},{get:(_,k)=>["createLinearGradient","createRadialGradient"].includes(k)?()=>({addColorStop:noop}):noop,set:()=>true}):null;};
register("./jsx-loader-hooks.mjs",import.meta.url);
register("./image-viewer-loader-hooks.mjs",import.meta.url);
const React=(await import("react")).default;
const {createRoot}=await import("react-dom/client");
const {ModeProvider}=await import("../src/context/ModeContext.jsx");
const {default:Mixture}=await import("../src/engines/mixture-separation-explorer/MixtureSeparationExplorer.jsx");
const {default:Ideal}=await import("../src/engines/ideal-gas-simulation/IdealGasSimulation.jsx");
const {default:Gas}=await import("../src/engines/gas-laws-explorer/GasLawsExplorer.jsx");
const $=s=>document.querySelector(s), id=k=>$('[data-testid="'+k+'"]');
const wait=(ms=100)=>new Promise(r=>setTimeout(r,ms));
let root;
const mount=async C=>{root?.unmount();root=createRoot($("#root"));root.render(React.createElement(ModeProvider,null,React.createElement(C,{standalone:true})));await wait(240);};
const click=async (el)=>{assert.ok(el,"missing button");el.dispatchEvent(new MouseEvent("click",{bubbles:true}));await wait();};
const state=()=>id("ms-chamber").dataset.stage;
const liveTime=()=>id("live-time")?.textContent;

await test("Separation: central particle / apparatus / both switches preserve assembled apparatus and live run",async()=>{
  await mount(Mixture);
  assert.equal(state(),"setup");
  await click(id("graph-toggle"));assert.equal(id("ms-workspace").dataset.graph,"hidden");
  await click(id("ms-assemble-tool"));await click(id("ms-start-tool"));assert.equal(state(),"run");
  await wait(250);await click(id("ms-play"));
  assert.equal($(".ms-stage").dataset.paused,"true");
  const t=liveTime();
  await click(id("ms-visual-particles"));
  assert.ok(id("particle-canvas")?.closest(".ms-visual-area"));assert.equal($(".ms-stage"),null);
  assert.equal(liveTime(),t);
  await click(id("ms-visual-both"));assert.ok($(".ms-stage"));assert.ok(id("particle-canvas"));
  assert.equal(liveTime(),t);
  await click(id("ms-step"));assert.notEqual(liveTime(),t);
  await click(id("ms-visual-apparatus"));assert.equal(id("particle-canvas"),null);
  await click(id("ms-skip"));assert.equal(state(),"done");assert.ok(id("results"));assert.equal(id("ms-workspace").dataset.graph,"shown");
  await click(id("ms-again-tool"));assert.equal(state(),"run");
  await click(id("ms-play"));await click(id("tab-challenge"));await click(id("tab-explore"));
  assert.equal(state(),"run");assert.equal($(".ms-stage").dataset.paused,"true");
});
for(const [label,C] of [["Ideal/real",Ideal],["Gas laws",Gas]]) {
  await test(label+" gas: track, slow, collisions, pause and reset without replacing the chamber or thermodynamic values",async()=>{
    await mount(C);
    await click(id("play-pause"));
    const canvas=id("gas-canvas"), before=id("live-strip").textContent;
    await click(id("gas-track"));assert.equal(id("gas-track").getAttribute("aria-pressed"),"true");
    await click(id("gas-speed"));assert.match(id("gas-speed").textContent,/0.5/);
    await click(id("gas-speed"));assert.match(id("gas-speed").textContent,/0.25/);
    await click(id("gas-flashes"));assert.equal(id("gas-flashes").getAttribute("aria-pressed"),"true");
    assert.match(id("gas-observation-key").textContent,/Wall collision/);
    assert.equal(id("gas-canvas"),canvas);assert.equal(id("live-strip").textContent,before);
    await click(id("reset"));assert.equal(id("gas-track").getAttribute("aria-pressed"),"false");
    assert.equal(id("gas-flashes").getAttribute("aria-pressed"),"false");assert.match(id("gas-speed").textContent,/1×/);
  });
}
root?.unmount();dom.window.close();
console.log(`\n${passed} passed, ${failed} failed`);process.exit(failed?1:0);
