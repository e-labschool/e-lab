#!/usr/bin/env node
// Pure chemistry projection and mounted interaction regressions; not pixel tests.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
import { nucleusCloseUp } from "../src/engines/build-an-atom/lib/nucleusCloseUp.js";
import { buildConfiguration } from "../src/engines/electron-configuration/logic/buildConfiguration.js";
import { configurationReveal,valenceKeysFor } from "../src/engines/electron-configuration/logic/revealConfiguration.js";
let passed=0,failed=0;
async function test(name,fn){try{await fn();passed++;console.log("  ok  ",name);}catch(e){failed++;console.error("  FAIL",name,e.stack);}}
await test("Nuclear close-up conserves nucleons and fits every separated circle",()=>{
 for(const [p,n] of [[0,0],[1,0],[0,1],[6,6],[6,8],[36,64]]){
  const {items,radius,bound}=nucleusCloseUp(p,n);
  assert.equal(items.filter(x=>x.type==="proton").length,p);
  assert.equal(items.filter(x=>x.type==="neutron").length,n);
  for(const [i,a] of items.entries()){
    assert.ok(Math.hypot(a.x,a.y)+radius<bound);
    for(const b of items.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>2*radius);
  }
 }
});
await test("Every neutral species and representative ions have identical partial counts in orbital boxes and shells",()=>{
 const configs=[...Array.from({length:118},(_,i)=>buildConfiguration(i+1,0)),...[ [26,2],[26,3],[8,-2],[29,1],[30,2],[1,1]].map(([z,q])=>buildConfiguration(z,q))].filter(Boolean);
 assert.ok(configs.length>=123);
 for(const c of configs)for(let i=0;i<=c.electrons;i++){
    const r=configurationReveal(c,i);
    assert.equal(r.shown,i);
    assert.equal(r.rows.flatMap(x=>x.orbitals).reduce((s,o)=>s+o.spins.length,0),i);
    assert.equal(r.shells.reduce((a,b)=>a+b,0),i);
    if(i===c.electrons){assert.deepEqual(r.shells,c.shells);assert.deepEqual(r.rows,c.orbitals);}
 }
 const v=valenceKeysFor(buildConfiguration(26,2));
 assert.ok(v.has("3-2"));assert.ok(!v.has("3-0"));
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

const {default:Atom}=await import("../src/engines/build-an-atom/BuildAtomSimulation.jsx");
const {default:EC}=await import("../src/engines/electron-configuration/ElectronConfigurationExplorer.jsx");
const {ringGeometry}=await import("../src/engines/electron-configuration/components/ShellDiagram.jsx");
const {default:IE}=await import("../src/engines/ionization-energy-explorer/IonizationEnergyExplorer.jsx");
const $=s=>document.querySelector(s), id=k=>$('[data-testid="'+k+'"]'), all=s=>[...document.querySelectorAll(s)];
const wait=(ms=70)=>new Promise(r=>setTimeout(r,ms));
let root;
async function mount(C,mode="student"){root?.unmount();localStorage.setItem("e-lab:mode",mode);root=createRoot($("#root"));root.render(React.createElement(ModeProvider,null,React.createElement(C,{standalone:true})));await wait(250);}
async function click(e){assert.ok(e,"missing control");e.dispatchEvent(new MouseEvent("click",{bubbles:true}));await wait();}
async function select(e,value){e.value=value;e.dispatchEvent(new Event("change",{bubbles:true}));await wait();}
await test("Seven shell geometry keeps the largest supported shell counts inside a nonoverlapping schematic",()=>{
 const rings=ringGeometry([2,8,18,32,32,18,8]);
 assert.equal(rings.length,7);
 for(const [i,r] of rings.entries()){assert.ok(r.radius+r.dot<150);assert.ok(r.dot<r.radius*Math.sin(Math.PI/r.count));if(i)assert.ok(r.radius-rings[i-1].radius>r.dot+rings[i-1].dot);}
});
await test("Build an Atom: close-up, exact counts, undo, motion and configuration visibility",async()=>{
 await mount(Atom);
 const count=t=>all('[data-testid="atom-svg"] [data-particle="'+t+'"]').length;
 assert.equal(count("electron"),6);
 await click(id("atom-view-nucleus"));assert.equal(count("proton"),6);assert.equal(count("neutron"),6);assert.equal(count("electron"),0);
 await click(id("atom-add-neutron"));assert.equal(count("neutron"),7);assert.match(id("atom-visual-identity").textContent,/Carbon-13/);
 await click(id("atom-undo"));assert.equal(count("neutron"),6);
 await click(id("atom-view-atom"));assert.equal(count("electron"),6);
 await click(id("atom-freeze"));assert.equal(id("atom-freeze").getAttribute("aria-pressed"),"true");
 await click(id("atom-shell-details-toggle"));assert.equal(id("atom-shells"),null);
 await click(id("atom-reset-carbon"));assert.ok(id("atom-shells"));assert.equal(id("atom-freeze").getAttribute("aria-pressed"),"false");
});
await test("Teacher configuration reveal keeps partial notation, orbital arrows and shell dots aligned throughout steps and playback",async()=>{
 await mount(EC,"teacher");await click(id("ec-ex-O²⁻"));
 const counts=()=>[Number(id("ec-shell-diagram").dataset.electrons),all('[data-testid="ec-orbital-boxes"] [data-electrons]').reduce((s,e)=>s+Number(e.dataset.electrons),0)];
 await click(id("ec-reveal-reset"));assert.deepEqual(counts(),[0,0]);assert.equal(id("ec-teacher-summary"),null);
 await click(id("ec-reveal-next"));assert.deepEqual(counts(),[1,1]);assert.match(id("ec-partial-config").textContent,/1s¹/);
 await select(id("ec-step-size"),"subshell");await click(id("ec-reveal-next"));assert.deepEqual(counts(),[2,2]);await click(id("ec-reveal-prev"));assert.deepEqual(counts(),[0,0]);
 await click(id("ec-reveal-play"));await wait(520);await click(id("ec-reveal-play"));assert.deepEqual(counts(),[2,2]);
 await click(id("ec-reveal-all"));assert.deepEqual(counts(),[10,10]);assert.ok(id("ec-teacher-summary"));
});
await test("Student shell view projects even an incorrect placement and never leaks the answer",async()=>{
 await mount(EC);if(!id("ec-shell-diagram"))await click(id("ec-student-shell-toggle"));
 assert.equal(id("ec-shell-diagram").dataset.electrons,"0");
 await click($('[data-orbital="2p:0"]'));assert.equal(id("ec-shell-diagram").dataset.electrons,"1");assert.equal($('[data-shell="2"]').dataset.count,"1");
 assert.equal(id("ec-answer"),null);await click(id("ec-tool-remove"));await click($('[data-orbital="2p:0"]'));assert.equal(id("ec-shell-diagram").dataset.electrons,"0");
});
await test("Ionization: insufficient energy does nothing; exact threshold removes one electron even through view switch",async()=>{
 await mount(IE);const supply=()=>$('[aria-label="Supply energy and remove electron"]'), bound=()=>all('[data-ie-electron="bound"]').length, departing=()=>all('[data-ie-electron="departing"]').length;
 assert.equal(bound(),12);assert.equal(id("ie-threshold"),null);await click(id("ie-predict-3s"));
 await click(id("ie-below-threshold"));assert.equal(id("ie-threshold").dataset.enough,"false");await click(supply());assert.equal(bound(),12);
 await click(id("ie-set-threshold"));assert.equal(id("ie-threshold").dataset.enough,"true");await click(supply());assert.equal(bound(),11);assert.equal(departing(),1);
 await click(id("ie-view-graph"));assert.ok(id("ie-experiment").hidden);await wait(1050);assert.equal(bound(),11);assert.equal(departing(),0);
 await click(id("ie-view-atom"));assert.ok(id("ie-evidence").hidden);await click(id("ie-view-experiment"));assert.ok(!id("ie-evidence").hidden);
 await click(id("ie-show-all"));assert.ok(id("ie-threshold"));await click(id("ie-set-threshold"));await click(supply());await click($('[aria-label="Reset to neutral atom"]'));await wait(1050);assert.equal(bound(),12);assert.equal(departing(),0);assert.equal(id("ie-threshold"),null);
});
root?.unmount();dom.window.close();console.log(passed+" passed, "+failed+" failed");process.exit(failed?1:0);
