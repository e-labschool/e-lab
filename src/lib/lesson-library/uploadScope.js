import { checkPath, fold, ignorePath } from "./model.js";
import { syllabusTopic } from "./topicMap.js";
import { SYLLABUS } from "../planner/syllabus.js";

export const teachingUnits=SYLLABUS.sections.flatMap(s=>s.units);
export const unitLabel=code=>(code.startsWith("S")?"Structure ":"Reactivity ")+code.slice(1);
export function teachingDestination(code,existing=[],additional=""){
  const unit=teachingUnits.find(u=>u.subtopics.some(t=>t.code===code));
  const topic=unit?.subtopics.find(t=>t.code===code);
  if(!topic)throw new Error("Select a valid syllabus subtopic.");
  const canonical=unitLabel(unit.code)+"/"+topic.code+" - "+topic.title.replace(/[\\/]/g," – ");
  const roots=new Map();
  for(const raw of existing){
    const parts=checkPath(raw).slice(0,-1);
    const i=parts.findIndex(p=>syllabusTopic("",p)===code);
    if(i>=0){const path=parts.slice(0,i+1).join("/");roots.set(fold(path),path);}
  }
  const root=roots.get(fold(canonical))|| (roots.size===1?[...roots.values()][0]:canonical);
  const suffix=additional.trim();
  if(suffix){
    const parts=checkPath(suffix);
    if(parts.some(p=>ignorePath(p)||syllabusTopic("",p)))throw new Error("Use only the topic or session folder names below the selected subtopic.");
  }
  return {root, prefix:root+(suffix?"/"+suffix:""), ambiguous:roots.size>1&&!roots.has(fold(canonical)), hasSuffix:!!suffix};
}
// An explicitly selected destination adds parents only to relative incoming files.
// A complete, already syllabus-coded tree is never rewritten or double-prefixed.
export function scopedImportPath(raw, code, destination){
  const parts=checkPath(raw);
  if(ignorePath(raw))return raw;
  const incoming=parts.slice(0,-1).map(p=>syllabusTopic("",p)).filter(Boolean);
  if(incoming.some(c=>c!==code))throw new Error("This upload contains a different syllabus subtopic: "+raw+". Select its matching destination or keep the original hierarchy.");
  if(incoming.length){
    if(destination.hasSuffix)throw new Error("The upload already contains syllabus folders. Clear the additional folder destination or keep the original hierarchy.");
    return raw;
  }
  if(destination.ambiguous)throw new Error("More than one existing folder matches this subtopic. Upload the original syllabus folder hierarchy to select the intended location.");
  const result=destination.prefix+"/"+raw;
  checkPath(result);
  return result;
}
