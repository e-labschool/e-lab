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
const {default: Voltaic} = await import("../src/engines/voltaic-cell/VoltaicCell.jsx");
const {default: Electrolytic} = await import("../src/engines/electrolytic-cell/ElectrolyticCell.jsx");
const {default: Fuel} = await import("../src/engines/fuel-cell/FuelCell.jsx");
const V = await import("../src/engines/voltaic-cell/model.js");
const E = await import("../src/engines/electrolytic-cell/model.js");
const G = await import("../src/engines/fuel-cell/model.js");
const {F} = await import("../src/engines/electrochem-shared/data.js");
const {default: fs} = await import("node:fs");
const T = id => '[data-testid="'+id+'"]', $ = s => document.querySelector(s), count = s => document.querySelectorAll(s).length;
let root,host,passed=0,failed=0;
const wait = (n=50)=>new Promise(r=>setTimeout(r,n));
async function click(id){ const el=$(T(id)); assert.ok(el,"missing "+id); assert.ok(!el.disabled,"disabled "+id); el.click(); await wait(); }
async function mount(Sim,id){ if(root){root.unmount();host.remove();} host=document.createElement("div");document.body.append(host);root=createRoot(host);root.render(h(Sim,{standalone:true}));for(let i=0;i<50&&!$(T(id));i++)await wait();assert.ok($(T(id)));await wait(100); }
async function run(name,fn){try{await fn();console.log("ok  "+name);passed++;}catch(e){console.error("FAIL "+name,e.stack);failed++;}}
const elPaths='[data-charge-path="electron"]',ionPaths='[data-charge-path="ion"]';
function near(a,b){assert.ok(Math.abs(a-b)<1e-8, a+" != "+b);}
await run("voltmeter and removed salt bridge prevent sustained reaction; depletion stops progress",()=>{
 let s={...V.createState(),closed:true,load:"voltmeter"};
 assert.equal(V.tick(s,10).extent,0);
 s={...s,load:"lamp",bridgeConnected:false};assert.equal(V.tick(s,10).extent,0);
 s={...s,bridgeConnected:true};near(V.tick(s,10).extent,.2);
 assert.equal(V.tick({...s,extent:.99},10).extent,1);
});
await run("Faraday law accumulates charge across changes in current and pauses",()=>{
 let s={...E.createState(),on:true,I:2,speed:1}; s=E.tick(s,100);
 s=E.tick({...s,I:4},50);
 assert.equal(s.charge,400);assert.equal(s.t,150);
 s=E.tick({...s,on:false},60);assert.equal(s.charge,400);assert.equal(s.t,150);
 const am=E.runAmounts(E.outcome("aq-cuso4"),s);
 near(am.cathode.mass,400/F*63.55/2);near(am.anode.volume,400/F/4*22.7);
});
await run("aqueous iodine is not a gas; alumina carbon anode forms CO₂",()=>{
 const r=E.outcome("aq-ki"), a=E.amounts(r,F,2);
 assert.equal(r.anode.kind,"solute");assert.equal(a.anode.volume,undefined);near(a.anode.mass,253.8);
 const c=E.outcome("molten-al2o3");assert.equal(c.anode.product,"CO₂");assert.match(c.anode.eq,/C\(s\)/);
});
await run("empty fuel tank stops output and water accounting exactly at exhaustion",()=>{
 let s={...G.createState(),tank:.12,fuelFlow:100,o2Flow:100};
 s=G.tick(s,120);near(s.water,10);assert.equal(s.tank,0);assert.equal(G.output(s).current,0);
 const stopped=G.tick(s,100);assert.deepEqual(stopped,s);assert.ok(G.output({...s,tank:1}).lit);
 assert.equal(G.output({...s,tank:1,fuelFlow:0}).current,0);
});
await run("Daniell circuit: lens isolation, bridge interruption, focus, and high-resistance meter",async()=>{
 await mount(Voltaic,"voltaic-cell");await click("connect");assert.ok(count(elPaths));assert.ok(count(ionPaths));
 await click("lens-electrons");assert.ok(count(elPaths));assert.equal(count(ionPaths),0);
 await click("lens-ions");assert.equal(count(elPaths),0);assert.ok(count(ionPaths));
 await click("bridge-toggle");assert.equal(count(ionPaths),0);assert.equal($(T("lamp")).getAttribute("data-on"),"0");
 await click("bridge-toggle");await click("lens-all");assert.ok(count(elPaths));
 await click("cell-focus");assert.equal($(T("voltaic-cell")).dataset.focus,"1");assert.ok($(".ec13-readout select"));
 await click("cell-focus");await click("load-voltmeter");assert.equal(count(elPaths),0);assert.equal(count(ionPaths),0);assert.ok($(T("meter")));
 await click("tab-she");assert.ok($(T("stage-she")));assert.equal(count(elPaths),0);assert.equal(count(ionPaths),0);
});
await run("Voltaic guided steps distinguish measuring potential from operating a load",async()=>{
 await mount(Voltaic,"voltaic-cell");await click("ec-mode-learn");await click("learn-next");await click("learn-next");
 assert.ok($(T("meter")));assert.equal(count(elPaths),0);assert.ok(!$(T("eq-anode")));
 await click("learn-next");assert.ok($(T("lamp")));assert.ok(count(elPaths));assert.ok($(T("eq-anode")));
 assert.equal(count(ionPaths),0);await click("learn-next");await click("learn-next");assert.ok(count(ionPaths));
});
await run("Electrolysis retains charge on current change, resets on product change, and isolates paths",async()=>{
 await mount(Electrolytic,"electrolytic-cell");await click("switch");
 const api=globalThis.__EC_ELECTROLYTIC;api.dispatch({type:"patch",patch:{on:false,t:100,charge:200}});await wait();
 api.dispatch({type:"patch",patch:{I:5}});await wait();assert.equal(api.getState().charge,200);
 api.dispatch({type:"patch",patch:{conc:.1}});await wait();assert.equal(api.getState().charge,0);assert.equal(api.getState().on,false);
 await click("switch");await click("lens-ions");assert.equal(count(elPaths),0);assert.ok(count(ionPaths));
 await click("lens-electrons");assert.equal(count(ionPaths),0);assert.equal(count(elPaths),2);
 await click("cell-focus");assert.equal($(T("electrolytic-cell")).dataset.focus,"1");assert.ok($(".ec13-readout input[type=range]"));
});
await run("Fuel cell: emptied tank, refill, oxygen cutoff, ion direction and focus",async()=>{
 await mount(Fuel,"fuel-cell");assert.ok(count(elPaths));assert.ok(count(ionPaths));
 const api=globalThis.__EC_FUEL;api.dispatch({type:"patch",patch:{tank:0}});await wait();assert.equal(count(elPaths),0);assert.equal($(T("lamp")).getAttribute("data-on"),"0");assert.match($(".ec13-status").textContent,/empty/);
 await click("stage-refill");assert.ok(count(elPaths));await click("cut-o2");assert.equal(count(elPaths),0);await click("cut-o2");assert.ok(count(elPaths));
 await click("chip-h2-alk");await click("lens-ions");assert.equal(count(elPaths),0);assert.match($(ionPaths+" > path").getAttribute("d"),/M444/);
 await click("cell-focus");assert.equal($(T("fuel-cell")).dataset.focus,"1");assert.ok($(".ec13-readout select"));
});
await run("Reduced-motion view retains static directional arrows without animated particles",async()=>{
 dom.window.matchMedia = q=>({matches:q.includes("reduced-motion"),addEventListener(){},removeEventListener(){}});
 await mount(Electrolytic,"electrolytic-cell");await click("switch");assert.equal(count(elPaths),2);assert.equal(count(elPaths+" animateMotion"),0);assert.ok($(elPaths+" path[marker-end]"));
});
if(root)root.unmount();
console.log(passed+" Batch 13 checks passed; "+failed+" failed");
if(failed)process.exitCode=1;
