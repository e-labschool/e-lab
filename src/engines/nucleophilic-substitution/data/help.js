// Help and More-info text.  Concise; every qualification the spec asks for (5.3, 8.3, 21.4, 33) lives here, one tap away, not in the workspace.
export const HELP = {
  interact: [
    "Learn | Explore (top bar). Explore is the default: the canvas starts blank and everything comes from the tray on the left (drag a tile onto the canvas, or tap it). Learn shows ONE example at a time: pick it in the list on the left (Back and Next step through the list in order).",
    "Drag the nucleophile (the blue-ringed atom group) towards the carbon that carries the leaving group. It moves freely in the screen plane; hold Shift, switch on Depth, or use the mouse wheel over it to move it towards or away from you. The Depth slider and the keys Shift + arrows / Shift + Page Up / Page Down do the same.",
    "Drag any atom of the halogenoalkane to rotate that molecule (Shift or the Move switch translates it). Drag the empty background to rotate, zoom and pan the camera. Camera and molecule rotations never change the reaction.",
    "When the nucleophilic atom is close to the carbon AND on the side opposite the leaving group, it enters the reaction pathway. Keep dragging along the axis to advance, drag back to retreat. Stop anywhere, rotate the view, then carry on.",
    "No pointer needed: the reaction-progress slider, Back one stage / Next stage and the stage buttons drive exactly the same state. Keyboard: [ and ] move the reaction by small steps.",
  ],
  info: [
    "This is a controlled, conceptual visualisation of a reaction coordinate. Dragging does not supply an activation energy, and a real molecule is not pulled into reacting by a hand.",
    "Being close does not guarantee a reaction. Pausing at the transition state does not mean it is physically stable: a transition state is not an intermediate and cannot be isolated. Moving the slider backwards does not physically reverse a reaction.",
    "Geometries are idealised educational models (standard bond lengths and angles; transition-state distances and angles are illustrative, not computed). Partial bonds are drawn dashed and transparent; no fractional bond orders or partial-charge values are shown.",
    "δ+ and δ− show where charge is shifting, formal charges (+ and −) are bookkeeping for a Lewis structure; neither is a measured charge.",
  ],
  sn2: ["SN2 is ONE concerted step: bond formation and bond breaking happen together, there is no carbocation, and the carbon passes through an approximately planar arrangement of its three other groups (about 120° apart) with the nucleophile and leaving group about 180° apart.", "Reactants, transition state and products are three viewpoints on one elementary step, not three separate chemical steps. The Mechanism button shows how to write it."],
  sn1: ["SN1 is stepwise. Step 1 (ionisation): the leaving group departs with the bonding pair and a planar carbocation forms. You control this with the leaving group; it is a visualisation of the reaction coordinate, not a literal pulling apart of a bond.", "The carbocation stays until you move the nucleophile to attack. SN1 has no inversion rule: either face can be attacked, and a chiral substrate gives a mixture. With a neutral nucleophile such as water the first product is protonated and a second molecule removes a proton."],
};
