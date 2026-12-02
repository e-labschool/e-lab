// Teaching text (no curriculum labels; no invented numbers).  Wording hedged where the model is a teaching simplification.
export const HELP = {
  interact: [
    "Explore starts with a blank canvas. Drag a tile from the tray onto the canvas, or just tap it: it appears in a free place.",
    "Drag a molecule by an atom to move it. Drag empty space to turn the view, scroll or pinch to zoom, and use Reset view to put the camera back.",
    "Tap a molecule to select it: a turn handle and a dustbin appear beside it. Turning, selecting or deleting never starts a reaction.",
    "To react: drag the reagent so that its reactive atom comes to a carbon of the alkene (a hydrogen of H–Br to a C=C carbon; a Br₂ end to the middle of the C=C; water to the cation). The carbon you drag to decides the route.",
    "Once a step is engaged, keep dragging the reagent along the line of approach to carry the reaction forward; drag it back to take it back. Release at the end to commit the step. Fine control (Options) offers a slider, step buttons and a tap alternative.",
    "Mechanism opens a drawer with the 2D curly-arrow mechanism of the step on the canvas; opening, closing or paging it never changes the 3D model.",
  ],
  info: [
    "Electrophilic addition: an electron-poor species (the electrophile) is attacked by the π electrons of C=C, and two new σ bonds replace the π bond.",
    "Everything on the canvas is a 3D model computed from the molecular graph; atom, charge and electron counts are checked for every step.",
    "Bond lengths and approach distances are typical illustrative values used to draw the model; the energy profile is a sketch of the shape only. No energies or percentages are given.",
    "A free carbocation is a teaching intermediate for HX and hydration. Halogen addition goes through a bridged halonium ion, which is why it is anti addition.",
  ],
};
export const MARKOVNIKOV = {
  rule: "In the addition of H–X to an unsymmetrical alkene, the hydrogen adds to the carbon of the C=C that already carries MORE hydrogen atoms, and X goes to the other carbon. The more stabilised carbocation is the one formed in the major pathway.",
  why: [
    "Alkyl groups release electron density towards a positive carbon (inductive effect) and also stabilise it by hyperconjugation. So tertiary > secondary > primary in stability.",
    "The route through the more stable carbocation is the favoured one; the route through the less stable one is much less favoured, not impossible in principle. A localised primary carbocation is often not a true intermediate at all: the model shows it only for comparison.",
    "The rule describes the major product; it does not say that only one product forms.",
  ],
  routeNote: "Both routes can be tried. The carbon you drag the hydrogen to decides the route: the model never forces one.",
};
export const BROMINE_WATER = "Bromine water note (text only): if the halogen addition is carried out in water, water can attack the bridged bromonium ion in place of Br⁻, so a bromo-alcohol (a bromohydrin) can form alongside the dibromide. This simulation shows only the non-aqueous addition of Br₂.";
export const DEFERRED = ["Carbocation rearrangements (hydride / alkyl shifts)", "The peroxide effect (radical addition of HBr)", "Bromohydrin formation (bromine water) as a simulated step"];
