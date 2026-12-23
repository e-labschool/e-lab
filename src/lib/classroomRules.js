// Pure rules for classes and assignments (join codes, assignment links, due dates, completion counts).
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Tidy what a student typed: "ab3 k9z" -> "AB3K9Z".  Returns null unless it is a valid 6-character code. */
export function normaliseJoinCode(raw) {
  const s = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.length !== 6) return null;
  return [...s].every((c) => CODE_CHARS.includes(c)) ? s : null;
}

/** Assignments point at a page inside e-Lab.  Returns a plain-language problem, or null if the path is fine. */
export function assignmentLinkProblem(path) {
  const p = String(path ?? "").trim();
  if (!p.startsWith("/") || p.startsWith("//")) return "The link must be a page inside e-Lab, starting with /";
  if (/\s/.test(p) || p.length > 300) return "That link is not valid.";
  if (!/^\/student\/(learn|simulations|solve|resources|progress|classes)(?:\/[A-Za-z0-9_-]+)*\/?$/.test(p)) return "Choose a student page (for example /student/simulations).";
  return null;
}

export function linkFor(kind, ref) {
  switch (kind) {
    case "simulation": return `/student/simulations/${ref}`;
    case "lesson": return `/student/learn/${ref}`;
    case "practice": return ref === "new" ? "/student/solve/new" : "/student/solve";
    case "resource": return ref ? `/student/resources/assigned-${ref}` : "/student/resources";
    default: return String(ref ?? "");
  }
}

/** "Due today", "Due in 3 days", "Overdue by 2 days" or "No due date".  `now` is injectable for tests. */
export function dueLabel(dueAt, now = new Date()) {
  if (!dueAt) return { text: "No due date", tone: "none" };
  const d = new Date(dueAt), n = new Date(now);
  const day = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.round((day(d) - day(n)) / 86400000);
  if (diff === 0) return { text: "Due today", tone: "soon" };
  if (diff === 1) return { text: "Due tomorrow", tone: "soon" };
  if (diff > 1) return { text: `Due in ${diff} days`, tone: diff <= 3 ? "soon" : "later" };
  return { text: `Overdue by ${-diff} day${diff === -1 ? "" : "s"}`, tone: "late" };
}

/** For each assignment: how many of the class's students have marked it done, and who has not. */
export function completionSummary(assignments, roster, progress) {
  const done = new Map();
  for (const p of progress) { if (!done.has(p.assignment_id)) done.set(p.assignment_id, new Set()); done.get(p.assignment_id).add(p.student_id); }
  return assignments.map((a) => {
    const set = done.get(a.id) ?? new Set();
    const members = new Set(roster.map((r) => r.student_id));
    const doneCount = [...set].filter((id) => members.has(id)).length;
    return { assignment: a, done: doneCount, total: roster.length, notDone: roster.filter((r) => !set.has(r.student_id)) };
  });
}

/** One row per student for the class overview: which assignments are done / overdue / still open, and an overall count.
 * Rows are sorted so students who most need a nudge (most overdue, then fewest done) come first. */
export function studentOverview(assignments, roster, progress, now = new Date()) {
  const done = new Set(progress.map((p) => `${p.assignment_id}|${p.student_id}`));
  const rows = roster.map((r) => {
    const cells = assignments.map((a) => {
      const isDone = done.has(`${a.id}|${r.student_id}`);
      const overdue = !isDone && a.due_at != null && new Date(a.due_at) < now;
      return { assignmentId: a.id, status: isDone ? "done" : overdue ? "overdue" : "open" };
    });
    return { student: r, cells, done: cells.filter((c) => c.status === "done").length, overdue: cells.filter((c) => c.status === "overdue").length, total: assignments.length };
  });
  return rows.sort((a, b) => b.overdue - a.overdue || a.done - b.done || String(a.student.full_name).localeCompare(String(b.student.full_name)));
}

// The assignment stores only an existing resource ID in its internal route.
export const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function assignedResourceId(categoryId) {
  const match = /^assigned-(.+)$/.exec(categoryId || "");
  return match && RESOURCE_ID.test(match[1]) ? match[1].toLowerCase() : null;
}
