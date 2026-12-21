import { MASTER_DECKS as BUNDLED } from "../../data/decks/index.js";
import { loadUserScopedValue, saveUserScopedValue } from "../userScopedStorage.js";
import { supabase } from "../supabaseClient.js";
import { cloneDeck, newId, newSlide } from "./deckModel.js";
import { codesRelated } from "../planner/syllabus.js";

// Everything async. Two backends behind one interface:
//   database  - Supabase table teaching_decks (masters written by admins, copies by their teacher)
//   local     - browser storage; used when there is no Supabase client (tests, previews)
// Bundled decks (src/data/decks) are the always-available starter set: a database master seeded from one (seed_key) replaces it.
const TABLE = "teaching_decks";
const SYL = "ib-dp";

export const fromRow = (r) => ({ id: r.id, title: r.title, summary: r.summary ?? "", topicKey: r.topic_key ?? null, placements: r.placements ?? [], status: r.status, version: r.version ?? 1,
  slides: r.slides ?? [], ownerId: r.owner_id ?? null, masterId: r.master_id ?? null, masterVersion: r.master_version ?? null, seedKey: r.seed_key ?? null, custom: !!r.owner_id, updatedAt: r.updated_at });
export const toRow = (d, ownerId = null) => ({ id: d.id, owner_id: ownerId, master_id: d.masterId ?? null, master_version: d.masterVersion ?? null, seed_key: d.seedKey ?? null, title: d.title, summary: d.summary ?? "",
  topic_key: d.topicKey ?? null, placements: d.placements ?? [], status: d.status ?? "published", version: d.version ?? 1, slides: d.slides ?? [], updated_at: new Date().toISOString() });

const dbBackend = {
  async masters() { const { data, error } = await supabase.from(TABLE).select("*").is("owner_id", null).order("title"); if (error) throw error; return data.map(fromRow); },
  async copies(uid) { const { data, error } = await supabase.from(TABLE).select("*").eq("owner_id", uid).order("updated_at", { ascending: false }); if (error) throw error; return data.map(fromRow); },
  async put(deck, ownerId) { const { error } = await supabase.from(TABLE).upsert(toRow(deck, ownerId)); if (error) throw error; return deck; },
  async remove(id) { const { data, error } = await supabase.from(TABLE).delete().eq("id", id).select("id"); if (error) throw error; if (!Array.isArray(data) || data.length !== 1 || data[0].id !== id) throw new Error("Deck was not deleted. Check your permissions or refresh."); },
};
const localBackend = {
  async masters() { return loadUserScopedValue("shared", "decks:masters", []); },
  async copies(uid) { return loadUserScopedValue(uid, "decks:copies", []); },
  async put(deck, ownerId) {
    const key = ownerId ? "decks:copies" : "decks:masters"; const scope = ownerId ?? "shared"; const all = loadUserScopedValue(scope, key, []);
    const next = all.some((d) => d.id === deck.id) ? all.map((d) => (d.id === deck.id ? deck : d)) : [...all, deck]; saveUserScopedValue(scope, key, next); return deck;
  },
  async remove(id) { for (const [scope, key] of [["shared", "decks:masters"]]) saveUserScopedValue(scope, key, loadUserScopedValue(scope, key, []).filter((d) => d.id !== id)); },
  async removeCopy(uid, id) { saveUserScopedValue(uid, "decks:copies", loadUserScopedValue(uid, "decks:copies", []).filter((d) => d.id !== id)); },
};
const be = () => (supabase ? dbBackend : localBackend);
export const usingDatabase = () => !!supabase;

const asBundled = (d) => ({ ...d, status: "published", bundled: true, seedKey: d.id, placements: d.placements ?? [] });
async function allMasters() { // bundled starters, replaced by any database master seeded from them
  let db = []; try { db = await be().masters(); } catch { db = []; }
  const seeded = new Set(db.map((d) => d.seedKey).filter(Boolean));
  return [...BUNDLED.filter((b) => !seeded.has(b.id)).map(asBundled), ...db.filter((d) => d.status !== "archived")];
}
/** Admin "Delete" on a starter deck: starters live in the code, so deleting one leaves a hidden (archived) marker that stops it coming back.
 *  Needs supabase/migrations/classes_and_removals_incremental.sql (adds 'archived' to the status check). */
export async function removeMaster(deck) {
  if (!deck.bundled && deck.seedKey) return saveMaster({ ...deck, status: "archived" });
  if (!deck.bundled) return deleteMaster(deck.id);
  const b = BUNDLED.find((x) => x.id === deck.id); if (!b) return;
  await saveMaster({ ...JSON.parse(JSON.stringify(b)), id: newId(), seedKey: b.id, status: "archived" });
}
export async function listRemovedStarters() { let db = []; try { db = await be().masters(); } catch { db = []; } return db.filter((d) => d.status === "archived"); }
export async function restoreStarters() { for (const d of await listRemovedStarters()) await deleteMaster(d.id); }
export const matchesPlacement = (deck, code, syllabus = SYL) => (deck.placements ?? []).some((p) => p.syllabus === syllabus && codesRelated(p.code, code)); // a deck placed on R3.4 also serves R3.4.2

// ---- teachers -------------------------------------------------------------------------------------------------------------------------------------------
export async function listMasters({ includeDrafts = false } = {}) { return (await allMasters()).filter((d) => includeDrafts || d.status === "published"); }
export async function listCopies(uid) { try { return await be().copies(uid); } catch { return []; } }
export async function getDeck(uid, id) { return (await allMasters()).find((d) => d.id === id) ?? (await listCopies(uid)).find((d) => d.id === id) ?? null; }
export async function customise(uid, masterId) {
  const m = (await allMasters()).find((d) => d.id === masterId); if (!m) return null;
  const existing = (await listCopies(uid)).find((c) => c.masterId === masterId); if (existing) return existing;
  const copy = { ...cloneDeck(m), id: newId(), ownerId: uid, status: "published", seedKey: null, bundled: false }; await be().put(copy, uid); return copy;
}
export const saveCopy = (uid, deck) => be().put(deck, uid);
export async function resetCopy(uid, copyId) {
  const c = (await listCopies(uid)).find((d) => d.id === copyId); const m = c && (await allMasters()).find((d) => d.id === c.masterId); if (!m) return null;
  const fresh = { ...cloneDeck(m), id: c.id, ownerId: uid, status: "published", seedKey: null, bundled: false }; await be().put(fresh, uid); return fresh;
}
export async function deleteCopy(uid, copyId) { if (supabase) return dbBackend.remove(copyId); return localBackend.removeCopy(uid, copyId); }
export const hasNewerMaster = (copy, masters) => { const m = copy?.masterId && masters?.find((d) => d.id === copy.masterId); return !!m && m.version > (copy.masterVersion ?? 0); };

// ---- admin ----------------------------------------------------------------------------------------------------------------------------------------------
export const listAllMasters = () => allMasters();
export async function saveMaster(deck) { const d = { ...deck, ownerId: null, custom: false, bundled: false }; await be().put(d, null); return d; }
export async function newMaster(partial = {}) { return saveMaster({ id: newId(), title: "New deck", summary: "", topicKey: null, placements: [], status: "draft", version: 1, slides: [newSlide("text", { kind: "hook", title: "Inquiry question" })], ...partial }); }
// "Edit" on a bundled starter deck moves it into the database (draft-free: stays published) so edits are saved and reach teachers.
export async function adoptBundled(bundledId) { const b = BUNDLED.find((d) => d.id === bundledId); if (!b) return null; return saveMaster({ ...JSON.parse(JSON.stringify(b)), id: newId(), seedKey: b.id, status: "published" }); }
export async function publishMaster(deck, publish = true) { return saveMaster({ ...deck, status: publish ? "published" : "draft", version: publish ? (deck.version ?? 1) + 1 : deck.version }); }
export const deleteMaster = (id) => be().remove(id);
