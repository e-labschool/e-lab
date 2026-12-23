// Dependency-free smoke tests against the actual Learn service, using an in-memory
// Supabase stand-in, and actual action colours. No live RLS or browser claim.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { createLearnFake } from "./learn-fake-supabase.mjs";

globalThis.__finalReleaseDb = createLearnFake({pages:[
  {id:"a",parent_topic:"S1.1",status:"published",display_order:7,display_order_sl:7,display_order_hl:3},
  {id:"b",parent_topic:"S1.1",status:"draft",display_order:8,display_order_sl:8,display_order_hl:4}
]});
registerHooks({resolve(spec,context,next){
  if (spec.endsWith("supabaseClient.js") && context.parentURL?.endsWith("/learnContentService.js"))
    return {url:"data:text/javascript,export const supabase=globalThis.__finalReleaseDb;",shortCircuit:true};
  return next(spec,context);
}});
const {reorderLessons,saveLessonAsDraft,deleteLesson}=await import("../src/lib/learnContentService.js");
const db=globalThis.__finalReleaseDb.db;
await reorderLessons(["b","a"],"SL");
assert.deepEqual(db.learn_pages.map(p=>[p.display_order,p.display_order_sl,p.display_order_hl]),[[2,2,3],[1,1,4]]);
await reorderLessons(["a","b"],"HL");
assert.deepEqual(db.learn_pages.map(p=>[p.display_order_sl,p.display_order_hl]),[[2,1],[1,2]]);
await assert.rejects(()=>reorderLessons(["a","missing"],"SL"),/could not be reordered/);
await saveLessonAsDraft("a");
assert.equal(db.learn_pages[0].status,"draft");
await assert.rejects(()=>saveLessonAsDraft("missing"),/not saved/);
await deleteLesson("b");
assert.equal(db.learn_pages.length,1);
await assert.rejects(()=>deleteLesson("b"),/not deleted/);
console.log("PASS: actual Learn service SL/HL ordering, zero-row rejection, draft save and deletion");
const css=readFileSync(new URL("../src/styles/index.css",import.meta.url),"utf8");
const luminance=(hex)=>hex.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);
const tokens=[...css.matchAll(/(--color-action-[\w-]+):\s*#([a-f\d]{6})/gi)];
assert.equal(tokens.length,18);
for(const [,name,hex] of tokens) assert.ok(1.05/(luminance(hex)+.05)>=4.5,name+" white text contrast");
console.log("PASS: all 18 declared light, dark and embedded action-colour values meet 4.5:1 against white");
