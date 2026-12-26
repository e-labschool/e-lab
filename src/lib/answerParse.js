// Parsing for numeric answers, so students can type a number the way they write it in chemistry:
//   0.0013   1.3e-3   1.3E-3   1.3 x 10^-3   1.3 × 10⁻³   1.3*10^(-3)   −4.5   2,500
// Pure functions (no React) so they are easy to test and the same rules can be reused when marking.

const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+" };
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

function normalise(raw) {
  return String(raw ?? "")
    .replace(/[−–—]/g, "-")                 // minus, en dash, em dash
    .replace(/[⁰¹²³⁴-⁻]/g, (c) => SUP[c] ?? c)
    .replace(/\s+/g, "")
    .replace(/,(?=\d{3}(\D|$))/g, "");                     // thousands separators: 2,500 -> 2500
}

/** Significant figures in a mantissa written as text, e.g. "1.30" -> 3, "0.0013" -> 2, "2500" -> 2, "2500." -> 4. */
export function countSigFigs(mantissa) {
  const m = String(mantissa).replace(/^[+-]/, "");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(m)) return null;
  const hasPoint = m.includes(".");
  let digits = m.replace(".", "").replace(/^0+/, "");
  if (digits === "") return 1;                                  // zero
  if (!hasPoint) digits = digits.replace(/0+$/, "");            // trailing zeros of a whole number are not counted
  return digits.length;
}

/**
 * @returns {{ ok: boolean, value?: number, sigFigs?: number, mantissa?: string, exponent?: number, form?: "decimal"|"scientific", normalised?: string }}
 */
export function parseNumeric(raw) {
  const s = normalise(raw);
  if (s === "") return { ok: false };
  // mantissa [x|×|*] 10 [^] exponent   OR   mantissa e exponent
  let m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:[x×*]10\^?\(?([+-]?\d+)\)?|[eE]([+-]?\d+))$/);
  if (m) {
    const mantissa = m[1]; const exponent = parseInt(m[2] ?? m[3], 10);
    const value = parseFloat(mantissa) * 10 ** exponent;
    if (!Number.isFinite(value)) return { ok: false };
    return { ok: true, value, sigFigs: countSigFigs(mantissa), mantissa, exponent, form: "scientific", normalised: `${mantissa.replace(/^\+/, "")}e${exponent}` };
  }
  m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))$/);
  if (m) {
    const value = parseFloat(m[1]);
    return { ok: true, value, sigFigs: countSigFigs(m[1]), mantissa: m[1], exponent: 0, form: "decimal", normalised: m[1].replace(/^\+/, "") };
  }
  return { ok: false };
}

/** "Give your answer to 3 significant figures" -> 3.  Returns null when the question does not say. */
export function requiredSigFigs(questionText) {
  const m = String(questionText ?? "").match(/\b(\d+|one|two|three|four|five|six)\s+(?:significant\s+figures?|s\.?\s?f\.?|sig\.?\s?figs?\.?)/i);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : WORDS[m[1].toLowerCase()];
  return n >= 1 && n <= 8 ? n : null;
}

/** True when `a` is within `rel` (default 1 %) of `expected`.  Handles an expected value of 0. */
export function withinTolerance(a, expected, rel = 0.01) {
  if (!Number.isFinite(a) || !Number.isFinite(expected)) return false;
  if (expected === 0) return Math.abs(a) < 1e-12;
  return Math.abs(a - expected) <= Math.abs(expected) * rel;
}

/** Plain-language hint for the answer box, or null when nothing needs saying. */
export function answerHint(raw, { sigFigs = null, unit = null } = {}) {
  if (String(raw ?? "").trim() === "") return null;
  const p = parseNumericWithUnit(raw);
  if (!p.ok) return { tone: "warn", text: "That doesn't look like a number yet. Try 0.0013, 1.3e-3 or 1.3 × 10⁻³." };
  if (unit && p.unit && normalizeNumericUnit(unit) !== normalizeNumericUnit(p.unit)) return { tone: "warn", text: `Check the unit. Use ${unit}, or enter the number alone.` };
  if (sigFigs && p.sigFigs !== sigFigs) return { tone: "warn", text: `Your answer has ${p.sigFigs} significant figure${p.sigFigs === 1 ? "" : "s"}; the question asks for ${sigFigs}.` };
  return { tone: "ok", text: `Read as ${p.value.toExponential(Math.max(0, (p.sigFigs ?? 3) - 1))}` };
}

// Read a numeric prefix and an optional chemistry unit without silently
// discarding the unit. The authoritative comparison remains in Supabase.
export function parseNumericWithUnit(raw) {
  const input = String(raw ?? "").trim();
  if (!input || input.length > 240) return { ok: false };
  let s = input.replace(/[−–—]/g, "-").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, c => SUP[c] ?? c);
  s = s.replace(/([0-9])\s*[×xX*]\s*10\s*\^?\s*\(?([+-]?\d+)\)?/g, "$1e$2");
  s = s.replace(/,(?=\d{3}(?:\D|$))/g, "");
  const m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*(.*))?$/);
  if (!m || /^[eE][+-]?\d/.test(m[2] ?? "")) return { ok: false };
  const parsed = parseNumeric(m[1]);
  if (!parsed.ok || Math.abs(parsed.exponent) > 100) return { ok: false };
  const unit = (m[2] ?? "").trim();
  // A suffix must look like a unit, not another number or an unfinished expression.
  if (unit && (!/^[\p{L}%°µμΩÅ]/u.test(unit) || !/^[\p{L}\p{N}\s%°µμΩÅ^*/·⋅+\-]+$/u.test(unit))) return { ok: false };
  return { ...parsed, unit, normalised: parsed.normalised + (unit ? " " + unit : "") };
}
export function normalizeNumericUnit(unit) {
  return String(unit ?? "").replace(/[−–—]/g, "-").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g,c=>SUP[c]??c)
    .replace(/[\s^*·⋅]/g,"");
}
