import {canStudentAccessLessonLevel,lessonOrderValue,filterSyllabusCodesForStudent} from "./learnLevelAccess.js";
import {TOPICS} from "../data/questions/unitMeta.js";

const normalize=value=>String(value??"").toUpperCase().replace(/\s+/g,"").trim();
const validTopics=new Set(TOPICS.map(t=>normalize(t.section[0]+t.subtopic)));
/** Validate an incoming recommendation against the real practice curriculum. */
export function initialPracticeTopics(params){
 const code=normalize(params.get("topic"));
 return validTopics.has(code)?[code]:[];
}
export function practiceTopicPath(code){
 const value=normalize(code);
 return "/student/solve/new"+(validTopics.has(value)?"?topic="+encodeURIComponent(value):"");
}
/** Progress uses model concept ids, Learn uses published CMS ids. Match the
 * actual curriculum subtopic and prefer assigned metadata, never guess an id. */
export function publishedLessonForTopic(rows,tree,code,level){
 const wanted=normalize(code);if(!validTopics.has(wanted))return null;
 const sub=tree.flatMap(s=>s.topics.flatMap(t=>t.subtopics)).find(s=>normalize(s.code)===wanted);
 const eligible=(rows||[]).filter(r=>r.id&&canStudentAccessLessonLevel(level,r.level)&&(
  (sub&&r.parent_topic===sub.id)||filterSyllabusCodesForStudent(r.syllabus_codes?.length?r.syllabus_codes:[r.lesson_code],level).some(c=>normalize(c)===wanted||normalize(c).startsWith(wanted+"."))
 ));
 return eligible.sort((a,b)=>lessonOrderValue(a,level)-lessonOrderValue(b,level)||String(a.id).localeCompare(String(b.id)))[0]?.id||null;
}
/** Only presentation order. Do not change task readiness, due dates or grades. */
export function orderedStudentTasks(rows,sort="priority"){
 const priority={returned:0,overdue:1,open:2,submitted:3,graded:4,done:5};
 const time=r=>{const n=r.task.due_at?Date.parse(r.task.due_at):NaN;return Number.isFinite(n)?n:Infinity;};
 const title=(a,b)=>String(a.task.title).localeCompare(String(b.task.title),undefined,{numeric:true,sensitivity:"base"});
 return [...rows].sort((a,b)=>sort==="title"?title(a,b):sort==="due"?((time(a)-time(b))||title(a,b)):((priority[a.status]??9)-(priority[b.status]??9)||(time(a)-time(b))||title(a,b)));
}
