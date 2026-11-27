// Answer checking and feedback for the Naming Challenge.  Correctness is decided ONLY by exact comparison with the accepted names of
// the verified molecule (case, spaces and dash characters are normalised, nothing else); the parser below exists to say WHAT is
// wrong, it never accepts a wrong name.  Name -> Structure compares canonical identity (connectivity), never just the formula.
import { acceptedNames, nameMolecule, ROOTS } from "./nomenclatureEngine.js";
import { analyse } from "./analysis.js";
import { canonicalKey } from "./molecularIdentity.js";
import { ringCount } from "./molecularGraph.js";

export const normaliseAnswer = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[‐-―−⁃]/g, "-").replace(/[\s​]+/g, "");
const ROOT_RE = "undec|dodec|tridec|tetradec|pentadec|hexadec|heptadec|octadec|nonadec|icos|meth|eth|prop|but|pent|hex|hept|oct|non|dec";
const MULT_N = { di: 2, tri: 3, tetra: 4, penta: 5, hexa: 6 };

/** Best-effort reading of a name into parts (for feedback only). Returns null when it cannot be read. */
export function parseName(raw) {
  const s = normaliseAnswer(raw); if (!s) return null;
  let m = s.match(new RegExp(`(cyclo)?(${ROOT_RE})(?:-(\\d+)-)?(ane|ene|yne)$`)); let parent; let prefix;
  if (/benzene$/.test(s)) { parent = { benzene: true, suffix: "" }; prefix = s.slice(0, -"benzene".length); }
  else if (m) { parent = { cyclo: !!m[1], root: m[2], n: ROOTS.indexOf(m[2]), loc: m[3] ? Number(m[3]) : null, suffix: m[4] }; prefix = s.slice(0, m.index); }
  else return null;
  if (/\(|\)|\[/.test(prefix)) return { parent, subs: null, complex: true, normalised: s };
  const subs = []; let rest = prefix; let order = [];
  if (rest) {
    if (/^[a-z]+yl$/.test(rest)) subs.push({ locants: [], name: rest.replace(/^(di|tri|tetra|penta|hexa)/, ""), count: 1 });
    else {
      const re = /(\d+(?:,\d+)*)-(di|tri|tetra|penta|hexa)?([a-z]*yl)(?:-|$)/y; let mm; re.lastIndex = 0;
      while ((mm = re.exec(rest))) { subs.push({ locants: mm[1].split(",").map(Number), name: mm[3], count: mm[2] ? MULT_N[mm[2]] : 1, mult: mm[2] ?? null }); order.push(mm[3]); if (re.lastIndex >= rest.length) break; }
      if (re.lastIndex < rest.length && !(subs.length && re.lastIndex >= rest.length)) return { parent, subs: null, complex: true, normalised: s };
    }
  }
  return { parent, subs, complex: false, order, normalised: s };
}
function expectedParts(r) {
  const groups = new Map(); for (const s of r.substituents) { const e = groups.get(s.name) ?? { name: s.name, locants: [], complex: s.complex }; e.locants.push(s.locant); groups.set(s.name, e); }
  return { groups: [...groups.values()].map((x) => ({ ...x, locants: x.locants.sort((a, b) => a - b) })), root: r.parent.root, ring: r.parent.ring, benzene: r.kind === "benzene", suffix: r.parent.suffix, multi: r.multi };
}

/** Structure -> Name: check a typed answer against the structure's verified / derived name. */
export function checkName(answer, graph) {
  const a = analyse(graph); const n = normaliseAnswer(answer);
  if (!n) return { correct: false, status: "empty", feedback: "Type a name first, then press Check Answer." };
  const accepted = [];
  if (a.identity.name) accepted.push({ name: a.identity.name, note: null });
  if (a.naming?.supported) for (const x of acceptedNames(a.naming)) if (!accepted.some((y) => normaliseAnswer(y.name) === normaliseAnswer(x.name))) accepted.push(x);
  const hit = accepted.find((x) => normaliseAnswer(x.name) === n);
  if (hit) return { correct: true, status: "correct", note: hit.note, feedback: hit.note ? `Correct. ${hit.note}` : "Correct!" };
  if (!a.naming?.supported) return { correct: false, status: "wrong", feedback: "That is not the name for this structure." };
  if (a.identity.common && normaliseAnswer(a.identity.common) === n) return { correct: false, status: "wrong", feedback: `${a.identity.common} is a common (trivial) name. This challenge asks for the systematic IUPAC name, built from the parent chain, locants and substituents.` };
  const strip = (x) => x.replace(/[-,]/g, "");
  if (accepted.some((x) => strip(normaliseAnswer(x.name)) === strip(n))) return { correct: false, status: "wrong", feedback: "The parts are right but the punctuation is not: use commas between locants and hyphens between locants and words (for example 2,2-dimethylbutane)." };
  const exp = expectedParts(a.naming); const got = parseName(answer);
  return { correct: false, status: "wrong", feedback: explainMismatch(got, exp, a, n) };
}
function explainMismatch(got, exp, a, n) {
  if (!got) return "I could not read that as an IUPAC name. Build it as locants, substituents, then the parent: for example 2-methylbutane. Check the spelling of the root (meth, eth, prop, but, pent, hex...) and the ending (-ane, -ene, -yne).";
  const total = a.counts.C; const gp = got.parent;
  if (exp.benzene && !gp.benzene) return "This structure contains a benzene ring. A benzene ring is named as the parent: …benzene.";
  if (!exp.benzene && gp.benzene) return "This molecule has no benzene ring.";
  if (!exp.benzene) {
    if (exp.ring && !gp.cyclo) return "This molecule contains a ring of carbon atoms, so the parent name starts with cyclo-.";
    if (!exp.ring && gp.cyclo) return "This molecule has no ring, so the name does not start with cyclo-.";
    if (gp.n !== ROOTS.indexOf(exp.root)) {
      if (gp.n === total && !exp.ring && !got.subs?.length) return "You identified the correct number of carbon atoms in the molecule. Now locate the longest eligible parent chain: not every carbon belongs in the chain (branches become substituents).";
      return exp.ring ? "Count the carbon atoms in the ring: that number gives the root of the parent name." : `The parent chain does not have ${gp.n} carbons. Find the longest continuous carbon chain${exp.multi ? ` that contains the ${exp.multi.type} bond` : ""} and count it.`;
    }
    const wantSuffix = exp.suffix;
    if (gp.suffix !== wantSuffix) return wantSuffix === "ane" ? "There are only single bonds in this molecule, so the ending is -ane." : `The molecule contains a ${exp.multi.type} bond, so the ending should be -${wantSuffix} (with a locant), not -${gp.suffix}.`;
    if (exp.multi && (gp.loc ?? (a.naming.parent.length <= 3 ? exp.multi.locant : null)) !== exp.multi.locant) return `The ${exp.multi.type} bond begins at carbon ${exp.multi.locant}, so the correct suffix component is -${exp.multi.locant}-${exp.suffix}.`;
  }
  if (got.complex || !got.subs) return "The parent is right. Check the substituent names, their locants and their brackets.";
  const want = exp.groups; const have = got.subs;
  const wantNames = want.map((w) => w.name).sort().join(); const haveNames = have.map((h) => h.name).sort().join();
  if (want.length === 0) return "This structure has no substituents, so nothing should come before the parent name.";
  if (!have.length) return "The parent is right. This structure also has substituent group(s): name them and give their locants.";
  if (wantNames !== haveNames) {
    const missing = want.filter((w) => !have.some((h) => h.name === w.name)); const extra = have.filter((h) => !want.some((w) => w.name === h.name));
    if (missing.length && extra.length) return `Check the substituent names: the side chain you called ${extra[0].name} is not what this structure has. Count the carbons in each branch (1 carbon = methyl, 2 = ethyl, 3 = propyl).`;
    if (missing.length) return `One kind of substituent is missing from your name. Look again at every branch off the parent chain.`;
    return `${extra[0].name} is not a substituent of this structure; check the branches.`;
  }
  for (const w of want) {
    const h = have.find((x) => x.name === w.name); const hl = h.locants.slice().sort((x, y) => x - y);
    if (!hl.length && w.locants.length) return `The position (locant) of the ${w.name} group is missing: write its number before the name, then a hyphen.`;
    if (hl.length !== w.locants.length && h.count !== w.locants.length) return `The number of ${w.name} groups is wrong: there ${w.locants.length === 1 ? "is one" : `are ${w.locants.length}`}.`;
    if (w.locants.length > 1 && !h.mult) return `Identical substituents need a multiplying prefix: ${["", "", "di", "tri", "tetra"][w.locants.length]}- before ${w.name}.`;
    if (hl.join() !== w.locants.join()) {
      if (hl.length === 1 && w.locants.length === 1) return `Correct parent chain, but the ${w.name} substituent should receive locant ${w.locants[0]} rather than ${hl[0]}. Number from the end that gives the lowest locants (starting with the multiple bond, if there is one).`;
      return `Correct parent chain, but check the locants of the ${w.name} groups. Compare the locant sets from both ends and take the lower one at the first point of difference (not the lower sum).`;
    }
  }
  const order = have.map((h) => h.name); const sorted = [...order].sort(); if (order.join() !== sorted.join() && have.length > 1) return "The parts are right, but substituents are listed in alphabetical order (ignoring di-, tri-): ethyl before methyl.";
  if (/[^a-z0-9,\-()]/.test(n)) return "Check punctuation: commas between locants, hyphens between locants and words.";
  return "Close, but the name is not quite right. Check the commas, the hyphens and the order of the parts.";
}

/** Name -> Structure: compare the student's construction with the target graph by CANONICAL IDENTITY. */
export function checkConstruction(studentGraph, targetGraph, targetDisplay) {
  const s = analyse(studentGraph);
  if (!studentGraph.atoms.length) return { correct: false, status: "empty", feedback: "Build a molecule first, then press Check Answer." };
  if (!s.validation.complete) return { correct: false, status: "incomplete", feedback: `Your structure is not complete yet. ${s.validation.message} Every carbon needs four bonds (try Smart mode, or Auto-fill H).` };
  const t = analyse(targetGraph);
  const ks = s.key ?? canonicalKey(studentGraph); const kt = t.key ?? canonicalKey(targetGraph);
  if (ks && ks === kt) return { correct: true, status: "correct", feedback: `Correct! Your structure has the same connectivity as ${targetDisplay}.` };
  const mine = s.identity.display ? ` Your structure is ${s.identity.display}.` : "";
  const sc = s.counts; const tc = t.counts;
  if (sc.C !== tc.C) return { correct: false, status: "wrong", feedback: `Your structure has ${sc.C} carbon atom${sc.C === 1 ? "" : "s"}, but ${targetDisplay} needs ${tc.C}.${mine}` };
  const rs = ringCount(studentGraph); const rt = ringCount(targetGraph);
  if (rs !== rt) return { correct: false, status: "wrong", feedback: rt ? `${targetDisplay} contains a ring; your structure has none. Use Connect Atoms to close a ring.${mine}` : `${targetDisplay} has no ring; your structure contains one.${mine}` };
  if (s.bonds.double !== t.bonds.double || s.bonds.triple !== t.bonds.triple || s.bonds.hasAromatic !== t.bonds.hasAromatic) {
    if (t.bonds.double > s.bonds.double) return { correct: false, status: "wrong", feedback: `${targetDisplay} contains a C=C double bond; yours does not have enough. Select a C–C bond and make it a double bond.${mine}` };
    if (t.bonds.triple > s.bonds.triple) return { correct: false, status: "wrong", feedback: `${targetDisplay} contains a C≡C triple bond.${mine}` };
    return { correct: false, status: "wrong", feedback: `The multiple bonds in your structure do not match ${targetDisplay}.${mine}` };
  }
  if (sc.H === tc.H) {
    const sn = s.naming?.supported ? s.naming : null; const tn = t.naming;
    if (sn && tn?.supported && !tn.parent.ring) {
      if (sn.parent.length !== tn.parent.length) return { correct: false, status: "wrong", feedback: `Your molecular formula is correct, but the carbon skeleton does not match ${targetDisplay}: the longest chain in your structure has ${sn.parent.length} carbons, but ${targetDisplay} has a ${tn.parent.length}-carbon parent chain.${mine}` };
      if (tn.multi && sn.multi && tn.multi.locant !== sn.multi.locant) return { correct: false, status: "wrong", feedback: `Your molecular formula is correct, but the multiple bond is in the wrong position: it should begin at carbon ${tn.multi.locant} of the parent chain.${mine}` };
    }
    return { correct: false, status: "wrong", feedback: `Your molecular formula is correct, but the carbon skeleton does not match ${targetDisplay}.${mine}` };
  }
  return { correct: false, status: "wrong", feedback: `Your structure does not match ${targetDisplay}: the molecular formula differs (${s.formula.text} instead of ${t.formula.text}).` };
}

/** Progressive hints for a target molecule (Structure -> Name).  Level 4 asks the UI to switch on the relevant highlight. */
export function nameHints(graph) {
  const r = analyse(graph).naming; if (!r?.supported) return [];
  const subs = r.substituents.map((s) => s.name);
  return [
    { level: 1, text: r.kind === "benzene" ? "Identify the parent structure: look for the six-membered aromatic ring." : r.kind === "ring" ? "Identify the parent structure: look for the ring of carbon atoms and count its members." : r.multi ? `Identify the parent chain: find the longest continuous carbon chain that contains the ${r.multi.type} bond.` : "Identify the parent chain: find the longest continuous chain of carbon atoms (not every carbon is in it)." },
    { level: 2, text: r.kind === "chain" ? `Consider the numbering direction: number from the end that gives the lowest locants${r.multi ? ` to the ${r.multi.type} bond first, then to the substituents` : " to the substituents (compare the sets at the first point of difference)"}.` : "Consider the numbering: number the ring so the substituents get the lowest locants; with one substituent no number is needed." },
    { level: 3, text: [subs.length ? `The molecule has ${subs.length === 1 ? "one substituent" : `${subs.length} substituents`}: ${[...new Set(subs)].join(" and ")}.` : "There are no substituents.", r.multi ? `The ${r.multi.type} bond gives the ending -${r.multi.suffix}.` : r.kind === "benzene" ? "" : "All bonds are single, so the ending is -ane."].filter(Boolean).join(" ") },
    { level: 4, text: "The parent structure and its numbering are now highlighted on the molecule.", reveal: { parent: true, numbering: true } },
  ];
}
/** Progressive hints for Name -> Structure. */
export function buildHints(graph) {
  const r = analyse(graph).naming; if (!r?.supported) return [];
  const p = r.parent; const subs = r.substituents;
  return [
    { level: 1, text: r.kind === "benzene" ? "Start with the benzene ring template." : r.kind === "ring" ? `The root ${p.rootName}- tells you the ring has ${p.length} carbon atoms: build the chain, then close the ring with Connect Atoms.` : `The root ${p.root}- tells you the parent chain has ${p.length} carbon atom${p.length === 1 ? "" : "s"}.` },
    { level: 2, text: r.multi ? `The ending -${r.multi.suffix} means one ${r.multi.type} bond${r.multi.omitLocant ? "" : `, starting at carbon ${r.multi.locant}`}.` : r.kind === "benzene" ? "Benzene is aromatic: use the ring template." : "The ending -ane means only single bonds." },
    { level: 3, text: subs.length ? `Attach: ${subs.map((s) => `${s.name} on carbon ${s.locant}`).join("; ")}${r.kind === "chain" ? " (count from either end consistently)" : ""}.` : "There is nothing to attach to the parent." },
    { level: 4, text: "Here is the skeletal formula of the target as a final nudge.", reveal: { skeletal: true } },
  ];
}
export { nameMolecule };
