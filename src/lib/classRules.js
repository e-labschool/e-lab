// Pure rules for a teacher's classes and sections ("DP1 · A"). A lesson can be for several classes at once; its class_group text holds them joined by "; ".
export const CLASS_SEP = "; ";
export const classLabel = (c) => [String(c.name ?? "").trim(), String(c.section ?? "").trim()].filter(Boolean).join(" · ");
export const planClasses = (plan) => String(plan?.class_group ?? "").split(CLASS_SEP).map((x) => x.trim()).filter(Boolean);
export const joinClasses = (labels) => [...new Set(labels.map((x) => x.trim()).filter(Boolean))].join(CLASS_SEP);
export const MAX_CLASSES = 40;
export function classProblem(classes, { name, section }, selfId = null) {
  if (!String(name ?? "").trim()) return "Give the class a name, e.g. DP1.";
  const label = classLabel({ name, section }).toLowerCase();
  if (classes.some((c) => c.id !== selfId && classLabel(c).toLowerCase() === label)) return `You already have “${classLabel({ name, section })}”.`;
  if (!selfId && classes.length >= MAX_CLASSES) return `You can have up to ${MAX_CLASSES} classes.`;
  return null;
}
/** By class view: class name -> sections -> lessons. A lesson for two sections appears under both. Classes with no lessons still show; labels used by lessons but not in the list are added. */
export function groupByClass(plans, classes) {
  const groups = new Map(); const ensure = (name) => { if (!groups.has(name)) groups.set(name, new Map()); return groups.get(name); };
  const split = (label) => { const [name, ...rest] = label.split(" · "); return [name.trim(), rest.join(" · ").trim()]; };
  for (const c of classes) ensure(String(c.name).trim()).set(String(c.section ?? "").trim(), []);
  const none = [];
  for (const p of plans) {
    const labels = planClasses(p); if (!labels.length) { none.push(p); continue; }
    for (const l of labels) { const [name, section] = split(l); const secs = ensure(name); if (!secs.has(section)) secs.set(section, []); secs.get(section).push(p); }
  }
  const byDate = (a, b) => (a.planned_date && b.planned_date ? (a.planned_date < b.planned_date ? -1 : 1) : a.planned_date ? -1 : b.planned_date ? 1 : 0);
  const out = [...groups].map(([name, secs]) => ({ name, sections: [...secs].map(([section, list]) => ({ section, lessons: list.sort(byDate) })).sort((a, b) => a.section.localeCompare(b.section)) }));
  return { classes: out, unassigned: none.sort(byDate) };
}

/** The small tag on a class card: IB, AS LEVEL, A LEVEL, AS & A, or CAMBRIDGE when the level is not set. */
export function classTag(meta) {
  if (!meta || meta.curriculum_id === "ib-dp") return "IB";
  if (meta.curriculum_id === "cambridge-as-a-level") return { AS: "AS LEVEL", A: "A LEVEL", "AS & A": "AS & A" }[meta.level] ?? "CAMBRIDGE";
  return "";
}
/** Numbers for a section block: lessons, taught, next date (today or later). */
export function sectionStats(lessons, today) {
  const dated = lessons.filter((l) => l.planned_date && l.planned_date >= today && !l.taught_on).map((l) => l.planned_date).sort();
  return { lessons: lessons.length, taught: lessons.filter((l) => l.taught_on).length, next: dated[0] ?? null };
}
