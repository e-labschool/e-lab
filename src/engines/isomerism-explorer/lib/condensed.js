// Condensed structural formula derived from the graph (CH3CH2CH2CH3, CH3CH(CH3)CH3, CH3COOH ...).  Returns null when the graph has a ring that
// this simple writer cannot express (the table shows an em dash then, never an invented formula).
import { elementOf, hydrogensOn, neighbours, ringCount } from "../../hydrocarbon-studio/lib/molecularGraph.js";
const heavyN = (g, id) => neighbours(g, id).filter((n) => elementOf(g, n.other) !== "H");
export function condensedFormula(g) {
  const heavy = g.atoms.filter((a) => a.el !== "H"); if (!heavy.length) return null;
  if (ringCount(g) > 0) { const allCH2 = heavy.every((a) => a.el === "C" && hydrogensOn(g, a.id).length === 2 && heavyN(g, a.id).length === 2); return allCH2 ? `(CH₂)${["", "", "", "₃", "₄", "₅", "₆"][heavy.length] ?? heavy.length}` : null; }
  const depthFrom = (id, parent) => { let d = 0; for (const n of heavyN(g, id)) if (n.other !== parent) d = Math.max(d, 1 + depthFrom(n.other, id)); return d; };
  const terminal = heavy.filter((a) => heavyN(g, a.id).length <= 1); const carbons = terminal.filter((a) => a.el === "C"); const pool = carbons.length ? carbons : terminal.length ? terminal : heavy;
  let root = pool[0]; let bestD = -1; for (const a of pool) { const d = depthFrom(a.id, null); if (d > bestD) { bestD = d; root = a; } }
  const atomText = (id) => { const el = elementOf(g, id); const h = hydrogensOn(g, id).length; return h === 0 ? el : h === 1 ? `${el}H` : `${el}H${h}`; };
  const text = (id, parent) => {
    const kids = heavyN(g, id).filter((n) => n.other !== parent).map((n) => ({ ...n, d: depthFrom(n.other, id) })).sort((a, b) => a.d - b.d || (b.bond.order - a.bond.order));
    let s = atomText(id).replace(/H(\d)$/, (m, d) => `H${d}`);
    const parts = kids.map((k) => (k.bond.order === 2 ? "=" : k.bond.order === 3 ? "≡" : "") + text(k.other, id));
    const last = parts.pop(); const groups = []; for (const p of parts) { const g0 = groups[groups.length - 1]; if (g0 && g0.t === p) g0.n += 1; else groups.push({ t: p, n: 1 }); }
    for (const g0 of groups) s += `(${g0.t})${g0.n > 1 ? "₀₁₂₃₄₅₆₇₈₉"[g0.n] : ""}`; if (last !== undefined) s += last;
    return s;
  };
  let out = text(root.id, null).replace(/CH=O$/, "CHO").replace(/CH=O/g, "CHO").replace(/C\(=O\)/g, "CO").replace(/CH\(=O\)/g, "CHO");
  return out.replace(/H(\d)/g, (m, d) => `H${"₀₁₂₃₄₅₆₇₈₉"[d]}`);
}
