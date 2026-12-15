import { supabase } from "./supabaseClient.js";
import { assignmentLinkProblem, normaliseJoinCode } from "./classroomRules.js";

// Classes, joining and assignments.  Needs supabase/migrations/classroom_join_assignments_incremental.sql.
// Without Supabase, or before that script is run, every read returns an empty list and a write explains what is missing.
const NEEDS_SETUP = "Classes are not set up yet. Run classroom_join_assignments_incremental.sql in Supabase first.";
const missing = (e) => /class_members|class_assignments|assignment_progress|join_class|my_classes|class_roster|schema cache/i.test(e?.message ?? "");
async function run(promise, fallback) {
  const { data, error } = await promise;
  if (error) { if (missing(error)) { if (fallback !== undefined) return fallback; throw new Error(NEEDS_SETUP); } throw error; }
  return data;
}
const need = () => { if (!supabase) throw new Error("Classes need an online account."); };

// ---- student ----
export async function joinClass(rawCode) {
  need(); const code = normaliseJoinCode(rawCode);
  if (!code) throw new Error("A class code has 6 letters and numbers, for example K7M2QX.");
  return run(supabase.rpc("join_class", { p_code: code }));
}
export async function leaveClass(classId) { need(); await run(supabase.rpc("leave_class", { p_class_id: classId })); }
export async function myClasses() { if (!supabase) return []; return run(supabase.rpc("my_classes"), []); }
/** Assignments for all of the student's classes, each with `done`. */
export async function myAssignments() {
  if (!supabase) return [];
  const rows = await run(supabase.from("class_assignments").select("*").order("due_at", { ascending: true, nullsFirst: false }), []);
  if (rows.length === 0) return [];
  const prog = await run(supabase.from("assignment_progress").select("assignment_id").in("assignment_id", rows.map((r) => r.id)), []);
  const done = new Set(prog.map((p) => p.assignment_id));
  return rows.map((r) => ({ ...r, done: done.has(r.id) }));
}
export async function setAssignmentDone(assignmentId, done) {
  need(); const { data: u } = await supabase.auth.getUser(); const uid = u?.user?.id; if (!uid) throw new Error("You need to be signed in.");
  if (done) await run(supabase.from("assignment_progress").upsert({ assignment_id: assignmentId, student_id: uid }));
  else await run(supabase.from("assignment_progress").delete().eq("assignment_id", assignmentId).eq("student_id", uid));
}

// ---- teacher ----
export async function classRoster(classId) { if (!supabase) return []; return run(supabase.rpc("class_roster", { p_class_id: classId }), []); }
export async function removeStudent(classId, studentId) { need(); await run(supabase.from("class_members").delete().eq("class_id", classId).eq("student_id", studentId)); }
export async function setJoinOpen(classId, open) { need(); await run(supabase.from("teacher_classes").update({ join_open: open }).eq("id", classId)); }
export async function listAssignments(classId) { if (!supabase) return []; return run(supabase.from("class_assignments").select("*").eq("class_id", classId).order("created_at", { ascending: false }), []); }
export async function assignmentProgress(assignmentIds) {
  if (!supabase || assignmentIds.length === 0) return [];
  return run(supabase.from("assignment_progress").select("assignment_id, student_id").in("assignment_id", assignmentIds), []);
}
export async function createAssignment(classId, { title, kind, link_path, notes, due_at }) {
  need();
  const t = String(title ?? "").trim(); if (!t) throw new Error("Give the assignment a title.");
  const problem = assignmentLinkProblem(link_path); if (problem) throw new Error(problem);
  const row = { class_id: classId, title: t.slice(0, 120), kind: kind || "link", link_path: String(link_path).trim(), notes: (notes ?? "").trim() || null, due_at: due_at || null };
  return run(supabase.from("class_assignments").insert(row).select().single());
}
export async function deleteAssignment(id) { need(); await run(supabase.from("class_assignments").delete().eq("id", id)); }
