// Presentation only. Authoritative marks and point weights are provided by Supabase.
export function readableAnswer(answer) {
  if (answer == null || (typeof answer === "string" && !answer.trim())) return "Not answered";
  if (typeof answer === "string" || typeof answer === "number") return String(answer);
  if (Array.isArray(answer)) return answer.length ? answer.map(readableAnswer).join(", ") : "Not answered";
  if (Array.isArray(answer.atoms)) return answer.atoms.length ? "Structure submitted" : "Not answered";
  if (Array.isArray(answer.points)) return answer.points.length ? answer.points.map(p => Array.isArray(p) ? `(${p.join(", ")})` : `(${p.x ?? "—"}, ${p.y ?? "—"})`).join("; ") : (answer.line||answer.triangle?"Graph line or gradient submitted":"Not answered");
  return Object.entries(answer).filter(([, v]) => v != null).map(([k,v]) => `(${k}) ${readableAnswer(v)}`).join(" · ") || "Not answered";
}
export function displayMarkscheme(scheme, part) {
  if (!scheme) return [];
  let points = Array.isArray(scheme) ? scheme : Array.isArray(scheme.points) ? scheme.points : typeof scheme === "string" ? scheme.split(/\n+/) : [scheme];
  return points.flatMap((p,i) => {
    if(p==null) return [];
    const text = typeof p === "string" ? p : p.criterion ?? p.text ?? p.point;
    if (typeof text !== "string" || !text.trim()) return [];
    const label = p.part ?? p.partId ?? text.match(/^\s*\(([a-z]+)\)/i)?.[1];
    if (part && String(label ?? "").toLowerCase() !== String(part).toLowerCase()) return [];
    return [{ id: i+1, text, marks: Number(p.marks ?? 1) }];
  });
}
export function markBreakdown(rows) {
  const totals = { auto: { marks:0,max:0 }, self: { marks:0,max:0 }, teacher: { marks:0,max:0 }, legacy: { marks:0,max:0 }, pending:0 };
  for (const row of rows) {
    if (!Array.isArray(row.marking_details)) {
      if (row.marks_awarded != null) { totals.legacy.marks += Number(row.marks_awarded); totals.legacy.max += Number(row.marks_possible); }
      else totals.pending += Number(row.marks_possible ?? 0);
      continue;
    }
    for (const item of row.marking_details) {
      if (item.marks == null) { totals.pending += Number(item.max); continue; }
      const group = totals[item.method] ?? totals.legacy;
      group.marks += Number(item.marks); group.max += Number(item.max);
    }
  }
  return totals;
}
export function markedEvidence(row) {
  if (!Array.isArray(row.marking_details)) return row.marks_awarded == null ? { awarded:0,possible:0 } : { awarded:Number(row.marks_awarded),possible:Number(row.marks_possible) };
  return row.marking_details.reduce((s,p)=>p.marks == null ? s : {awarded:s.awarded+Number(p.marks),possible:s.possible+Number(p.max)}, {awarded:0,possible:0});
}
