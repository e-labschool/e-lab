import dpChemistry2025 from "../../data/curricula/dp-chemistry/2025.js";

// The syllabus as a browsable tree, derived from the curriculum map (never typed by hand).
// A syllabus is a { id, label, sections:[{label, units:[{code,title,subtopics:[{code,title,conceptIds}]}]}] }.
// Resources are matched by short code ("R3.4"), so a new syllabus only needs a new tree, not new resources.
function build(cur, id, label) {
  return { id, label, sections: cur.sections.map((s) => ({ label: s.label, units: s.topics.map((t) => {
    const n = t.id.split("-")[1];
    return { code: `${s.label[0]}${n}`, title: t.label, subtopics: t.subtopics.map((st) => ({ code: `${s.label[0]}${n}.${st.id.split("-")[1].split(".")[1]}`, title: st.label, conceptIds: st.conceptIds ?? [] })) };
  }) })) };
}
export const SYLLABI = [build(dpChemistry2025, "ib-dp", "IB DP Chemistry")];
export const SYLLABUS = SYLLABI[0];

export const allSubtopics = (syl = SYLLABUS) => syl.sections.flatMap((s) => s.units.flatMap((u) => u.subtopics.map((st) => ({ ...st, unitCode: u.code, unitTitle: u.title, section: s.label }))));
export const allUnits = (syl = SYLLABUS) => syl.sections.flatMap((s) => s.units.map((u) => ({ ...u, section: s.label })));
export const findSubtopic = (code, syl = SYLLABUS) => allSubtopics(syl).find((s) => s.code === code) ?? null;
export const findUnit = (code, syl = SYLLABUS) => allUnits(syl).find((u) => u.code === code) ?? null;

/** "Reactivity 3.4", "r3.4", "R 3.4", "Reactivity 3" -> "R3.4" / "R3"; anything else -> null */
export function normalizeCode(text) {
  const m = String(text ?? "").trim().match(/^(structure|reactivity|s|r)\s*(\d)(?:\.(\d{1,2}))?$/i);
  return m ? `${m[1][0].toUpperCase()}${m[2]}${m[3] ? "." + m[3] : ""}` : null;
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
  if (c) return allSubtopics(syl).filter((s) => s.code === c || s.code.startsWith(c + ".")).map((s) => s.code);
  const words = q.split(/\s+/);
  return allSubtopics(syl).filter((s) => words.every((w) => `${s.code} ${s.title} ${s.unitTitle}`.toLowerCase().includes(w))).map((s) => s.code);
}
