import { supabase } from "./supabaseClient.js";
import { loadUserScopedValue, saveUserScopedValue } from "./userScopedStorage.js";
import { newId } from "./decks/deckModel.js";
import { classProblem } from "./classRules.js";

// A teacher's own list of classes and sections. Needs supabase/migrations/classes_and_removals_incremental.sql; without the table the list is empty and lessons just keep a typed class name.
const KEY = "planner:classes";
const local = () => loadUserScopedValue("shared", KEY, []);
const missing = (e) => ["42P01","PGRST205"].includes(e?.code) || /could not find the table|relation .* does not exist/i.test(e?.message ?? "");
export async function listTeacherClasses() {
  if (!supabase) return local();
  const { data, error } = await supabase.from("teacher_classes").select("*").order("sort_order").order("name"); if (error) { if (missing(error)) return []; throw error; } return data;
}
export async function saveTeacherClass(fields, id = null) {
  const all = await listTeacherClasses(); const problem = classProblem(all, fields, id); if (problem) throw new Error(problem);
  const row = { name: fields.name.trim(), section: (fields.section ?? "").trim() || null, curriculum_id: fields.curriculum_id || "ib-dp", level: fields.level || null };
  if (!supabase) { const next = id ? local().map((c) => (c.id === id ? { ...c, ...row } : c)) : [...local(), { id: newId(), user_id: "local", sort_order: all.length, ...row }]; saveUserScopedValue("shared", KEY, next); return next.find((c) => (id ? c.id === id : true)); }
  if (id) { const { data, error } = await supabase.from("teacher_classes").update(row).eq("id", id).select().single(); if (error) throw error; return data; }
  const { data: u } = await supabase.auth.getUser(); if (!u?.user?.id) throw new Error("You need to be signed in.");
  const { data, error } = await supabase.from("teacher_classes").insert({ user_id: u.user.id, sort_order: all.length, ...row }).select().single(); if (error) throw error; return data;
}
export async function deleteTeacherClass(id) {
  if (!supabase) { saveUserScopedValue("shared", KEY, local().filter((c) => c.id !== id)); return; }
  const { data, error } = await supabase.from("teacher_classes").delete().eq("id", id).select("id"); if (error) throw error;
  if (!data?.length) throw new Error("This class still has students or assignments. Remove members and unused tasks first; assessed work is retained.");
}
