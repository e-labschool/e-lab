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

// ---- Bundles: one zip per topic, any mix of files ----
// A role says what a file is for. The role picks the folder and whether it is meant for printing. Anything not recognised is "other".
export const FILE_ROLES = [
  { id: "slides", label: "Lesson slides", folder: "ppts", print: false }, { id: "teacher-guide", label: "Teacher guide", folder: "notes", print: false },
  { id: "starter", label: "Starter activity", folder: "notes", print: false }, { id: "recap", label: "Recap sheet", folder: "notes", print: true },
  { id: "worksheet", label: "Worksheet", folder: "worksheets", print: true }, { id: "exit-ticket", label: "Exit ticket", folder: "worksheets", print: true },
  { id: "tok", label: "TOK page", folder: "worksheets", print: true },
  { id: "homework", label: "Homework", folder: "worksheets", print: true }, { id: "revision", label: "Revision sheet", folder: "worksheets", print: true },
  { id: "glossary", label: "Glossary", folder: "notes", print: true }, { id: "organiser", label: "Graphic organiser", folder: "worksheets", print: true },
  { id: "quiz", label: "Quiz", folder: "assessments", print: true }, { id: "test", label: "Topic test", folder: "assessments", print: true },
  { id: "exam", label: "Exam-style questions", folder: "question-sets", print: true }, { id: "rubric", label: "Rubric", folder: "assessments", print: true },
  { id: "lab", label: "Lab or practical sheet", folder: "lab-manuals", print: true }, { id: "prep", label: "Technician prep sheet", folder: "lab-manuals", print: false },
  { id: "support", label: "Support version", folder: "worksheets", print: true }, { id: "extension", label: "Extension version", folder: "worksheets", print: true },
  { id: "answers", label: "Answer key", folder: "assessments", print: false }, { id: "video", label: "Video or link", folder: "videos-links", print: false },
  { id: "other", label: "Other", folder: "notes", print: false },
];
export const roleById = (id) => FILE_ROLES.find((r) => r.id === id) ?? FILE_ROLES.at(-1);
// Short codes at the start of a file name ("SLD - Separating mixtures.pptx") say what a file is, and win over any word in the title.
const CODE_ROLES = { SLD: "slides", WS: "worksheet", ET: "exit-ticket", TOK: "tok", TG: "teacher-guide", ANS: "answers", LAB: "lab", PREP: "prep", QZ: "quiz", TST: "test", NOTES: "revision" };
const CODE_RE = /^(SLD|WS|ET|TOK|TG|ANS|LAB|PREP|QZ|TST|NOTES)(?=[\s_.\-–—:\d]|$)/i;
const ROLE_RULES = [ // first match wins; answer keys before the thing they answer
  ["answers", /\b(answers?|answer[- ]?key|mark[- ]?scheme|markscheme|solutions?|worked)\b/i], ["exit-ticket", /\bexit[- ]?(ticket|slip|card)s?\b/i], ["teacher-guide", /\b(teacher|lesson[- ]?plan|guide|notes for teachers)\b/i],
  ["prep", /\b(prep|technician|risk assessment|safety)\b/i], ["lab", /\b(lab|practical|experiment|investigation)\b/i], ["homework", /\b(homework|prep work|home[- ]?learning)\b/i],
  ["support", /\b(support|scaffold(ed)?|simplified|eal)\b/i], ["extension", /\b(extension|challenge|stretch|higher)\b/i], ["worksheet", /\b(worksheet|work[- ]?sheet|handout|activity sheet)\b/i],
  ["revision", /\b(revision|review|cheat[- ]?sheet|summary)\b/i], ["glossary", /\b(glossary|key terms|vocabulary|vocab)\b/i], ["organiser", /\b(organi[sz]er|concept map|mind ?map)\b/i],
  ["rubric", /\b(rubric|criteria)\b/i], ["test", /\b(test|assessment|exam paper|paper)\b/i], ["quiz", /\bquiz\b/i], ["exam", /\b(exam|past paper|questions?)\b/i],
  ["starter", /\b(starter|hook|warm[- ]?up|do[- ]?now)\b/i], ["recap", /\b(recap|plenary)\b/i], ["video", /\b(video|clip|animation)\b|\.(mp4|mov|webm)$/i],
];
/** What a file is, from its name (a .pptx is slides unless the name says otherwise). */
export function guessRole(name) {
  const base = String(name).replace(/^.*[\\/]/, "");
  const code = CODE_RE.exec(base); if (code) return CODE_ROLES[code[1].toUpperCase()];
  const hit = ROLE_RULES.find(([, re]) => re.test(base)); if (hit) return hit[0];
  return /\.pptx?$/i.test(base) ? "slides" : "other";
}
const MIME_BY_EXT = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", doc: "application/msword", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ppt: "application/vnd.ms-powerpoint",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain", csv: "text/csv" };
export const mimeForName = (name) => MIME_BY_EXT[String(name).split(".").pop().toLowerCase()] ?? null;
/** Zip entries that are folders, system junk or temp files are ignored; unsupported types are reported, not silently lost. */
export function sortZipEntries(names) {
  const keep = [], skipped = [];
  for (const n of names) {
    const base = n.replace(/^.*\//, ""); if (n.endsWith("/") || /^__MACOSX\//.test(n) || /^(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(base) || base.startsWith("~$") || base.startsWith("._")) continue;
    (mimeForName(base) ? keep : skipped).push(n);
  }
  return { keep, skipped };
}
/** "R3.4 Nucleophilic substitution (v2).zip" -> "R3.4 Nucleophilic substitution (v2)". */
export const bundleTitleFromZip = (name) => String(name).replace(/\.zip$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
/** A bundle's files, as review rows: one shared id, title and topics; each file has its own role, which sets its folder. */
export function bundleRows(bundleId, bundleTitle, files, codes) {
  return files.map((f) => { const role = guessRole(f.name); const r = roleById(role); const pptx = /\.pptx$/i.test(f.name);
    return { id: `${bundleId}:${f.name}:${f.size}`, file: f, bundleId, bundleTitle, role, title: titleFromFile(f.name, bundleTitle, r.label), kind: r.folder === "ppts" ? "Presentation" : r.folder === "worksheets" ? "Worksheet" : r.folder === "lab-manuals" ? "Lab Practical" : "Notes",
      folderSlug: r.folder, codes: [...codes], level: "", presentable: pptx && role === "slides", notes: [] }; });
}
const titleFromFile = (name, bundleTitle, roleLabel) => { const base = name.replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim(); return base || `${bundleTitle} ${roleLabel}`; };
/** Apply a new role to a row: the folder follows the role. */
export const withRole = (row, role) => { const r = roleById(role); return { ...row, role, folderSlug: r.folder, kind: r.folder === "ppts" ? "Presentation" : r.folder === "worksheets" ? "Worksheet" : r.folder === "lab-manuals" ? "Lab Practical" : "Notes", presentable: row.presentable && role === "slides" }; };
/** Bundle fields for the database row (all null for a single file). */
export const bundleFields = (r, deckId = null) => (r.bundleId ? { bundle_id: r.bundleId, bundle_title: r.bundleTitle, file_role: r.role, ...(deckId ? { deck_id: deckId } : {}) } : {});
/** Resources that came from one bundle upload, grouped; files are in role order (slides first, answers last). Plain files are left out. */
export function groupBundles(resources) {
  const order = FILE_ROLES.map((r) => r.id), by = new Map();
  for (const r of resources ?? []) { if (!r.bundleId) continue; if (!by.has(r.bundleId)) by.set(r.bundleId, { id: r.bundleId, title: r.bundleTitle || r.title, codes: new Set(), files: [] }); const b = by.get(r.bundleId); (r.topicCodes ?? []).forEach((c) => b.codes.add(c)); b.files.push(r); }
  return [...by.values()].map((b) => ({ ...b, codes: [...b.codes], files: b.files.sort((x, y) => order.indexOf(x.fileRole) - order.indexOf(y.fileRole)) }));
}
/** Does a bundle belong to this syllabus code? A bundle on R3.4 shows under R3.4.2 and under R3. */
export const bundleMatchesCode = (b, code) => !code || b.codes.some((c) => c === code || c.startsWith(`${code}.`) || code.startsWith(`${c}.`));
