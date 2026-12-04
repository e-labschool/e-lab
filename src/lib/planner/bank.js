import { roleById } from "../resources/teacherLibrary.js";
import { allSubtopics, allUnits, findSubtopic, findUnit, normalizeCode, unitOf, topicOf, codesRelated, codesForConcepts, ALL, syllabusIdOfCodes } from "./syllabus.js";

// The teacher's resource bank: one flat list of items from every source, grouped on demand
// by topic title (default) or by the syllabus tree. Pure functions, so they are unit-tested.
export const KINDS = ["Bundles", "Slides", "Worksheets", "Notes", "Labs", "Sims", "Questions"];
const RES_KIND = { Worksheet: "Worksheets", "Lab Practical": "Labs", Questions: "Questions", Presentation: "Slides", Notes: "Notes" };
export const kindOfResourceType = (t) => RES_KIND[t] ?? "Notes"; // guides, reference sheets, data etc. sit with Notes

/** sources: { decks:[deck], resources:[normalised resource], sims:[registry entry], questions:[canonical question] } */
export function buildBank({ decks = [], resources = [], sims = [], questions = [] }) {
  const items = [];
  for (const d of decks) {
    const codes = (d.placements ?? []).filter((p) => p.syllabus === "ib-dp" || p.syllabus === "cambridge-9701").map((p) => p.code);
    items.push({ id: `deck:${d.id}`, kind: "Slides", title: d.title, sub: `${d.slides?.length ?? 0} slides`, codes, open: { type: "deck", id: d.id }, source: "elab_teach" });
  }
  const deckIds = new Set(decks.map((d) => d.id)); const bundles = new Map();
  for (const r of resources) {
    if (r.deckId && deckIds.has(r.deckId)) { (bundles.get(r.bundleId) ?? bundles.set(r.bundleId, []).get(r.bundleId)).push({ r, member: `deck:${r.deckId}` }); continue; } // a bundle's slides are offered as the presentable deck, not as a second file
    const codes = r.topicCodes?.length ? r.topicCodes : [normalizeCode(r.topic)].filter(Boolean);
    const role = r.fileRole ? roleById(r.fileRole) : null; const teacherOnly = r.fileRole === "answers" || r.fileRole === "teacher-guide" || r.fileRole === "prep";
    items.push({ id: `res:${r.id}`, kind: kindOfResourceType(r.resourceType), title: r.title, sub: [role?.label ?? r.resourceType, r.fileType].filter(Boolean).join(" · "), codes, open: { type: "resource", id: r.id }, source: "resource", raw: r, desc: r.description, ...(r.bundleId ? { bundleId: r.bundleId } : {}), ...(teacherOnly ? { teacherOnly: true } : {}) });
    if (r.bundleId) (bundles.get(r.bundleId) ?? bundles.set(r.bundleId, []).get(r.bundleId)).push({ r, member: `res:${r.id}` });
  }
  // One row per bundle that adds all of its files to a lesson at once (the files are still listed one by one too).
  for (const [id, list] of bundles) {
    if (list.length < 2) continue; const codes = [...new Set(list.flatMap(({ r }) => (r.topicCodes?.length ? r.topicCodes : [normalizeCode(r.topic)].filter(Boolean))))];
    items.push({ id: `bundle:${id}`, kind: "Bundles", title: `Bundle: ${list[0].r.bundleTitle}`, sub: `${list.length} files · add them all`, codes, open: { type: "bundle", id, members: list.map((x) => x.member) }, source: "bundle" });
  }
  for (const s of sims) {
    if (s.status && s.status !== "live") continue;
    items.push({ id: `sim:${s.id}`, kind: "Sims", title: s.title, sub: "Simulation", codes: codesForConcepts(s.conceptIds), open: { type: "sim", id: s.id }, source: "elab_interactive", desc: s.description });
  }
  const byTopic = new Map();
  for (const q of questions) { const c = normalizeCode(q.topicCode); if (!c) continue; if (!byTopic.has(c)) byTopic.set(c, []); byTopic.get(c).push(q.id); }
  for (const [code, ids] of byTopic) items.push({ id: `qs:${code}`, kind: "Questions", title: `Question bank: ${ids.length} question${ids.length === 1 ? "" : "s"}`, sub: "Pick from the question bank", codes: [code], open: { type: "questions", ids }, source: "question_bank" });
  return items;
}

const matches = (it, kind, q, codes, selected) => (kind === "All" || it.kind === kind)
  && (!selected?.length || it.codes.some((c) => selected.some((w) => codesRelated(c, w))))
  && (!q || `${it.title} ${it.sub}`.toLowerCase().includes(q) || (codes && it.codes.some((c) => codes.includes(topicOf(c)) || codes.some((x) => c === unitOf(x)))));

/** Groups by topic: one group per sub-topic (title + code) in syllabus order; unit-level and unlinked items get their own groups. */
export function groupByTopic(items, { kind = "All", query = "", codes = null, first = null, selected = null, syllabus = ALL } = {}) {
  const q = String(query).trim().toLowerCase();
  const shown = items.filter((it) => matches(it, kind, q, codes, selected));
  const groups = [];
  for (const st of allSubtopics(syllabus)) { const its = shown.filter((i) => i.codes.some((c) => topicOf(c) === st.code)); if (its.length) groups.push({ key: st.code, code: st.code, title: st.title, items: its }); }
  for (const u of allUnits(syllabus)) { const its = shown.filter((i) => i.codes.includes(u.code) && !i.codes.some((c) => findSubtopic(topicOf(c), syllabus))); if (its.length) groups.push({ key: u.code, code: u.code, title: `${u.title} (whole unit)`, items: its }); }
  const loose = shown.filter((i) => !i.codes.some((c) => findSubtopic(topicOf(c), syllabus) || findUnit(c, syllabus)));
  if (loose.length) groups.push({ key: "none", code: null, title: "Not linked to a topic yet", items: loose });
  if (first) groups.sort((a, b) => (b.code === first) - (a.code === first)); // the lesson's own topic first (stable)
  return groups;
}

/** Counts per topic code, and per statement code, for the syllabus tree. A unit-level item counts toward its unit only. */
export function countsByCode(items, { kind = "All" } = {}) {
  const n = {}; const pool = items.filter((it) => kind === "All" || it.kind === kind);
  for (const st of allSubtopics()) { n[st.code] = pool.filter((i) => i.codes.some((c) => topicOf(c) === st.code)).length; for (const x of st.statements) n[x.code] = pool.filter((i) => i.codes.some((c) => codesRelated(c, x.code))).length; }
  for (const u of allUnits()) n[u.code] = new Set(pool.filter((i) => i.codes.some((c) => c === u.code || c.startsWith(u.code + "."))).map((i) => i.id)).size;
  return n;
}
export const itemsForCode = (items, code, { kind = "All" } = {}) => items.filter((i) => (kind === "All" || i.kind === kind) && i.codes.some((c) => codesRelated(c, code)));

/** Only what belongs to one curriculum: items tagged to the other syllabus are left out; untagged items stay. null = everything. */
export const itemsForCurriculum = (items, id) => (!id ? items : items.filter((i) => !i.codes?.length || i.codes.some((c) => syllabusIdOfCodes([c]) === id)));
