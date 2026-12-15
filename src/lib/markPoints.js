/** Splits a mark scheme given as text (lines, bullets, semicolons) or as an array into separate mark points. */
export function markPoints(markscheme) {
  if (markscheme == null) return [];
  const items = Array.isArray(markscheme) ? markscheme : String(markscheme).split(/\n+|;\s+(?=[A-Z])/);
  return items.map((x) => (typeof x === "string" ? x : x?.text ?? x?.point ?? "")).map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)]|[A-Z]\d+[.:)]?)\s*/, "").trim()).filter(Boolean);
}
