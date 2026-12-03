import dpChemistry2025 from "../../data/curricula/dp-chemistry/2025.js";
import { STATEMENTS } from "../../data/curricula/dp-chemistry/statements.js";

// The syllabus as a browsable tree, derived from the curriculum map (never typed by hand).
// A syllabus is a { id, label, sections:[{label, units:[{code,title,subtopics:[{code,title,conceptIds}]}]}] }.
// Resources are matched by short code ("R3.4"), so a new syllabus only needs a new tree, not new resources.
// Three levels: unit (R3) > topic (R3.1) > statement (R3.1.4). Statements come from the syllabus guide (statements.js); a syllabus without them simply has topics only.
function build(cur, id, label, statements = []) {
  const byTopic = {}; for (const st of statements) (byTopic[st.code.split(".").slice(0, 2).join(".")] ??= []).push(st);
  return { id, label, sections: cur.sections.map((s) => ({ label: s.label, units: s.topics.map((t) => {
    const n = t.id.split("-")[1];
    return { code: `${s.label[0]}${n}`, title: t.label, subtopics: t.subtopics.map((st) => { const code = `${s.label[0]}${n}.${st.id.split("-")[1].split(".")[1]}`; return { code, title: st.label, conceptIds: st.conceptIds ?? [], statements: byTopic[code] ?? [] }; }) };
  }) })) };
}
export const SYLLABI = [build(dpChemistry2025, "ib-dp", "IB DP Chemistry", STATEMENTS)];
export const SYLLABUS = SYLLABI[0];

export const allSubtopics = (syl = SYLLABUS) => syl.sections.flatMap((s) => s.units.flatMap((u) => u.subtopics.map((st) => ({ ...st, unitCode: u.code, unitTitle: u.title, section: s.label }))));
export const allUnits = (syl = SYLLABUS) => syl.sections.flatMap((s) => s.units.map((u) => ({ ...u, section: s.label })));
export const allStatements = (syl = SYLLABUS) => allSubtopics(syl).flatMap((t) => t.statements.map((st) => ({ ...st, topicCode: t.code, topicTitle: t.title })));
export const findStatement = (code, syl = SYLLABUS) => allStatements(syl).find((s) => s.code === code) ?? null;
/** "R3.1.4" -> "R3.1"; a topic or unit code is returned unchanged. */
export const topicOf = (code) => String(code ?? "").split(".").slice(0, 2).join(".");
/** Does a file/lesson tagged `have` belong with a pick of `want`?  Either may be a unit, topic or statement code: a tag on R3.1 serves R3.1.4, and a tag on R3.1.4 serves R3.1. */
export const codesRelated = (have, want) => have === want || have.startsWith(want + ".") || want.startsWith(have + ".");
export const findSubtopic = (code, syl = SYLLABUS) => allSubtopics(syl).find((s) => s.code === code) ?? null;
export const findUnit = (code, syl = SYLLABUS) => allUnits(syl).find((u) => u.code === code) ?? null;

/** "Reactivity 3.4", "r3.4", "R 3.4", "Reactivity 3" -> "R3.4" / "R3"; anything else -> null */
export function normalizeCode(text) {
  const m = String(text ?? "").trim().match(/^(structure|reactivity|s|r)\s*(\d)(?:\.(\d{1,2}))?(?:\.(\d{1,2}))?$/i);
  return m ? `${m[1][0].toUpperCase()}${m[2]}${m[3] ? "." + m[3] : ""}${m[3] && m[4] ? "." + m[4] : ""}` : null;
}
export const unitOf = (code) => String(code ?? "").split(".")[0];

/** First sub-topic whose concept list shares a concept with the given ids (how simulations find their topic). */
export function codesForConcepts(conceptIds = [], syl = SYLLABUS) {
  const mine = new Set(conceptIds); const hits = [];
  for (const st of allSubtopics(syl)) if (st.conceptIds.some((c) => mine.has(c))) hits.push(st.code);
  return hits;
}

/** Searches the tree: a code ("R1.1", "r3") or words from a title. Returns matching sub-topic codes. */
export function searchCodes(query, syl = SYLLABUS) {
  const q = String(query ?? "").trim().toLowerCase(); if (!q) return null;
  const c = normalizeCode(q);
  if (c) return allSubtopics(syl).filter((s) => codesRelated(s.code, c)).map((s) => s.code);
  const words = q.split(/\s+/);
  const hit = new Set(allSubtopics(syl).filter((s) => words.every((w) => `${s.code} ${s.title} ${s.unitTitle}`.toLowerCase().includes(w))).map((s) => s.code));
  for (const st of allStatements(syl)) if (words.every((w) => `${st.code} ${st.text}`.toLowerCase().includes(w))) hit.add(st.topicCode); // a statement's words find its topic
  return [...hit];
}
