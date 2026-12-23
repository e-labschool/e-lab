import { assignmentLinkProblem, assignedResourceId } from "./classroomRules.js";
export const MODES = [
 ["completion","Mark as complete"],
 ["text","Written response"],
 ["file","File submission (legacy)"],
 ["text_or_file","Written response (legacy)"]
];
// Legacy file modes stay readable for historical records, not selectable.
export const NATIVE_MODES = MODES.filter(([mode]) => mode === "completion" || mode === "text");
export const canWriteResponse = mode => mode === "text" || mode === "text_or_file";
export function nativeAssignmentProblem(f) {
 const problem = assignmentProblem(f);
 if (problem) return problem;
 if (!NATIVE_MODES.some(([mode]) => mode === f.submission_mode)) return "Choose written response or completion. File uploads are not enabled.";
 if (f.kind === "resource" && (!String(f.link_path).startsWith("/student/resources/assigned-") || !assignedResourceId(String(f.link_path).split("/").pop()) || String(f.link_path).split("/").length !== 4)) return "Choose a published e-Lab resource.";
 if (f.kind === "lesson" && !/^\/student\/learn\/[A-Za-z0-9_-]+$/.test(f.link_path)) return "Choose a published Learn lesson.";
 if (f.kind === "simulation" && !/^\/student\/simulations\/[A-Za-z0-9_-]+$/.test(f.link_path)) return "Choose a simulation.";
 if (f.kind === "practice" && f.link_path !== "/student/solve/new") return "Choose the e-Lab practice builder.";
 if (!["resource","lesson","simulation","practice"].includes(f.kind)) return "Choose an existing e-Lab learning activity.";
 return null;
}
export const STATUS = {
 open: ["To do","neutral"], overdue: ["Overdue","danger"], done: ["Completed","success"],
 submitted: ["Submitted","info"], returned: ["Revision requested","warning"], graded: ["Feedback released","success"], draft: ["Draft","neutral"]
};
export const fileMax = 15 * 1024 * 1024;
const EXT = {"application/pdf":"pdf","image/png":"png","image/jpeg":"jpg"};
export const downloadName = name => String(name || "document").replace(/[\x00-\x1f\x7f/\\]/g,"_").slice(0,180);
export function fileProblem(file) {
 if (!file) return null;
 if (!EXT[file.type] || !(file.type==="application/pdf"?/\.pdf$/i:file.type==="image/png"?/\.png$/i:/\.jpe?g$/i).test(file.name)) return "Choose a PDF, PNG or JPEG file.";
 if (file.size <= 0 || file.size > fileMax) return "Files must be between 1 byte and 15 MB.";
 return null;
}
export async function fileSignatureProblem(file) {
 const problem=fileProblem(file); if(problem || !file) return problem;
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 const valid=file.type==="application/pdf" ? bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45 :
  file.type==="image/png" ? [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v) : bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 return valid ? null : "The file contents do not match the selected format.";
}
export const fileExtension = type => EXT[type] || null;
export const modeLabel = mode => MODES.find(m=>m[0]===mode)?.[1] || MODES[0][1];
export function latestAttempts(attempts) {
 const map=new Map();
 for(const a of attempts || []) {
  const key=a.assignment_id+"|"+a.student_id;
  if(!map.has(key)||Number(a.attempt_no)>Number(map.get(key).attempt_no)) map.set(key,a);
 }
 return map;
}
export function taskState(task, attempt, complete, now=new Date()) {
 if(task.published===false) return "draft";
 if((task.submission_mode || "completion")==="completion" && complete) return "done";
 if(attempt && task.submission_mode!=="completion") return attempt.status;
 return task.due_at && new Date(task.due_at)<now ? "overdue":"open";
}
export const isAwaitingStudent = status => ["open","overdue","returned"].includes(status);
export const isTurnedIn = status => ["done","submitted","graded"].includes(status);
export function assignmentRows(tasks, roster, progress, attempts, now=new Date()) {
 const latest=latestAttempts(attempts);
 const done=new Set(progress.map(x=>x.assignment_id+"|"+x.student_id));
 return tasks.map(task=>{
  const rows=roster.map(student=>{
   const key=task.id+"|"+student.student_id, attempt=latest.get(key);
   return {student,attempt,status:taskState(task,attempt,done.has(key),now)};
  });
  return {task,rows,completed:rows.filter(r=>isTurnedIn(r.status)).length,review:rows.filter(r=>r.status==="submitted").length,missing:rows.filter(r=>r.status==="overdue").length};
 });
}
export function markText(task,attempt) {
 return attempt?.status==="graded" && attempt.marks!==null && attempt.marks!==undefined && task.max_marks!==null && task.max_marks!==undefined ? Number(attempt.marks)+" / "+Number(task.max_marks) : "—";
}
export function assignmentProblem(f) {
 if(!String(f.title||"").trim() || f.title.trim().length>120) return "Enter a title (1–120 characters).";
 if(!MODES.some(m=>m[0]===f.submission_mode)) return "Choose how students will respond.";
 if((f.notes||"").length>1000) return "Instructions must be 1,000 characters or fewer.";
 if(f.kind!=="task") {const problem=assignmentLinkProblem(f.link_path); if(problem) return problem;}
 if(f.max_marks!==null && f.max_marks!=="" && f.max_marks!==undefined && (f.submission_mode==="completion" || !Number.isFinite(Number(f.max_marks)) || Number(f.max_marks)<=0 || Number(f.max_marks)>1000 || Math.abs(Number(f.max_marks)*100-Math.round(Number(f.max_marks)*100))>1e-6)) return "Enter a maximum mark between 0.01 and 1000, or leave it blank.";
 return null;
}
export function responseProblem(task,text,file) {
 const mode=task.submission_mode, answer=String(text||"").trim();
 if(answer.length>20000) return "Keep your response within 20,000 characters.";
 if(file) return "Classroom file uploads are not enabled.";
 if(!canWriteResponse(mode)) return "This assignment does not accept written responses. Ask your teacher about an updated activity.";
 if(!answer) return "Enter your written response.";
 return null;
}
export function reviewProblem(task,status,marks,feedback) {
 const fb=String(feedback||"").trim();
 if(fb.length>10000) return "Feedback is too long.";
 if(status==="returned") return fb ? null : "Write feedback explaining what the student should revise.";
 if(status!=="graded") return "Choose a review action.";
 if(task.max_marks===null || task.max_marks===undefined) return fb ? null : "Write feedback before releasing it.";
 if(marks==="" || marks===null || !Number.isFinite(Number(marks)) || Number(marks)<0 || Number(marks)>Number(task.max_marks) || Math.abs(Number(marks)*100-Math.round(Number(marks)*100))>1e-6) return "Enter a valid mark within the maximum.";
 return null;
}

export function annotationsProblem(notes) {
 if(!Array.isArray(notes)||notes.length>20)return "Use up to 20 page or question comments.";
 if(notes.some(n=>!String(n.ref||"").trim()||String(n.ref).trim().length>150||!String(n.text||"").trim()||String(n.text).trim().length>2000))return "Each annotation needs a page/question and a comment (up to 2000 characters).";
 return null;
}
