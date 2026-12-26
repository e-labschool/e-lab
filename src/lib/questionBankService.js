import { supabase } from "./supabaseClient.js";
import { SOURCE, SYLLABUS_VERSION } from "../data/questions/schema.js";

// Centralizes every Admin Question Bank DB call. Saving ALWAYS goes
// through save_question_with_secrets() — this file never does a direct
// insert/update on questions or question_secrets, per the architecture.

export async function listQuestions({ filters = {}, page = 1, pageSize = 25 } = {}) {
  if (!supabase) return { rows: [], totalCount: 0 };
  let query = supabase.from("elab_admin_question_search").select("*", { count: "exact" });

  if (filters.topicCode) query = query.eq("topic_code", filters.topicCode);
  if (filters.concept) query = query.eq("concept", filters.concept);
  if (filters.level) query = query.eq("level", filters.level);
  if (filters.paper) query = query.eq("paper", filters.paper);
  if (filters.questionType) query = query.eq("question_type", filters.questionType);
  if (filters.difficulty) query = query.eq("difficulty", filters.difficulty);
  if (filters.status) query = query.eq("status", filters.status);
  // review / reuse metadata with NO migration: guide version = the existing syllabus_version column, review flag = the existing tags list ("needs-review")
  if (filters.guide?.trim()) query = query.ilike("syllabus_version", `%${filters.guide.trim()}%`);
  if (filters.needsReview) query = query.contains("tags", ["needs-review"]);
  if (filters.letteredWithoutParts) query=query.eq("lettered_without_parts",true);
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    // Do not interpolate user-supplied text into PostgREST's OR grammar.
    // Parentheses and commas are ordinary characters in this scalar filter.
    const escaped=q.replace(/[\\%_]/g,c=>"\\"+c);
    if (/^EL-[A-Z][0-9]+-[0-9]+-[0-9]+$/i.test(q)) query=query.eq("id",q.toUpperCase());
    else if (/^EL-/i.test(q)) query=query.ilike("id",`%${escaped}%`);
    else query=query.ilike("question_content",`%${escaped}%`);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, error, count } = await query.order("updated_at", { ascending: false }).order("id",{ascending:true}).range(from, to);
  if (error) throw error;
  return { rows: data, totalCount: count ?? 0 };
}

export async function getQuestion(id) {
  if (!supabase) return null;
  const { data, error } = await supabase.from("questions").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

/**
 * Reads the current secrets for an existing question through the secure
 * admin-only RPC — no direct SELECT on question_secrets exists anymore
 * (the live database revokes that table-level privilege entirely, even
 * for admins). Unlike the previous best-effort version, this THROWS on
 * failure rather than returning null — callers must treat a failed load
 * as blocking, never as "no secrets exist".
 */
export async function getAdminQuestionSecrets(questionId) {
  if (!supabase) throw new Error("Not connected to Supabase.");
  const { data, error } = await supabase.rpc("get_admin_question_secrets", { p_question_id: questionId });
  if (error) throw error;
  return data?.[0] ?? null; // the RPC returns a set; a real question_secrets row is exactly one
}

/** The ONLY write path for questions + question_secrets, per the architecture. */
export async function saveQuestionWithSecrets(fields) {
  if (!supabase) throw new Error("Not connected to Supabase.");
  const { data, error } = await supabase.rpc("save_question_with_secrets", {
    p_question_id: fields.id,
    p_curriculum_section: fields.curriculumSection,
    p_topic_code: fields.topicCode,
    p_topic_title: fields.topicTitle,
    p_unit_code: fields.unitCode,
    p_unit_title: fields.unitTitle,
    p_concept: fields.concept,
    p_level: fields.level,
    p_paper: fields.paper,
    p_question_type: fields.questionType,
    p_difficulty: fields.difficulty,
    p_marks: fields.marks,
    p_command_terms: fields.commandTerms,
    p_tags: fields.tags,
    p_question_content: fields.questionContent,
    p_visual_data: fields.visualData,
    p_parts: fields.parts,
    p_options: fields.options,
    p_estimated_minutes: fields.estimatedMinutes,
    p_data_booklet_required: fields.dataBookletRequired,
    p_calculator_required: fields.calculatorRequired,
    p_status: fields.status,
    p_correct_answer_data: fields.correctAnswerData,
    p_markscheme: fields.markscheme,
    p_explanation: fields.explanation,
    // Previously omitted entirely — see the migration note: this was the
    // exact cause of the classify-always-says-UPDATE bug, since these
    // two fields could never actually be persisted before.
    p_source: fields.source ?? SOURCE,
    p_syllabus_version: fields.syllabusVersion ?? SYLLABUS_VERSION,
  });
  if (error) throw error;
  return data;
}

/**
 * Authoritative NEW/UNCHANGED/UPDATE classification, computed entirely
 * server-side against the FULL canonical content + secrets — never a
 * reduced public-fields-only comparison. Returns only a classification
 * label per id; secret values themselves are never sent to the client.
 */
export async function classifyQuestionImport(questions) {
  if (!supabase) return {};
  const { data, error } = await supabase.rpc("classify_question_import", {
    p_questions: questions.map((q) => ({
      id: q.id, curriculumSection: q.curriculumSection, topicCode: q.topicCode, topicTitle: q.topicTitle,
      unitCode: q.unitCode, unitTitle: q.unitTitle, concept: q.concept, level: q.level, paper: q.paper,
      questionType: q.questionType, difficulty: q.difficulty, marks: q.marks,
      commandTerms: q.commandTerms ?? [], tags: q.tags ?? [], questionContent: q.questionContent,
      visualData: q.visualData ?? null, parts: q.parts ?? null, options: q.options ?? null,
      estimatedMinutes: q.estimatedMinutes ?? null, dataBookletRequired: Boolean(q.dataBookletRequired),
      calculatorRequired: Boolean(q.calculatorRequired), source: q.source, syllabusVersion: q.syllabusVersion,
      correctAnswerData: q.correctAnswerData ?? null, markscheme: q.markscheme ?? null, explanation: q.explanation ?? null,
    })),
  });
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.question_id, r.classification]));
}

/**
 * Transactional batch import — calls the NEW bulk_import_questions RPC
 * (see the separate SQL proposal; NOT yet created in the live database).
 * The whole batch either fully succeeds or fully rolls back; there is no
 * partial-import outcome. Internally, this RPC reuses
 * save_question_with_secrets() per question — no separate insert/version
 * logic is introduced anywhere.
 */
export async function bulkImportQuestions(questions) {
  if (!supabase) throw new Error("Not connected to Supabase.");
  const { data, error } = await supabase.rpc("bulk_import_questions", {
    p_questions: questions.map((fields) => ({
      p_question_id: fields.id, p_curriculum_section: fields.curriculumSection, p_topic_code: fields.topicCode,
      p_topic_title: fields.topicTitle, p_unit_code: fields.unitCode, p_unit_title: fields.unitTitle,
      p_concept: fields.concept, p_level: fields.level, p_paper: fields.paper, p_question_type: fields.questionType,
      p_difficulty: fields.difficulty, p_marks: fields.marks, p_command_terms: fields.commandTerms ?? [],
      p_tags: fields.tags ?? [], p_question_content: fields.questionContent, p_visual_data: fields.visualData ?? null,
      p_parts: fields.parts ?? null, p_options: fields.options ?? null, p_estimated_minutes: fields.estimatedMinutes ?? null,
      p_data_booklet_required: Boolean(fields.dataBookletRequired), p_calculator_required: Boolean(fields.calculatorRequired),
      p_status: fields.status, p_correct_answer_data: fields.correctAnswerData ?? null,
      p_markscheme: fields.markscheme ?? null, p_explanation: fields.explanation ?? null,
      p_source: fields.source ?? SOURCE, p_syllabus_version: fields.syllabusVersion ?? SYLLABUS_VERSION,
    })),
  });
  if (error) throw error;
  return data; // { imported: [...ids] }
}

/**
 * Uploads an Admin-provided question image to the question-media bucket
 * under a deterministic questions/{question_id}/ path, and returns its
 * public URL. Admin-only in practice — enforced by storage RLS
 * (question-media bucket write policies check is_admin()), not by
 * anything client-side.
 */
export async function uploadQuestionImage(questionId, file) {
  if (!supabase) throw new Error("Not connected to Supabase.");
  const ext = file.name.split(".").pop();
  const safeName = `${Date.now()}.${ext}`;
  const path = `questions/${questionId}/${safeName}`;
  const { error } = await supabase.storage.from("question-media").upload(path, file, { upsert: false, contentType: file.type, cacheControl: "0" });
  if (error) throw error;
  // Persistent locator only; protected-media delivers bytes after Batch 5 cutover.
  const { data } = supabase.storage.from("question-media").getPublicUrl(path);
  return data.publicUrl;
}

/** Lightweight fetch of every question's visual-relevant fields only —
 * used ONLY to compute real quick-filter counters (never hardcoded) and
 * apply the visual filter. Not the main paginated list query. */
export async function listQuestionsForVisualStats() {
  if (!supabase) return [];
  const { data, error } = await supabase.from("questions").select("id, question_content, visual_data, parts");
  if (error) throw error;
  return data;
}
