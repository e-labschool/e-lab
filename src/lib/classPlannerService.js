import { supabase } from "./supabaseClient.js";
import { loadUserScopedValue, saveUserScopedValue } from "./userScopedStorage.js";
import { newId } from "./decks/deckModel.js";

// Centralizes every Class Planner DB call, same pattern as every other
// service in this project. Both tables already have RLS scoping every
// call to the signed-in teacher's own rows — nothing here needs to filter
// by user_id manually beyond what's convenient for inserts.
//
// With no Supabase client (tests, previews) the same calls run on browser storage, so the planner can be
// exercised without a database. `notes` needs supabase/migrations/class_planner_calendar_incremental.sql.
const LOCAL = "shared";
const lp = () => loadUserScopedValue(LOCAL, "planner:plans", []);
const lb = () => loadUserScopedValue(LOCAL, "planner:blocks", []);
const sp = (v) => saveUserScopedValue(LOCAL, "planner:plans", v);
const sb = (v) => saveUserScopedValue(LOCAL, "planner:blocks", v);
const now = () => new Date().toISOString();

export async function listClassPlans() {
  if (!supabase) return lp().filter((p) => p.status !== "archived").sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
  const { data, error } = await supabase.from("class_plans").select("*").neq("status", "archived").order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getClassPlan(id) {
  if (!supabase) return lp().find((p) => p.id === id) ?? null;
  const { data, error } = await supabase.from("class_plans").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

export async function createClassPlan({ title, classGroup, topicCode, topicCodes, folderId, level, durationMinutes, plannedDate, notes }) {
  if (!supabase) {
    const plan = { id: newId(), user_id: "local", title, class_group: classGroup || null, topic_code: topicCode || topicCodes?.[0] || null, topic_codes: topicCodes ?? (topicCode ? [topicCode] : []), folder_id: folderId ?? null, level: level || null, duration_minutes: durationMinutes ?? 60, planned_date: plannedDate || null, notes: notes ?? null, status: "draft", created_at: now(), updated_at: now() };
    sp([...lp(), plan]); return plan;
  }
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) throw new Error("You need to be signed in to create a class plan.");

  const row = { user_id: userId, title, class_group: classGroup || null, topic_code: topicCode || topicCodes?.[0] || null, level: level || null, duration_minutes: durationMinutes, planned_date: plannedDate || null, ...(notes ? { notes } : {}) };
  const extra = { ...(topicCodes ? { topic_codes: topicCodes } : {}), ...(folderId ? { folder_id: folderId } : {}) };
  let res = await supabase.from("class_plans").insert({ ...row, ...extra }).select().single();
  if (res.error && isMissingPlanColumn(res.error)) res = await supabase.from("class_plans").insert(row).select().single();   // teacher_library_incremental.sql not run yet
  if (res.error) throw res.error;
  return res.data;
}

const isMissingPlanColumn = (e) => /folder_id|topic_codes|taught_on/.test(e?.message ?? "");
export async function updateClassPlan(id, fields) {
  if (!supabase) { const next = lp().map((p) => (p.id === id ? { ...p, ...fields, updated_at: now() } : p)); sp(next); return next.find((p) => p.id === id); }
  let res = await supabase.from("class_plans").update(fields).eq("id", id).select().single();
  if (res.error && isMissingPlanColumn(res.error)) { const { folder_id, topic_codes, taught_on, ...rest } = fields; res = await supabase.from("class_plans").update(rest).eq("id", id).select().single(); }
  if (res.error) throw res.error;
  return res.data;
}

/** A lesson counts as taught once it has been run to the end in classroom mode. Needs class_plans.taught_on (migration 07); without it nothing breaks, the count just stays 0. */
export const markTaught = (id, date) => updateClassPlan(id, { taught_on: date }).catch(() => null);

/** "Duplicate" — a real, independent copy: its own plan row and its own
 * copies of every lesson block, never sharing rows with the original. */
export async function duplicateClassPlan(id, over = {}) {
  const original = await getClassPlan(id);
  const blocks = await listLessonBlocks(id);
  const copy = await createClassPlan({
    title: over.title ?? `${original.title} (Copy)`, classGroup: over.classGroup ?? original.class_group, topicCode: original.topic_code, topicCodes: original.topic_codes, folderId: over.folderId ?? original.folder_id,
    level: original.level, durationMinutes: original.duration_minutes, plannedDate: over.plannedDate ?? null, notes: original.notes,
  });
  for (const b of blocks) {
    await addLessonBlock(copy.id, {
      position: b.position, blockType: b.block_type, title: b.title, content: b.content,
      durationMinutes: b.duration_minutes, sourceType: b.source_type, sourceRef: b.source_ref,
      teacherNotes: b.teacher_notes, studentFacing: b.student_facing,
    });
  }
  return copy;
}

/** Deletes a lesson and its blocks for good. (Archive hides it; this removes it.) */
export async function deleteClassPlan(id) {
  if (!supabase) { sb(lb().filter((b) => b.class_plan_id !== id)); sp(lp().filter((p) => p.id !== id)); return; }
  const { error } = await supabase.from("class_plans").delete().eq("id", id); // lesson_blocks go with it (on delete cascade)
  if (error) throw error;
}

export async function archiveClassPlan(id) {
  return updateClassPlan(id, { status: "archived" });
}

export async function listLessonBlocks(classPlanId) {
  if (!supabase) return lb().filter((b) => b.class_plan_id === classPlanId).sort((a, b) => a.position - b.position);
  const { data, error } = await supabase.from("lesson_blocks").select("*").eq("class_plan_id", classPlanId).order("position", { ascending: true });
  if (error) throw error;
  return data;
}

/**
 * Adds a lesson block as an independent, editable COPY — content is
 * stored directly on this row, never a live reference. Editing it later
 * can never mutate the Teach/Question Bank/Resource it came from, since
 * there is no relational link back, only an informational source_ref.
 */
export async function addLessonBlock(classPlanId, { position, blockType, title, content, durationMinutes, sourceType = "custom", sourceRef = null, teacherNotes = null, studentFacing = true }) {
  if (!supabase) {
    const block = { id: newId(), class_plan_id: classPlanId, user_id: "local", position, block_type: blockType, title, content, duration_minutes: durationMinutes, source_type: sourceType, source_ref: sourceRef, teacher_notes: teacherNotes, student_facing: studentFacing, created_at: now(), updated_at: now() };
    sb([...lb(), block]); return block;
  }
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  const { data, error } = await supabase
    .from("lesson_blocks")
    .insert({ class_plan_id: classPlanId, user_id: userId, position, block_type: blockType, title, content, duration_minutes: durationMinutes, source_type: sourceType, source_ref: sourceRef, teacher_notes: teacherNotes, student_facing: studentFacing })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateLessonBlock(id, fields) {
  if (!supabase) { const next = lb().map((b) => (b.id === id ? { ...b, ...fields, updated_at: now() } : b)); sb(next); return next.find((b) => b.id === id); }
  const { data, error } = await supabase.from("lesson_blocks").update(fields).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteLessonBlock(id) {
  if (!supabase) { sb(lb().filter((b) => b.id !== id)); return; }
  const { error } = await supabase.from("lesson_blocks").delete().eq("id", id);
  if (error) throw error;
}

/** Persists a full reordering — called after a drag/move-up/move-down
 * changes the sequence, so `position` always matches what's on screen. */
export async function reorderLessonBlocks(orderedIds) {
  if (!supabase) { sb(lb().map((b) => (orderedIds.includes(b.id) ? { ...b, position: orderedIds.indexOf(b.id) } : b))); return; }
  await Promise.all(orderedIds.map((id, i) => supabase.from("lesson_blocks").update({ position: i }).eq("id", id)));
}
