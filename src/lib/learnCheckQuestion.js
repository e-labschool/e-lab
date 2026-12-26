import { normalizeStimulus } from "./normalizeStimulus.js";

// An empty JSONB object is the saved representation of "no question image".
// Preserve nonempty malformed data so the existing renderer can report it.
export function learnCheckStimulus(value) {
  const parsed = normalizeStimulus(value);
  if (parsed == null || parsed === "" || (
    typeof parsed === "object" && !Array.isArray(parsed) && Object.keys(parsed).length === 0
  )) return null;
  return parsed;
}

// Both Admin Preview (raw learn_manual_questions rows) and the student RPC
// (question_content) must reach the same renderer, including image stimulus.
export function questionForLearnCheck(item) {
  if (!item) return null;
  if (item.question) {
    const stimulus = learnCheckStimulus(item.question.stimulus)
      ?? (item.source_type === "manual" ? learnCheckStimulus(item.stimulus) : null);
    return { ...item.question, stimulus };
  }
  if (!item.question_text) return null;
  return {
    id: item.item_id || item.id,
    questionText: item.question_text,
    questionType: String(item.question_type || "").toLowerCase() === "mcq" ? "MCQ" : "Short Response",
    options: Array.isArray(item.options) ? item.options : [],
    parts: Array.isArray(item.parts) ? item.parts : [],
    marks: item.marks ?? 1,
    stimulus: learnCheckStimulus(item.stimulus),
  };
}
