import { supabase } from "../supabaseClient.js";
import { classLabel } from "../classRules.js";
import { todayIso } from "../planner/lessonModel.js";
import { fileTeacherOnly } from "./model.js";

export const libraryCurriculum = id => id === "cambridge-as-a-level" ? "cambridge-9701" : id === "cambridge-igcse" ? "cambridge-0620" : id;
export const classCurriculum = id => id === "cambridge-9701" ? "cambridge-as-a-level" : id === "cambridge-0620" ? "cambridge-igcse" : id;
export const eligibleClasses = (classes, curriculum) => classes.filter(c => libraryCurriculum(c.curriculum_id) === curriculum);
export const libraryBlock = b => b?.content?.open?.type === "lesson-library";
export const previewRoute = (id, planId, returnView="edit") => "/teacher/lesson-library/"+encodeURIComponent(id)+"/present"+(planId?"?plan="+encodeURIComponent(planId)+"&return="+(returnView==="ready"?"ready":"edit"):"");
export const availableLibraryFile = f => !!f?.preview_count && f.source_ready === true && f.role !== "index";
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s||"") || s<"1900-01-01" || s>"2199-12-31")return false;
  const d = new Date(s+"T00:00:00Z");
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;
}
export function initialDate(value) { return validDate(value)?value:todayIso(); }
export const initialClass = (classes, label) => classes.find(c=>classLabel(c)===label)?.id || (classes.length===1?classes[0].id:"");

export async function scheduleLibrarySession({curriculum,subject,sessionPath,classId,date,duration=40}) {
  if (!curriculum||!subject||typeof sessionPath!=="string"||!classId||!validDate(date)||!Number.isInteger(duration)||duration<5||duration>240) throw new Error("Choose a class and a valid date.");
  if (!supabase)throw new Error("Connect to e-Lab before scheduling a library session.");
  const {data,error}=await supabase.rpc("elab_schedule_library_session",{p_curriculum:curriculum,p_subject:subject,p_session_path:sessionPath,p_class_id:classId,p_date:date,p_duration:duration});
  if(error) {
    if(error.code==="PGRST202" || /could not find the function/i.test(error.message))throw new Error("Lesson Library scheduling has not been installed on this server yet. Ask your administrator.");
    throw new Error(error.message);
  }
  if(!data?.id)throw new Error("Could not confirm the schedule. Please try again.");
  return data;
}

// Resolve every reference using the teacher's current RLS permissions.
// The plan contains IDs only. A deleted/unpublished/locked resource cannot be played from a saved plan.
export async function resolveLibraryBlocks(blocks,getFiles) {
  const ids=[...new Set(blocks.filter(libraryBlock).map(b=>b.content.open.id).filter(Boolean))];
  const map=new Map();
  if(!ids.length)return map;
  try{
    const sources=await getFiles(ids);
    const byId=new Map(sources.map(f=>[f.id,f]));
    const companionIds=[...new Set(sources.map(f=>f.preview_owner_id).filter(id=>id&&!byId.has(id)))];
    if(companionIds.length)for(const f of await getFiles(companionIds))byId.set(f.id,f);
    for(const id of ids){
      const source=byId.get(id);
      if(!source?.source_ready||source.role==="index")continue;
      const pageFile=source.preview_owner_id?byId.get(source.preview_owner_id):source;
      if(!availableLibraryFile(pageFile)||pageFile.preview_owner_id)continue;
      map.set(id,{id:pageFile.id,previewCount:pageFile.preview_count,topicLocked:pageFile.topic_locked,totalPages:pageFile.total_preview_count,private:fileTeacherOnly(source)||fileTeacherOnly(pageFile),role:source.role,filename:source.filename});
    }
  }catch{/* fail closed, no preview on retrieval failure */}
  return map;
}
