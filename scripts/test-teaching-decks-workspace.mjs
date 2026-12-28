#!/usr/bin/env node
// Real admin workspace and folder browser DOM, using the local test-only
// Supabase harness. This does not contact production or measure CSS geometry.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { register } from "node:module";
const env = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url:"http://localhost/",pretendToBeVisual:true});
for(const name of ["window","document","HTMLElement","HTMLInputElement","HTMLSelectElement","Node","MouseEvent","KeyboardEvent","Event","MutationObserver","getComputedStyle","localStorage","sessionStorage"]){
  Object.defineProperty(globalThis,name,{value:env.window[name],configurable:true});
}
window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
globalThis.IS_REACT_ACT_ENVIRONMENT=false;
window.__mockLatency=0;
register("./auth-signup-loader-hooks.mjs",import.meta.url);
globalThis.__authTestSupabase=(await import("./harness/mock-supabase.js")).supabase;
const React=(await import("react")).default;
const {createRoot}=await import("react-dom/client");
const {MemoryRouter,Routes,Route,Link}=await import("react-router-dom");
const {AuthProvider}=await import("../src/context/AuthContext.jsx");
const {SettingsProvider}=await import("../src/context/SettingsContext.jsx");
const {default:ProtectedRoute}=await import("../src/components/auth/ProtectedRoute.jsx");
const {default:Workspace}=await import("../src/pages/admin/TeachingDecksWorkspace.jsx");
const {default:LibraryBrowser}=await import("../src/components/lesson-library/LibraryBrowser.jsx");
const {default:ScheduleLibrarySession}=await import("../src/pages/teacher/ScheduleLibrarySession.jsx");
const h=React.createElement;
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,msg)=>{for(let i=0;i<80;i++){if(fn())return;await wait(25);}assert.fail(msg);};
const findButton=(text,scope=document)=>[...scope.querySelectorAll("button")].find(b=>b.textContent.trim()===text);
const click=async el=>{assert.ok(el);el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,button:0}));await wait(45);};
let root;
const mount=async(role,path,routes)=>{
  localStorage.setItem("mock-role",role);
  root=createRoot($("#root"));root.render(h(MemoryRouter,{initialEntries:[path]},h(AuthProvider,null,h(SettingsProvider,null,h(Routes,null,...routes.map(r=>React.cloneElement(r,{element:h(ProtectedRoute,{role},r.props.element)})))))));
  await wait(100);
};
const unmount=()=>{root.unmount();};
const make=(id,folder,name,role)=>({id,import_id:"batch",curriculum:"ib-dp",subject:"Chemistry",relative_path:folder+"/"+name,filename:name,extension:"pdf",folder_path:folder,session_path:folder,role,level:"SL & HL",syllabus_code:folder.includes("S1.2")?"S1.2":"S1.1",preview_count:2,source_ready:true,download_allowed:false});
const folder1="Structure 1/S1.1 - Matter/Matter and classification/Session 1 - Introduction";
const folder2="Structure 1/S1.2 - Atoms/Session 2 - Nucleus";
const db=window.__mockDb.get();
db.lesson_library_files=[make("slide1",folder1,"PPT-SL&HL - Session 1.pdf","slides"),make("work1",folder1,"WS-SL&HL - Session 1.pdf","worksheet"),make("slide2",folder2,"PPT-SL&HL - Session 2.pdf","slides"),make("work2",folder2,"WS-SL&HL - Session 2.pdf","worksheet")];
db.lesson_library_imports=[{id:"batch",curriculum:"ib-dp",subject:"Chemistry",label:"Structure 1",expected_files:4,status:"published",access_tier:"free"}];
db.teacher_classes=[{id:"class-1",user_id:"u-teacher",name:"DP1",section:"A",curriculum_id:"ib-dp",created_at:"2026-01-01"}];
window.__mockDb.persist();

// Admin default route: folders and ZIP, plus preserved editable deck system.
const adminRoutes=[h(Route,{key:"d",path:"/admin/decks",element:h(Workspace)}),h(Route,{key:"l",path:"/admin/lesson-library",element:h(Workspace)})];
await mount("admin","/admin/decks",adminRoutes);
await until(()=>findButton("Upload folder")&&!findButton("Upload folder").disabled,"folder upload ready");
assert.ok(findButton("Upload ZIP"));
assert.ok($('[webkitdirectory]'));
await click(findButton("Structure 1"));
assert.ok([...document.querySelectorAll("button")].some(b=>b.textContent.includes("S1.1 ·")));
assert.ok(!findButton("Upload folder"));
await click([...document.querySelectorAll("button")].find(b=>b.textContent.includes("S1.1 ·")));
await until(()=>findButton("Upload folder")&&!findButton("Upload folder").disabled,"subtopic opens its folder");
const topicCard=$$('[data-testid="admin-folder-child"]').find(b=>b.textContent.includes("Matter and classification"));
await click(topicCard);
assert.equal($('[data-testid="admin-open-folder"]').textContent,"Matter and classification");
await click($$('[data-testid="admin-folder-child"]').find(b=>b.textContent.includes("Session 1 - Introduction")));
assert.ok($('[data-testid="admin-folder-files"]').textContent.includes("PPT-SL&HL - Session 1.pdf"));
const droppedFile={name:"ET - New.pdf",size:20,type:"application/pdf"};
const drop=new Event("drop",{bubbles:true,cancelable:true});
Object.defineProperty(drop,"dataTransfer",{value:{types:["Files"],files:[droppedFile],items:[]}});
$('[data-testid="admin-folder-drop"]').dispatchEvent(drop);
await until(()=> $('[data-testid="admin-upload-review"]'),"drop review");
assert.ok($('[data-testid="admin-upload-review"]').textContent.includes(folder1+"/ET - New.pdf"));
assert.equal(db.lesson_library_files.length,4,"no writes before review confirmation");
await click(findButton("Cancel",$('[data-testid="admin-upload-review"]')));
await click($('[aria-label="Up one folder"]'));
await until(()=> $('[data-testid="admin-open-folder"]').textContent==="Matter and classification","topic opens again");
await click($('[aria-label="Up one folder"]'));
const entryFile=name=>({name,isFile:true,file:ok=>ok({name,size:20,type:"application/pdf"})});
const entryDir=(name,children)=>({name,isDirectory:true,createReader(){let done=false;return {readEntries(ok){ok(done?[]:children);done=true;}}}});
const newTopic=entryDir("Matter and classification",[entryDir("Session 2",[entryFile("PPT.pdf")]),entryDir("Session 3",[entryFile("WS.pdf")])]);
const folderDrop=new Event("drop",{bubbles:true,cancelable:true});
Object.defineProperty(folderDrop,"dataTransfer",{value:{types:["Files"],files:[],items:[{kind:"file",webkitGetAsEntry:()=>newTopic}]}});
$('[data-testid="admin-folder-drop"]').dispatchEvent(folderDrop);
await until(()=> $('[data-testid="admin-upload-review"]'),"nested folder drop review");
assert.ok($('[data-testid="admin-upload-review"]').textContent.includes("Structure 1/S1.1 - Matter/Matter and classification/Session 2/PPT.pdf"));
assert.ok($('[data-testid="admin-upload-review"]').textContent.includes("Structure 1/S1.1 - Matter/Matter and classification/Session 3/WS.pdf"));
assert.equal(db.lesson_library_files.length,4);
await click(findButton("Cancel",$('[data-testid="admin-upload-review"]')));
await click($$('[data-testid="admin-folder-child"]').find(b=>b.textContent.includes("Matter and classification")));
await click($$('[data-testid="admin-folder-child"]').find(b=>b.textContent.includes("Session 1 - Introduction")));
await click(findButton("Manage import",$('[data-testid="admin-folder-files"]')));
await until(()=>$("#root").textContent.includes("4/4 ready"),"import batch ready");
await click(findButton("Keep original hierarchy"));
await until(()=>findButton("Upload folder")&&!findButton("Upload folder").disabled,"original hierarchy ready");
assert.ok($$('[data-testid="admin-folder-child"]').some(b=>b.textContent.includes("Structure 1")));
// Confirm a real nested upload through the mocked Storage + DB. Index text
// files deliberately bypass PDF canvas rendering, which jsdom cannot perform.
await click(findButton("Structure 1"));
await click($$("button").find(b=>b.textContent.includes("S1.1 ·")));
const actual=name=>({name,isFile:true,file:ok=>ok(new File(["Index of teaching materials"],name,{type:"text/plain"}))});
const uploadTree=entryDir("Matter and classification",[entryDir("Session 2",[actual("INDEX.txt")]),entryDir("Session 3",[actual("INDEX.txt")])]);
const realDrop=new Event("drop",{bubbles:true,cancelable:true});
Object.defineProperty(realDrop,"dataTransfer",{value:{types:["Files"],files:[],items:[{kind:"file",webkitGetAsEntry:()=>uploadTree}]}});
$('[data-testid="admin-folder-drop"]').dispatchEvent(realDrop);
await until(()=> $('[data-testid="admin-upload-review"]'),"real folder upload review");
await click(findButton("Upload as draft"));
await until(()=>$("#root").textContent.includes("Draft imported."),"draft import finished: "+$("#root").textContent);
const added=db.lesson_library_files.filter(f=>f.import_id!=="batch");
assert.equal(added.length,2);
assert.ok(added.every(f=>f.source_ready&&f.syllabus_code==="S1.1"&&f.role==="index"));
assert.deepEqual(added.map(f=>f.session_path).sort(),["Structure 1/S1.1 - Matter/Matter and classification/Session 2","Structure 1/S1.1 - Matter/Matter and classification/Session 3"]);
assert.ok(db.lesson_library_imports.find(b=>b.id===added[0].import_id).status!=="published");
await until(()=>$$('[data-testid="admin-folder-child"]').some(b=>b.textContent.includes("Matter and classification")),"new folders refreshed");
await click($$('[data-testid="admin-folder-child"]').find(b=>b.textContent.includes("Matter and classification")));
assert.ok($$('[data-testid="admin-folder-child"]').some(b=>b.textContent.includes("Session 2")));
assert.ok($$('[data-testid="admin-folder-child"]').some(b=>b.textContent.includes("Session 3")));
await click(findButton("Editable decks"));
await until(()=> $('[data-testid="admin-deck-import"]')&&!$('[data-testid="admin-deck-import"]').closest("[hidden]"),"editable legacy deck import");
assert.ok($('[data-testid="admin-deck-new"]'));
assert.ok($('[data-testid="admin-lesson-library"]').closest("[hidden]"));
await click(findButton("Session folders"));
await until(()=>!$('[data-testid="admin-lesson-library"]').closest("[hidden]"),"return to folder workspace");
assert.ok(!$('[data-testid="admin-lesson-library"]').closest("[hidden]"));
assert.ok($('[data-testid="admin-deck-import"]').closest("[hidden]"));
unmount();
await mount("admin","/admin/lesson-library",adminRoutes);
await until(()=>findButton("Upload ZIP")&&!findButton("Upload ZIP").disabled,"old route opens same folder workspace");
assert.ok($('[data-testid="teaching-decks-workspace"]'));
unmount();
console.log("PASS: admin folder and ZIP controls, nested drop and confirmed draft import, folder refresh, editable import, compatible old URL.");
// Restore the original test fixture for the teacher checks (not live data).
db.lesson_library_files=db.lesson_library_files.filter(f=>f.import_id==="batch");
db.lesson_library_imports=db.lesson_library_imports.filter(b=>b.id==="batch");window.__mockDb.persist();

// Same indexed session in both workflows. Instant Teach links to the protected
// presenter without a class/date or schedule RPC, and restores last folder.
const teacherRoutes=[
  h(Route,{key:"teach",path:"/teacher/teach",element:h(LibraryBrowser)}),
  h(Route,{key:"present",path:"/teacher/lesson-library/:id/present",element:h(Link,{to:"/teacher/teach"},"Exit test presenter")}),
  h(Route,{key:"plan",path:"/teacher/class-planner/library",element:h(ScheduleLibrarySession)})
];
await mount("teacher","/teacher/teach",teacherRoutes);
await until(()=>findButton("Topic-wise"),"syllabus navigator loaded");
await click(findButton("Topic-wise"));
await click(findButton("Atomic structure"));
await until(()=>$("#root").textContent.includes("Session 2 - Nucleus")&&!$("#root").textContent.includes("Session 1 - Introduction"),"topic alias resolves exact session");
await click(findButton("Folders"));
await until(()=>findButton("S1.2 - Atoms"),"original folder tree is still available");
await click(findButton("Syllabus-wise"));
await click([...document.querySelectorAll("button")].find(b=>b.textContent.includes("S1.2")&&b.textContent.includes("The nuclear atom")));
await until(()=>$("#root").textContent.includes("Session 2 - Nucleus"),"session shows");
assert.ok(!$("#root").textContent.includes("Session 1 - Introduction"));
assert.equal($$('[data-testid="schedule-session"]').length,0);
const start=$$('a').find(a=>a.textContent.includes("Teach now"));
assert.equal(start?.getAttribute("href"),"/teacher/lesson-library/slide2/present?deck=all");
assert.ok(!$("#root").textContent.includes("Select class"));
assert.ok($$("a").some(a=>a.textContent.trim()==="Schedule"&&a.href.includes("session=")));
const direct=$$("a").find(a=>a.textContent.trim()==="Schedule").getAttribute("href");
assert.equal($$("a").find(a=>a.textContent.trim()==="PPT only").getAttribute("href"),"/teacher/lesson-library/slide2/present?deck=single");
const folder=$('[data-testid="topic-folder"]'); assert.equal(folder.getAttribute("aria-expanded"),"true");
await click(folder); assert.ok(!$("#root").textContent.includes("Session 2 - Nucleus"));
await click(folder); assert.ok($("#root").textContent.includes("Session 2 - Nucleus"));
await click($$("a").find(a=>a.textContent.includes("Teach now")));
await until(()=>$$("a").some(a=>a.textContent==="Exit test presenter"),"presentation route");
await click($$("a").find(a=>a.textContent==="Exit test presenter"));
await until(()=>[...document.querySelectorAll("button")].find(b=>b.textContent.includes("S1.2")&&b.textContent.includes("The nuclear atom"))&&$("#root").textContent.includes("Session 2 - Nucleus"),"saved browse state");
assert.ok(!$("#root").textContent.includes("Session 1 - Introduction"));
assert.equal((db.class_plans||[]).length,0);
unmount();
console.log("PASS: instant presentation uses the same protected file, no class or date, folder restored on exit.");

await mount("teacher",direct,teacherRoutes);
await until(()=> $('[data-testid="schedule-dialog"]'),"direct schedule dialog");
assert.ok($('[data-testid="schedule-dialog"]').textContent.includes("Session 2 - Nucleus"));
assert.equal($("#schedule-class").value,"class-1");
unmount();
await mount("teacher","/teacher/class-planner/library?date=2027-01-05",teacherRoutes);
await until(()=>$$('[data-testid="topic-folder"]').length===2,"planner shows both topic folders independently");
assert.ok(!$$("a").some(a=>a.textContent.includes("Teach now")));
await click([...document.querySelectorAll("button")].find(b=>b.textContent.includes("S1.2")&&b.textContent.includes("The nuclear atom")));
await click($('[data-testid="schedule-session"]'));
await until(()=> $('[data-testid="schedule-dialog"]'),"class/date schedule dialog");
assert.ok($("#schedule-class"));
assert.ok($("#root").textContent.includes("Session 2 - Nucleus"));
assert.ok($("#root").textContent.includes("2 linked teaching resources"));
assert.equal($("#schedule-class").value,"class-1");
assert.equal($("#schedule-date").value,"2027-01-05");
const scheduleForm=$('[data-testid="schedule-dialog"] form');
scheduleForm.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
await until(()=> $('[data-testid="schedule-success"]'),"session scheduled");
assert.equal(db.class_plans.length,1);
assert.equal(db.class_plans[0].class_group,"DP1 · A");
assert.equal(db.class_plans[0].planned_date,"2027-01-05");
assert.deepEqual(db.lesson_blocks.map(b=>b.content.open.id).sort(),["slide2","work2"]);
assert.equal(db.lesson_library_files.length,4,"same resources; no file duplication");
unmount();
console.log("PASS: Class Planner opens scheduling for the exact same session and linked resources.");
console.log("All Teaching Decks workspace integration checks passed.");
