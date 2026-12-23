import { supabase } from "./supabaseClient.js";
import { assignmentProblem,nativeAssignmentProblem,fileSignatureProblem,fileExtension,responseProblem,reviewProblem,annotationsProblem } from "./classroomWorkspaceRules.js";
const bucket="classroom-files";
const ensure=()=>{if(!supabase) throw new Error("Classes require a signed-in online account.");};
async function checked(p) {const {data,error}=await p;if(error) throw new Error(error.message || "Could not complete the request.");return data;}
const absent=e=>["42P01","42703","PGRST204","PGRST205","PGRST202"].includes(e?.code);
export async function classroomReady() {
 ensure();
 const r=await supabase.from("classroom_submissions").select("id",{head:true}).limit(1);
 if(r.error) {if(absent(r.error)) return false;throw new Error(r.error.message);}
 const a=await supabase.from("class_assignments").select("published,submission_mode,max_marks,attachment_path",{head:true}).limit(1);
 if(a.error){if(absent(a.error))return false;throw new Error(a.error.message);}
 return true;
}
export async function readAttempts(ids) {
 if(!ids.length) return [];
 ensure();
 // Supabase limits result size by default. Page the result to preserve large class histories.
 const rows=[];
 for(let index=0;index<ids.length;index+=60){
  const batch=ids.slice(index,index+60);let offset=0;
  for(;;){
   const data=await checked(supabase.from("classroom_submissions").select("*").in("assignment_id",batch).order("id").range(offset,offset+199));
   rows.push(...data); if(data.length<200) break; offset+=200;
  }
 }
 return rows;
}
// No upload path is exposed while classroom file uploads are deferred.
export async function listAssignableResources() {
 ensure();
 const rows=[];
 for(let offset=0;;offset+=200){
  const result=await supabase.rpc("classroom_assignable_resources").range(offset,offset+199);
  if(result.error) {
   if(absent(result.error)) throw new Error("Install the classroom native assignments SQL update to assign resources.");
   throw new Error(result.error.message);
  }
  rows.push(...result.data);
  if(result.data.length<200)return rows;
 }
}
async function cleanup(path) {
 if(!path)return;
 // Only unreferenced staging uploads are deletable under RLS.
 const {error}=await supabase.storage.from(bucket).remove([path]); if(error) console.warn("Classroom staging file cleanup failed",error.message);
}
export async function createClassroomTask(classId,f,file) {
 ensure();
 if(file) throw new Error("Classroom file uploads are not enabled.");
 const problem=nativeAssignmentProblem(f);if(problem)throw new Error(problem);
 const row={class_id:classId,title:f.title.trim(),kind:f.kind,link_path:f.link_path,notes:f.notes?.trim()||null,due_at:f.due_at||null,submission_mode:f.submission_mode,max_marks:f.max_marks===""||f.max_marks==null?null:Number(f.max_marks),published:false};
 const task=await checked(supabase.from("class_assignments").insert(row).select().single());
 if(!f.publish)return task;
 try{return await publishClassroomTask(task.id);}
 catch(e){throw new Error("Task saved as draft, but could not publish: "+e.message);}
}

export async function publishClassroomTask(id){
 ensure();return checked(supabase.from("class_assignments").update({published:true}).eq("id",id).select().single());
}
export async function editClassroomTask(task,{title,notes,due_at}){
 ensure();const problem=assignmentProblem({...task,title,notes});if(problem)throw new Error(problem);
 return checked(supabase.from("class_assignments").update({title:title.trim(),notes:notes?.trim()||null,due_at:due_at||null}).eq("id",task.id).select().single());
}
export async function deleteClassroomTask(task){
 ensure();
 // Delete only if database permits it. Report denied/zero-row deletes rather
 // than optimistically pretending work with student records was deleted.
 const result=await checked(supabase.from("class_assignments").delete().eq("id",task.id).select("id"));
 if(!result.length)throw new Error("Tasks with student work cannot be deleted.");
 if(task.attachment_path)await cleanup(task.attachment_path);
}
export async function submitClassroomTask(task,text,file){
 ensure();const problem=responseProblem(task,text,file);if(problem)throw new Error(problem);
 return checked(supabase.rpc("submit_classroom_work",{p_assignment:task.id,p_text:text.trim(),p_file:null,p_name:null}));
}

export async function reviewClassroomTask(task,attempt,status,marks,feedback,notes=[]){
 ensure();const problem=reviewProblem(task,status,marks,feedback)||annotationsProblem(notes);if(problem)throw new Error(problem);
 return checked(supabase.rpc("review_classroom_work",{p_submission:attempt.id,p_status:status,p_marks:status==="graded"&&task.max_marks!=null?Number(marks):null,p_feedback:feedback?.trim()||null,p_notes:notes.map(n=>({ref:n.ref.trim(),text:n.text.trim()}))}));
}
export async function readClassroomFile(path){
 ensure();
 // Authenticated retrieval only; no public or shareable signed URL.
 const blob=await checked(supabase.storage.from(bucket).download(path));
 const type=path.endsWith(".pdf")?"application/pdf":path.endsWith(".png")?"image/png":path.endsWith(".jpg")?"image/jpeg":null;
 if(!type)throw new Error("Unsupported document type.");
 const file=new File([blob],"preview."+fileExtension(type),{type});
 const problem=await fileSignatureProblem(file);if(problem)throw new Error(problem);
 return new Blob([file],{type});
}
