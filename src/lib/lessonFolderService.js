import { supabase } from "./supabaseClient.js";
import { loadUserScopedValue, saveUserScopedValue } from "./userScopedStorage.js";
import { newId } from "./decks/deckModel.js";

// A teacher's OWN folders for organising lessons ("December", "Week 1"...). Nothing to do with the admin's resource folders.
// Two levels deep at most, 30 folders per teacher. Needs supabase/migrations/teacher_library_incremental.sql; with no database it runs on browser storage.
import { MAX_FOLDERS, MAX_DEPTH, clean, depthOf, folderProblem, monthFolderNames, folderPath } from "./lessonFolderRules.js";
export { MAX_FOLDERS, MAX_DEPTH, depthOf, folderProblem, monthFolderNames, folderPath };
const load = () => loadUserScopedValue("shared", "planner:folders", []);
const save = (v) => saveUserScopedValue("shared", "planner:folders", v);

export async function listLessonFolders() {
  if (!supabase) return load().slice().sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const { data, error } = await supabase.from("lesson_folders").select("*").order("sort_order").order("name");
  if (error) { if (/lesson_folders/.test(error.message ?? "")) return []; throw error; }   // table not created yet: no folders
  return data;
}
export async function createLessonFolder({ name, parentId = null }) {
  const all = await listLessonFolders(); const problem = folderProblem(all, { name, parentId }); if (problem) throw new Error(problem);
  if (!supabase) { const f = { id: newId(), user_id: "local", parent_id: parentId, name: clean(name), sort_order: all.length, created_at: new Date().toISOString() }; save([...load(), f]); return f; }
  const { data: u } = await supabase.auth.getUser(); if (!u?.user?.id) throw new Error("You need to be signed in.");
  const { data, error } = await supabase.from("lesson_folders").insert({ user_id: u.user.id, parent_id: parentId, name: clean(name), sort_order: all.length }).select().single();
  if (error) throw error; return data;
}
/** "New month": the month folder plus Week 1-4 inside it (counts as 5 of the 30). */
export async function createMonthFolders(year, monthIndex) {
  const { month, weeks } = monthFolderNames(year, monthIndex); const all = await listLessonFolders();
  if (all.length + 5 > MAX_FOLDERS) throw new Error(`A month needs 5 folders and you have ${all.length} of ${MAX_FOLDERS}. Delete one you no longer use.`);
  const parent = await createLessonFolder({ name: month }); for (const w of weeks) await createLessonFolder({ name: w, parentId: parent.id }); return parent;
}
export async function renameLessonFolder(id, name) {
  const all = await listLessonFolders(); const me = all.find((f) => f.id === id); if (!me) return null;
  const others = all.filter((f) => f.id !== id); const problem = folderProblem(others.slice(0, 0), { name, parentId: null }) || (others.some((f) => (f.parent_id ?? null) === (me.parent_id ?? null) && f.name.toLowerCase() === clean(name).toLowerCase()) ? "There is already a folder with that name here." : null);
  if (problem) throw new Error(problem);
  if (!supabase) { save(load().map((f) => (f.id === id ? { ...f, name: clean(name) } : f))); return { ...me, name: clean(name) }; }
  const { data, error } = await supabase.from("lesson_folders").update({ name: clean(name) }).eq("id", id).select().single(); if (error) throw error; return data;
}
/** Deleting a folder deletes its sub-folders; lessons inside stay (they go back to "All lessons"). */
export async function deleteLessonFolder(id) {
  if (!supabase) {
    const all = load(); const gone = new Set([id]); let grew = true; while (grew) { grew = false; for (const f of all) if (f.parent_id && gone.has(f.parent_id) && !gone.has(f.id)) { gone.add(f.id); grew = true; } }
    save(all.filter((f) => !gone.has(f.id))); return [...gone];
  }
  const { error } = await supabase.from("lesson_folders").delete().eq("id", id); if (error) throw error; return [id];
}
