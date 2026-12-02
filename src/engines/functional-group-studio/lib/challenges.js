// IDENTIFY & NAME: question banks (as SMILES) and the validators.  The banks hold only the STRUCTURE; every answer (groups, classification, name, equivalence) is
// derived from the graph by the same engines the rest of the simulation uses, so a question can never disagree with the molecule on screen.
import { parseSmiles, canonicalKey, formulaText } from "./mol.js";
import { describe } from "./describe.js";
import { WHY } from "../data/info.js";
import { recogniseGroups } from "../../../lib/functional-groups/index.js";

export const TYPES = [{ id: "identify", label: "Identify Group" }, { id: "classify", label: "Classify" }, { id: "name", label: "Name Molecule" }, { id: "build", label: "Build from Name" }];
export const LEVELS = [{ id: "foundation", label: "Foundation" }, { id: "intermediate", label: "Intermediate" }, { id: "advanced", label: "Advanced" }];
const Q = (level, smiles, extra = {}) => ({ level, smiles, ...extra });
export const BANK = {
  identify: [
    Q("foundation", "CCO"), Q("foundation", "CC(C)=O"), Q("foundation", "CC(=O)O"), Q("foundation", "CC=O"), Q("foundation", "CCCl"), Q("foundation", "C=CC"), Q("foundation", "CC#N"), Q("foundation", "CCN"),
    Q("intermediate", "COC", { versus: "alcohol" }), Q("intermediate", "CC(=O)OC", { versus: "ether" }), Q("intermediate", "CC(N)=O", { versus: "amine" }), Q("intermediate", "Oc1ccccc1", { versus: "alcohol" }), Q("intermediate", "CC(=O)Cl", { versus: "halogenoalkane" }), Q("intermediate", "CCC#N", { versus: "alkyne" }), Q("intermediate", "CCC=O", { versus: "ketone" }), Q("intermediate", "COC=O", { versus: "acid" }),
    Q("advanced", "CC(O)C(=O)O", { all: true }), Q("advanced", "NCC(=O)O", { all: true }), Q("advanced", "OCC(=O)OC", { all: true }), Q("advanced", "ClCCO", { all: true }), Q("advanced", "CC(=O)CCO", { all: true }), Q("advanced", "C=CC(=O)OC", { all: true }),
  ],
  classify: [
    Q("intermediate", "CCCO"), Q("intermediate", "CC(O)C"), Q("intermediate", "CC(C)(C)O"), Q("intermediate", "CCCBr"), Q("intermediate", "CC(Br)C"), Q("intermediate", "CC(C)(C)Br"), Q("intermediate", "CCN"), Q("intermediate", "CNC"), Q("intermediate", "CN(C)C"),
    Q("advanced", "CC(O)CC"), Q("advanced", "CC(C)CO"), Q("advanced", "CC(C)C(O)C"), Q("advanced", "CCC(Cl)CC"), Q("advanced", "CCNC"), Q("advanced", "CCC(N)C"), Q("advanced", "CC(=O)N"), Q("advanced", "CC(=O)NC"), Q("advanced", "CC(=O)N(C)C"),
  ],
  name: [
    Q("foundation", "CCO"), Q("foundation", "CCC=O"), Q("foundation", "CC(=O)O"), Q("foundation", "CCCCl"), Q("foundation", "CC#N"), Q("foundation", "COC"),
    Q("intermediate", "CC(O)CC"), Q("intermediate", "CC(C)C=O"), Q("intermediate", "CCC(C)=O"), Q("intermediate", "CCC(=O)OC"), Q("intermediate", "CC(C)CN"), Q("intermediate", "CC(C)(C)Br"), Q("intermediate", "CC(=O)NC"), Q("intermediate", "COCC"),
    Q("advanced", "CC(C)C(O)C"), Q("advanced", "CC(O)C(=O)O"), Q("advanced", "NCC(=O)O"), Q("advanced", "OCCO"), Q("advanced", "CC(=O)CC(C)O"), Q("advanced", "CCOC(=O)CC(C)C"), Q("advanced", "NCCCCCCN"), Q("advanced", "OC(=O)CCC(=O)O"), Q("advanced", "CC(=O)N(C)C"),
  ],
  build: [
    Q("foundation", "CC(O)C"), Q("foundation", "CCC(C)=O"), Q("foundation", "CC(C)C=O"), Q("foundation", "CCCN"), Q("foundation", "CC(=O)OCC"),
    Q("intermediate", "CC(C)(C)O"), Q("intermediate", "CC(N)C"), Q("intermediate", "CCC(=O)OC"), Q("intermediate", "COCC"), Q("intermediate", "CC(Br)CC"),
    Q("advanced", "NCC(=O)O"), Q("advanced", "CC(O)C(=O)O"), Q("advanced", "OCC(O)CO"), Q("advanced", "OC(=O)CCC(=O)O"), Q("advanced", "CC(=O)CC(C)O"),
  ],
};
const graphs = new Map(); const gOf = (s) => { if (!graphs.has(s)) graphs.set(s, parseSmiles(s)); return graphs.get(s); };
export function questions(type, level) {
  const out = []; for (const q of BANK[type].filter((x) => x.level === level)) {
    const graph = gOf(q.smiles);
    if (type === "identify") { for (const target of identifyTargets(graph, q)) out.push({ type, level, index: out.length, smiles: q.smiles, graph, meta: q, target, choices: identifyChoices(graph, target, q, level) }); }
    else if (type === "classify") out.push({ type, level, index: out.length, smiles: q.smiles, graph, meta: q, examine: classifyTarget(graph) });
    else out.push({ type, level, index: out.length, smiles: q.smiles, graph, meta: q });
  }
  return out;
}
export const questionAt = (type, level, i) => { const qs = questions(type, level); return qs.length ? qs[((i % qs.length) + qs.length) % qs.length] : null; };

// ---- Identify Group ---------------------------------------------------------------------------------------------------------------------------------------
export const GROUP_CHOICES = ["alkene", "alkyne", "halogenoalkane", "alcohol", "phenol", "ether", "aldehyde", "ketone", "carboxylic acid", "ester", "amine", "amide", "nitrile", "acyl chloride", "aromatic ring"];
/** The groups a student is asked about: every recognised group except plain alkene/alkyne bonds hidden inside rings. */
export const targetGroups = (g) => recogniseGroups(g);
const heavySet = (g, ids) => new Set(ids.filter((id) => g.atoms.find((a) => a.id === id)?.el !== "H"));
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
/** Does a selection of atoms (hydrogens ignored) match this group's atoms?  The group's own atoms must all be selected; the carbon(s) it is attached to may be included. */
export function selectionMatches(g, group, atoms) {
  const sel = heavySet(g, atoms); const core = new Set(group.core); const ctx = new Set([...group.core, ...group.context]);
  return [...core].every((x) => sel.has(x)) && [...sel].every((x) => ctx.has(x));
}
/** One answer: { atoms: [ids], type }.  Returns { correct, partial, group, feedback }. */
export function checkIdentify(g, answer, wantType = null) {
  const groups = recogniseGroups(g); const type = answer.type;
  const hit = groups.find((gr) => selectionMatches(g, gr, answer.atoms) && (wantType ? gr.type === wantType : true));
  if (hit && hit.type === type) return { correct: true, group: hit, feedback: `Yes: ${WHY[hit.type]?.is ?? ""} ${WHY[hit.type]?.notThis ? `(${WHY[hit.type].notThis})` : ""}`.trim() };
  if (hit) return { correct: false, selectionOk: true, group: hit, feedback: `Those atoms do form a group, but it is ${a(hit.type)}, not ${a(type)}. ${WHY[hit.type]?.is ?? ""} ${WHY[hit.type]?.notThis ?? ""}`.trim() };
  const named = groups.find((gr) => gr.type === type);
  if (named) return { correct: false, selectionOk: false, group: named, feedback: `${a(type)[0].toUpperCase()}${a(type).slice(1)} is present, but the atoms you selected are not the whole group. ${WHY[type]?.is ?? ""}` };
  const alt = groups.find((gr) => selectionMatches(g, gr, answer.atoms)); void alt;
  return { correct: false, selectionOk: false, group: null, feedback: `This molecule has no ${type}. ${WHY[type]?.is ?? ""} Look at the connectivity: ${groups.length ? `the groups here are ${groups.map((x) => x.type).filter((v, i, ar) => ar.indexOf(v) === i).join(", ")}.` : "there is no characteristic group."}` };
}
const a = (t) => (/^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`);
/** Identify every group: answers = [{ atoms, type }].  Correct when every recognised group (apart from the aromatic ring / lone C=C of a ring) is found exactly once and nothing else is claimed. */
export function checkIdentifyAll(g, answers) {
  const groups = recogniseGroups(g); const found = new Set(); const wrong = [];
  for (const ans of answers) { const r = checkIdentify(g, ans); if (r.correct) found.add(r.group.id); else wrong.push({ ans, r }); }
  const missing = groups.filter((x) => !found.has(x.id));
  const correct = !wrong.length && !missing.length;
  const lines = []; if (missing.length) lines.push(`Still to find: ${missing.map((x) => x.type).join(", ")}.`); for (const w of wrong) lines.push(w.r.feedback);
  return { correct, found: [...found], missing, wrong, feedback: correct ? `All ${groups.length} groups found: ${groups.map((x) => x.type).join(", ")}.` : lines.join(" ") };
}

// ---- Classify -----------------------------------------------------------------------------------------------------------------------------------------------
export function checkClassify(g, answer) { // answer: { atom, word: "primary" | "secondary" | "tertiary" }
  const d = describe(g); const cls = d.classification.find((c) => c.applicable && c.kind && c.kind !== "special");
  if (!cls) return { correct: false, feedback: "This molecule has nothing to classify here." };
  const atomOk = answer.atom === cls.atom; const wordOk = answer.word === cls.kind;
  const onWhat = cls.group.type === "amine" || cls.group.type === "amide" ? "the nitrogen" : "the carbon bonded to the functional group";
  if (atomOk && wordOk) return { correct: true, cls, feedback: cls.explanation };
  if (!atomOk) return { correct: false, cls, atomWrong: true, feedback: `Look at ${onWhat}: that is the atom to examine. ${cls.group.type === "amine" || cls.group.type === "amide" ? "Count the groups bonded to it (not the carbon next to it)." : "Count the carbon atoms bonded to it."}` };
  return { correct: false, cls, feedback: `Right atom, but count again: ${cls.explanation}` };
}

// ---- Name Molecule ------------------------------------------------------------------------------------------------------------------------------------------
const norm = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[‐‑‒–—−]/g, "-").replace(/\s*,\s*/g, ",").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim();
/** Accepts reasonable differences in capitalisation, spaces, hyphens and comma spacing; compares against the derived name and its accepted alternatives ONLY. */
export function checkName(g, text) {
  const d = describe(g); if (!d.naming.supported) return { correct: false, unsupported: true, feedback: d.nameNote };
  const want = [d.naming.name, ...d.naming.alternates].map(norm); const got = norm(text);
  if (!got) return { correct: false, feedback: "Type a systematic name first." };
  const noSpace = (s) => s.replace(/ /g, ""); const ok = want.includes(got) || (want.some((w) => !w.includes(" ")) && want.map(noSpace).includes(noSpace(got)) && !d.naming.ester) || want.map(noSpace).includes(noSpace(got)) && noSpace(got) !== got && !!d.naming.ester;
  if (ok) return { correct: true, name: d.naming.name, feedback: `Correct: ${d.naming.name}.${d.naming.alternates.length ? ` (Also accepted: ${d.naming.alternates.join(", ")}.)` : ""}` };
  const hints = nameFeedback(d.naming, got); return { correct: false, name: d.naming.name, feedback: hints };
}
function nameFeedback(n, got) {
  const target = norm(n.name); const digits = (s) => (s.match(/\d+|n/g) ?? []).join(","); const letters = (s) => s.replace(/[^a-z]/g, "");
  if (letters(got) === letters(target) && digits(got) !== digits(target)) return "The parts of the name are right, but check the numbering: number from the end that gives the principal group the lowest locant, then the other groups.";
  if (n.principal) { const sfx = { alcohol: "ol", ketone: "one", aldehyde: "al", "carboxylic acid": "oic acid", amine: "amine", amide: "amide", nitrile: "nitrile", ester: "oate", "acyl chloride": "oyl chloride" }[n.principal.type]; if (sfx && !got.includes(sfx.replace(" ", ""))&& !got.includes(sfx)) return `Check the ending (suffix): the principal group of this molecule decides it. Which group is it, and what ending does it give?`; }
  const root = target.match(/(meth|eth|prop|but|pent|hex|hept|oct|non|dec)/)?.[1]; if (root && !got.includes(root)) return "Check the parent chain: count the carbons in the longest chain that contains the principal group (the carbon of –CHO, –COOH or –C≡N counts).";
  return "Not quite. Work through the hints: principal group, parent chain, numbering, prefixes, ending.";
}
/** Progressive hints (never contain the full name). */
export function nameHints(g) {
  const d = describe(g); const n = d.naming; if (!n.supported) return []; const s = n.steps;
  const principal = n.principal ? `The principal functional group is the ${n.principal.type}: it decides the ending.` : "There is no group that gives an ending: it is a hydrocarbon parent with prefixes.";
  const parent = n.ester ? "An ester is named in two parts: the alkyl group from the alcohol, then the alkanoate from the acid." : `The parent has ${n.parent.length} carbon${n.parent.length > 1 ? "s" : ""}${n.parent.ring ? " (a ring)" : ""}: it must include the principal group's carbon.`;
  const numbering = s.find((x) => x.id === "numbering")?.text ?? "Number from the end that gives the lowest locants to the principal group first.";
  const subs = n.substituents.length ? `There ${n.substituents.length === 1 ? "is 1 prefix" : `are ${n.substituents.length} prefixes`}: ${[...new Set(n.substituents.map((x) => x.name.replace(/^.*?([a-z]+)$/, "$1")))].join(", ")}.` : "Nothing is attached to the parent as a prefix.";
  return [principal, parent, numbering, subs, n.principal ? `Check the suffix against the principal group (${n.principal.type}).` : "Check the ending: -ane, -ene or -yne."];
}

// ---- Build from Name ----------------------------------------------------------------------------------------------------------------------------------------
export function buildTarget(q) { const g = gOf(q.smiles); const d = describe(g); return { graph: g, name: d.name, display: d.display, formula: d.formula }; }
/** Validate the student's graph against the target STRUCTURE (never the formula alone). */
export function checkBuild(userGraph, q) {
  const target = gOf(q.smiles); const u = describe(userGraph); const t = describe(target);
  if (!userGraph.atoms.length) return { correct: false, feedback: "Build a molecule on the canvas first." };
  if (canonicalKey(userGraph) === canonicalKey(target)) return { correct: true, feedback: `Correct: your molecule is ${t.name}. Atom order, position on screen and which end you numbered from do not matter.` };
  if (u.formula === t.formula) return { correct: false, sameFormula: true, feedback: `Your molecule has the right formula (${u.formula}) but a different structure${u.name ? ` (it is ${u.name})` : ""}: the atoms are joined differently. The formula alone does not decide the molecule: check where each group is and how the carbons are joined.` };
  const dc = u.carbons - t.carbons; const gu = u.groups.map((x) => x.type).sort().join(","); const gt = t.groups.map((x) => x.type).sort().join(",");
  if (gu !== gt) return { correct: false, feedback: `Not yet. ${u.name ? `You have built ${u.name}. ` : ""}This name needs: ${t.groups.length ? [...new Set(t.groups.map((x) => x.type))].join(", ") : "no characteristic group"}. Yours has: ${u.groups.length ? [...new Set(u.groups.map((x) => x.type))].join(", ") : "none"}.` };
  return { correct: false, feedback: `Not yet: ${dc === 0 ? "the carbon count is right but the skeleton or the position of a group differs" : `you have ${Math.abs(dc)} ${dc > 0 ? "too many" : "too few"} carbon${Math.abs(dc) > 1 ? "s" : ""}`}. Re-read the name: parent chain length, branches and the locants.` };
}
export { formulaText, gOf };
/** Identify one question's MAIN group: selecting a genuine but different group (e.g. the ring of a phenol) is told apart from a wrong answer. */
export function checkIdentifyMain(g, answer) {
  const d = describe(g); const want = (d.analysis.principal?.groups ?? []).map((x) => x.type); const r = checkIdentify(g, answer);
  if (r.correct && want.length && !want.includes(r.group.type)) return { ...r, correct: false, feedback: `That is a genuine group (${r.group.type}), but this question asks for the principal functional group of the molecule: look for ${[...new Set(want)].join(" / ")}.` };
  return r;
}


// ---- ONE-STEP Identify and Classify (no atom picking) --------------------------------------------------------------------------------------------------------
// The molecule is shown with the target group highlighted; the student answers with ONE tap on a big name button and gets specific feedback at once.
const PRIORITY = ["carboxylic acid", "ester", "acyl chloride", "amide", "nitrile", "aldehyde", "ketone", "phenol", "alcohol", "amine", "ether", "halogenoalkane", "alkyne", "alkene", "aromatic ring"];
const rank = (t) => { const i = PRIORITY.indexOf(t); return i < 0 ? 99 : i; };
const article = (t) => (/^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`);
/** The group(s) a question is about.  Ordinary question: the principal group.  "all" molecules (several groups, harder levels): one question per group, each asking "which group is circled?". */
export function identifyTargets(g, meta = {}) {
  const groups = recogniseGroups(g); if (!groups.length) return [];
  const seen = new Set(); const uniq = groups.filter((x) => (seen.has(x.type) ? false : (seen.add(x.type), true))).sort((a, b) => rank(a.type) - rank(b.type));
  const main = describe(g).analysis.principal?.groups?.[0]; const first = main ? (groups.find((x) => x.id === main.id) ?? uniq[0]) : uniq[0];
  if (!meta.all) return [first];
  return uniq.filter((x) => x.type !== "aromatic ring" || uniq.length === 1);
}
const CONFUSED = { alcohol: ["ether", "phenol", "carboxylic acid"], ether: ["alcohol", "ester", "ketone"], ketone: ["aldehyde", "ester", "alcohol"], aldehyde: ["ketone", "carboxylic acid", "alcohol"], "carboxylic acid": ["ester", "alcohol", "aldehyde"], ester: ["carboxylic acid", "ether", "ketone"], amine: ["amide", "nitrile", "alcohol"], amide: ["amine", "ester", "nitrile"], nitrile: ["alkyne", "amine", "amide"], alkene: ["alkyne", "aromatic ring", "alkane"], alkyne: ["nitrile", "alkene", "aromatic ring"], halogenoalkane: ["acyl chloride", "alcohol", "amine"], "acyl chloride": ["halogenoalkane", "carboxylic acid", "ester"], phenol: ["alcohol", "aromatic ring", "ether"], "aromatic ring": ["alkene", "phenol", "alkyne"] };
/** Name buttons for one question: the right group, the group it is most easily confused with (`versus`), the other groups present, then plausible look-alikes.  Alphabetical, so the answer is never in a fixed position. */
export function identifyChoices(g, target, meta = {}, level = "foundation") {
  const want = level === "foundation" ? 4 : level === "intermediate" ? 5 : 6; const out = [target.type]; const add = (t) => { if (t && GROUP_CHOICES.includes(t) && !out.includes(t) && out.length < want) out.push(t); };
  add(meta.versus); for (const x of recogniseGroups(g)) add(x.type); for (const t of CONFUSED[target.type] ?? []) add(t); for (const t of GROUP_CHOICES) add(t);
  return out.sort((a, b) => a.localeCompare(b));
}
/** Check ONE tap.  Returns { correct, feedback } with feedback that names what the student chose and why it is or is not this group. */
export function checkIdentifyPick(g, target, pick) {
  const groups = recogniseGroups(g); const is = (t) => WHY[t]?.is ?? ""; const not = WHY[target.type]?.notThis;
  if (pick === target.type) return { correct: true, group: target, feedback: `Yes: ${is(target.type)}${not ? ` (${not})` : ""}`.trim() };
  const elsewhere = groups.find((x) => x.type === pick);
  if (elsewhere) return { correct: false, pickPresent: true, feedback: `This molecule does contain ${article(pick)}, but it is not the highlighted group. The highlighted atoms are ${article(target.type)}: ${is(target.type)}` };
  return { correct: false, pickPresent: false, feedback: `There is no ${pick} here (${pick[0].toUpperCase()}${pick.slice(1)}: ${is(pick)}) The highlighted atoms are ${article(target.type)}: ${is(target.type)}${not ? ` ${not}` : ""}`.replace(/\s+/g, " ").trim() };
}
/** Classify: which atom to examine (auto-highlighted) and what it is.  { atom, atoms, group, kind, word, explanation }. */
export function classifyTarget(g) {
  const cls = describe(g).classification.find((c) => c.applicable && c.kind && c.kind !== "special"); if (!cls) return null;
  return { atom: cls.atom, atoms: [...cls.group.atoms], group: cls.group.type, word: cls.kind, explanation: cls.explanation, on: cls.group.type === "amine" || cls.group.type === "amide" ? "nitrogen" : "carbon" };
}
export const checkClassifyPick = (g, word) => { const t = classifyTarget(g); if (!t) return { correct: false, feedback: "This molecule has nothing to classify here." }; return checkClassify(g, { atom: t.atom, word }); };
