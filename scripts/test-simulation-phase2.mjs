#!/usr/bin/env node
// Pure annotation checks and actual React interaction tests. Canvas is mocked,
// so this does not certify pixel geometry or a real WebGL driver.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
import { createMotionTrace, velocityVector, projectionTransform, CHAMBER_CORNERS, TRAIL_CAP } from "../src/engines/particle-model-visualizer/components/motionPresentation.js";

let passed = 0, failed = 0;
async function test(label, fn) {
  try { await fn(); passed++; console.log("  ok   " + label); }
  catch (err) { failed++; console.log("  FAIL " + label + "\n" + err.stack); }
}
await test("Motion trace is bounded, uses real model time, and clears when particle changes or simulation resets", () => {
  const trace = createMotionTrace(), p = { id: 1, x: 1, y: 2, z: 3 };
  for (let i = 0; i < 500; i++) trace.sample({...p,x:i}, i/40);
  const pts = trace.sample(p, 499/40);
  assert.ok(pts.length <= TRAIL_CAP && pts.length > 10);
  assert.ok(pts.every(x => x.time >= 499/40-1.6));
  assert.equal(trace.sample(p,499/40).length,pts.length);
  assert.equal(trace.sample({...p,id:2},499/40).length,1);
  assert.equal(trace.sample({...p,id:2},0).length,1);
  trace.reset(); assert.equal(trace.sample(p,20).length,1);
});
await test("Velocity indicator has correct 3D direction, finite bounded length, and disappears at zero speed", () => {
  const v = velocityVector({vx:3,vy:4,vz:12});
  assert.ok(Math.abs(v.x-3/13)<1e-9 && Math.abs(v.y-4/13)<1e-9 && Math.abs(v.z-12/13)<1e-9);
  assert.ok(v.length <= 2.1);
  assert.equal(velocityVector({vx:0,vy:0,vz:0}).length,0);
});
await test("Projection fits all chamber corners in narrow and wide stages, and distinguishes depths", () => {
  for (const [w,h] of [[320,240],[1200,800],[800,220]]) {
    const {point} = projectionTransform(w,h);
    assert.ok(CHAMBER_CORNERS.map(point).every(p => p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h));
    assert.notDeepEqual(point({x:1,y:2,z:3}),point({x:1,y:2,z:4}));
  }
});
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>",{url:"http://localhost/",pretendToBeVisual:true});
for(const k of ["window","document","HTMLElement","HTMLInputElement","Node","MouseEvent","KeyboardEvent","Event","MutationObserver","getComputedStyle"]) {
  try { globalThis[k] = dom.window[k]; } catch { Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true}); }
}
Object.defineProperty(globalThis,"navigator",{value:dom.window.navigator,configurable:true});
globalThis.localStorage=dom.window.localStorage;
globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
dom.window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
if (globalThis.window.WebGL2RenderingContext) delete globalThis.window.WebGL2RenderingContext;
const noop=()=>{};
dom.window.HTMLCanvasElement.prototype.getContext=function(type){return type==="2d" ? new Proxy({},{get:(_,k)=>["createLinearGradient","createRadialGradient"].includes(k)?()=>({addColorStop:noop}):noop,set:()=>true}) : null;};
register("./jsx-loader-hooks.mjs",import.meta.url);
register("./image-viewer-loader-hooks.mjs",import.meta.url);
const React=(await import("react")).default;
const {createRoot}=await import("react-dom/client");
const {ModeProvider}=await import("../src/context/ModeContext.jsx");
const {default:Matter}=await import("../src/engines/explore-matter-and-states/ExploreMatterAndStates.jsx");
const {default:Particle}=await import("../src/engines/particle-model-visualizer/ParticleModelVisualizer.jsx");
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const wait=(ms=100)=>new Promise(r=>setTimeout(r,ms));
let root;
const mount=async C=>{root?.unmount();root=createRoot($("#root"));root.render(React.createElement(ModeProvider,null,React.createElement(C,{standalone:true})));await wait(220);};
const click=async b=>{assert.ok(b,"missing button");b.dispatchEvent(new MouseEvent("click",{bubbles:true}));await wait();};
const button=t=>$$("button").find(x=>x.textContent.trim()===t);
const jump=async i=>{const sel=$('[data-testid="matter-scene-select"]');sel.value=String(i);sel.dispatchEvent(new Event("change",{bubbles:true}));await wait(180);};
const fields=()=>$$('[data-testid="particle-field"]');
await test("All 19 original matter scenes can be selected directly and Previous/Next still work",async()=>{
  await mount(Matter);
  assert.equal($('[data-testid="matter-scene-select"]').options.length,19);
  await jump(12);assert.equal($('[data-testid="matter-scene"]').dataset.scene,"compare");assert.equal(fields().length,3);
  await click(button("Next"));assert.equal($('[data-testid="matter-scene"]').dataset.scene,"compressibility");
  await click(button("Previous"));assert.equal($('[data-testid="matter-scene"]').dataset.scene,"compare");
});
await test("Global Pause freezes all three comparison models; Play resumes without resetting them",async()=>{
  await click(button("Pause"));await wait();
  assert.ok(fields().every(c=>c.dataset.paused==="true"));
  const frozen=fields().map(c=>c.dataset.modelTime);
  assert.ok(frozen.every(v=>Number(v)>0));
  await wait(180);assert.deepEqual(fields().map(c=>c.dataset.modelTime),frozen);
  await click(button("Play"));await wait(140);
  assert.ok(fields().every((c,i)=>Number(c.dataset.modelTime)>Number(frozen[i])));
});
await test("Tracking and toggling trails keep the same running particle field",async()=>{
  await jump(7);const field=fields()[0];const before=Number(field.dataset.modelTime);
  await click(button("Track particle"));assert.equal(fields()[0],field);assert.notEqual(field.dataset.tracked,"");
  assert.ok(Number(field.dataset.modelTime)>=before);
  const time=Number(field.dataset.modelTime);
  await click(button("Show trail"));assert.equal(fields()[0],field);assert.ok(Number(field.dataset.modelTime)>=time);
});
await test("Without WebGL the real 96-particle 3D model runs in the 2D projection",async()=>{
  await mount(Particle);await wait(150);
  const canvas=$('[data-testid="pm-projection"]');assert.ok(canvas);assert.equal(canvas.dataset.particleCount,"96");assert.ok(Number(canvas.dataset.modelTime)>0);
  assert.equal($('[data-testid="pm-view-3d"]').disabled,true);
});
await test("Projection: tracking particle, choosing another particle, pause and state selection preserve the chamber",async()=>{
  const c=$('[data-testid="pm-projection"]');
  const sys=window.__particleCore;assert.ok(sys);const time=sys.time;
  await click($('[data-testid="pm-motion-toggle"]'));assert.match($('[data-testid="pm-motion-legend"]').textContent,/Particle 1/);
  await click($('[data-testid="pm-next-particle"]'));assert.match($('[data-testid="pm-motion-legend"]').textContent,/Particle 2/);
  assert.equal(window.__particleCore,sys);assert.ok(sys.time>=time);
  await click(button("Pause"));const stopped=sys.time;await wait(160);assert.equal(sys.time,stopped);
  await click(button("GAS"));assert.equal(sys.state,"gas");assert.equal(sys.particles.length,96);assert.equal($('[data-testid="pm-projection"]'),c);
  await click(button("Play"));await wait(120);assert.ok(sys.time>stopped);
});
root?.unmount();dom.window.close();
console.log(`Phase 2 presentation tests: ${passed} passed, ${failed} failed`);
process.exit(failed?1:0);
