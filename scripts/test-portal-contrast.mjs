// Verify the exact palette used by the shared nav and welcome actions.
// This is a token-level contrast check, not a rendered-page accessibility audit.
import fs from "node:fs";
import assert from "node:assert/strict";
const css = fs.readFileSync(new URL("../src/styles/index.css", import.meta.url), "utf8");
const colors = (name) => [...css.matchAll(new RegExp("--color-" + name + ":\\s*(#[0-9a-f]{6});", "gi"))].map(m => m[1]);
function luminance(hex) {
  const linear=v=>v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4;
  return [0.2126,0.7152,0.0722].reduce((sum,w,i)=>sum+w*linear(parseInt(hex.slice(i*2+1,i*2+3),16)/255),0);
}
function ratio(a,b) {
  const [lo,hi]=[luminance(a),luminance(b)].sort((a,b)=>a-b);
  return (hi+0.05)/(lo+0.05);
}
for(const tone of ["indigo","teal","amber","green","violet"]){
  const accent=colors(tone), muted=colors(tone+"-soft"), action=colors("action-"+tone);
  for (const [i,theme] of ["light","dark"].entries()) {
    for (const [state,a,b] of [["inactive",accent[i],muted[i]],["active", "#FFFFFF",action[i]]]) {
      const r=ratio(a,b);
      assert.ok(r>=4.5,`${tone}, ${theme}, ${state}: ${r.toFixed(2)}`);
      console.log(`PASS ${tone} ${theme} ${state}: ${r.toFixed(2)}:1`);
    }
  }
}
console.log("20 portal palette checks passed.");
