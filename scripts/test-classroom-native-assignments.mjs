import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {register} from "node:module";
import {nativeAssignmentProblem,responseProblem,canWriteResponse,NATIVE_MODES,taskState,markText} from "../src/lib/classroomWorkspaceRules.js";
import {linkFor,assignedResourceId,assignmentLinkProblem} from "../src/lib/classroomRules.js";
const id="12345678-1234-1234-1234-123456789abc";
const path=linkFor("resource",id);
const base={title:"Rates worksheet",kind:"resource",link_path:path,submission_mode:"text",max_marks:10,publish:true};
let checks=0;
function check(name,test){test();checks++;console.log("ok",name);}
check("exact existing resource ID and safe internal route",()=>{
 assert.equal(path,"/student/resources/assigned-"+id);
 assert.equal(assignedResourceId("assigned-"+id),id);
 assert.equal(assignmentLinkProblem(path),null);
 assert.equal(nativeAssignmentProblem(base),null);
 for(const bad of ["/student/resources","/student/learn/assigned-"+id,path+"/",path+"/other","/student/resources/assigned-abc","https://e-lab.school"+path])assert.ok(nativeAssignmentProblem({...base,link_path:bad}),bad);
});
check("new activities are existing e-Lab references only",()=>{
 assert.equal(nativeAssignmentProblem({...base,kind:"lesson",link_path:"/student/learn/"+id}),null);
 assert.equal(nativeAssignmentProblem({...base,kind:"simulation",link_path:"/student/simulations/gas-laws"}),null);
 assert.equal(nativeAssignmentProblem({...base,kind:"practice",link_path:linkFor("practice","new")}),null);
 assert.ok(nativeAssignmentProblem({...base,kind:"practice",link_path:"/student/solve"}));
 assert.ok(nativeAssignmentProblem({...base,kind:"link"}));
 assert.ok(nativeAssignmentProblem({...base,kind:"task"}));
 assert.deepEqual(NATIVE_MODES.map(m=>m[0]),["completion","text"]);
 for(const mode of ["file","text_or_file"])assert.ok(nativeAssignmentProblem({...base,submission_mode:mode}));
});
check("text work, completion and legacy records remain separate",()=>{
 assert.equal(responseProblem(base,"HCl donates H+",null),null);
 assert.ok(responseProblem(base," ",null));
 assert.ok(responseProblem(base,"text",{}));
 assert.ok(responseProblem({...base,submission_mode:"file"},"text",null));
 assert.equal(responseProblem({...base,submission_mode:"text_or_file"},"text",null),null);
 assert.equal(canWriteResponse("completion"),false);
 assert.equal(taskState({...base,published:true,submission_mode:"completion"},null,true),"done");
 assert.equal(markText(base,{status:"graded",marks:8}),"8 / 10");
});
const sql=readFileSync(new URL("../supabase/migrations/classroom_native_assignments_incremental.sql",import.meta.url),"utf8");
check("SQL denies storage insertion/replacement and new evidence files, preserves existing RLS",()=>{
 assert.match(sql,/as restrictive for insert to public\s+with check \(bucket_id <> 'classroom-files'\)/);
 assert.match(sql,/as restrictive for update to public\s+using \(bucket_id <> 'classroom-files'\) with check \(bucket_id <> 'classroom-files'\)/);
 assert.match(sql,/if p_file is not null or p_name is not null then raise exception/);
 assert.match(sql,/before insert or update on public.classroom_submissions/);
 assert.match(sql,/before insert or update on public.class_assignments/);
 assert.match(sql,/r.status='published' and r.audience in \('student','both'\) and not r.is_locked/);
 assert.match(sql,/r.download_allowed is true and public.resource_downloads_enabled\(\)/);
 assert.match(sql,/revoke all on function public.classroom_assignable_resources\(\) from public,anon,authenticated/);
 assert.doesNotMatch(sql,/delete from public.classroom_submissions|delete from storage.objects|drop table|disable row level security/i);
});
const files=[];
let submitted=[],inserted=[];
register("./classroom-workspace-loader-hooks.mjs",import.meta.url);
globalThis.__classroomDb={
 from(table){assert.equal(table,"class_assignments");return {
  insert(row){inserted.push(row);return this;},select(){return this;},single(){return Promise.resolve({data:{id:"task-"+inserted.length,...inserted.at(-1)},error:null});},
  update(){return this;},eq(){return this;}
 };},
 rpc(name,args){
  if(name==="classroom_assignable_resources")return {range:async(a,b)=>({data:a===0?[{id,title:"Rates worksheet",resource_type:"Worksheet"}]:[],error:null})};
  assert.equal(name,"submit_classroom_work");submitted.push(args);return Promise.resolve({data:{id:"submission",...args},error:null});
 },
 storage:{from(){files.push("storage touched");throw new Error("Storage must not be touched");}}
};
const svc=await import("../src/lib/classroomWorkspaceService.js");
const catalogue=await svc.listAssignableResources();
assert.equal(catalogue[0].id,id);
await assert.rejects(()=>svc.createClassroomTask("A",base,new File(["x"],"test.pdf")),/uploads are not enabled/);
await assert.rejects(()=>svc.createClassroomTask("A",{...base,submission_mode:"file"}),/File uploads/);
assert.equal(inserted.length,0);
const a=await svc.createClassroomTask("A",{...base,publish:false}),b=await svc.createClassroomTask("B",{...base,publish:false});
assert.equal(a.link_path,b.link_path);
assert.notEqual(a.class_id,b.class_id);
assert.equal(inserted.some(r=>"attachment_path" in r||"file_path" in r),false);
await assert.rejects(()=>svc.submitClassroomTask(a,"answer",new File(["x"],"test.pdf")),/uploads are not enabled/);
assert.equal(submitted.length,0);
await svc.submitClassroomTask(a,"  answer  ",null);
assert.deepEqual(submitted[0],{p_assignment:a.id,p_text:"answer",p_file:null,p_name:null});
assert.equal(files.length,0);
console.log("ok service uses the same original ID across classes and never calls Storage for new work");checks++;
console.log(checks+" native assignment checks passed (pure/static and mocked service; not live RLS).");
