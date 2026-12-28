// Folder identity is a full, scoped path, never just a syllabus code or filename.
// The original display spelling is kept. NFC/case-folded keys are used only for conflict detection.
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_IMPORT_BYTES = 350 * 1024 * 1024;
export const MAX_ARCHIVE_BYTES = 150 * 1024 * 1024;
export const MAX_FILES = 600;
export const MAX_PAGES = 120;
export const CURRICULA = [
  { id: "ib-dp", label: "IB DP" },
  { id: "cambridge-9701", label: "Cambridge AS & A Level" },
  { id: "cambridge-0620", label: "Cambridge IGCSE" },
  { id: "ib-myp", label: "IB MYP" },
  { id: "cbse", label: "CBSE" },
  { id: "icse", label: "ICSE" },
  { id: "other", label: "Other" },
];
export const SUBJECTS = ["Chemistry", "Physics", "Biology", "Science"];
export const TYPES = {
  pdf: "application/pdf", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain", csv: "text/csv",
};
export const isOfficeExtension = extension => ["pptx", "docx", "xlsx"].includes(extension);
export const ROLE_NAMES = { slides: "Teaching presentation", worksheet: "Student worksheet", "exit-ticket": "Exit ticket", notes: "Notes", "teacher-guide": "Teacher guide", answers: "Answer key", tok: "TOK activity", lab: "Lab practical", prep: "Technician preparation", quiz: "Quiz", test: "Test", index: "Administrative index", other: "Resource" };
const PREFIXES = { PPT: "slides", SLD: "slides", WS: "worksheet", ET: "exit-ticket", NOTES: "notes", TG: "teacher-guide", ANS: "answers", TOK: "tok", LAB: "lab", PREP: "prep", QZ: "quiz", TST: "test", INDEX: "index" };
export const teacherOnly = (role, override = null) => ["teacher-guide", "answers", "prep", "index"].includes(role) || override === true || (role === "notes" && override !== false);
export const fileTeacherOnly = f => teacherOnly(f?.role,f?.teacher_only);
export const fold = (s) => String(s).normalize("NFC").toLowerCase();
export const extOf = (name) => String(name).split(".").pop().toLowerCase();
export const stemOf = (path) => fold(path.replace(/\.[^.\/]+$/, ""));
export const compareNatural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
export function checkPath(raw) {
  if (typeof raw !== "string" || raw.length > 1000 || raw.includes("\\") || raw.startsWith("/") || /^[A-Za-z]:/.test(raw)) throw new Error("Unsafe or overlong path: " + raw);
  const parts = raw.split("/");
  if (parts.length > 20 || parts.some((p) => !p || p === "." || p === ".." || p.length > 200 || /[\u0000-\u001f\u007f]/.test(p) || p.trim() !== p)) throw new Error("Invalid folder or file name: " + raw);
  return parts;
}
export function ignorePath(path) {
  return path.split("/").some((p) => p === "__MACOSX" || p === ".DS_Store" || /^thumbs\.db$/i.test(p) || /^desktop\.ini$/i.test(p) || p.startsWith("~$"));
}
export function roleOf(name) {
  const prefix = /^([A-Z]+)(?=[\s_.\-–—:\d]|$)/i.exec(name)?.[1]?.toUpperCase();
  if (PREFIXES[prefix]) return PREFIXES[prefix];
  return extOf(name) === "pptx" ? "slides" : "other";
}
export function levelOf(name) {
  if (/SL\s*(?:&|\+|AND)\s*HL/i.test(name)) return "SL & HL";
  if (/\bHL\b/i.test(name)) return "HL";
  if (/\bSL\b/i.test(name)) return "SL";
  return "";
}
export function codeOf(path) {
  const compact=path.match(/(?:^|[\/\s])([SR]\d\.\d{1,2}(?:\.\d{1,2})?)(?=[\s_.\-–—\/]|$)/i)?.[1];
  const spelled=path.match(/(?:^|[\/\s])(structure|reactivity)\s*(\d\.\d{1,2}(?:\.\d{1,2})?)(?=[\s_.\-–—\/]|$)/i);
  return (compact||(spelled?spelled[1][0]+spelled[2]:"")).toUpperCase();
}
export function describePath(raw) {
  const parts = checkPath(raw); const name = parts.at(-1); const ext = extOf(name); const folders = parts.slice(0, -1);
  const sessionAt = folders.findLastIndex((x) => /^session\s*\d+/i.test(x));
  const sessionPath = sessionAt >= 0 ? folders.slice(0, sessionAt + 1).join("/") : folders.join("/");
  return { relative_path: raw, path_key: fold(raw), filename: name, extension: ext, folder_path: folders.join("/"), session_path: sessionPath, role: roleOf(name), level: levelOf(raw), syllabus_code: codeOf(raw) };
}
export function validateEntries(entries, existing = []) {
  const seen = new Map(existing.map((p) => [fold(p), p])); const folders = new Map();
  // Folder spelling must not split on case or Unicode normalization.
  const inspectFolders = (p) => { const f = checkPath(p).slice(0, -1); for (let i = 1; i <= f.length; i++) { const full = f.slice(0, i).join("/"); const k = fold(full); if (folders.has(k) && folders.get(k) !== full) throw new Error("Conflicting folder spellings: " + full + " and " + folders.get(k)); folders.set(k, full); } };
  existing.forEach(inspectFolders);
  const accepted = [], skipped = []; let bytes = 0;
  if (entries.length > MAX_FILES) throw new Error("Too many entries. Upload a smaller folder or ZIP (maximum " + MAX_FILES + ").");
  for (const e of entries) {
    const meta = describePath(e.path); if (ignorePath(e.path)) { skipped.push({ path: e.path, reason: "System file" }); continue; }
    if (!Object.hasOwn(TYPES,meta.extension)) { skipped.push({ path: e.path, reason: "Unsupported file type" }); continue; }
    if (!Number.isSafeInteger(e.size) || e.size < 1 || e.size > MAX_FILE_BYTES) throw new Error("File exceeds the 25 MB limit or is empty: " + e.path);
    if (seen.has(meta.path_key)) throw new Error("Duplicate path: " + e.path + " (existing: " + seen.get(meta.path_key) + "). No files overwritten.");
    inspectFolders(e.path); seen.set(meta.path_key, e.path); bytes += e.size;
    if (bytes > MAX_IMPORT_BYTES) throw new Error("Expanded import exceeds 350 MB. Split it into smaller ZIPs.");
    accepted.push({ ...e, ...meta });
  }
  if (!accepted.length) throw new Error("No supported teaching files found.");
  return { accepted, skipped, bytes };
}
// Every distinct original remains in Storage. Paired PDF and Office files are grouped only in the UI.
export function groupSessionFiles(files) {
  const groups = new Map();
  for (const f of files.filter((f) => f.role !== "index")) {
    const key = stemOf(f.relative_path);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(f);
  }
  return [...groups.values()].map((sources) => {
    const pdf = sources.find((f) => f.extension === "pdf");
    const office = sources.find((f) => ["pptx", "docx", "xlsx"].includes(f.extension));
    const first = office || pdf || sources[0];
    const preview = sources.find((f) => f.id === first.preview_owner_id) || (first.preview_count>0?first:null) || pdf || first;
    return { id: first.id, role: first.role, name: first.filename, sources, preview, level: first.level, teacherOnly: sources.some(fileTeacherOnly), order: first.presentation_order ?? Math.min(...sources.map(s=>s.presentation_order??Number.MAX_SAFE_INTEGER)) };
  }).sort((a,b) => a.order-b.order || (a.role === "slides" ? -1 : 0) - (b.role === "slides" ? -1 : 0) || compareNatural(a.name, b.name));
}
export function buildSessions(files) {
  const sessions = new Map();
  for (const f of files.filter((f) => f.role !== "index")) {
    const key = f.session_path || f.folder_path || "";
    if (!sessions.has(key)) sessions.set(key, { key, name: key.split("/").at(-1) || "General resources", topicPath: key.split("/").slice(0, -1).join("/"), code: f.syllabus_code || codeOf(key), files: [] });
    const session = sessions.get(key); session.files.push(f);
    if (f.level && !session.level) session.level = f.level;
  }
  return [...sessions.values()].sort((a,b) => compareNatural(a.key,b.key));
}
export function topicFolders(sessions) {
  const root = { key: "", name: "", children: [], sessions: [] };
  for (const session of sessions) {
    const hasSession = /^session\s*\d+/i.test(session.name);
    const parts = (hasSession ? session.topicPath : session.key).split("/").filter(Boolean);
    let current = root;
    for (let n = 0; n < parts.length; n++) {
      const key = parts.slice(0, n + 1).join("/");
      let next = current.children.find((x) => x.key === key);
      if (!next) { next = { key, name: parts[n], children: [], sessions: [] }; current.children.push(next); }
      current = next;
    }
    current.sessions.push(session);
  }
  const sort = (node) => { node.children.sort((a,b) => compareNatural(a.name,b.name)); node.children.forEach(sort); };
  sort(root); return root;
}
export const originalPath = (file) => file.id + "/source." + file.extension;
export const pagePath = (fileId, page) => fileId + "/" + page + ".png";
