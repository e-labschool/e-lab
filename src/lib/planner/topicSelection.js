import { allSubtopics, allUnits, ALL as SYLLABUS } from "./syllabus.js";

// A selection is a list of syllabus codes: unit ("R3"), topic ("R3.1") or statement ("R3.1.4").
// Internally it is expanded to the smallest pieces (statements; a topic without statements counts as one piece),
// toggled, then packed back: all statements of a topic -> the topic code, all topics of a unit -> the unit code.
const unitsOf = (syl) => allUnits(syl);
const leavesOfTopic = (t) => (t.statements.length ? t.statements.map((s) => s.code) : [t.code]);
export function leavesOf(code, syl = SYLLABUS) {
  const u = unitsOf(syl).find((x) => x.code === code); if (u) return u.subtopics.flatMap(leavesOfTopic);
  const t = allSubtopics(syl).find((x) => x.code === code); if (t) return leavesOfTopic(t);
  return [code];
}
const expand = (sel, syl) => new Set(sel.flatMap((c) => leavesOf(c, syl)));
export function pack(leafSet, syl = SYLLABUS) {
  const out = [];
  for (const u of unitsOf(syl)) {
    const all = u.subtopics.flatMap(leavesOfTopic);
    if (all.length && all.every((l) => leafSet.has(l))) { out.push(u.code); continue; }
    for (const t of u.subtopics) { const ls = leavesOfTopic(t); if (ls.every((l) => leafSet.has(l))) out.push(t.code); else for (const l of ls) if (leafSet.has(l)) out.push(l); }
  }
  for (const l of leafSet) if (!allSubtopics(syl).some((t) => leavesOfTopic(t).includes(l)) && !out.includes(l)) out.push(l); // codes this syllabus does not know are kept as they are
  return out;
}
/** "on" | "part" | "off" for any code, given the selection. */
export function stateOf(sel, code, syl = SYLLABUS) {
  const have = expand(sel, syl); const ls = leavesOf(code, syl); const n = ls.filter((l) => have.has(l)).length;
  return n === 0 ? "off" : n === ls.length ? "on" : "part";
}
/** Tick or untick a unit/topic/statement. A partly ticked parent becomes fully ticked. */
export function toggle(sel, code, syl = SYLLABUS) {
  const have = expand(sel, syl); const ls = leavesOf(code, syl); const turnOn = stateOf(sel, code, syl) !== "on";
  for (const l of ls) turnOn ? have.add(l) : have.delete(l);
  return pack(have, syl);
}
export const removeCode = (sel, code, syl = SYLLABUS) => (stateOf(sel, code, syl) === "off" ? sel : toggle(stateOf(sel, code, syl) === "on" ? sel : toggle(sel, code, syl), code, syl));
/** Topics (R3.1 level) a selection touches, e.g. ["R3.1", "R3.4"]. */
export const topicsTouched = (sel, syl = SYLLABUS) => { const have = expand(sel, syl); return allSubtopics(syl).filter((t) => leavesOfTopic(t).some((l) => have.has(l))).map((t) => t.code); };

// ---- groups of statements (the "by topic" view): a cluster is a list of statement codes ----
export function stateOfMany(sel, codes, syl = SYLLABUS) {
  const have = expand(sel, syl); const n = codes.filter((l) => have.has(l)).length;
  return n === 0 ? "off" : n === codes.length ? "on" : "part";
}
export function toggleMany(sel, codes, syl = SYLLABUS) {
  const have = expand(sel, syl); const turnOn = stateOfMany(sel, codes, syl) !== "on";
  for (const l of codes) turnOn ? have.add(l) : have.delete(l);
  return pack(have, syl);
}
