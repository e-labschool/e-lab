import assert from "node:assert/strict";
import {register} from "node:module";
import {readFileSync} from "node:fs";
import {JSDOM} from "jsdom";
import {assignmentRows,taskState,latestAttempts,markText,fileSignatureProblem,fileProblem,assignmentProblem,responseProblem,reviewProblem} from "../src/lib/classroomWorkspaceRules.js";
let count=0;
function test(name,fn){fn();count++;console.log("  ok",name);}
const task={id:"a",submission_mode:"text_or_file",published:true,max_marks:10,due_at:"2026-10-01T00:00:00Z"};
test("status and mark display do not equate submission with graded or independent learning",()=>{
 assert.equal(taskState(task,null,false,new Date("2026-11-01")),"overdue");
 assert.equal(taskState(task,{status:"submitted"},false),"submitted");
 assert.equal(taskState({...task,published:false},null,false),"draft");
 assert.equal(markText(task,{status:"submitted",marks:5}),"—");
 assert.equal(markText(task,{status:"graded",marks:0}),"0 / 10");
 assert.equal(taskState({...task,submission_mode:"completion"},null,true),"done");
});
test("latest attempt never uses a returned prior attempt as the current mark",()=>{
 const attempts=[{assignment_id:"a",student_id:"s",attempt_no:2,status:"submitted"},{assignment_id:"a",student_id:"s",attempt_no:1,status:"returned"}];
 assert.equal(latestAttempts(attempts).get("a|s").attempt_no,2);
 const r=assignmentRows([task],[{student_id:"s"},{student_id:"z"}],[],attempts,new Date("2026-11-01"))[0];assert.equal(r.review,1);assert.equal(r.missing,1);assert.equal(r.completed,1);
});
test("input validation and safe internal links",()=>{
 assert.ok(assignmentProblem({...task,title:"A",kind:"link",link_path:"/admin/users"}));
 assert.ok(assignmentProblem({...task,title:"A",kind:"link",link_path:"/student/learn/../admin"}));
 assert.equal(assignmentProblem({...task,title:"A",kind:"task"}),null);
 assert.ok(responseProblem(task,"",null));assert.ok(reviewProblem(task,"graded",11,""));assert.ok(reviewProblem(task,"returned",null,""));
 assert.equal(reviewProblem(task,"graded",0,""),null);
 assert.ok(fileProblem(new File(["%PDF-"],"fake.png",{type:"application/pdf"})));
});
assert.equal(await fileSignatureProblem(new File(["%PDF-1.7"],"task.pdf",{type:"application/pdf"})),null);
assert.ok(await fileSignatureProblem(new File(["<html>"],"task.pdf",{type:"application/pdf"})));
console.log("  ok file signatures and extension");count++;
const sql=readFileSync(new URL("../supabase/migrations/classroom_workspace_incremental.sql",import.meta.url),"utf8");
test("migration contract: private bucket, authenticated read, RPC-only evidence and teacher ownership",()=>{
 assert.match(sql,/begin;[\s\S]*commit;/);
 assert.match(sql,/classroom_submissions enable row level security/);
 assert.match(sql,/revoke all on public.classroom_submissions from public, anon, authenticated/);
 assert.match(sql,/grant select on public.classroom_submissions to authenticated/);
 assert.match(sql,/values\('classroom-files','classroom-files',false,15728640/);
 assert.match(sql,/classroom_files_guard_update[\s\S]*bucket_id<>'classroom-files'/);
 assert.match(sql,/not public.classroom_member\(a.class_id\)/);
 assert.match(sql,/not public.classroom_owns\(a.class_id\)/);
 assert.match(sql,/p_marks>a.max_marks/);
 assert.match(sql,/pg_advisory_xact_lock/);
 assert.match(sql,/public.classroom_role\(\) is distinct from 'student'/);
 assert.match(sql,/attempts_n>12/);
 assert.doesNotMatch(sql,/grant\s+(all|insert|update|delete)[^;]*on public\.classroom_submissions/i);
 assert.doesNotMatch(sql,/learning_progress|practice_attempts/);
});

// Mock transport for UI/workflow integration. This is NOT a PostgreSQL or RLS simulator.
const dom=new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>",{url:"https://e-lab.school",pretendToBeVisual:true});
for(const k of ["window","document","HTMLElement","HTMLInputElement","HTMLTextAreaElement","HTMLSelectElement","HTMLDialogElement","Node","MouseEvent","KeyboardEvent","Event","MutationObserver","localStorage","sessionStorage","getComputedStyle"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
Object.defineProperty(globalThis,"navigator",{value:dom.window.navigator,configurable:true});
window.confirm=()=>true;window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
const resourceId="12345678-1234-1234-1234-123456789abc";
let actor="teacher",migrated=true,sequence=0;const cls={id:"class-1",user_id:"teacher",name:"DP1 Chemistry",section:"A",join_code:"K7M2QX",join_open:true,curriculum_id:"ib-dp"};
const roster=[{student_id:"student",full_name:"Example Student",level:"HL",joined_at:"2026-12-01T10:00:00Z"}];
const db={teacher_classes:[cls],class_assignments:[],assignment_progress:[],classroom_submissions:[],class_members:[{class_id:cls.id,student_id:"student"}],learn_pages:[{id:"cms-1",title:"Acid and base theories",lesson_code:"R3.1.1",level:"SL & HL",status:"published",display_order_hl:1}]};
const files=new Map();
class Query{
 constructor(table){this.table=table;this.filters=[];this.op="read";this.start=0;this.end=Infinity;this.one=false;this.head=false;}
 select(_cols,opts){this.head=!!opts?.head;return this;}
 eq(k,v){this.filters.push(r=>r[k]===v);return this;}
 in(k,v){this.filters.push(r=>v.includes(r[k]));return this;}
 order(){return this;}
 limit(n){this.end=n-1;return this;}
 range(a,b){this.start=a;this.end=b;return this;}
 insert(row){this.op="insert";this.row=row;return this;}
 update(row){this.op="update";this.row=row;return this;}
 delete(){this.op="delete";return this;}
 upsert(row){this.op="insert";this.row=row;return this;}
 single(){this.one=true;return this;}
 then(resolve,reject){return Promise.resolve().then(()=>this.execute()).then(resolve,reject);}
 execute(){
  if(!migrated&&this.table==="classroom_submissions")return {error:{code:"PGRST205",message:"Missing table"}};
  const source=db[this.table]||[];let scoped=source;
  if(actor==="student"&&this.table==="class_assignments") scoped=source.filter(r=>r.published&&db.class_members.some(m=>m.class_id===r.class_id&&m.student_id===actor));
  if(actor==="student"&&this.table==="classroom_submissions")scoped=source.filter(r=>r.student_id===actor);
  if(actor==="student"&&this.table==="assignment_progress")scoped=source.filter(r=>r.student_id===actor);
  let rows=scoped.filter(r=>this.filters.every(fn=>fn(r)));
  if(this.op==="insert"){let row={id:"id-"+(++sequence),created_at:new Date().toISOString(),...this.row};source.push(row);rows=[row];}
  if(this.op==="update")rows.forEach(r=>Object.assign(r,this.row));
  if(this.op==="delete"){db[this.table]=source.filter(r=>!rows.includes(r));}
  rows=rows.slice(this.start,this.end+1);
  return {data:this.head?null:this.one?rows[0]:rows.map(r=>({...r})),error:null};
 }
}
globalThis.__classroomDb={
 from:t=>new Query(t),
 auth:{getUser:async()=>({data:{user:{id:actor}},error:null})},
 storage:{from:()=>({upload:async(path,file)=>{files.set(path,file);return {data:{path},error:null};},remove:async(paths)=>{for(const p of paths)files.delete(p);return {data:[],error:null};},download:async(path)=>({data:files.get(path),error:files.has(path)?null:{message:"Not found"}})})},
 rpc:(name,args)=>{
  if(name==="classroom_assignable_resources")return {range:async()=>({data:[{id:resourceId,title:"Acid base worksheet",resource_type:"Worksheet",topic:"R3.1",level:"SL & HL"}],error:null})};
  return (async()=>{switch(name){
   case "class_roster":return {data:roster,error:null};
   case "my_classes":return {data:db.class_members.some(m=>m.student_id===actor)?[{class_id:cls.id,name:cls.name,section:cls.section,teacher_name:"Example Teacher"}]:[],error:null};
   case "join_class":return {data:{class_id:cls.id,name:cls.name},error:null};
   case "submit_classroom_work":{const prev=db.classroom_submissions.filter(r=>r.assignment_id===args.p_assignment&&r.student_id===actor);const row={id:"sub-"+(++sequence),assignment_id:args.p_assignment,student_id:actor,attempt_no:prev.length+1,status:"submitted",response_text:args.p_text,file_path:args.p_file,file_name:args.p_name,submitted_at:new Date().toISOString(),marks:null,feedback:null};db.classroom_submissions.push(row);return {data:row,error:null};}
   case "review_classroom_work":{const row=db.classroom_submissions.find(r=>r.id===args.p_submission);Object.assign(row,{status:args.p_status,marks:args.p_marks,feedback:args.p_feedback,annotations:args.p_notes,reviewed_at:new Date().toISOString()});return {data:row,error:null};}
   default:throw new Error("Not mocked "+name);
  }})();
 }
};
register("./jsx-loader-hooks.mjs",import.meta.url);register("./classroom-workspace-loader-hooks.mjs",import.meta.url);
const React=(await import("react")).default;
const {createRoot}=await import("react-dom/client");
const {MemoryRouter}=await import("react-router-dom");
const {default:Teacher}=await import("../src/pages/teacher/TeacherClasses.jsx");
const {default:Student}=await import("../src/pages/student/StudentClasses.jsx");
const svc=await import("../src/lib/classroomWorkspaceService.js");
const h=React.createElement;let root;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label){for(let i=0;i<100;i++){if(fn())return;await wait(20);}throw Error("Timed out: "+label+"\n"+document.body.textContent?.slice(0,1200));}
const btn=text=>[...document.querySelectorAll("button")].find(b=>b.textContent.trim()===text);
const has=text=>document.body.textContent.includes(text);
async function click(text){await until(()=>btn(text)&&!btn(text).disabled,"button "+text);btn(text).click();await wait(50);}
function input(label,value){const el=[...document.querySelectorAll("label")].find(l=>l.firstElementChild?.textContent===label)?.querySelector("input,textarea,select");assert.ok(el,"field "+label);const proto=el.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:el.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(el,value);el.dispatchEvent(new Event(el.tagName==="SELECT"?"change":"input",{bubbles:true}));}
async function mount(role,url){root?.unmount();actor=role;root=createRoot(document.querySelector("#root"));root.render(h(MemoryRouter,{initialEntries:[url]},h(role==="teacher"?Teacher:Student)));await until(()=>has("DP1 Chemistry"),"workspace");await wait(80);}
await mount("teacher","/teacher/classes");
await click("Assign task");
await until(()=>has("Task title"),"composer");
await until(()=>document.querySelector('select[aria-label="Select activity"] option[value="'+resourceId+'"]'),"resource catalogue");
const activity=document.querySelector('select[aria-label="Select activity"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(activity,resourceId);activity.dispatchEvent(new Event("change",{bubbles:true}));await wait(50);
input("Task title","Acid base investigation");input("Instructions","Explain your observations.");input("Maximum marks (optional)","10");
await wait(100);
await click("Publish to class");
await until(()=>db.class_assignments.length===1&&db.class_assignments[0].published,"published");
const taskId=db.class_assignments[0].id;
assert.equal(db.class_assignments[0].link_path,"/student/resources/assigned-"+resourceId);assert.equal(files.size,0);
await until(()=>has("Student submissions"),"task detail");
console.log("  ok teacher publishes from the real classroom composer");count++;

await mount("student","/student/classes");
await until(()=>has("Acid base investigation"),"assigned task");
await click("Open task");
await until(()=>has("Your response"),"response form");
assert.equal(document.querySelector("input[type=file]"),null);assert.ok(document.querySelector('a[href="/student/resources/assigned-'+resourceId+'"]'));
input("Written response","The acid transfers a proton to a base.");
await wait(100);await click("Submit to teacher");
await until(()=>db.classroom_submissions.length===1,"submission");
await until(()=>has("Your submission"),"submitted work");
assert.ok(has("Submitted"));console.log("  ok student receives and submits written work");count++;

await mount("teacher","/teacher/classes?class="+cls.id+"&view=tasks&task="+taskId);
await click("Review");
await until(()=>has("Review Example Student"),"review");
assert.ok(has("The acid transfers a proton to a base."));
input("Feedback","Please include a conjugate pair.");
await wait(100);await click("Return for revision");
await until(()=>db.classroom_submissions[0].status==="returned","returned");
console.log("  ok teacher requests revision with feedback");count++;

await mount("student","/student/classes?class="+cls.id+"&view=tasks&task="+taskId);
await until(()=>has("Submit revised work"),"revision form");assert.ok(has("Please include a conjugate pair."));
input("Written response","HCl donates H+ and forms Cl−.");
await wait(100);await click("Submit to teacher");
await until(()=>db.classroom_submissions.length===2,"second attempt");
assert.equal(db.classroom_submissions[0].status,"returned");console.log("  ok revised work preserves the first attempt");count++;

await mount("teacher","/teacher/classes?class="+cls.id+"&view=tasks&task="+taskId);
await click("Review");await until(()=>has("Attempt 2"),"latest attempt");
input("Marks out of 10","9");input("Feedback","Good explanation; add state symbols.");
await click("Add comment");input("Page or question","Q2");input("Comment","Show the state symbol for chloride.");
await wait(100);await click("Release feedback & marks");
await until(()=>db.classroom_submissions[1].status==="graded","marked");
assert.equal(db.classroom_submissions[1].marks,9);
await click("Marks & feedback");await until(()=>has("9 / 10"),"gradebook");
console.log("  ok teacher releases marks and sees them in the gradebook");count++;

await mount("student","/student/classes?class="+cls.id+"&view=marks");
await until(()=>has("9 / 10"),"student marks");await click("Feedback");
await until(()=>has("Good explanation; add state symbols."),"released feedback");
assert.ok(has("Show the state symbol for chloride."));
console.log("  ok student sees their released mark and comments");count++;

// Reuse the same reference for multiple tasks; reject all newly uploaded files.
root.unmount();root=null;actor="teacher";
const pdf=new File(["%PDF-1.7\nworksheet"],"worksheet.pdf",{type:"application/pdf"});
const fields={title:"Worksheet",kind:"resource",link_path:"/student/resources/assigned-"+resourceId,submission_mode:"text",max_marks:5,publish:true};
await assert.rejects(()=>svc.createClassroomTask(cls.id,fields,pdf),/uploads are not enabled/);
const created=await svc.createClassroomTask(cls.id,fields,null);
assert.equal(created.link_path,db.class_assignments[0].link_path);assert.equal(files.size,0);
actor="student";
await assert.rejects(()=>svc.submitClassroomTask(created,"answer",pdf),/uploads are not enabled/);
const newAttempt=await svc.submitClassroomTask(created,"answer",null);
assert.equal(newAttempt.file_path,null);assert.equal(files.size,0);assert.equal(newAttempt.status,"submitted");
console.log("  ok same original resource reference, no new storage objects, written response only");count++;
migrated=false;assert.equal(await svc.classroomReady(),false);console.log("  ok missing migration detected (legacy fallback)");count++;
console.log("\n"+count+" classroom workflow checks passed (mock transport, not live RLS/browser geometry).");
process.exit(0);
