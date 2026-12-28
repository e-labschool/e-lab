// Read-only catalogue derived from the SAME RLS-filtered Teaching Deck files.
// No separate records, uploads, permission changes or copies are created.
import { buildSessions, groupSessionFiles, compareNatural } from "./model.js";
import { syllabusTopic, sessionTopicTags } from "./topicMap.js";

export const LINKED_CATEGORIES = [
  { id:"all", label:"All materials" },
  { id:"worksheets", label:"Worksheets" },
  { id:"exit-tickets", label:"Exit tickets" },
  { id:"presentations", label:"Presentations" },
  { id:"notes", label:"Teacher notes & guides" },
  { id:"practicals", label:"Practicals" },
  { id:"assessments", label:"Assessments & markschemes" },
  { id:"tok", label:"TOK activities" },
  { id:"other", label:"Other teaching files" },
];
const CATEGORY_BY_ROLE = { worksheet:"worksheets", "exit-ticket":"exit-tickets", slides:"presentations", notes:"notes", "teacher-guide":"notes", lab:"practicals", prep:"practicals", answers:"assessments", quiz:"assessments", test:"assessments", tok:"tok" };
export function linkedCategory(group) {
  if (CATEGORY_BY_ROLE[group.role]) return CATEGORY_BY_ROLE[group.role];
  // Older generic filenames are classified for browsing ONLY, not permissions.
  const name=group.name.toLowerCase();
  if (/\b(mark\s?schemes?|answer\s?keys?|solutions?|quiz|test|assessment)\b/.test(name)) return "assessments";
  if (/\bexit[\s_-]*tickets?\b/.test(name)) return "exit-tickets";
  if (/\bwork[\s_-]*sheets?\b/.test(name)) return "worksheets";
  if (/\b(teacher[\s_-]*(notes?|guides?)|notes?)\b/.test(name)) return "notes";
  if (/\b(practicals?|lab[\s_-]*(manuals?|activities?)|technician)\b/.test(name)) return "practicals";
  if (/\b(presentation|slides)\b/.test(name)) return "presentations";
  if (/\btok\b/.test(name)) return "tok";
  return "other";
}
export function buildLinkedResources(files) {
  const scoped = new Map();
  for (const f of files) {
    if (!f.source_ready || f.role==="index") continue;
    const key=JSON.stringify([f.curriculum,f.subject]);
    if (!scoped.has(key)) scoped.set(key,[]);
    scoped.get(key).push(f);
  }
  const out=[];
  for (const rows of scoped.values()) {
    for (const session of buildSessions(rows)) {
      for (const group of groupSessionFiles(session.files)) {
        const file=group.sources.find(f=>f.id===group.id)||group.sources[0];
        const topic=syllabusTopic(file.syllabus_code,session.key)||file.syllabus_code||session.code||"";
        out.push({...group, category:linkedCategory(group), topic, topicTags:sessionTopicTags(session),
          sessionPath:session.key, sessionName:session.name, curriculum:file.curriculum, subject:file.subject,
          title:group.name.replace(/\.[^.]+$/, "")});
      }
    }
  }
  return out.sort((a,b)=>compareNatural(a.sessionPath,b.sessionPath)||compareNatural(a.title,b.title)||compareNatural(a.id,b.id));
}
export function filterLinkedResources(groups,{category="all",topic="",level="",query="",topicMode="syllabus"}={}) {
  const q=query.trim().toLowerCase();
  return groups.filter(g=>
    (category==="all"||g.category===category) &&
    (!topic||(topicMode==="topic"?g.topicTags.includes(topic):g.topic===topic)) &&
    (!level||g.level===level||g.level==="SL & HL") &&
    (!q||[g.title,g.sessionPath,g.topic,g.level,...g.sources.map(f=>f.filename)].join(" ").toLowerCase().includes(q)));
}
export const authorizedLinkedDownloads=(group,enabled)=>enabled?group.sources.filter(f=>f.download_allowed===true):[];
export const linkedPreviewPath=group=>group.preview?.preview_count>0?"/teacher/lesson-library/"+encodeURIComponent(group.preview.id)+"/present?deck=single&return=resources":null;
