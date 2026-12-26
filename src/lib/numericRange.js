import { parseNumericWithUnit } from "./answerParse.js";

export const explicitRange = (key) => {
  const r = key?.numericRange;
  return r && ["absolute", "percent"].includes(r.mode) && typeof r.value === "number" &&
    Number.isFinite(r.value) && r.value >= 0 ? r : null;
};
export function numericRangeProblem(key) {
  if (key?.numericRange != null && !explicitRange(key)) return "Enter a valid non-negative numeric tolerance.";
  if (key?.type === "numeric" && !parseNumericWithUnit(key.value).ok) return "Enter a valid numeric accepted answer.";
  return null;
}
// Used only by the private editor and by the submitted-review fallback for older attempts.
// New attempts store exact decimal bounds from the server.
export function numericRangeForReview(key, meta = {}, forceNumeric = false) {
  if (!key || (!forceNumeric && key.type !== "numeric" && meta.answerType !== "numeric" && meta.questionType !== "Calculation" && meta.answerSpec?.type !== "numeric")) return null;
  const p = parseNumericWithUnit(key.value ?? key.acceptedAnswers?.[0] ?? key.alternatives?.[0]);
  if (!p.ok) return null;
  const rule = explicitRange(key);
  const legacy = typeof key.tolerance === "number" ? Math.max(0, Math.min(1, key.tolerance)) : 0.01;
  const floor = typeof key.absoluteTolerance === "number" ? Math.max(0, key.absoluteTolerance) : 1e-12;
  const delta = rule ? (rule.mode === "absolute" ? rule.value : Math.abs(p.value)*rule.value/100) : Math.max(Math.abs(p.value)*legacy, floor);
  const f = v => Number(v.toPrecision(14)).toString();
  return { expected:f(p.value), lower:f(p.value-delta), upper:f(p.value+delta), unit:key.unit || key.answerUnit || meta.answerUnit || p.unit || "", mode:rule?.mode || "legacy" };
}
export function formatNumericBound(value) {
  const raw = String(value ?? "");
  if (!raw) return "";
  if (/[eE]/.test(raw)) return raw.replace("E","e").replace(/e\+/,"e");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) return raw;
  let s = raw.includes(".") ? raw.replace(/0+$/,"").replace(/\.$/,"") : raw;
  const negative=s.startsWith("-"), n=s.replace(/^[+-]/,"");
  const [whole, frac=""]=n.split(".");
  if (whole.length>9 && /^\d+$/.test(whole)) {
    const sig=(whole+frac).replace(/0+$/,"");
    return (negative?"−":"")+sig[0]+(sig.length>1?"."+sig.slice(1):"")+"e"+(whole.length-1);
  }
  if (whole==="0" && /^0{4,}[1-9]/.test(frac)) {
    const i=frac.search(/[1-9]/),sig=frac.slice(i);
    return (negative?"−":"")+sig[0]+(sig.length>1?"."+sig.slice(1):"")+"e-"+(i+1);
  }
  return s === "-0" ? "0" : s;
}
