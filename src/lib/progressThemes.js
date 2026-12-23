// Topic themes: the topics students actually revise (Acids & bases, Redox...) built from the existing
// syllabus subtopic codes.  Pure and data-driven: nothing is stored, everything is computed from the
// subtopic stats the Progress page already loads.
import { classifyTopic } from "./progressConfig.js";

export const TOPIC_THEMES = Object.freeze([
  { id: "atomic", label: "Atomic structure & periodicity", short: "Atomic", codes: ["S1.2", "S1.3", "S3.1"], color: "#0891b2", soft: "#dcf2f9", glyph: "⚛" },
  { id: "moles", label: "Particles, moles & gases", short: "Moles", codes: ["S1.1", "S1.4", "S1.5", "R2.1"], color: "#0d9488", soft: "#d9f4ef", glyph: "⚖" },
  { id: "bonding", label: "Bonding & structure", short: "Bonding", codes: ["S2.1", "S2.2", "S2.3", "S2.4"], color: "#a21caf", soft: "#f6e3f8", glyph: "⌬" },
  { id: "organic", label: "Organic chemistry", short: "Organic", codes: ["S3.2", "R3.3", "R3.4"], color: "#166534", soft: "#e0f2e3", glyph: "⬡" },
  { id: "energetics", label: "Energetics", short: "Energetics", codes: ["R1.1", "R1.2", "R1.3", "R1.4"], color: "#dc2626", soft: "#fde4e1", glyph: "♨" },
  { id: "kinetics", label: "Kinetics", short: "Kinetics", codes: ["R2.2"], color: "#ca8a04", soft: "#fdf0cf", glyph: "⏲" },
  { id: "equilibrium", label: "Equilibrium", short: "Equilibrium", codes: ["R2.3"], color: "#4f46e5", soft: "#e6e8ff", glyph: "⇌" },
  { id: "acids", label: "Acids & bases", short: "Acids & bases", codes: ["R3.1"], color: "#ea580c", soft: "#fdeadb", glyph: "⚗" },
  { id: "redox", label: "Redox & electrochemistry", short: "Redox", codes: ["R3.2"], color: "#2563eb", soft: "#e0eaff", glyph: "⚡" },
]);


/** Roll the subtopic stats up into one record per theme.  Subtopics a student's level does not include
 *  (no concepts) are ignored, so SL students are not asked to finish HL-only material. */
export function computeThemeStats(subtopicStats = []) {
  return TOPIC_THEMES.map((th) => {
    const subs = subtopicStats.filter((s) => th.codes.includes(s.code) && (s.totalConcepts ?? 0) > 0);
    const total = subs.reduce((n, s) => n + s.totalConcepts, 0);
    const done = subs.reduce((n, s) => n + s.completedConcepts, 0);
    const learnedPercent = total > 0 ? Math.round((done / total) * 100) : 0;
    const marked = subs.filter((s) => s.assessedPercent != null && s.attemptCount > 0);
    const attemptCount = marked.reduce((n, s) => n + s.attemptCount, 0);
    const assessedPercent = attemptCount > 0 ? Math.round(marked.reduce((n, s) => n + s.assessedPercent * s.attemptCount, 0) / attemptCount) : null;
    const status = classifyTopic({ learnedPercent, assessedPercent, attemptCount });
    return { ...th, subtopics: subs, totalConcepts: total, completedConcepts: done, learnedPercent, assessedPercent, attemptCount, status, complete: total > 0 && done >= total };
  });
}
