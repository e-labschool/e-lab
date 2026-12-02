// PRIMARY / SECONDARY / TERTIARY classification.  The three families use DIFFERENT logic (and the module never counts the total carbons of the molecule):
//   alcohols, halogenoalkanes   count the carbon atoms bonded to the carbon that carries the -OH / -X (the functional carbon)
//   amines                      count the organic (carbon) groups bonded to the nitrogen
//   amides                      count the substituents on the amide nitrogen besides the acyl group
// Special cases are reported as such: methanol and methyl halides (the functional carbon has NO carbon neighbour); phenols, aryl / vinyl halides, enols and
// ammonium ions are not classified by the ordinary saturated rules.
import { elOf, hydrogensOn, nbrs } from "./graph.js";
const WORD = ["", "primary", "secondary", "tertiary"];
const carbonNeighbours = (g, id, except = []) => nbrs(g, id).filter((n) => elOf(g, n.other) === "C" && !except.includes(n.other)).map((n) => n.other);

/** Classification of one recognised group, or null when the group type is not classified.  { applicable, kind, special, atom, attached, rule, explanation, symbol } */
export function classifyGroup(g, group) {
  if (group.type === "alcohol" || group.type === "halogenoalkane") {
    const c = group.carbon; const attached = carbonNeighbours(g, c); const k = attached.length; const noun = group.type === "alcohol" ? "alcohol" : "halogenoalkane"; const sub = group.type === "alcohol" ? "–OH" : `–${group.halogen === "F" ? "F" : group.halogen}`;
    if (k === 0) return { applicable: true, kind: "special", special: group.type === "alcohol" ? "methanol" : "methyl halide", word: "special case", atom: c, attached, rule: "carbons on the functional carbon", explanation: group.type === "alcohol" ? "Methanol is a special case: the carbon bearing the –OH has no other carbon attached (it carries three hydrogens). It is sometimes grouped with the primary alcohols." : "A methyl halide is a special case: the carbon bearing the halogen has no other carbon attached. It is sometimes grouped with the primary halogenoalkanes.", symbol: "CH₃–" };
    if (k > 3) return null;
    return { applicable: true, kind: WORD[k], special: null, word: WORD[k], atom: c, attached, rule: "carbons on the functional carbon", explanation: `The carbon bonded to the ${sub} is attached to ${k} other carbon atom${k > 1 ? "s" : ""}, so this is a ${WORD[k]} ${noun}. The total number of carbons in the molecule does not matter.`, symbol: ["", "RCH₂–", "R₂CH–", "R₃C–"][k] };
  }
  if (group.type === "halogenoarene" || group.type === "halogenoalkene") return { applicable: false, kind: null, word: null, atom: group.carbon, attached: [], explanation: `A halogen on ${group.type === "halogenoarene" ? "an aromatic ring" : "a C=C carbon"} is not classified as primary, secondary or tertiary in the way saturated halogenoalkanes are: the carbon is sp² hybridised, which changes its behaviour.` };
  if (group.type === "phenol") return { applicable: false, kind: null, word: null, atom: group.carbon, attached: [], explanation: "A phenol is not classified as primary, secondary or tertiary: its –OH is bonded directly to an aromatic ring carbon, not to a saturated carbon." };
  if (group.type === "amine") {
    const N = group.hetero; const attached = carbonNeighbours(g, N); const k = attached.length; if (k < 1 || k > 3) return null;
    return { applicable: true, kind: WORD[k], special: null, word: WORD[k], atom: N, attached, rule: "organic groups on the nitrogen", explanation: `The nitrogen is bonded to ${k} organic group${k > 1 ? "s" : ""} (carbon atoms), so this is a ${WORD[k]} amine. Amines are classified by the nitrogen, not by the carbon next to it.`, symbol: ["", "RNH₂", "R₂NH", "R₃N"][k] };
  }
  if (group.type === "amide") {
    const N = group.hetero; const attached = carbonNeighbours(g, N, [group.carbon]); const k = attached.length; if (k > 2) return null;
    const word = ["primary", "secondary", "tertiary"][k];
    return { applicable: true, kind: word, special: null, word, atom: N, attached, rule: "substituents on the amide nitrogen", explanation: `Besides the C=O carbon, the nitrogen carries ${k} organic group${k === 1 ? "" : "s"}${k ? ` and ${2 - k} hydrogen${2 - k === 1 ? "" : "s"}` : " and two hydrogens"}, so this is a ${word} amide. An amide nitrogen is not an ordinary amine nitrogen: it is bonded to a carbonyl carbon.`, symbol: ["RCONH₂", "RCONHR′", "RCONR′₂"][k] };
  }
  return null;
}
/** Every classifiable group of a molecule: [{ group, ...classification }]. */
export function classifyAll(g, groups) { return groups.map((grp) => { const c = classifyGroup(g, grp); return c ? { group: grp, ...c } : null; }).filter(Boolean); }
export const hydrogenCountOn = (g, id) => hydrogensOn(g, id).length;
