// Pure folder rules (no database), shared by the service, the UI and the tests.
export const MAX_FOLDERS = 30;
export const MAX_DEPTH = 2;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const clean = (name) => String(name ?? "").trim().replace(/\s+/g, " ").slice(0, 60);

export const depthOf = (folders, id) => { let d = 0, cur = folders.find((f) => f.id === id); while (cur) { d++; cur = folders.find((f) => f.id === cur.parent_id); } return d; };
/** Pure rule check used by both backends and the UI: returns an error message or null. */
export function folderProblem(folders, { name, parentId }) {
  if (!clean(name)) return "Give the folder a name.";
  if (folders.length >= MAX_FOLDERS) return `You can have up to ${MAX_FOLDERS} folders. Delete one you no longer use.`;
  if (parentId && depthOf(folders, parentId) >= MAX_DEPTH) return "Folders can only go two levels deep.";
  if (folders.some((f) => (f.parent_id ?? null) === (parentId ?? null) && f.name.toLowerCase() === clean(name).toLowerCase())) return `There is already a folder called “${clean(name)}” here.`;
  return null;
}
export const monthFolderNames = (year, monthIndex) => ({ month: `${MONTHS[monthIndex]} ${year}`, weeks: [1, 2, 3, 4].map((n) => `Week ${n}`) });
/** Folder path as text: "December 2026 / Week 1". */
export const folderPath = (folders, id) => { const out = []; let cur = folders.find((f) => f.id === id); while (cur) { out.unshift(cur.name); cur = folders.find((f) => f.id === cur.parent_id); } return out.join(" / "); };

