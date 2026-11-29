// One concise explanation per stage id (shown in the hint area when the nucleophile is on the pathway or a stage has been reached).  Qualified where the spec asks.
export const STAGE_TEXT = {
  reactants: "Reactants: a tetrahedral carbon with a polar C–X bond (δ+ on carbon, δ− on the halogen), and a separate nucleophile. Nothing has reacted yet.",
  approach: "The nucleophile approaches opposite the leaving group. The C–X bond has begun to lengthen. Still one concerted step: nothing has left yet.",
  ts: "Transition state: the nucleophile and the leaving group are in a line through carbon (both bonds partial, dashed). The other three groups lie in one plane about 120° apart. It is a point on the pathway, not a stable species or an intermediate.",
  formation: "The new bond is forming as the old bond breaks, and the three retained groups are folding over to the other side: the umbrella turns inside out.",
  products: "Products: the carbon is tetrahedral again, but inverted. The leaving group is now a separate ion. Dragging back retreats along the visualisation; it does not physically reverse a reaction.",
  weakening: "Step 1 (ionisation): the C–X bond lengthens and the three other groups begin to flatten.",
  ts1: "First transition state ‡: the C–X bond is largely stretched, charge is separating (δ+ on carbon, δ− on the leaving group) and the carbon is almost planar. Not an intermediate.",
  separating: "The leaving group departs with BOTH electrons of the C–X bond (heterolytic fission). The carbon is flattening towards a planar carbocation.",
  intermediate: "Carbocation intermediate: carbon has three σ bonds, about 120° apart in one plane, a formal + charge and an empty p orbital above and below the plane. It stays until you move the nucleophile to attack. There is no inversion rule: either face is open, and for a chiral substrate attack on the two faces gives a mixture.",
  "pt-approach": "A second molecule of the base approaches the acidic hydrogen on the positively charged oxygen or nitrogen.",
  captured: "The nucleophile has bonded to carbon and is still positively charged (neutral nucleophiles keep an extra proton). A base must now remove that proton.",
  "pt-ts": "Proton-transfer transition state ‡: the hydrogen is shared between the two heteroatoms.",
  "pt-transfer": "The proton moves with the electron pair of the base's lone pair; the O–H (or N–H) bond pair stays on the original atom.",
  final: "Final products: the neutral substitution product, the conjugate acid of the base (H₃O⁺ or NH₄⁺) and the halide ion.",
  attacking: "The nucleophile is attacking the carbocation: its lone pair is forming the new bond and the three groups are re-forming a pyramid on the side away from the nucleophile. No inversion rule applies in SN1: either face can be attacked.",
  ts2: "Second transition state ‡: the bond between nucleophile and carbon is partly formed and the carbon is starting to pyramidalise. Not an intermediate.",
};
export const stageHint = (id) => STAGE_TEXT[id] ?? "";
