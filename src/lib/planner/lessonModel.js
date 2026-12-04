import { findSubtopic } from "./syllabus.js";

// ---- dates (plain "YYYY-MM-DD" strings; never through Date's timezone handling) ----
export const pad = (n) => String(n).padStart(2, "0");
export const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`; // m is 0-based
export const parseIso = (s) => { const [y, m, d] = s.split("-").map(Number); return { y, m: m - 1, d }; };
export const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
export const addDays = (s, n) => { const { y, m, d } = parseIso(s); const t = new Date(Date.UTC(y, m, d + n)); return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
export const weekday = (s) => { const { y, m, d } = parseIso(s); return (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7; }; // Monday = 0
export const startOfWeek = (s) => addDays(s, -weekday(s));
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const prettyDate = (s) => { const { y, m, d } = parseIso(s); return `${DAYS[weekday(s)]} ${d} ${MONTHS[m].slice(0, 3)} ${y}`; };
/** Month grid: whole weeks (Mon-Sun) covering the month. */
export function monthGrid(y, m) { const first = iso(y, m, 1); const start = startOfWeek(first); const last = iso(y, m, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()); const days = []; for (let d = start; d <= addDays(startOfWeek(last), 6); d = addDays(d, 1)) days.push(d); return days; }
export const weekDays = (s) => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(s), i));

// ---- bank item -> lesson block ----
const BLOCK = { Slides: ["Slides", 15], Worksheets: ["Worksheet", 15], Notes: ["Notes", 5], Labs: ["Lab", 30], Sims: ["Simulation", 10], Questions: ["Questions", 10] };
/** An independent snapshot: editing the lesson never changes the bank item (same rule as every other block). */
export function blockFromItem(item) {
  const [blockType, durationMinutes] = BLOCK[item.kind] ?? ["Custom", 10];
  const ids = item.open?.ids ? item.open.ids.slice(0, 5) : null;
  return {
    blockType, durationMinutes, sourceType: item.source ?? "custom", ...(item.teacherOnly ? { studentFacing: false } : {}),
    sourceRef: ids ? ids.join(",") : item.open?.id ?? item.id,
    title: ids ? `${ids.length} question${ids.length === 1 ? "" : "s"} from the question bank` : item.title,
    content: { kind: item.kind, open: ids ? { type: "questions", ids } : item.open, codes: item.codes ?? [], sub: item.sub ?? "", ...(item.open?.type === "resource" && item.raw ? { resource: item.raw } : {}) },
  };
}

/** Start minute of each block (cumulative). */
export const withStarts = (blocks) => { let t = 0; return blocks.map((b) => { const s = t; t += b.duration_minutes || 0; return { ...b, start: s }; }); };
export const clock = (min) => `${Math.floor(min / 60)}:${pad(min % 60)}`;
export const totalMinutes = (blocks) => blocks.reduce((s, b) => s + (b.duration_minutes || 0), 0);

// ---- plain text for ManageBac ----
export function lessonText(plan, blocks) {
  const codes = plan.topic_codes?.length ? plan.topic_codes : plan.topic_code ? [plan.topic_code] : [];
  const topics = [...new Set(codes.map((c) => c.split(".").slice(0, 2).join(".")))].map((t) => { const st = findSubtopic(t); return st ? `${st.code} ${st.title}` : t; });
  const when = plan.planned_date ? prettyDate(plan.planned_date) : "No date";
  const lines = [`${when}${plan.class_group ? " — " + plan.class_group : ""} (${plan.duration_minutes} min)`, `${plan.title}${topics.length ? ` (${topics.join("; ")})` : ""}`];
  for (const b of withStarts(blocks)) lines.push(`• ${clock(b.start)} ${b.block_type}: ${b.title} (${b.duration_minutes || 0} min)`);
  if (plan.notes?.trim()) lines.push("", `Notes: ${plan.notes.trim()}`);
  return lines.join("\n");
}
export const weekText = (entries) => entries.map(({ plan, blocks }) => lessonText(plan, blocks)).join("\n\n");
