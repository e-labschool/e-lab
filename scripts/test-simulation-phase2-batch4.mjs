#!/usr/bin/env node
// Quantum / wave phase 2: model and actual mounted interaction tests (not browser pixel QA).
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {register} from "node:module";
import {sampleOrbitalPoints,createSampler} from "../src/engines/orbital-explorer/lib/orbitalSampling.js";
import {splitDetectionCount,sectionPoints} from "../src/engines/orbital-explorer/lib/sectionGeometry.js";
import {wavelengthPair,soundGeometry,WAVE_LEFT,WAVE_RIGHT,TAU} from "../src/engines/wave-explorer/lib/observationGeometry.js";
import {energyEvToWavelengthNm} from "../src/engines/atomic-spectra/lib/photonMath.js";
import {transitionEnergyEv} from "../src/engines/atomic-spectra/lib/hydrogenEnergy.js";
let passed=0,failed=0;
async function test(name,fn){try{await fn();passed++;console.log("  ok  ",name);}catch(e){failed++;console.error("  FAIL",name,e.stack);}}
await test("Wave annotations stay in bounds and measure one wavelength; sound particles cannot cross",()=>{
 for(let l=72.5;l<=203;l+=5)for(let phase=0;phase<TAU*2;phase+=.11){
  for(const type of ["crest","compression"]){const [a,b]=wavelengthPair(l,phase,type);assert.ok(a>=WAVE_LEFT&&b<=WAVE_RIGHT);assert.ok(Math.abs(b-a-l)<1e-9);assert.ok(Math.abs(Math.sin(TAU*a/l-phase)-(type==="crest"?1:0))<1e-8);}
  const {particles}=soundGeometry(l,1,phase);
  for(let i=1;i<particles.length;i++)assert.ok(particles[i].x>particles[i-1].x);
  assert.ok(soundGeometry(l,0,phase).particles.every(p=>p.x===p.rest));
 }
});
await test("Non-s cloud samples have correct angular probability moments (no duplicate sin theta Jacobian)",()=>{
 for(const [n,l,type,expected] of [[2,1,"pz",.6],[2,1,"px",.2],[2,1,"py",.2],[3,2,"dz2",11/21]]){
  const p=sampleOrbitalPoints(n,l,type,14000,createSampler(50));
  const mean=p.reduce((s,v)=>s+v.z*v.z/(v.x*v.x+v.y*v.y+v.z*v.z),0)/p.length;
  assert.equal(p.length,14000);assert.ok(Math.abs(mean-expected)<.015,`${type}: ${mean} expected ${expected}`);
 }
});
await test("Orbital groups split exact counts, sample prefixes are stable, slice draws only actual slab positions",()=>{
 for(let n=0;n<100;n++)for(const groups of [3,5]){const counts=splitDetectionCount(n,groups);assert.equal(counts.reduce((a,b)=>a+b,0),n);assert.ok(Math.max(...counts)-Math.min(...counts)<=1);}
 const points=sampleOrbitalPoints(2,1,"pz",200,createSampler(3));
 assert.deepEqual(sampleOrbitalPoints(2,1,"pz",100,createSampler(3)),points.slice(0,100));
 const q=sectionPoints(points,"xz",14);assert.deepEqual(q,points.filter(p=>Math.abs(p.y)<=1.4+1e-12).map(p=>({x:p.x,y:p.z})));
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


const {default:Wave}=await import("../src/engines/wave-explorer/WaveExplorerSimulation.jsx");
const {default:Orbital}=await import("../src/engines/orbital-explorer/OrbitalExplorerSimulation.jsx");
const {default:Spectra}=await import("../src/engines/atomic-spectra/AtomicSpectraSimulation.jsx");
const $=s=>document.querySelector(s), id=k=>$('[data-testid="'+k+'"]'), all=s=>[...document.querySelectorAll(s)];
const wait=(ms=85)=>new Promise(r=>setTimeout(r,ms));let root;
async function mount(C){root?.unmount();root=createRoot($("#root"));root.render(React.createElement(ModeProvider,null,React.createElement(C,{standalone:true})));await wait(280);}
async function click(el){assert.ok(el,"missing control");el.click ? el.click():el.dispatchEvent(new MouseEvent("click",{bubbles:true}));await wait();}
const button=(str,parent=document)=>[...parent.querySelectorAll("button")].find(e=>e.textContent.trim()===str);
async function select(e,value){e.value=value;e.dispatchEvent(new Event("change",{bubbles:true}));await wait();}
await test("Wave stage step advances exactly an eighth cycle while paused; displays synchronized marker, reset works",async()=>{
 await mount(Wave);
 await click(button("Pause"));
 const phase=()=>Number(id("we-visual").dataset.phase), initial=phase();
 await click(id("we-step"));assert.ok(Math.abs(phase()-initial-Math.PI/4)<1e-8);const stopped=phase();await wait(170);assert.equal(phase(),stopped);
 await click(id("we-phase-toggle"));assert.ok(id("we-phase"));assert.equal(phase(),stopped);
 await click(id("we-speed"));assert.match(id("we-speed").textContent,/0.5/);
 await click(button("Longitudinal Wave"));assert.ok(!id("we-photon-energy"));assert.ok(id("we-marker"));assert.equal(phase(),stopped);
 await click(id("we-measurements"));assert.equal(id("we-measurements").getAttribute("aria-pressed"),"false");
 await click(button("Reset"));assert.ok(id("we-photon-energy"));assert.equal(id("we-phase"),null);assert.match(id("we-speed").textContent,/1×/);
});
await test("Orbital sample count exact in all-orientation view, slice and plane switch preserve detections",async()=>{
 await mount(Orbital);await click(id("oe-view-section"));
 assert.equal(Number(id("oe-section").dataset.total),1400);
 await click(button("2p"));await click(id("show-all-orientations"));await click(button("Clear"));await click(button("+1"));
 assert.equal(Number(id("oe-section").dataset.total),1);
 await click(button("+10"));assert.equal(Number(id("oe-section").dataset.total),11);
 await select($('[aria-label="Slice plane"]'),"yz");assert.equal(Number(id("oe-section").dataset.total),11);
 await click(id("oe-collect"));await wait(285);await click(id("oe-collect"));
 const total=Number(id("oe-section").dataset.total);assert.ok(total>11);await wait(300);assert.equal(Number(id("oe-section").dataset.total),total);
 await click(id("oe-view-3d"));await click(id("oe-view-section"));assert.equal(Number(id("oe-section").dataset.total),total);
});
await test("Energy-level photon wavelength follows live input, insufficient photon passes through, exact gap commits once",async()=>{
 await mount(Spectra);await click(button("Energy Levels"));
 const energy=id("as-energy"), target=button("n1→2",energy);
 await click(target);await click(id("as-below-gap"));
 const exchange=()=>energy.querySelector('[data-testid="as-exchange"]');
 const value=transitionEnergyEv(1,2)*.9;assert.ok(Math.abs(Number(exchange().dataset.wavelength)-energyEvToWavelengthNm(value))<1e-8);
 await click(id("as-send"));assert.equal(exchange().dataset.state,"flight");assert.equal(id("as-level-stage").dataset.level,"1");
 await wait(950);assert.equal(id("as-result").dataset.outcome,"none");assert.equal(id("as-level-stage").dataset.level,"1");
 await click(id("as-exact-gap"));await click(id("as-send"));await click(button("Spectroscope"));await wait(950);await click(button("Energy Levels"));
 assert.equal(id("as-result").dataset.outcome,"bound");assert.equal(id("as-level-stage").dataset.level,"2");
 await click(button("n2→∞ (ionization)",energy));await click(id("as-send"));await wait(950);assert.equal(id("as-result").dataset.outcome,"ionization");assert.equal(id("as-level-stage").dataset.level,"ionized");assert.equal(id("as-send"),null);
 await click(button("New hydrogen atom (n = 1)",energy));assert.equal(id("as-level-stage").dataset.level,"1");
 await click(button("Emission",energy));await click(id("as-emit"));await wait(950);assert.equal(id("as-level-stage").dataset.level,"2");
});
await test("Linked spectrum line changes the energy gap, keyboard commits selection, emission ends at n=2",async()=>{
 await mount(Spectra);await click(button("Linked View"));
 const panel=id("as-linked");const lines=panel.querySelectorAll('[data-testid="spectrum-line"]');assert.equal(lines.length,4);
 lines[2].dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,key:"Enter"}));await wait();assert.equal(id("as-linked-level").dataset.level,"5");assert.match(id("as-linked-wavelength").textContent,/434/);
 await click(id("as-linked-play"));await wait(950);assert.equal(id("as-linked-level").dataset.level,"2");
});
await test("Spectroscope bench only disperses lamp's actual wavelengths; stage selection and cold-gas continuum work",async()=>{
 await mount(Spectra);const bench=()=>id("as-bench");
 const rayNm=()=>[...bench().querySelectorAll("[data-wavelength]")].map(l=>Number(l.dataset.wavelength));
 assert.equal(rayNm().length,2);assert.ok(rayNm().every(n=>n>588&&n<591));
 await click(id("as-bench-dispersion"));assert.equal(bench().dataset.stage,"dispersion");
 await click(button("H"));assert.equal(rayNm().length,4);
 await click(button("Absorption",document.querySelector('.as-view:not([hidden])')));
 assert.equal(bench().querySelectorAll("[data-wavelength]").length,19);
 await click(button("He"));assert.ok(id("no-visible-absorption"));
 assert.equal(bench().querySelectorAll("[data-wavelength]").length,19);
});
root?.unmount();dom.window.close();console.log(passed+" passed, "+failed+" failed");process.exit(failed?1:0);
