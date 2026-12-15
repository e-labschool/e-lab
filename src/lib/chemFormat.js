// Turns plain typed chemistry into display segments, so students can type CH3COOH or SO4^2- and see CH₃COOH and SO₄²⁻.
// Display only: what the student typed is what is stored.  Only tokens that look like formulae are touched, so ordinary
// words and numbers ("2 mol", "pH 4.74") are left exactly as typed.

const FORMULA = /^\d*[(\[]?[A-Z][A-Za-z0-9()\[\]]*(\^?\{?[0-9]*[+-]\}?)?$/;
const HAS_ELEMENT_DIGIT = /[A-Za-z)\]]\d/;

/** @returns {{ t: string, k: "sub"|"sup"|null }[]} */
export function formatChem(text) {
  const out = [];
  const push = (t, k = null) => { if (t === "") return; const last = out[out.length - 1]; if (last && last.k === k) last.t += t; else out.push({ t, k }); };
  for (const part of String(text ?? "").split(/(\s+)/)) {
    // keep trailing punctuation outside the formula: "H2O," "(CH3COOH)."
    const m = part.match(/^(.*?)([.,;:]*)$/s);
    const core = m ? m[1] : part; const tail = m ? m[2] : "";
    const charge = core.match(/^(.*?[A-Za-z0-9)\]])(?:\^\{?(\d*[+-])\}?|(\d?[+-]))$/);
    const body = charge ? charge[1] : core;
    const looksLikeFormula = FORMULA.test(core) && (HAS_ELEMENT_DIGIT.test(core) || /[A-Z][a-z]?\^?\d*[+-]$/.test(core) && core.length <= 8);
    const isWord = /^[A-Z][a-z]{2,}/.test(core) && !/\d/.test(core);                 // "Water", "Explain"
    if (!looksLikeFormula || isWord) { push(part); continue; }
    // subscripts: digits that follow a letter, a closing bracket, or another subscript digit (a leading coefficient stays plain)
    let subOk = false;
    for (const ch of body) {
      if (/\d/.test(ch) && subOk) push(ch, "sub");
      else { push(ch); subOk = /[A-Za-z)\]]/.test(ch); }
    }
    if (charge) push((charge[2] ?? charge[3]).replace("-", "−"), "sup");
    push(tail);
  }
  return out;
}

export const plainChem = (segments) => segments.map((s) => s.t).join("");
