import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const css=read("src/styles/index.css"), system=read("src/styles/design-system.css");
const colors=(name)=>[...css.matchAll(new RegExp("--color-"+name+":\\s*(#[0-9a-f]{6});","gi"))].map(m=>m[1]);
function luminance(hex) {
  return [.2126,.7152,.0722].reduce((sum,w,i)=>{
    const x=parseInt(hex.slice(i*2+1,i*2+3),16)/255;
    return sum+w*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  },0);
}
function ratio(a,b) { const [lo,hi]=[luminance(a),luminance(b)].sort((a,b)=>a-b); return (hi+.05)/(lo+.05); }
let checks=0;
for(const [i,theme] of ["light","dark","local light"].entries()){
  const paper=colors("paper")[i],white=colors("paper-raised")[i];
  for(const surface of [paper,white]) {
    for(const text of ["ink","ink-soft","ink-faint"]){
      assert.ok(ratio(colors(text)[i],surface)>=4.5,theme+" "+text);checks++;
    }
    assert.ok(ratio(colors("control-line")[i],surface)>=3,theme+" control border");checks++;
    assert.ok(ratio(colors("indigo")[i],surface)>=3,theme+" focus");checks++;
  }
  assert.ok(ratio("#FFFFFF",colors("action-indigo")[i])>=4.5,theme+" primary");checks++;
  for(const tone of ["indigo","amber","teal","violet","green","coral"]){
    assert.ok(ratio(colors(tone)[i],colors(tone+"-soft")[i])>=4.5,theme+" "+tone+" badge");checks++;
  }
}
assert.ok(ratio("#FFFFFF","#A5362A")>=4.5);checks++;
assert.match(read("src/main.jsx"),/import "\.\/styles\/design-system\.css"/);checks++;
for(const [component,cls] of [["Button","elab-button"],["Card","elab-card"],["Badge","elab-badge"],["EmptyStatePanel","elab-empty-state"],["LoadingState","elab-loading-state"]]){
  assert.ok(read("src/components/ui/"+component+".jsx").includes(cls));
  assert.ok(system.includes("."+cls));checks++;
}
assert.match(system,/\:focus-visible/);assert.match(system,/prefers-reduced-motion: reduce/);assert.match(system,/@media print/);checks+=3;
console.log(checks+" premium design system checks passed (palette, integration, focus and reduced-motion rules).");
