// CONDENSED STRUCTURAL FORMULA, generated from the graph.  Output is token data (so the UI can sub-script and highlight groups) plus
// a plain Unicode string.  Acyclic molecules are written along the drawing backbone (IUPAC parent chain, C1 first) with branches in
// parentheses; identical branches are grouped (C(CH3)2).  Rings use the unit notation C6H11-R / 1,2-C6H4(CH3)2 / (CH2)6;
// anything else is reported as unavailable (never a misleading linear formula).
import { subscript } from "./formulaGenerator.js";
import { elementOf, heavyNeighbours, hydrogensOn, ringCount, bondBetween, components } from "./molecularGraph.js";
import { nameMolecule } from "./nomenclatureEngine.js";
import { validateMolecule } from "./valencyValidator.js";
import { backbone } from "./backbone.js";

const SYM = { 1: "", 2: "=", 3: "≡" };
const sub = (n) => (n > 1 ? subscript(n) : "");

export function condensedFormula(g, naming = null) {
  const v = validateMolecule(g);
  if (!v.complete) return { available: false, reason: "The condensed formula appears once the structure is complete (every carbon has four bonds, one connected molecule).", tokens: [], plain: "" };
  const rings = ringCount(g); const r = naming ?? nameMolecule(g);
  if (rings >= 2) return { available: false, reason: "Condensed formulas are not generated for molecules with more than one ring.", tokens: [], plain: "" };
  const nb = (id) => heavyNeighbours(g, id).map((n) => n.other);
  const hOf = (id) => hydrogensOn(g, id);

  // ---- text of a carbon "group": C, CH, CH2, CH3 with its hydrogens ----
  const group = (id, { headH = false } = {}) => {
    const n = hOf(id).length; const atomIds = [id, ...hOf(id)];
    const parts = headH && n === 1 ? [{ text: "H" }, { text: "C" }] : [{ text: "C" }, ...(n ? [{ text: "H", sub: n > 1 ? n : 0 }] : [])];
    return { kind: "group", carbon: id, atomIds, parts, text: parts.map((p) => p.text + (p.sub ? subscript(p.sub) : "")).join("") };
  };
  const textOf = (toks) => toks.map((t) => (t.kind === "group" ? t.text : t.kind === "bond" ? t.text : t.text + (t.sub ? subscript(t.sub) : ""))).join("");

  // ---- an acyclic branch hanging off `from`, starting at `id` ----
  const subtreeSize = (id, from) => 1 + nb(id).filter((x) => x !== from).reduce((s, x) => s + subtreeSize(x, id), 0);
  const subtreeDepth = (id, from) => 1 + Math.max(0, ...nb(id).filter((x) => x !== from).map((x) => subtreeDepth(x, id)));
  function branch(id, from) {
    const kids = nb(id).filter((x) => x !== from);
    const head = group(id); const toks = [head];
    if (!kids.length) return toks;
    const ordered = kids.map((k) => ({ k, depth: subtreeDepth(k, id), size: subtreeSize(k, id), toks: [...(bondBetween(g, id, k).order > 1 ? [{ kind: "bond", text: SYM[bondBetween(g, id, k).order], bondId: bondBetween(g, id, k).id, order: bondBetween(g, id, k).order }] : []), ...branch(k, id)] }))
      .sort((a, b) => b.depth - a.depth || b.size - a.size || (a.k < b.k ? -1 : 1));
    return [...toks, ...withBranches(ordered, true)];
  }
  /** Items = [{ toks, depth }] ordered deepest first.  Returns the tokens after the head group: shallower items in parentheses (grouped when
   *  identical), the deepest item inline -- unless the deepest is repeated, then all repeats are grouped: C(CH3)3. */
  function withBranches(items, allowInline) {
    const groups = []; for (const it of items) { const t = textOf(it.toks); const g0 = groups.find((x) => x.text === t); if (g0) g0.n += 1; else groups.push({ text: t, toks: it.toks, n: 1, depth: it.depth }); }
    const out = []; const pushParen = (grp) => { out.push({ kind: "paren", text: "(" }); out.push(...grp.toks); out.push({ kind: "paren", text: ")", sub: grp.n > 1 ? grp.n : 0 }); };
    const inline = allowInline && groups[0].n === 1 ? groups[0] : null;
    const paren = inline ? groups.slice(1) : groups;
    for (const grp of [...paren].reverse()) pushParen(grp); // shallowest first inside parentheses
    if (inline) out.push(...inline.toks);
    return out;
  }
  const comps = components(g);
  const tokens = [];

  const chainTokens = (comp) => {
    const path = backbone(g, comp, comps.length === 1 ? r : null);
    const on = new Set(path); const out = [];
    path.forEach((id, i) => {
      const next = path[i + 1];
      const startsAlkyne = i === 0 && next && bondBetween(g, id, next).order === 3 && hOf(id).length === 1;
      out.push(group(id, { headH: startsAlkyne }));
      const extra = nb(id).filter((x) => !on.has(x)).map((k) => ({ k, depth: subtreeDepth(k, id), size: subtreeSize(k, id), toks: [...(bondBetween(g, id, k).order > 1 ? [{ kind: "bond", text: SYM[bondBetween(g, id, k).order], bondId: bondBetween(g, id, k).id, order: bondBetween(g, id, k).order }] : []), ...branch(k, id)] }))
        .sort((a, b) => b.depth - a.depth || b.size - a.size || (a.k < b.k ? -1 : 1));
      if (extra.length) out.push(...withBranches(extra, false));
      if (next) { const b = bondBetween(g, id, next); if (b.order > 1) out.push({ kind: "bond", text: SYM[b.order], bondId: b.id, order: b.order }); }
    });
    return out;
  };

  if (rings === 1) {
    if (comps.length > 1) return { available: false, reason: "Condensed formula is shown for a single molecule.", tokens: [], plain: "" };
    if (!r.supported) return { available: false, reason: "Condensed formulas for rings are provided for supported ring structures (cycloalkanes and benzene with alkyl groups).", tokens: [], plain: "" };
    const ring = r.parent.atoms;
    const hRing = ring.reduce((s, id) => s + hOf(id).length, 0); const unitAtoms = ring.flatMap((id) => [id, ...hOf(id)]);
    const subs = r.substituents.map((s) => ({ ...s, toks: branch(s.rootAtom, s.attachAtom) }));
    if (!subs.length) {
      if (r.kind === "benzene") tokens.push({ kind: "ring", atomIds: unitAtoms, ringAtoms: ring, text: "C\u2086H\u2086" });
      else { tokens.push({ kind: "paren", text: "(" }, { kind: "ring", atomIds: unitAtoms, ringAtoms: ring, text: "CH₂" }, { kind: "paren", text: ")", sub: ring.length }); }
    } else {
      const loc = subs.length > 1 ? `${[...subs].map((s) => s.locant).sort((a, b) => a - b).join(",")}-` : "";
      if (loc) tokens.push({ kind: "text", text: loc });
      tokens.push({ kind: "ring", atomIds: unitAtoms, ringAtoms: ring, text: `C${sub(ring.length)}${hRing ? `H${sub(hRing)}` : ""}` });
      const groupsMap = new Map(); for (const s of [...subs].sort((a, b) => a.locant - b.locant)) { const t = textOf(s.toks); const e = groupsMap.get(t) ?? { toks: s.toks, n: 0 }; e.n += 1; groupsMap.set(t, e); }
      const gl = [...groupsMap.values()];
      if (subs.length === 1) tokens.push(...subs[0].toks);
      else for (const e of gl) { tokens.push({ kind: "paren", text: "(" }, ...e.toks, { kind: "paren", text: ")", sub: e.n > 1 ? e.n : 0 }); }
    }
    return finishC(tokens, "ring");
  }
  // ---- acyclic: one backbone per fragment (a complete molecule has exactly one fragment) ----
  const comp = comps[0];
  const cArr = comp.filter((id) => elementOf(g, id) !== "H");
  // special case: a carbon bonded to four methyl groups is written C(CH3)4
  if (cArr.length === 5) { const centre = cArr.find((id) => nb(id).length === 4 && nb(id).every((k) => nb(k).length === 1)); if (centre) { tokens.push(group(centre, {}), { kind: "paren", text: "(" }, ...group(nb(centre)[0]) ? [group(nb(centre)[0])] : [], { kind: "paren", text: ")", sub: 4 }); tokens[0] = { ...tokens[0], parts: [{ text: "C" }], text: "C", atomIds: [centre] }; tokens[2] = { ...tokens[2], atomIds: [nb(centre)[0], ...hOf(nb(centre)[0])], multi: nb(centre) }; return finishC(tokens, "special"); } }
  tokens.push(...chainTokens(comp));
  return finishC(tokens, "chain");

  function finishC(tk, kind) { return { available: true, kind, tokens: tk, plain: textOf(tk.map((t) => (t.kind === "ring" ? t : t))), note: kind === "ring" ? "The ring is written as one unit (C₆H₁₁ stands for a ring carbon framework); the skeletal and displayed formulas show which ring atoms carry the groups." : null }; }
}
