import { findSubtopic, findStatement, findUnit, topicOf, displayCode } from "./syllabus.js";
import { THEMES } from "../../data/curricula/dp-chemistry/themes.js";
import { codesRelated } from "./syllabus.js";
import { todayIso, addDays } from "./lessonModel.js";

// Pure helpers for "My lessons": which topics a lesson covers, folder contents, the Today bar, and the ready-to-teach check.
export const planCodes = (plan) => (plan?.topic_codes?.length ? plan.topic_codes : plan?.topic_code ? [plan.topic_code] : []);

/** A short name for a pick: "Theories of acids and bases" when the pick is that group, else the topic title, else the code. */
export function pickTitle(codes) {
  if (!codes.length) return "";
  const same = (x) => x.length === codes.length && x.every((k) => codes.includes(k));
  for (const th of THEMES) for (const c of th.clusters) if (same(c.codes)) return c.title;
  const t = [...new Set(codes.map(topicOf))]; const first = findSubtopic(t[0])?.title ?? findUnit(codes[0])?.title ?? codes[0];
  return t.length > 1 ? `${first} + ${t.length - 1} more` : first;
}
export function codeLabel(c) { const d = displayCode(c); const s = findStatement(c); if (s) return d; const t = findSubtopic(c); if (t) return `${d} ${t.title}`; const u = findUnit(c); return u ? `${d} ${u.title} (all)` : d; }

/** Lessons in a folder (null = lessons not in any folder; "all" = everything), newest date first, undated last. */
export function lessonsIn(plans, folderId, folders = []) {
  const ids = folderId && folderId !== "all" ? new Set([folderId, ...folders.filter((f) => f.parent_id === folderId).map((f) => f.id)]) : null;
  return plans.filter((p) => folderId === "all" || (folderId === null ? !p.folder_id || !folders.some((f) => f.id === p.folder_id) : ids.has(p.folder_id)))
    .sort((a, b) => (a.planned_date && b.planned_date ? (a.planned_date < b.planned_date ? -1 : 1) : a.planned_date ? -1 : b.planned_date ? 1 : (a.title > b.title ? 1 : -1)));
}
export const lessonCount = (plans, folders, id) => lessonsIn(plans, id, folders).length;
export const todaysLessons = (plans, today = todayIso()) => plans.filter((p) => p.planned_date === today);
/** Which of the picked codes does a bank item serve? */
export const itemServes = (item, selected) => !selected?.length || item.codes.some((c) => selected.some((w) => codesRelated(c, w)));

/** Ready-to-teach check: every block is matched to something that still exists. byId = bank items by id (blocks keep their source id in source_ref). */
export function readiness(blocks, { bankIds, deckIds, simIds, libraryFiles = new Map() }) {
  return blocks.map((b) => {
    const o = b.content?.open; let ok = true, why = "";
    if (o?.type === "deck") { ok = deckIds.has(o.id); why = "This slide deck is no longer available."; }
    else if (o?.type === "sim") { ok = simIds.has(o.id); why = "This simulation is no longer available."; }
    else if (o?.type === "lesson-library") { ok = libraryFiles.has(o.id); why = "This library resource is no longer available to your account."; }
    else if (o?.type === "resource") { ok = !!b.content?.resource && bankIds.has(`res:${b.content.resource.id}`); why = "This file was removed or hidden."; }
    return { block: b, ok, why: ok ? "" : why };
  });
}

/** "Coming up" groups for the planner home: today, the next 7 days, later, no date yet, and earlier (past, newest first). Past lessons are never lost, just tucked into "Earlier". */
export function groupUpcoming(plans, today = todayIso()) {
  const week = addDays(today, 7); const byDate = (a, b) => (a.planned_date < b.planned_date ? -1 : a.planned_date > b.planned_date ? 1 : String(a.title).localeCompare(String(b.title)));
  const dated = plans.filter((p) => p.planned_date);
  return {
    today: dated.filter((p) => p.planned_date === today).sort(byDate),
    week: dated.filter((p) => p.planned_date > today && p.planned_date <= week).sort(byDate),
    later: dated.filter((p) => p.planned_date > week).sort(byDate),
    undated: plans.filter((p) => !p.planned_date).sort((a, b) => String(a.title).localeCompare(String(b.title))),
    earlier: dated.filter((p) => p.planned_date < today).sort((a, b) => byDate(b, a)),
  };
}
