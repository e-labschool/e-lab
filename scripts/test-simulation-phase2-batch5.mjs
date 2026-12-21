import assert from "node:assert/strict";
import { PLANES, project, planeDirection } from "../src/engines/shared-3d/projection.js";
import { sliceOrbital } from "../src/engines/hybridisation-explorer/scene/orbitalSlice.js";
import { buildSlots } from "../src/engines/vsepr-explorer-3d/model/geometry.js";
import { createEngine, stepEngine, cubeHalf } from "../src/engines/bonding-visualizer/scene/metallicScene.js";

for(const plane of Object.keys(PLANES)){
  for(const angle of [0,.5,1,2,3,5]){
    const d=planeDirection(angle,plane), q=project(d,plane);
    assert.ok(Math.abs(q[0]-Math.cos(angle))<1e-12);
    assert.ok(Math.abs(q[1]-Math.sin(angle))<1e-12);
    assert.ok(Math.abs(q[2])<1e-12);
  }
}
const s={terms:[["s",1]],cls:"s",R:1,K:1};
const p={terms:[["px",1]],cls:"p",R:1,K:1};
assert.ok(sliceOrbital(s,[0,0,0,1],"xy").pos);
assert.equal(sliceOrbital(s,[0,0,0,1],"xy").neg,"");
const pxy=sliceOrbital(p,[0,0,0,1],"xy");
assert.ok(pxy.pos&&pxy.neg);
assert.ok(!pxy.pos.includes("NaN")&&!pxy.neg.includes("NaN"));
const pyz=sliceOrbital(p,[0,0,0,1],"yz");
assert.ok([...pyz.pos.matchAll(/-?\d+\.\d+/g)].every(m=>Math.abs(Number(m[0]))<1e-6));
const water=buildSlots(2,2);assert.deepEqual(water.roles,["bond","bond","lp","lp"]);
const [a,b]=water.dirs;const deg=Math.acos(a.reduce((v,x,i)=>v+x*b[i],0))*180/Math.PI;assert.ok(Math.abs(deg-104.5)<1e-8);
const eng=createEngine();
for(const stage of ["place","releasing","released","forming","lattice"]){
  const e=stepEngine(eng,{atomPos:[0,0,0,1,1,1],sitePos:[-1,0,0,1,0,0],n:2,v:2,stage,p:1,time:0,H:cubeHalf(2),u:1});
  assert.equal(e.n,2);assert.equal(e.nElec,4);
  assert.ok(Array.from(e.corePos.slice(0,6)).every(Number.isFinite));
}
console.log("Batch 5: projection bases, phase slices, VSEPR model angles and metallic charge/particle counts passed.");
