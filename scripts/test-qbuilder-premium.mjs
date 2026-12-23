import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pageOfQuestions, createPaperActionLock, QUESTION_PAGE_SIZE } from "../src/pages/teacher/qbuilder/lib/workspaceUi.js";
import { filterQuestions, DEFAULT_FILTERS, countActiveFilters } from "../src/pages/teacher/qbuilder/lib/filterQuestions.js";
import { getCurriculumCode, QUESTION_TYPE_MATCHERS, calcTotalMarks } from "../src/pages/teacher/qbuilder/lib/paperUtils.js";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
let n=0;
function check(label, fn) { fn(); n++; console.log("ok",label); }
const make=(i)=>({id:"q"+i,syllabusSection:"Structure",subtopic:i%2?"1.1":"1.2",level:i%2?"SL":"HL",paper:i%2?"Paper 1A":"Paper 2",marks:2,questionType:i%2?"MCQ":"Short Response",difficulty:"Medium",questionText:"Question "+i});
const bank=Array.from({length:61},(_,i)=>make(i+1));
check("pagination preserves every question in the original order",()=>{
  assert.equal(QUESTION_PAGE_SIZE,24);
  const pages=[1,2,3].map(i=>pageOfQuestions(bank,i));
  assert.deepEqual(pages.flatMap(p=>p.items),bank);
  assert.equal(pages[2].first,49);assert.equal(pages[2].last,61);
});
check("pagination clamps empty or invalid pages safely",()=>{
  assert.deepEqual(pageOfQuestions([],99),{page:1,totalPages:1,first:0,last:0,items:[]});
  assert.equal(pageOfQuestions(bank,-2).page,1);assert.equal(pageOfQuestions(bank,99).page,3);assert.equal(pageOfQuestions(bank,NaN).page,1);
});
check("filter semantics unchanged: OR within groups, AND across groups",()=>{
  const filters={...DEFAULT_FILTERS,curriculumCodes:["S1.1","S1.2"],levels:["HL"],papers:["Paper 2"],search:"question 2"};
  const results=filterQuestions(bank,filters,QUESTION_TYPE_MATCHERS);
  assert.ok(results.length>0);assert.ok(results.every(q=>q.level==="HL"&&q.paper==="Paper 2"&&q.questionText.toLowerCase().includes("question 2")));
  assert.equal(countActiveFilters(filters),5);
});
check("rehydrated version codes and totals remain readable",()=>{
  assert.equal(getCurriculumCode({topicCode:"S1.1"}),"S1.1");
  assert.equal(getCurriculumCode({topicCode:"Reactivity 2.2"}),"R2.2");
  assert.equal(getCurriculumCode({syllabusSection:"Structure",subtopic:"3.2"}),"S3.2");
  assert.equal(calcTotalMarks(bank),122);
});
check("paper mutation lock is synchronous and reusable",()=>{
  const lock=createPaperActionLock();assert.equal(lock.active,false);
  assert.equal(lock.acquire(),true);assert.equal(lock.acquire(),false);
  lock.release();assert.equal(lock.acquire(),true);lock.release();
});
const root="src/pages/teacher/qbuilder/";
check("filter state and page live above editor/paper transitions",()=>{
  const app=read(root+"QBuilderApp.jsx");
  assert.match(app,/\[filters, setFilters\]/);assert.match(app,/\[bankPage, setBankPage\]/);
  assert.match(app,/requestedPage=\{bankPage\}/);assert.match(app,/setView\(editorReturn\)/);
});
check("native dialog, labeled checkboxes, shared sortable list",()=>{
  const modal=read(root+"components/WorkspaceDialog.jsx");assert.match(modal,/showModal\(\)/);assert.match(modal,/onCancel=/);assert.match(modal,/aria-labelledby/);
  assert.match(read(root+"components/CheckboxGroup.jsx"),/type="checkbox"/);
  assert.match(read(root+"components/PaperDraftPanel.jsx"),/<DraftQuestionList compact/);
  assert.match(read(root+"components/PaperBuilder.jsx"),/<DraftQuestionList/);
  assert.match(read(root+"components/DraftQuestionList.jsx"),/KeyboardSensor/);
});
check("save/open wait for confirmed server results and original exports retained",()=>{
  assert.match(read(root+"components/PaperWorkspace.jsx"),/if \(await saveCurrentPaper/);
  assert.match(read(root+"components/MyPapersView.jsx"),/if \(await loadPaperIntoDraft/);
  const exports=read(root+"components/ExportControls.jsx");assert.match(exports,/exportPdf/);assert.match(exports,/exportDocx/);assert.match(exports,/window\.print/);
});
check("question copies are custom snapshots, canonical versions remain pinned, no secrets fetch",()=>{
  const ctx=read(root+"context/QBuilderContext.jsx");
  assert.match(ctx,/isCustom: true, isSupabaseQuestion: false/);
  assert.match(ctx,/resolveLatestVersionId\(question.id\)/);
  assert.match(ctx,/if \(!questionVersionId\) throw/);
  assert.doesNotMatch(read(root+"lib/supabaseQuestions.js"),/\.from\(["']question_secrets/);
});
check("responsive sidebars use measured portal header and print chrome stays separate",()=>{
  const css=read(root+"qbuilder.css");
  assert.match(css,/--portal-header-height/);assert.match(css,/@media\(min-width: 900px\)/);assert.match(css,/@media\(min-width: 1280px\)/);
  assert.match(css,/@media print/);assert.match(read(root+"components/PaperWorkspace.jsx"),/qbuilder-print-area light-surface/);
});
const requests=[];
let failId=null, noRowId=null;
register("./qbuilder-workspace-loader-hooks.mjs",import.meta.url);
globalThis.__qbuilderTestDb={
  from(table){
    const request={table,filters:[]};requests.push(request);
    return {
      update(patch){request.patch=patch;return this;},
      delete(){request.deleting=true;return this;},
      eq(key,value){request.filters.push(["eq",key,value]);return this;},
      is(key,value){request.filters.push(["is",key,value]);return this;},
      select(fields){request.fields=fields;return this;},
      async single(){const id=request.filters.find(x=>x[1]==="id")?.[2];return id===failId?{error:new Error("mock denied"),data:null}:id===noRowId?{error:null,data:null}:{error:null,data:{id}};}
    };
  }
};
const service=await import("../src/pages/teacher/qbuilder/lib/paperService.js");
await service.updateCustomItem("custom-1",{id:"custom",questionText:"edited"});
check("custom snapshot update is restricted to unpinned item and confirmed",()=>{
  assert.deepEqual(requests.at(-1).filters,[["eq","id","custom-1"],["is","question_version_id",null]]);
  assert.deepEqual(requests.at(-1).patch,{custom_question:{id:"custom",questionText:"edited"},marks_override:null});
  assert.equal(requests.at(-1).fields,"id");
});
noRowId="missing";
await assert.rejects(()=>service.updateCustomItem("missing",{}),/cannot be edited/);
await assert.rejects(()=>service.updatePaperMeta("missing",{title:"test"}),/not confirmed/);
await assert.rejects(()=>service.removeItem("missing"),/not confirmed/);
n++;console.log("ok denied/no-row updates and deletions never report success");
await service.reorderItems(["item-b","item-a"]);
check("reordering uses persisted item IDs and confirmed positions",()=>{
  assert.deepEqual(requests.slice(-2).map(r=>[r.filters[0][2],r.patch.position]),[["item-b",0],["item-a",1]]);
});
failId="item-a";
await assert.rejects(()=>service.reorderItems(["item-b","item-a"]),/mock denied/);
n++;console.log("ok reorder errors propagate for server reload");
console.log(n+" premium question builder checks passed (pure/static and mocked service; not live database or browser QA).");
