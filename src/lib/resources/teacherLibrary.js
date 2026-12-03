import { TOPICS } from "../../data/questions/unitMeta.js";
import { syllabusById, allStatements, allSubtopics, findSubtopic, normalizeCode, topicOf } from "../planner/syllabus.js";

// Pure rules for the admin "Teacher resources" page: which folder a dropped file goes to, which syllabus codes it is about,
// and the coverage map (topics down, folders across, a gap where nothing has been added yet).
export const TEACHER_FOLDERS = [
  { slug: "notes", name: "Notes", resourceType: "Notes" },
  { slug: "worksheets", name: "Worksheets", resourceType: "Worksheet" },
  { slug: "lab-manuals", name: "Lab manuals", resourceType: "Lab Practical" },
  { slug: "ppts", name: "PPTs (presentable)", resourceType: "Presentation" },
  { slug: "question-sets", name: "Question sets", resourceType: "Questions" },
  { slug: "assessments", name: "Assessments and mark schemes", resourceType: "Questions" },
  { slug: "videos-links", name: "Videos and links", resourceType: "Other" },
  { slug: "unit-planners", name: "Unit planners", resourceType: "Notes" },
];
const BY_TYPE = { Worksheet: "worksheets", "Lab Practical": "lab-manuals", Questions: "question-sets", Presentation: "ppts", Notes: "notes" };
const FILENAME_RULES = [ // first match wins
  ["assessments", /\b(mark[- ]?schemes?|markscheme|assessments?|exam|test|past[- ]?paper)\b/i],
  ["unit-planners", /\b(unit[- ]?(plan|planner|overview)|planner|scheme of work|sow)\b/i],
  ["videos-links", /\b(videos?|animation|clip)\b|\.(mp4|mov|webm)$/i],
];
/** Folder (slug) for a dropped file, from the detected kind, the file name, and whether it is a link. */
export function folderSlugFor({ kind, name = "", isLink = false }) {
  if (isLink) return "videos-links";
  const hit = FILENAME_RULES.find(([, re]) => re.test(name)); if (hit) return hit[0];
  return BY_TYPE[kind] ?? "notes";
}

/** Valid syllabus codes written in a file name: "R3.1.4", "R3.1", "Reactivity 3.1.4". Statements stay statements. */
export function codesFromName(name) {
  const out = []; const valid = new Set([...allSubtopics().map((t) => t.code), ...allStatements().map((s) => s.code)]);
  for (const m of String(name).matchAll(/\b(S|R|Structure|Reactivity)\s?(\d)\.(\d{1,2})(?:\.(\d{1,2}))?(?!\d)/gi)) {
    const code = `${m[1][0].toUpperCase()}${m[2]}.${m[3]}${m[4] ? "." + m[4] : ""}`; if (valid.has(code) && !out.includes(code)) out.push(code);
  }
  return out;
}
/** Codes for a detected file: statement codes in the name win; else the topic the detector found. */
export function codesForDetection(name, detected) {
  const fromName = codesFromName(name); if (fromName.length) return fromName;
  const c = normalizeCode(detected?.subtopic) ?? null; return c && findSubtopic(c) ? [c] : [];
}
/** "R3.1.1 and R3.1.2 handout" -> "Handout": codes (and the words joining them) are tags, not part of the title. */
export function titleWithoutCodes(name, fallback) {
  if (!codesFromName(name).length) return fallback;
  const base = name.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ");
  const t = base.replace(/\b(S|R|Structure|Reactivity)\s?\d\.\d{1,2}(\.\d{1,2})?\b/gi, " ").replace(/\s*(\band\b|&|,|\+)\s*(?=\s|$)/gi, " ").replace(/^\s*(and|&|,|[-–:.])\s*/i, "").replace(/\s+/g, " ").trim().replace(/^[-–:.,\s]+/, "");
  return t ? t[0].toUpperCase() + t.slice(1) : fallback;
}
/** One review-table row from a dropped file and its detection. */
export function rowFromDetection(file, d) {
  const isPptx = /\.pptx$/i.test(file.name);
  return { id: `${file.name}:${file.size}:${file.lastModified ?? 0}`, file, title: titleWithoutCodes(file.name, d.title), kind: d.resource_type, folderSlug: folderSlugFor({ kind: d.resource_type, name: file.name }),
    codes: codesForDetection(file.name, d), level: d.level || "", presentable: isPptx, notes: d.notes ?? [] };
}
export const rowProblem = (r) => (!r.title?.trim() ? "Needs a title" : !r.codes.length ? "Needs a topic" : null);
export const resourceTypeForFolder = (slug, kind) => (slug === "ppts" ? "Presentation" : slug === "worksheets" ? "Worksheet" : slug === "lab-manuals" ? "Lab Practical" : slug === "question-sets" || slug === "assessments" ? "Questions" : slug === "videos-links" ? "Other" : kind && kind !== "Presentation" ? kind : "Notes");

/** Topic codes a stored resource row is tagged with (new topic_codes, else the old topic/subtopic text). */
export function codesOfRow(r) {
  if (r.topic_codes?.length) return r.topic_codes;
  const c = normalizeCode(r.subtopic) ?? normalizeCode(r.topic); return c ? [c] : [];
}
/** Coverage: for every topic, how many files each teacher folder holds (counted at topic level). rows need folder_id, and folders need id+slug. */
export function coverage(rows, folders, syllabusId = "ib-dp") {
  const slugOf = new Map(folders.map((f) => [f.id, f.slug])); const cells = {};
  for (const r of rows) { const slug = slugOf.get(r.folder_id); if (!slug) continue; for (const t of new Set(codesOfRow(r).map(topicOf))) { ((cells[t] ??= {})[slug] ??= new Set()).add(r.id); } }
  return allSubtopics(syllabusById(syllabusId)).map((t) => ({ code: t.code, title: t.title, unit: t.unitCode, cells: Object.fromEntries(TEACHER_FOLDERS.map((f) => [f.slug, cells[t.code]?.[f.slug]?.size ?? 0])) }));
}
export const untagged = (rows) => rows.filter((r) => !codesOfRow(r).length);

const shortOf = (t) => `${t.unitCode[0]}${t.unitCode.slice(1)}.${t.subtopic.split(".")[1]}`;
/** Old-style topic/subtopic text for a code, so readers that predate topic_codes still find the file. */
export const legacyTopic = (code) => { const t = TOPICS.find((x) => shortOf(x) === topicOf(code)); return t ? { topic: t.unit, subtopic: t.topicCode } : { topic: null, subtopic: null }; };
/** The database row for one reviewed file (without the upload fields). */
export function payloadForRow(r, { folderId = null, category, status }) {
  return { title: r.title.trim(), audience: "teacher", category, ...(folderId ? { folder_id: folderId } : {}), curriculum: "dp-chemistry", ...legacyTopic(r.codes[0] ?? ""), topic_codes: r.codes,
    level: r.level || null, resource_type: resourceTypeForFolder(r.folderSlug, r.kind), status, is_locked: false, access_tier: "free" };
}
