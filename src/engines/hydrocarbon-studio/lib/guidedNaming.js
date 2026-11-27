// GUIDED NAMING (Structure -> Name, guided): a short sequence of questions that walks the student through the IUPAC procedure without
// ever stating the answer.  Each step is checked against the nomenclature result; a wrong answer gets a specific nudge, never the answer.
import { checkName } from "./challengeValidator.js";

const ROOTS = ["", "meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec"];
export const ROOT_OPTIONS = ROOTS.slice(1).map((r, i) => ({ n: i + 1, root: r }));

/** The ordered steps that apply to this structure (steps with nothing to ask are left out, so the sequence never gives anything away). */
export function guidedSteps(naming) {
  if (!naming?.supported) return [];
  const steps = [{ id: "parent", title: "Parent", prompt: "What is the parent structure? Choose its type and count its carbon atoms." }];
  const ringLike = naming.kind !== "chain"; const subs = naming.substituents;
  steps.push({ id: "count", title: "Branches", prompt: "How many substituent groups (branches) are attached to the parent?" });
  if (subs.length && !(ringLike && subs.length === 1)) steps.push({ id: "locants", title: "Locants", prompt: ringLike ? "Number the ring so the substituents get the lowest locants. Type the locants, separated by commas." : "Number the chain from the end that gives the lowest locants. Type the locant of every substituent, separated by commas (if two identical groups sit on the same carbon, type that locant twice)." });
  if (!ringLike) steps.push({ id: "multi", title: "Multiple bond", prompt: "Does the parent chain contain a double or triple carbon-carbon bond? If so, give the number of the first carbon of that bond." });
  steps.push({ id: "name", title: "Full name", prompt: "Now assemble the full IUPAC name: locants, substituents (alphabetical order), parent and ending." });
  return steps;
}

const parseInts = (s) => String(s ?? "").split(/[\s,;]+/).filter(Boolean).map((x) => Number(x));
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** @returns {{correct:boolean, feedback:string, reveal?:object}}  `reveal` = which highlight layers this step may now switch on. */
export function checkGuidedStep(step, value, naming, graph) {
  const subs = naming.substituents;
  if (step === "parent") {
    const v = value ?? {}; const want = naming.kind; const n = naming.parent.length;
    if (!v.type) return { correct: false, feedback: "Choose the type of parent first: a chain, a ring or a benzene ring." };
    if (v.type !== want) {
      if (want === "benzene") return { correct: false, feedback: "Look for a six-membered ring with delocalised (aromatic) bonding. That ring is the parent, and it is named as benzene." };
      if (want === "ring") return { correct: false, feedback: v.type === "benzene" ? "The ring here has only single bonds, so it is a cycloalkane, not benzene." : "This structure contains a ring of carbon atoms. A ring is chosen as the parent (cyclo- prefix)." };
      return { correct: false, feedback: "There is no ring in this structure, so the parent is a chain: find the longest continuous chain of carbon atoms." };
    }
    if (want === "benzene") return { correct: true, feedback: "Correct: the benzene ring is the parent.", reveal: { parent: true } };
    const k = Number(v.n);
    if (!Number.isInteger(k) || k < 1) return { correct: false, feedback: "Enter the number of carbon atoms in the parent." };
    if (k !== n) {
      const total = graph.atoms.filter((a) => a.el === "C").length;
      if (want === "ring") return { correct: false, feedback: "Not quite. Count only the carbon atoms that form the ring itself, going once around it." };
      if (k === total && subs.length) return { correct: false, feedback: "That is every carbon in the molecule. The parent is only the longest continuous chain: some carbons belong to branches. Trace the longest path again (it can bend)." };
      if (k > n) return { correct: false, feedback: "That chain is longer than any continuous chain of carbons in this molecule. Trace along bonds without visiting a carbon twice." };
      return { correct: false, feedback: "A longer continuous chain exists. Try tracing a path through the molecule that goes through more carbon atoms (it can bend), and remember a multiple bond must lie in the chain." };
    }
    return { correct: true, feedback: `Correct: ${n} carbon atoms, root ${naming.parent.rootName}-.`, reveal: { parent: true } };
  }
  if (step === "count") {
    const k = Number(value);
    if (!Number.isInteger(k) || k < 0) return { correct: false, feedback: "Enter a whole number (0 if there are no branches)." };
    if (k === subs.length) return { correct: true, feedback: subs.length ? "Correct: every carbon outside the parent is part of a substituent." : "Correct: nothing is attached to the parent other than hydrogen.", reveal: subs.length ? { parent: true, subs: true } : { parent: true } };
    return { correct: false, feedback: k > subs.length ? "That is too many. Count the groups attached to the parent, not the carbon atoms inside them: one two-carbon branch is a single ethyl group." : "That is too few. Look at every carbon of the parent for something other than hydrogen attached." };
  }
  if (step === "locants") {
    const got = parseInts(value).sort((a, b) => a - b); const want = subs.map((s) => s.locant).sort((a, b) => a - b);
    if (!got.length || got.some((x) => !Number.isInteger(x))) return { correct: false, feedback: "Type whole numbers separated by commas, for example 2,3." };
    if (sameList(got, want)) return { correct: true, feedback: "Correct: those are the lowest locants.", reveal: { parent: true, subs: true, numbering: true } };
    if (got.length !== want.length) return { correct: false, feedback: `There ${subs.length === 1 ? "is one substituent" : `are ${subs.length} substituents`}, so give ${subs.length} locant${subs.length === 1 ? "" : "s"}.` };
    const alt = naming.numbering?.alternative?.subLocants?.slice().sort((a, b) => a - b);
    if (alt && sameList(got, alt)) return { correct: false, feedback: "Those locants are valid for the other direction of numbering, but the rule is to choose the direction that gives the lowest locants at the first point of difference." };
    return { correct: false, feedback: "Check the numbering. Number the parent from the end that gives the lowest locants (first to the multiple bond, if there is one, then to the substituents)." };
  }
  if (step === "multi") {
    const v = value ?? {}; const m = naming.multi;
    if (!v.type) return { correct: false, feedback: "Choose none, double or triple." };
    if (!m) return v.type === "none" ? { correct: true, feedback: "Correct: only single bonds, so the ending is -ane.", reveal: {} } : { correct: false, feedback: "Look at the bonds between the parent carbons again: are any of them really double or triple?" };
    if (v.type === "none") return { correct: false, feedback: "Look at the bonds between the parent carbons again: this molecule has a multiple bond." };
    if (v.type !== m.type) return { correct: false, feedback: m.type === "double" ? "The multiple bond has two shared pairs only: it is a double bond (ending -ene)." : "The multiple bond has three shared pairs: it is a triple bond (ending -yne)." };
    if (m.omitLocant && !v.locant) return { correct: true, feedback: `Correct: the ${m.type} bond gives the ending -${m.suffix} (the locant may be omitted here).`, reveal: { parent: true, multi: true } };
    if (Number(v.locant) === m.locant) return { correct: true, feedback: `Correct: the ${m.type} bond starts at carbon ${m.locant}.`, reveal: { parent: true, multi: true } };
    return { correct: false, feedback: "Number the chain so the multiple bond gets the lowest possible locant, then give the number of the first carbon of that bond." };
  }
  if (step === "name") return checkName(value, graph);
  return { correct: false, feedback: "Unknown step." };
}
