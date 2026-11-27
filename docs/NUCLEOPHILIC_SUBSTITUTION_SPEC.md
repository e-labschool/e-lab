# MASTER DEVELOPMENT PROMPT — e-Lab.school

# Nucleophilic Substitution — Reactions & Mechanisms

**Explore, manipulate and discover nucleophilic substitution through interactive 3D molecular reactions.**

Develop a new standalone chemistry simulation for e-Lab.school titled **Nucleophilic Substitution — Reactions & Mechanisms**.

The simulation must cover both SN1 and SN2 mechanisms within a single interactive learning environment.

The primary objective is to enable students and teachers to physically manipulate reactant molecules, control nucleophilic attack, observe bond breaking and bond formation, investigate transition states and intermediates, and understand the resulting molecular geometry and stereochemistry.

The simulation must support the organic chemistry requirements of both IB Chemistry and Cambridge International AS & A Level Chemistry, along with relevant advanced concepts. However, do not display curriculum-specific labels such as IB, SL, HL, AS Level or A Level anywhere within the simulation.

This must not be a conventional animation where students simply press Play and watch molecules move.

The defining feature must be **genuine manual control of molecular reaction progression in a scientifically accurate 3D environment**.

---

# 1. DEVELOPMENT APPROACH

Before beginning implementation, thoroughly inspect the existing e-Lab.school codebase, simulation architecture, molecular visualization infrastructure, design system and reusable components.

Where appropriate, reuse molecular rendering, geometry, atom selection, bond manipulation, stereochemistry and camera-control components from Hydrocarbon Studio, Isomerism Explorer and other existing simulations.

Develop a reusable organic reaction mechanism engine that can later support:

- Electrophilic addition.
- Free radical substitution.
- Elimination reactions.
- Nucleophilic addition.
- Electrophilic substitution.
- Nucleophilic addition–elimination.

However, the current simulation must remain focused exclusively on nucleophilic substitution.

Do not implement unrelated reaction mechanisms within this simulation.

Act independently as an experienced chemistry educator, molecular visualization specialist, instructional designer, UI/UX designer and senior software engineer.

Do not interpret this prompt as a rigid visual blueprint.

Go beyond the prompt wherever you identify a scientifically more accurate, technically more reliable or pedagogically more effective approach.

Preserve the mandatory learning objectives and interaction requirements while exercising independent judgment regarding architecture and implementation.

---

# 2. CORE DESIGN PHILOSOPHY

The molecular interaction must dominate the screen.

The teacher should be able to open the simulation, select a reaction and immediately begin manipulating the molecules.

Do not require students or teachers to navigate through lengthy theoretical explanations before accessing the molecular workspace.

Follow these principles:

- One screen, one primary learning objective.
- Maximum space for molecular interaction.
- Genuine interactive 3D visualization.
- Manual molecular manipulation as the default.
- Minimal permanent controls.
- Contextual information.
- Progressive disclosure.
- Scientifically accurate molecular transformations.
- Smooth and responsive interaction.
- Effective classroom presentation.
- Independent student exploration.

Use a clean, light, modern interface consistent with e-Lab.school.

Use subtle pastel accents, restrained borders, readable typography and appropriate spacing.

Avoid excessive gradients, decorative cards, oversized headers, dark gaming-style dashboards and unnecessary visual effects.

The interface should feel like a professional virtual molecular laboratory.

---

# 3. SIMULATION NAVIGATION

Provide three compact primary tabs:

**SN1 Mechanism | SN2 Mechanism | Compare**

SN1 and SN2 must remain within the same standalone simulation.

Do not create separate simulation pages for the two mechanisms.

Each mechanism should have its own contextual examples, controls and reaction pathway.

Preserve the current investigation state when switching tabs wherever appropriate.

## 3.1 Recommended screen structure

The interface should contain:

1. Compact simulation title and navigation.
2. SN1, SN2 and Compare tabs.
3. Compact reaction-example selector.
4. Large interactive 3D molecular workspace.
5. Minimal molecular manipulation toolbar.
6. Current reaction-stage indicator.
7. Compact reaction equation and molecular information.
8. Optional information and investigation controls.
9. Fullscreen or Presentation Mode.

The molecular workspace should occupy approximately 80–90% of the available simulation content area when optional panels are closed.

Do not reserve permanent empty space for optional panels.

## 3.2 Optional information

The following must not permanently occupy the main screen:

- Energy profiles.
- Detailed reaction mechanisms.
- Rate equations.
- Reaction kinetics.
- Solvent explanations.
- Reaction conditions.
- Key takeaways.
- Orbital explanations.
- Theoretical notes.
- Additional structural representations.
- Reaction prediction explanations.

Provide compact buttons or expandable menus to reveal these when required.

Suggested controls:

- Help.
- More Info.
- Energy Profile.
- Reaction Conditions.
- Show Orbitals.
- Kinetics.
- Key Takeaways.

These may be grouped intelligently into a single Options menu.

Do not create a permanent right-hand information panel or a permanent Key Tools panel.

## 3.3 Main interaction modes

Provide three compact modes:

**Interact | Mechanism Steps | Draw Arrows**

Interact must be the default.

Mechanism Steps provides guided navigation through reaction stages.

Draw Arrows allows students to construct electron-pair movement.

Automatic playback may be included as an optional secondary feature, but it must not dominate the interface.

---

# 4. MANDATORY GENUINE 3D MOLECULAR ENVIRONMENT

Every primary molecular model must be genuinely three-dimensional.

Use the existing molecular rendering infrastructure where suitable. Otherwise, use an appropriate real-time 3D rendering engine, such as Three.js or another compatible WebGL-based solution.

Do not use static molecular images, prerecorded videos, flat SVG molecular models or CSS-based pseudo-3D animations as substitutes for genuine molecular manipulation.

Conventional 2D mechanism diagrams may be provided as optional supplementary representations.

## 4.1 Molecular appearance

Use high-quality ball-and-stick molecular models with conventional element colors:

- Carbon: dark grey or black.
- Hydrogen: white.
- Oxygen: red.
- Nitrogen: blue.
- Chlorine: green.
- Bromine: reddish brown.
- Iodine: violet.
- Fluorine: pale green.

Use appropriate atomic radii, bond thickness, lighting and depth perception.

Provide an optional space-filling representation for investigating steric hindrance.

Avoid unnecessary glowing effects that obscure the molecular structure.

## 4.2 Molecular interaction

Support:

- Free 360-degree scene rotation.
- Independent molecular rotation.
- Independent molecular translation.
- Dragging reactant molecules.
- Zoom.
- Pan.
- Atom selection.
- Bond selection.
- Camera reset.
- Fullscreen viewing.
- Optional axis-constrained movement.

Students must be able to move the nucleophile horizontally, vertically and in depth.

Provide intuitive mouse and touch interactions.

Clearly distinguish:

- Rotating the camera.
- Rotating an individual molecule.
- Moving an individual molecule.
- Changing molecular geometry during a reaction.

## 4.3 Molecular geometry

Maintain scientifically appropriate:

- Atom counts.
- Bond connectivity.
- Bond orders.
- Bond lengths.
- Bond angles.
- Valencies.
- Formal charges.
- Hybridization geometry.
- Stereochemical configuration.

Tetrahedral carbon must have four bonded substituents in the stable reactant and product structures.

Trigonal planar carbocations must have three bonded substituents.

Do not display five fully formed bonds around carbon in an SN2 reactant, product or transition state.

The reference interface images are design references only. Do not copy their molecular geometry without independent scientific validation.

---

# 5. CORE INTERACTION — MANUAL DRAG-AND-REACT SYSTEM

This is the most important requirement of the entire simulation.

Students and teachers must be able to physically drag the nucleophile towards the substrate and control the reaction progression.

Do not implement a system where dragging the nucleophile to a target simply triggers a predetermined animation that the user cannot control.

The molecular transformation should respond continuously to the user's manipulation.

## 5.1 Two interaction phases

Implement two scientifically distinct interaction phases.

### Phase A — Free molecular exploration

Before entering the reaction pathway, allow the nucleophile to move freely around the substrate.

Students should be able to:

- Approach from different directions.
- Inspect the electrophilic carbon.
- Attempt favorable and unfavorable attack geometries.
- Rotate the nucleophile.
- Investigate steric accessibility.
- Move the nucleophile away again.

### Phase B — Controlled reaction-coordinate manipulation

When the nucleophile reaches a scientifically appropriate approach region, allow the interaction to enter a validated reaction pathway.

Further dragging should control the progression along that pathway.

The molecular geometry must update continuously.

The user should be able to:

- Move the reaction forward slowly.
- Stop at any point.
- Inspect the current geometry.
- Rotate the scene without changing reaction progression.
- Continue from the same position.
- Move backwards along the educational reaction coordinate.
- Return to the reactant state.

Do not treat arbitrary three-dimensional dragging as a physically accurate molecular dynamics calculation.

The free approach region and the constrained reaction pathway must be distinguished internally.

## 5.2 Manual reaction control

Once the reaction pathway is engaged, synchronize:

- Nucleophile position.
- Leaving-group position.
- Forming bond length.
- Breaking bond length.
- Partial bond representation.
- Local molecular geometry.
- Electron-pair movement.
- Charge redistribution visualization.
- Reaction-stage label.
- Energy-profile position, when enabled.

The teacher must be able to stop dragging at the transition state and explain the geometry.

The reaction must remain at the selected educational state until the teacher continues.

Do not automatically finish the reaction when the transition state is reached.

## 5.3 Scientific interpretation

Clearly explain through Help or More Info that the interaction is a controlled conceptual reaction-coordinate visualization.

Dragging does not supply a quantitatively accurate activation energy.

Proximity alone does not guarantee a chemical reaction.

Pausing a transition state does not imply that the transition state is physically stable.

Reversing the visualization does not imply that a chemical reaction can physically be reversed by pulling a molecule away.

These qualifications should remain accessible without cluttering the main workspace.

---

# 6. INTRODUCTORY NUCLEOPHILIC SUBSTITUTION CONCEPTS

Provide a short optional introduction explaining:

- What a nucleophile is.
- What an electrophilic carbon is.
- What a leaving group is.
- Why carbon–halogen bonds are polar.
- How nucleophilic substitution changes connectivity.
- The distinction between SN1 and SN2.

Use interactive molecular highlighting rather than lengthy theoretical text.

Allow students to click the nucleophile, electrophilic carbon and leaving group.

For example:

- OH⁻ — electron-pair donor.
- Carbon bonded to bromine — electrophilic centre.
- Br — leaving group.

Provide optional partial-charge and lone-pair overlays.

The nucleophile should be identified by its electron-donating atom or site.

Do not imply that every nucleophile must carry a negative charge.

Include neutral nucleophiles such as ammonia and water in appropriate reaction examples.

---

# 7. SN2 MECHANISM — PRIMARY INTERACTIVE INVESTIGATION

Develop SN2 as a continuous, concerted, manually controlled molecular transformation.

Use simple examples initially before progressing to stereochemical examples.

## 7.1 Default introductory reaction

Use bromomethane and hydroxide as a simple introductory example:

CH₃Br + OH⁻ → CH₃OH + Br⁻

This example should establish backside attack, simultaneous bond formation and bond breaking, and the absence of a carbocation intermediate.

Then introduce a stereochemical example such as an enantiomer of 2-bromobutane undergoing substitution.

For secondary substrates, acknowledge that elimination or other pathways may compete depending on the selected conditions.

## 7.2 Reactant geometry

Display the halogenoalkane with correct tetrahedral geometry around the reacting carbon.

For bromomethane, the carbon must be bonded to:

- Three hydrogen atoms.
- One bromine atom.

For 2-bromobutane, the reacting carbon must be bonded to:

- One hydrogen atom.
- One methyl group.
- One ethyl group.
- One bromine atom.

Do not accidentally attach three carbon-containing groups and one hydrogen in addition to bromine.

Validate the molecular formula and connectivity before rendering.

Display hydroxide as an oxygen atom bonded to one hydrogen atom with an overall charge of −1.

The oxygen atom has three lone pairs in its conventional Lewis representation.

## 7.3 Electrophilic carbon identification

Allow students to click the carbon–halogen bond.

Provide an optional partial-charge overlay showing:

Cδ+–Brδ−

Explain that the bond is polarized because bromine is more electronegative than carbon.

Distinguish partial charges from formal charges.

Do not display the reactant carbon as a formal carbocation.

## 7.4 Backside attack

Allow students to drag the nucleophile towards the reacting carbon from any direction.

Calculate the actual three-dimensional approach geometry.

The preferred approach is approximately opposite the leaving group along the carbon–halogen bond axis.

The Nu–C–X approach angle should be approximately 180° for the idealized backside pathway.

Use the position of the nucleophilic atom rather than the molecular centre of mass to evaluate approach.

For hydroxide, oxygen must be the attacking atom.

For ammonia, nitrogen must be the attacking atom.

For cyanide in the standard nitrile-forming example, carbon must be the attacking atom.

Provide an optional subtle approach guide.

Do not permanently display a large directional arrow that gives away the answer.

Allow students to discover the preferred approach direction themselves.

## 7.5 Unfavorable attack directions

If the student attempts frontside attack or another strongly misaligned approach:

- Allow the student to explore the position.
- Demonstrate why the conventional SN2 pathway is unfavorable.
- Provide a concise contextual hint if required.
- Do not allow chemically invalid bond formation.

Do not portray frontside attack as universally impossible under every conceivable chemical circumstance.

Explain that it is strongly disfavored for the conventional SN2 pathways being investigated.

Do not implement an arbitrary invisible wall without scientific explanation.

## 7.6 Steric hindrance

Allow students to approach substrates with different degrees of substitution.

Provide optional space-filling models or van der Waals surfaces.

Students should be able to observe how surrounding groups reduce access to the reacting carbon.

Use chemically meaningful spatial relationships rather than simply displaying a message that a substrate is hindered.

Provide suitable examples:

- Bromomethane.
- Bromoethane.
- 1-Bromopropane.
- 2-Bromopropane.
- 2-Bromobutane.
- 2-Bromo-2-methylpropane.
- Neopentyl bromide as an optional advanced example.

Explain that steric hindrance depends on the actual surrounding molecular structure, not only whether a substrate is primary, secondary or tertiary.

Neopentyl bromide should demonstrate that a primary substrate can still be strongly hindered.

Do not show ordinary SN2 substitution proceeding freely at a tertiary carbon.

---

# 8. SN2 — CONTINUOUS MOLECULAR TRANSFORMATION

This section is a mandatory implementation requirement.

The SN2 reaction must demonstrate a genuine continuous transformation of the reacting carbon geometry.

## 8.1 Stage 1 — Reactants

Initially display:

- Tetrahedral halogenoalkane.
- Separate nucleophile.
- Fully formed carbon–halogen bond.
- No nucleophile–carbon covalent bond.

The nucleophile must be freely draggable.

## 8.2 Stage 2 — Nucleophilic approach

As the nucleophile approaches from the backside:

- Reduce the nucleophile–carbon distance.
- Begin the scientifically appropriate distortion of the reacting carbon geometry.
- Begin weakening and elongating the carbon–halogen bond along the selected reaction pathway.
- Gradually develop the forming nucleophile–carbon interaction.

Do not instantly create a fully formed new bond.

Do not remove the leaving group before the nucleophilic attack.

The transformation must remain concerted.

## 8.3 Stage 3 — Transition state

At the transition state, show:

- The reacting carbon at the centre.
- The incoming nucleophile approximately along one axial direction.
- The leaving group approximately along the opposite axial direction.
- The three remaining substituents approximately in an equatorial plane.
- Two partial axial bonds.

The geometry should be approximately trigonal bipyramidal in the idealized model.

The three equatorial substituents should approach approximately 120° relative angles.

The incoming and outgoing groups should be approximately opposite each other.

Use dashed or partially transparent bonds to represent the forming and breaking interactions.

Display the transition-state symbol ‡.

Provide an optional conventional transition-state bracket and overall charge.

For the hydroxide–alkyl bromide reaction, the overall charge of the transition-state system is −1.

Do not assign unsupported numerical fractional bond orders or partial charges.

Do not portray the transition state as a stable pentavalent carbon compound.

Do not describe the transition state as an intermediate.

The transition-state geometry may be idealized for educational purposes, but this must be distinguished from an experimentally or computationally determined geometry.

## 8.4 Manual inspection of the transition state

When the teacher stops dragging at the transition state:

- Freeze the reaction coordinate.
- Keep the 3D scene fully rotatable.
- Allow zooming.
- Allow inspection from the side.
- Allow inspection along the nucleophile–carbon–leaving-group axis.
- Allow optional orbital overlays.
- Allow optional angle measurements.

The teacher must be able to explain the approximate planar arrangement of the three remaining substituents.

Provide an optional Snap to Transition State control for precise classroom demonstrations.

This must not replace manual dragging.

## 8.5 Stage 4 — Walden inversion

As the teacher continues dragging the nucleophile through the controlled reaction pathway:

- Continue forming the nucleophile–carbon bond.
- Continue breaking the carbon–halogen bond.
- Move the leaving group away.
- Move the three retained substituents through their approximately planar arrangement.
- Restore tetrahedral geometry on the opposite side.

The inversion must be clearly visible.

The retained substituents must move continuously rather than disappearing and reappearing.

Do not simply rotate the entire molecule to imitate inversion.

Do not use a negative scale transformation or mirror the entire molecular model to fake the stereochemical change.

The actual local geometry around the reacting carbon must invert.

## 8.6 Stage 5 — Products

Display the correctly formed substitution product and separated leaving group.

For the bromomethane example:

CH₃OH + Br⁻

The product carbon must return to tetrahedral geometry.

The methanol oxygen must have the appropriate connectivity and formal charge.

The bromide ion must carry a formal charge of −1.

The atom identities must remain consistent throughout the reaction.

Do not introduce or remove atoms incorrectly.

---

# 9. SN2 — VISUALIZING INVERSION OF CONFIGURATION

The stereochemical investigation should be a flagship teaching feature.

## 9.1 Chiral substrate

Use a scientifically validated chiral halogenoalkane, such as a selected enantiomer of 2-bromobutane.

Allow students to:

- Inspect the original tetrahedral stereogenic centre.
- Highlight the four attached groups.
- Identify the leaving group.
- Drag the nucleophile towards the backside.
- Stop at the transition state.
- Observe the approximately planar arrangement.
- Continue through inversion.
- Inspect the product.

## 9.2 Reactant and product comparison

After completing the reaction, provide an optional Compare Before and After button.

Display the original substrate and substitution product side by side.

Allow both molecules to be independently rotatable.

Highlight the three substituents retained during the substitution.

Provide optional synchronized viewing.

Students should be able to observe how the spatial arrangement has inverted.

## 9.3 R/S configuration

Provide an optional Show Configuration control.

Determine the R/S descriptor from the actual molecular stereochemical state using appropriate CIP priority rules.

Recalculate the priorities after substitution.

Do not automatically change R to S merely because inversion occurred.

Explain that Walden inversion refers to inversion of the spatial arrangement at the reacting centre. The R/S descriptor depends on the priorities of the groups in the reactant and product.

## 9.4 Optional inversion guide

Provide an optional transparent plane passing through the three retained substituents.

This should help students observe the progression:

Tetrahedral → Approximately planar → Inverted tetrahedral.

The plane must follow the actual molecular geometry.

Do not permanently display the plane.

---

# 10. SN1 MECHANISM — PRIMARY INTERACTIVE INVESTIGATION

Develop SN1 as a stepwise reaction pathway with a genuine carbocation intermediate.

Use suitable substrates and reaction conditions.

The introductory example should use a tertiary halogenoalkane under appropriate ionizing conditions.

For a realistic solvolysis example, use water as the nucleophile and include the subsequent proton-transfer step.

For example, tert-butyl bromide undergoing hydrolysis in water.

The net ionic equation may be represented as:

(CH₃)₃CBr + 2H₂O → (CH₃)₃COH + H₃O⁺ + Br⁻

A simplified two-step carbocation mechanism using an anionic nucleophile may also be provided as a clearly identified conceptual investigation.

Do not imply that strongly basic conditions always favor SN1 substitution over competing elimination.

---

# 11. SN1 — MANUAL LEAVING-GROUP DEPARTURE

## 11.1 Reactant state

Display a suitable tertiary halogenoalkane.

For 2-bromo-2-methylpropane, the central carbon must be bonded to:

- Three methyl groups.
- One bromine atom.

The central carbon must initially have tetrahedral geometry.

Provide an optional polar solvent environment.

Do not permanently display dozens of solvent molecules that obscure the reacting species.

## 11.2 Initiating ionization

Allow the teacher to select the leaving group and manually control its departure.

Possible implementation:

- Select the carbon–halogen bond.
- Enter the ionization investigation.
- Drag the leaving group away along a constrained reaction coordinate.
- Observe the carbon–halogen bond elongating.
- Observe the corresponding molecular geometry changes.

This must be clearly identified as manual control of the ionization reaction coordinate, not a literal mechanical method of breaking chemical bonds.

The teacher should be able to stop at any stage.

## 11.3 First transition state

As the leaving group departs:

- Gradually elongate the carbon–halogen bond.
- Represent the weakening bond using a partial bond.
- Show developing charge separation where appropriate.
- Gradually move the three retained substituents towards a planar arrangement.

Display the transition-state symbol ‡.

Do not assign a full carbocation and full halide charge prematurely if the visualization represents incomplete bond cleavage.

Use qualitative developing-charge indicators unless validated quantitative data are available.

## 11.4 Heterolytic bond fission

Provide an optional curly-arrow overlay.

The curly arrow must originate from the carbon–halogen bonding electron pair and terminate at the halogen atom.

The halogen receives both electrons from the breaking bond.

Do not show one electron moving to carbon and one to halogen.

That would represent homolytic fission rather than the intended heterolytic process.

---

# 12. SN1 — CARBOCATION INTERMEDIATE

Once the leaving group has separated, display a genuine carbocation intermediate.

## 12.1 Geometry

The reacting carbon must change from tetrahedral to approximately trigonal planar geometry.

The carbocation carbon should have:

- Three sigma bonds.
- Approximately 120° bond angles.
- A formal positive charge.
- An empty p orbital perpendicular to the plane of the three bonded groups.

Do not display the carbocation with four fully formed bonds.

Do not represent the empty p orbital as containing a lone pair.

## 12.2 Interactive inspection

At the intermediate stage, allow students to:

- Rotate the carbocation freely.
- Inspect it from above and below.
- Inspect it from the side.
- Reveal the molecular plane.
- Reveal the empty p orbital.
- Measure appropriate bond angles.
- Move the separated leaving group within the conceptual workspace.

The carbocation intermediate should remain visible until the teacher initiates nucleophilic attack.

Do not automatically proceed to product formation.

## 12.3 Carbocation stability

Provide an optional investigation comparing:

- Primary carbocations.
- Secondary carbocations.
- Tertiary carbocations.
- Allylic carbocations.
- Benzylic carbocations.

Explain the influence of electron donation, hyperconjugation and resonance where relevant.

Do not imply that ordinary methyl and primary carbocations form readily under standard SN1 conditions.

Avoid presenting unsupported absolute stability rankings for every possible carbocation.

Use carefully selected examples and appropriate qualifications.

---

# 13. SN1 — MANUAL NUCLEOPHILIC ATTACK

This must be genuinely interactive.

## 13.1 Free approach

After the carbocation forms, allow the nucleophile to move freely around it.

The student should be able to approach either face of the approximately planar carbocation.

Provide optional orbital or molecular-plane guides.

Do not force the nucleophile to approach only from a predetermined side.

## 13.2 Attack from either face

When the nucleophile enters a suitable approach region:

- Engage the appropriate reaction pathway.
- Allow further dragging to control new bond formation.
- Gradually change the carbon geometry.
- Preserve the selected attack face.
- Show the corresponding product geometry.

The teacher should be able to attack from one face, reset to the carbocation intermediate, and then attack from the opposite face.

Provide a compact Return to Intermediate control.

## 13.3 Second transition state

During nucleophilic attack:

- Display a partial bond between the nucleophile and carbocation carbon.
- Gradually distort the planar carbocation towards tetrahedral geometry.
- Represent developing charge changes appropriately.
- Display the transition-state symbol ‡.

Do not represent the second transition state as a separate stable intermediate.

## 13.4 Product formation

As the nucleophile–carbon bond becomes fully formed, restore tetrahedral geometry around the reacting carbon.

If the nucleophile is an anion such as OH⁻, ensure the resulting formal charges are correct.

If the nucleophile is neutral water, initially form the appropriate protonated alcohol.

Do not directly convert water into a neutral alcohol without accounting for proton transfer.

If the nucleophile is ammonia, initially form the appropriate alkylammonium species.

Include subsequent deprotonation where required.

---

# 14. SN1 — PROTON TRANSFER WITH NEUTRAL NUCLEOPHILES

For water and ammonia reactions, include the chemically necessary additional steps.

## 14.1 Water

Show:

1. Carbocation formation.
2. Water attacking the carbocation through oxygen.
3. Formation of a protonated alcohol.
4. Deprotonation by an appropriate base, such as another water molecule.
5. Formation of the neutral alcohol.

Provide the additional water molecule when required.

Allow optional manual proton-transfer interaction.

Show the correct electron-pair movement:

- Base lone pair towards the proton.
- Breaking O–H bonding pair towards the oxygen losing the proton.

Conserve all atoms and overall charge.

## 14.2 Ammonia

Where a suitable substitution pathway is included, show:

1. Nucleophilic attack through nitrogen.
2. Formation of an alkylammonium species.
3. Deprotonation by an appropriate base.
4. Formation of the neutral amine.

Do not omit the required proton-transfer chemistry.

For ammonia reacting with halogenoalkanes, optionally explain further alkylation and the use of excess ammonia.

Do not expand this into an unrelated full reaction network unless requested.

---

# 15. SN1 — STEREOCHEMISTRY AND RACEMIZATION

Provide a dedicated contextual stereochemical investigation within the SN1 tab.

## 15.1 Suitable chiral substrate

Use a scientifically appropriate chiral substrate capable of undergoing the intended SN1 pathway.

A selected enantiomer of 3-bromo-3-methylhexane may be used as a tertiary stereogenic example, subject to validation of the chosen conditions and competing pathways.

The reacting carbon should initially have four distinguishable substituents.

Do not use tert-butyl bromide to demonstrate the formation of two enantiomeric products because its three methyl groups are identical.

## 15.2 Formation of planar carbocation

Allow the teacher to control leaving-group departure.

Show the loss of the original tetrahedral stereogenic arrangement at the reacting carbon.

The carbocation should have approximately planar geometry.

## 15.3 Attack from opposite faces

Allow the teacher to:

- Attack from one face.
- Inspect the product.
- Save the product to a temporary comparison workspace.
- Return to the carbocation intermediate.
- Attack from the opposite face.
- Compare the two products.

Both attack pathways must be genuinely interactive.

The resulting configurations must arise from the actual attack direction and molecular geometry.

## 15.4 Compare stereochemical products

Provide optional side-by-side 3D product comparison.

Allow:

- Independent rotation.
- Synchronized rotation.
- Molecular translation.
- Mirror-image comparison.
- Optional superimposition.

Reuse relevant validated functionality from Isomerism Explorer where possible.

## 15.5 Racemization explanation

Explain that an idealized freely accessible planar carbocation with equivalent attack environments may produce equal amounts of two enantiomers.

However, actual SN1 reactions often exhibit incomplete racemization because of ion-pair effects, solvent interactions and unequal accessibility of the two faces.

Do not universally claim that every SN1 reaction produces an exact 50:50 racemic mixture.

Do not claim that every SN1 reaction produces chiral products.

## 15.6 Optional product-distribution investigation

Provide an optional conceptual investigation showing:

- Equal face accessibility.
- Partial shielding by a departing leaving group.
- Unequal attack probabilities.

Clearly label any hypothetical product percentages as illustrative.

Do not invent experimental enantiomeric ratios for real reactions.

---

# 16. OPTIONAL CARBOCATION REARRANGEMENTS

Provide an expandable Further Exploration investigation within SN1.

Include suitable examples of:

- 1,2-Hydride shifts.
- 1,2-Alkyl shifts.

Select examples where rearrangement produces a more favorable carbocation or otherwise represents a chemically supported pathway.

Allow students to observe:

- Initial carbocation formation.
- Migration of the adjacent group with its bonding electron pair.
- Formation of the rearranged carbocation.
- Subsequent nucleophilic attack.
- Formation of a rearranged substitution product.

The migrating group must move with its bonding electron pair.

Do not depict a hydride shift as the movement of an isolated proton.

Preserve atom identity, charge and valency.

Use correct curly arrows.

Do not imply that all SN1 reactions undergo rearrangement.

Do not introduce carbocation rearrangements into ordinary SN2 mechanisms.

---

# 17. ELECTRON-PAIR AND CURLY-ARROW VISUALIZATION

Provide optional scientifically accurate electron-pair overlays.

## 17.1 Lone pairs

Display the correct conventional Lewis lone-pair counts for the selected species.

Examples:

- OH⁻: three lone pairs on oxygen.
- H₂O: two lone pairs on oxygen.
- NH₃: one lone pair on nitrogen.
- Br⁻: four lone pairs on bromine.

Ensure that lone-pair overlays update appropriately when bonds form or break.

Do not permanently display lone pairs if the user has disabled them.

Do not confuse localized Lewis electron-pair representations with exact quantum-mechanical electron positions.

## 17.2 Curly-arrow conventions

Use full-headed curly arrows to represent movement of electron pairs.

The arrows must originate from:

- A lone pair.
- A bonding electron pair.

The arrow destination must correspond to the chemically appropriate electron acceptor.

Do not draw arrows originating from positive charges.

Do not draw arrows in the direction of atom movement when that direction differs from electron-pair movement.

Do not confuse electron-pair arrows with molecular motion guides.

Use visually distinct styles for:

- Curly electron-pair arrows.
- Nucleophile approach guides.
- Molecular translation indicators.

## 17.3 SN2 electron movement

Display two simultaneous electron-pair movements:

1. Nucleophile lone pair towards the electrophilic carbon.
2. Carbon–halogen bonding pair towards the halogen.

These must correspond to one concerted elementary step.

Do not animate them as two independent completed chemical steps with a carbocation intermediate between them.

## 17.4 SN1 electron movement

For the ionization step:

- Carbon–halogen bonding pair towards the leaving group.

For nucleophilic attack:

- Nucleophile lone pair towards the carbocation carbon.

For additional proton-transfer steps:

- Show the correct paired electron movements.

---

# 18. INTERACTIVE DRAW-ARROWS MODE

Provide a contextual Draw Arrows mode for examination preparation.

Students should be able to construct the mechanism themselves.

## 18.1 Interaction

Allow students to:

- Select a lone pair or bond.
- Drag a curved arrow from the selected electron source.
- Choose the appropriate destination.
- Adjust the arrow where necessary.
- Remove incorrect arrows.
- Submit the current elementary step.

The arrows should be anchored to the actual molecular structure.

If the molecular scene is rotated, the arrow anchors should remain chemically correct.

## 18.2 Validation

Validate:

- Electron source.
- Electron destination.
- Arrow direction.
- Electron-pair conservation.
- Resulting connectivity.
- Resulting formal charges.
- Valency.
- Required simultaneous arrows.

For SN2, require both necessary electron-pair movements before accepting the concerted transformation.

Do not complete the substitution after only the nucleophile attack arrow if the leaving-group departure arrow is missing.

## 18.3 Feedback

Provide concise explanatory feedback.

Examples:

"The arrow should begin at the nucleophile's lone pair."

"The carbon–bromine bonding pair must move towards bromine."

"These two electron-pair movements belong to the same concerted step."

"Identify the electron-deficient carbon of the carbocation."

Avoid excessive feedback cards.

Display feedback near the relevant molecular feature or in a compact message area.

## 18.4 Optional conventional 2D representation

Provide a Show 2D Mechanism option.

Display conventional structural formulas and curly-arrow mechanisms suitable for examination practice.

The 2D mechanism must correspond to the same reaction stage and chemical state as the 3D molecular workspace.

Do not replace the main 3D experience with a permanently visible 2D diagram.

---

# 19. OPTIONAL ORBITAL VISUALIZATION

Provide scientifically accurate optional orbital overlays.

These should be available through a compact Show Orbitals control.

## 19.1 SN2 orbital interaction

Where appropriate, visualize:

- Nucleophile electron-donor orbital.
- Carbon–halogen sigma bond.
- Carbon–halogen sigma antibonding orbital, σ*.
- Favorable backside approach.
- Qualitative donor–acceptor orbital interaction.

The σ* orbital should have scientifically appropriate phase relationships and nodal characteristics.

Do not depict the antibonding orbital as a second physical bond.

Do not represent orbital phase colors as positive and negative electrical charges.

Explain that the orbital visualization is qualitative unless calculated molecular orbitals are used.

## 19.2 SN1 orbital interaction

For the carbocation, display:

- Approximately planar sigma framework.
- Empty p orbital perpendicular to the plane.
- Nucleophile electron-donor orbital.
- Approach from either face.
- Qualitative orbital interaction during bond formation.

Do not populate the empty p orbital with a lone pair before nucleophilic attack.

## 19.3 Orbital display options

Allow students to adjust:

- Orbital visibility.
- Transparency.
- Phase-color visibility.
- Molecular model visibility.

Keep orbital controls hidden when the overlay is disabled.

Do not overcrowd the default molecular workspace.

---

# 20. REACTION-STAGE NAVIGATION

Manual interaction must remain the default, but provide optional precise stage navigation.

## 20.1 SN2 stages

Provide:

- Reactants.
- Nucleophilic approach.
- Transition state.
- Product formation.
- Products.

Clearly explain that these are visualization stages of one concerted elementary reaction, not five separate chemical steps.

## 20.2 SN1 stages

Provide:

- Reactants.
- First transition state.
- Carbocation intermediate.
- Nucleophilic approach.
- Second transition state.
- Substitution product or protonated product.
- Proton transfer, where applicable.
- Final products.

Only display stages relevant to the selected reaction.

## 20.3 Navigation controls

Provide compact controls for:

- Previous stage.
- Next stage.
- Reset reaction.
- Return to intermediate, where applicable.
- Inspect transition state.
- Optional reaction-coordinate slider.
- Optional automatic demonstration.

Switching to stage navigation must preserve the correct reaction state.

Do not reset molecular orientation unnecessarily.

---

# 21. OPTIONAL ENERGY PROFILES

Energy profiles must be optional.

Do not permanently allocate a large portion of the screen to a graph.

Provide a compact Energy Profile button.

When enabled, display the graph in a collapsible area or appropriately sized overlay.

## 21.1 SN2 energy profile

For a simple one-step SN2 pathway, display:

- Reactant energy.
- One activation barrier.
- One transition state.
- Product energy.

Do not include a carbocation intermediate.

Do not add an artificial energy minimum corresponding to a nonexistent stable pentavalent carbon species.

## 21.2 SN1 energy profile

For a simplified two-step SN1 mechanism with an anionic nucleophile, display:

- Reactants.
- First transition state.
- Carbocation intermediate.
- Second transition state.
- Products.

The carbocation intermediate should correspond to a local energy minimum between the two transition states.

For the conventional introductory SN1 model, the ionization step generally has the larger kinetic barrier.

Do not assume that the first transition state is always the highest absolute-energy point for every possible reaction.

When neutral nucleophiles require additional proton-transfer steps, include the corresponding additional features if displaying the full pathway.

Do not show a two-peak diagram as the complete mechanism when the selected reaction contains additional elementary steps.

## 21.3 Synchronization

The graph must be synchronized with the authoritative reaction coordinate.

When the teacher drags the nucleophile:

- Move the graph marker continuously.
- Update the molecular geometry.
- Update the reaction-stage label.

When the teacher selects a transition-state peak:

- Move the molecular visualization to the corresponding state.

When the teacher selects the intermediate minimum:

- Display the appropriate carbocation intermediate.

Allow the teacher to close the graph without resetting the reaction.

## 21.4 Scientific energy data

Use verified experimental or computational data if quantitative energies are provided.

State whether the graph represents potential energy, enthalpy or Gibbs free energy.

Use appropriate units.

If reliable numerical data are unavailable, display a qualitative relative-energy profile.

Do not invent activation energies or reaction enthalpies.

Do not universally depict all substitution reactions as exothermic.

---

# 22. REACTION EXAMPLES AND PRODUCT LIBRARY

Provide a compact example selector.

Use a curated library of scientifically validated reactions rather than permitting arbitrary unsupported combinations.

Include suitable examples involving:

## 22.1 Hydroxide nucleophile

Halogenoalkane → Alcohol

Show appropriate aqueous substitution conditions.

Where elimination may compete, provide an optional explanation.

## 22.2 Cyanide nucleophile

Halogenoalkane → Nitrile

Use the correct carbon-attacking cyanide representation for the standard nitrile-forming pathway.

Demonstrate carbon-chain extension.

For example:

Bromoethane + CN⁻ → Propanenitrile + Br⁻

Ensure the cyanide carbon becomes part of the product carbon skeleton.

## 22.3 Ammonia nucleophile

Halogenoalkane → Amine

Include the initial alkylammonium species and necessary deprotonation.

Provide appropriate overall reaction equations.

## 22.4 Water nucleophile

Suitable halogenoalkane → Alcohol

Include ionization, nucleophilic attack and proton transfer where applicable.

## 22.5 Additional nucleophiles

Where scientifically appropriate, include optional examples involving:

- Alkoxide ions.
- Other suitable oxygen nucleophiles.
- Other suitable nitrogen nucleophiles.

Do not automatically enable every nucleophile with every substrate and mechanism.

Unsupported or chemically unsuitable combinations should be identified transparently.

---

# 23. REACTION CONDITIONS — OPTIONAL INVESTIGATION

Provide an expandable Reaction Conditions menu.

Allow students to investigate the effects of:

- Substrate structure.
- Nucleophile identity.
- Nucleophile concentration.
- Leaving-group identity.
- Solvent.
- Temperature.

Keep this menu closed by default.

## 23.1 Substrate structure

Include:

- Methyl.
- Primary.
- Secondary.
- Tertiary.
- Suitable allylic and benzylic examples.

Explain the competing influences of steric hindrance and carbocation stability.

Avoid presenting the substrate classification as the only factor determining the mechanism.

## 23.2 Leaving-group ability

Allow comparison of suitable chloroalkanes, bromoalkanes and iodoalkanes.

Explain the general leaving-group trends for comparable alkyl halides.

Where appropriate, discuss:

- Carbon–halogen bond strength.
- Leaving-group stability.
- Solvation.
- Reaction conditions.

Do not explain leaving-group ability solely through electronegativity.

## 23.3 Nucleophile strength

Allow comparison of appropriate nucleophiles.

Distinguish:

- Nucleophilicity.
- Basicity.
- Steric accessibility.
- Solvent effects.

Do not assume that nucleophilicity and basicity are identical.

A strong bulky base may favor elimination rather than substitution.

## 23.4 Solvent effects

Include optional comparison of polar protic and polar aprotic solvents.

Examples may include:

Polar protic:

- Water.
- Ethanol.
- Methanol.

Polar aprotic:

- Acetone.
- DMSO.
- DMF.
- Acetonitrile.

Use only chemically appropriate combinations.

Explain how polar protic solvents can stabilize ions and strongly solvate certain nucleophiles.

Explain how suitable polar aprotic solvents can enhance the nucleophilicity of many anionic nucleophiles relative to protic solvents.

Do not claim that every polar protic solvent always produces SN1 or that every polar aprotic solvent always produces SN2.

## 23.5 Optional solvent visualization

Provide a Show Solvation control.

Display a limited number of appropriately oriented solvent molecules around the relevant ions.

For water:

- Oxygen ends may orient towards positive ions.
- Hydrogen ends may orient towards negative ions.

Use scientifically appropriate hydrogen-bond and ion–dipole representations.

Do not obscure the main reacting molecules with unnecessary solvent particles.

The solvation visualization may be qualitative.

## 23.6 Temperature

Allow an optional temperature control in the reaction-condition investigation.

Explain that temperature influences reaction rates and may affect competition between substitution and elimination.

Do not represent temperature as merely changing the speed of a molecular animation without an appropriate scientific model.

If quantitative kinetics are unavailable, provide qualitative feedback rather than invented rate constants.

---

# 24. OPTIONAL REACTION-PATHWAY PREDICTION

Within the Compare tab, provide an optional Predict the Mechanism investigation.

Allow students to select a substrate, nucleophile, leaving group and solvent.

Ask students to predict the likely substitution pathway.

Provide scientifically qualified feedback such as:

- SN2 favored under these selected conditions.
- SN1 favored under these selected conditions.
- Both pathways may compete.
- Elimination may compete strongly.
- Substitution is unfavorable under these conditions.
- Insufficient information to make a reliable prediction.

Do not present a simplistic deterministic decision tree as a universally accurate reaction predictor.

Do not assign invented percentage probabilities.

Use curated reaction scenarios and validated chemical reasoning.

Elimination may be discussed as a competing pathway, but do not implement a full E1/E2 simulation within the current project.

---

# 25. OPTIONAL KINETICS INVESTIGATION

Provide a separate contextual Kinetics option.

Do not permanently display kinetics graphs beside the molecular workspace.

## 25.1 SN1 rate equation

For the conventional rate-determining ionization model:

Rate = k[RX]

Allow students to vary substrate and nucleophile concentrations.

Demonstrate that, under the assumptions of this simple model:

- Doubling substrate concentration doubles the initial rate.
- Doubling nucleophile concentration does not directly change the rate-determining ionization rate.

Explain the conditions and assumptions of the model.

Do not imply that nucleophile concentration can never influence observed product distribution or more complex experimental kinetics.

## 25.2 SN2 rate equation

For the conventional bimolecular elementary substitution:

Rate = k[RX][Nu]

Allow students to vary both concentrations independently.

Demonstrate:

- Doubling substrate concentration doubles the initial rate.
- Doubling nucleophile concentration doubles the initial rate.
- Doubling both concentrations increases the initial rate by a factor of four.

Use Nu rather than Nu⁻ as the general notation because nucleophiles may be neutral.

## 25.3 Interactive concentration controls

Provide optional sliders for:

- Substrate concentration.
- Nucleophile concentration.
- Rate constant, where appropriate.

Display the corresponding calculated relative initial rate.

Use normalized or illustrative values if actual kinetic data are unavailable.

Clearly distinguish relative rates from experimentally measured reaction rates.

## 25.4 Optional particle-level visualization

If useful, provide a separate simplified particle-level kinetics investigation.

Show how:

- SN1 ionization depends on substrate population in the simple model.
- SN2 encounters depend on both substrate and nucleophile populations.

Do not equate every molecular collision with a successful reaction.

Do not display arbitrary collision animations as quantitatively accurate kinetic simulations.

---

# 26. SN1 VERSUS SN2 COMPARISON

Provide a dedicated Compare tab.

The comparison must remain focused and uncluttered.

## 26.1 Side-by-side molecular comparison

Display two large 3D workspaces:

SN1 | SN2

Allow the teacher to investigate both mechanisms independently.

Provide optional synchronized stage navigation.

Do not force both mechanisms to progress at the same physical rate.

A synchronized educational comparison should align meaningful reaction stages rather than imply identical reaction times.

Allow students to observe:

- Leaving-group departure.
- Nucleophile approach.
- Bond formation.
- Bond breaking.
- Intermediate formation.
- Transition-state geometry.
- Product stereochemistry.

## 26.2 Optional comparison table

Provide a Show Comparison Table button.

When enabled, display:

| Property | SN1 | SN2 |
|---|---|---|
| Mechanism | Stepwise | Concerted |
| Defining molecularity | Unimolecular | Bimolecular |
| Carbocation intermediate | Present in conventional pathway | Absent |
| Transition states | Two in simplified anionic-nucleophile pathway | One for the substitution step |
| Preferred substrate | Often tertiary or resonance-stabilized | Often methyl or primary |
| Nucleophilic approach | Either accessible carbocation face | Backside |
| Stereochemistry | Often partial racemization for suitable chiral substrates | Inversion at the reacting centre |
| Rate equation | k[RX] | k[RX][Nu] |
| Solvent effects | Ionizing solvents often favorable | Suitable polar aprotic solvents often favorable |
| Rearrangements | Possible | No carbocation rearrangement |

Adapt explanations to the selected examples.

Do not display the table permanently.

## 26.3 Energy-profile comparison

Provide an optional side-by-side energy-profile comparison.

Allow students to inspect the difference between:

- A concerted reaction pathway.
- A stepwise reaction pathway.
- Transition states.
- Intermediates.
- Activation barriers.

Use qualitative profiles unless reliable quantitative data are available.

Do not compare absolute energies of unrelated reactions without an appropriate common reference.

---

# 27. COMPACT REACTION INFORMATION

Beneath the molecular workspace, provide a compact information area.

Display relevant information such as:

- Reactant name.
- Nucleophile name.
- Product name.
- Leaving group.
- Molecular formula.
- Condensed structural formula.
- Overall reaction equation.
- Current reaction stage.

For example:

Substrate: Bromomethane

Nucleophile: Hydroxide ion

Product: Methanol

Leaving group: Bromide ion

CH₃Br + OH⁻ → CH₃OH + Br⁻

Do not display an unnecessarily large information card.

Use one compact row or a small expandable table.

Ensure that names, formulas and equations correspond to the actual selected molecular structures.

Update the information when the example changes.

Provide an optional Show Conditions control.

---

# 28. GUIDED DISCOVERY AND PRACTICE

The simulation should encourage discovery rather than simply reveal answers.

Use a natural learning sequence:

**Observe → Manipulate → Investigate → Compare → Conclude**

Provide optional guiding questions such as:

- Which atom acts as the nucleophile?
- Which carbon is electrophilic?
- Why is the carbon–halogen bond polar?
- Can the nucleophile approach from the front?
- What happens when it approaches from the backside?
- What happens to the three remaining substituents?
- Can you stop at the transition state?
- Is a carbocation formed?
- Can the nucleophile attack the carbocation from either face?
- Does the product retain or invert the original spatial arrangement?
- How does substrate concentration influence the rate?
- How does nucleophile concentration influence the rate?

Do not permanently display all questions.

Provide a compact Try It or Practice option within each investigation.

## 28.1 Suggested interactive challenges

Include optional challenges where students must:

- Identify the electrophilic carbon.
- Identify the nucleophilic atom.
- Drag the nucleophile into a favorable SN2 approach.
- Stop at the transition state.
- Complete Walden inversion.
- Generate a carbocation.
- Attack opposite carbocation faces.
- Construct correct curly arrows.
- Identify the likely reaction pathway.
- Predict relative rate changes.

Provide meaningful feedback.

Avoid distracting gamification and excessive congratulatory animations.

---

# 29. TEACHER PRESENTATION MODE

This simulation must be especially effective for live classroom teaching.

Provide fullscreen or Presentation Mode.

When activated:

- Maximize the molecular workspace.
- Hide optional information panels.
- Collapse unnecessary menus.
- Retain essential manipulation controls.
- Maintain readable molecular labels.
- Preserve the current reaction state.

The teacher must be able to:

- Drag the nucleophile manually.
- Stop during the approach.
- Inspect partial bond formation.
- Inspect the transition state.
- Rotate the molecule while the reaction is paused.
- Continue the reaction slowly.
- Demonstrate inversion of configuration.
- Move backwards along the educational reaction coordinate.
- Manually control leaving-group departure in SN1.
- Inspect the planar carbocation.
- Attack either face of the carbocation.
- Reveal curly arrows.
- Reveal orbitals.
- Reveal the energy profile.
- Hide all optional information again.

The teacher must not depend on the timing of an automatic animation.

The reaction should progress at the teacher's chosen pace.

---

# 30. TECHNICAL ARCHITECTURE — REUSABLE REACTION ENGINE

Develop a shared molecular reaction engine that can support future organic mechanism simulations.

## 30.1 Molecular data model

Maintain a validated underlying data model containing:

- Persistent atom identifiers.
- Element identity.
- Atomic connectivity.
- Bond orders.
- Formal charges.
- Lone-pair information.
- Three-dimensional coordinates.
- Molecular formula.
- Molecular identity.
- Stereochemical configuration.
- Molecular transformation state.
- Reaction-stage information.

Keep stable chemical connectivity separate from transitional bond visualization.

A partially formed transition-state bond should not be incorrectly interpreted as a fully formed ordinary covalent bond.

## 30.2 Reaction-pathway definition

Each validated reaction pathway should define:

- Reactant structures.
- Product structures.
- Intermediates.
- Transition-state reference geometries.
- Participating atoms.
- Forming bonds.
- Breaking bonds.
- Electron-pair movements.
- Charge changes.
- Reaction-coordinate intervals.
- Appropriate approach geometry.
- Relevant stereochemical outcomes.
- Optional energy-profile data.
- Scientific references or validation notes.

Use data-driven pathway definitions wherever appropriate.

Avoid hardcoding unrelated molecular animations separately.

## 30.3 Authoritative reaction state

Maintain one authoritative reaction state.

It should determine:

- Current pathway.
- Current elementary step.
- Reaction-coordinate position.
- Molecular geometry.
- Bond visualization.
- Electron-pair visualization.
- Charge display.
- Reaction-stage label.
- Energy-profile marker.
- Conventional 2D representation.

All representations must remain synchronized.

Do not allow the graph to indicate a transition state while the molecular model still displays an unchanged reactant.

## 30.4 Geometry interpolation

Use scientifically constrained geometry interpolation between validated reference states.

Do not rely on unrestricted linear interpolation of arbitrary atom coordinates if this produces distorted bonds, atomic collisions or incorrect stereochemistry.

For SN2, implement a continuous local inversion pathway.

For SN1, implement tetrahedral-to-planar and planar-to-tetrahedral transformations.

Preserve:

- Retained molecular connectivity.
- Appropriate local geometry.
- Reasonable bond lengths.
- Atom identity.
- Stereochemical consistency.

Use validated computational reference geometries where practical.

Otherwise, use clearly identified idealized educational geometries.

## 30.5 Manual drag mapping

Develop a robust system mapping user manipulation to reaction progression.

During free exploration, permit three-dimensional movement.

During the reaction pathway, map appropriate dragging displacement to a constrained reaction-coordinate value.

Use stable interaction mathematics so that camera movement does not unexpectedly change reaction progression.

Provide a smooth transition between free movement and constrained manipulation.

Do not abruptly teleport molecules into the transition state.

Do not allow uncontrolled dragging to produce invalid molecular structures.

## 30.6 Atom correspondence

Preserve atom identifiers throughout the reaction.

For example:

- The original substrate carbon remains the same carbon in the product.
- The incoming oxygen becomes the product oxygen.
- The departing bromine becomes the bromide ion.
- Retained substituents preserve their identities during inversion.

This is essential for scientifically meaningful before-and-after comparisons.

## 30.7 Stereochemical validation

Use appropriate geometric and molecular graph methods to verify stereochemical outcomes.

For SN2:

- Confirm inversion at the reacting tetrahedral centre.
- Preserve unaffected stereogenic centres.
- Recalculate CIP priorities where supported.

For SN1:

- Determine product geometry from the selected attack face.
- Verify the resulting configurations.
- Account for molecular symmetry.

Do not rely solely on visual appearance or manually assigned labels.

## 30.8 Future reuse

The reaction engine should be extensible to support:

- Concerted and stepwise mechanisms.
- Single-electron and electron-pair arrows.
- Multiple reaction intermediates.
- Multiple transition states.
- Proton transfers.
- Rearrangements.
- Reaction branching.
- Orbital overlays.
- Stereochemical transformations.
- Reaction-coordinate diagrams.

Implement only the functionality necessary for the current simulation, while avoiding architectural decisions that prevent future extension.

---

# 31. PERFORMANCE AND RESPONSIVENESS

Optimize the simulation for ordinary school computers and laptops.

Where appropriate:

- Reuse molecular geometries and materials.
- Use efficient rendering.
- Avoid rebuilding the entire scene on every drag event.
- Avoid unnecessary React or application-state updates every animation frame.
- Dispose of unused GPU resources.
- Pause inactive animations.
- Maintain responsive molecular picking.
- Optimize optional orbital surfaces.
- Optimize multiple molecular workspaces in Compare mode.

Dragging must feel immediate and smooth.

The molecular model must not lag significantly behind the user's movement.

Support desktop, tablet and mobile layouts.

For touch devices:

- Support drag-to-move.
- Support rotation gestures.
- Support pinch-to-zoom.
- Provide an intuitive method for depth movement.
- Distinguish camera gestures from molecular manipulation.

On smaller screens, hide optional panels rather than shrinking the molecular workspace excessively.

Provide graceful handling of unsupported graphics environments.

Do not silently substitute misleading static images for required interactive functionality.

---

# 32. ACCESSIBILITY

Provide:

- Accessible control labels.
- Appropriate keyboard navigation.
- Visible focus indicators.
- Readable text contrast.
- Tooltips.
- Reduced-motion settings.
- Manual reaction-coordinate controls.
- Alternatives to color-only feedback.
- Clear atom and charge labels.

Students who cannot perform precise dragging should be able to use alternative controls to explore the same molecular reaction pathway.

These alternatives must preserve the same scientific state and geometry.

---

# 33. SCIENTIFIC MISCONCEPTIONS TO PREVENT

Ensure that the simulation does not reinforce the following misconceptions:

- Every nucleophile is negatively charged.
- Every positively polarized carbon is a formal carbocation.
- Nucleophilic substitution occurs whenever two molecules touch.
- SN2 contains a stable carbocation intermediate.
- SN2 occurs through two independent completed chemical steps.
- Carbon forms five ordinary covalent bonds during SN2.
- The SN2 transition state is a stable intermediate.
- SN2 inversion can be demonstrated by rotating the entire molecule.
- Inversion always changes R into S.
- SN1 always produces an exact racemic mixture.
- Every SN1 product is chiral.
- Every carbocation is equally stable.
- All primary substrates react rapidly by SN2.
- All tertiary substrates undergo substitution regardless of conditions.
- Every secondary substrate follows one fixed mechanism.
- All polar protic solvents guarantee SN1.
- All polar aprotic solvents guarantee SN2.
- Nucleophilicity and basicity are identical.
- Water forms a neutral alcohol immediately without proton transfer.
- Ammonia forms a neutral amine immediately without proton transfer.
- Curly arrows show atom movement rather than electron-pair movement.
- Electron-pair arrows originate from positive charges.
- Orbital phase colors represent electrical charges.
- Energy-profile peaks represent stable intermediates.
- All substitution reactions are exothermic.
- Pausing a transition state means that it is physically stable.
- Reversing an educational reaction coordinate physically reverses the chemical reaction.

Scientific accuracy must be built into the interaction logic, not merely added as corrective explanatory text.

---

# 34. SCIENTIFIC VALIDATION REQUIREMENTS

Before accepting any molecular example, verify:

## 34.1 Chemical structure

- Correct molecular formula.
- Correct atom count.
- Correct connectivity.
- Correct valency.
- Correct formal charges.
- Correct lone-pair representation.
- Correct molecular geometry.
- Correct IUPAC name.

## 34.2 Reaction conservation

Verify conservation of:

- Every element.
- Total atom count.
- Overall charge.
- Electron-pair accounting.
- Appropriate reaction stoichiometry.

## 34.3 Reaction pathway

Verify:

- Appropriate substrate.
- Appropriate nucleophile.
- Correct attacking atom.
- Correct leaving group.
- Correct elementary-step sequence.
- Correct intermediate identity.
- Correct transition-state representation.
- Correct product connectivity.
- Correct stereochemical outcome.

## 34.4 Scientific data

Do not invent:

- Activation energies.
- Rate constants.
- Bond lengths presented as experimental measurements.
- Partial-charge values.
- Reaction yields.
- Product distributions.
- Enantiomeric ratios.
- Solvent-dependent reaction probabilities.

Use reputable scientific references or validated computational data where numerical values are required.

Label qualitative or idealized educational models appropriately.

---

# 35. ACCEPTANCE TESTS — SN2

The SN2 investigation must pass the following tests:

1. Bromomethane contains one carbon, three hydrogens and one bromine.
2. Hydroxide contains one oxygen, one hydrogen and an overall charge of −1.
3. The stable reactant carbon has four bonded substituents.
4. The nucleophile can be moved freely in three dimensions.
5. The nucleophilic oxygen is used as the attacking atom.
6. Backside approach is correctly identified.
7. Strongly unfavorable approach geometries do not produce invalid substitution.
8. Further manual dragging controls reaction progression continuously.
9. Bond formation and bond breaking occur within one concerted step.
10. The transition state contains partial axial bonds.
11. The three retained substituents approach a planar arrangement.
12. The transition state is not labelled as an intermediate.
13. No carbocation intermediate appears.
14. The user can stop at any reaction-coordinate position.
15. The user can rotate the molecular scene while paused.
16. Continuing the drag resumes the transformation from the same state.
17. The reacting carbon undergoes genuine local geometric inversion.
18. The product has correct tetrahedral geometry.
19. The leaving group has the correct formal charge.
20. The reaction conserves atoms and overall charge.
21. The chiral example demonstrates verified stereochemical inversion.
22. R/S labels are recalculated correctly.
23. Steric hindrance is represented meaningfully.
24. Ordinary SN2 attack at a tertiary centre is not falsely demonstrated.
25. The optional energy profile has the correct pathway structure.
26. Curly arrows originate and terminate correctly.
27. The molecular model and energy profile remain synchronized.

---

# 36. ACCEPTANCE TESTS — SN1

The SN1 investigation must pass the following tests:

1. The initial substrate has correct tetrahedral geometry.
2. Leaving-group departure can be manually controlled.
3. The breaking bond is represented appropriately.
4. Heterolytic electron-pair movement is correct.
5. The first transition state is represented correctly.
6. The carbocation contains three bonded substituents.
7. The carbocation has approximately trigonal planar geometry.
8. The carbocation has the correct formal positive charge.
9. The leaving group has the correct formal negative charge.
10. The empty p orbital is correctly oriented and unoccupied.
11. The user can inspect the intermediate without automatic reaction progression.
12. The nucleophile can approach either accessible face.
13. Manual dragging controls nucleophilic attack.
14. The second transition state is represented appropriately.
15. Product geometry returns to tetrahedral.
16. Opposite-face attack produces the correct stereochemical outcomes for suitable examples.
17. Achiral examples are not falsely presented as producing enantiomers.
18. Neutral nucleophiles include required proton-transfer steps.
19. Carbocation rearrangements are correct where included.
20. Atom count and charge are conserved.
21. The energy profile corresponds to the actual selected pathway.
22. The user can return to the intermediate and repeat the attack.
23. Racemization explanations include appropriate scientific qualifications.
24. No arbitrary molecular movement produces chemically invalid structures.

---

# 37. ACCEPTANCE TESTS — INTERFACE AND INTERACTION

Verify that:

- SN1 and SN2 are contained within one simulation.
- The Compare tab functions correctly.
- Manual interaction is the default.
- The molecular workspace dominates the screen.
- The nucleophile can be directly dragged.
- The teacher can control reaction progression without pressing Play.
- Reaction progression can be stopped at any stage.
- Molecular rotation does not accidentally advance the reaction.
- Camera panning does not accidentally move the nucleophile.
- Optional panels can be opened and closed.
- Opening an energy profile does not reset the reaction.
- Closing an orbital overlay does not reset molecular geometry.
- Switching between 3D and supplementary 2D representations preserves the reaction state.
- Fullscreen mode preserves the current investigation.
- Controls remain usable on a classroom projector.
- Touch interactions remain functional.
- No permanent Key Tools panel exists.
- No unnecessary information cards occupy the workspace.
- No curriculum-specific labels appear.
- No nonfunctional or placeholder controls remain.

---

# 38. RECOMMENDED IMPLEMENTATION SEQUENCE

Develop the simulation in scientifically validated stages.

## Stage 1 — Shared infrastructure

Implement:

- Existing e-Lab.school integration.
- Three-tab navigation.
- Shared molecular data model.
- Genuine 3D rendering.
- Molecular selection.
- Independent movement.
- Camera controls.
- Compact interface.

## Stage 2 — Core SN2 pathway

Implement:

- Bromomethane and hydroxide.
- Free nucleophile dragging.
- Approach-direction evaluation.
- Controlled reaction-coordinate mapping.
- Continuous bond formation and breaking.
- Transition-state geometry.
- Local molecular inversion.
- Product formation.

Do not proceed until the manual drag-and-react system works reliably.

## Stage 3 — SN2 stereochemistry

Implement:

- Chiral substrate.
- Walden inversion.
- Before-and-after comparison.
- Stereochemical validation.
- Steric-hindrance examples.

## Stage 4 — Core SN1 pathway

Implement:

- Suitable tertiary substrate.
- Manual leaving-group departure.
- First transition state.
- Planar carbocation.
- Independent nucleophile movement.
- Attack from either face.
- Second transition state.
- Product formation.

## Stage 5 — SN1 stereochemistry and additional steps

Implement:

- Chiral substrate investigation.
- Opposite-face attack.
- Product comparison.
- Racemization explanation.
- Neutral nucleophile proton transfers.
- Optional rearrangements.

## Stage 6 — Electron and orbital investigations

Implement:

- Lone pairs.
- Formal and partial charges.
- Curly arrows.
- Draw Arrows mode.
- Optional orbital overlays.
- Supplementary 2D mechanisms.

## Stage 7 — Additional learning investigations

Implement:

- Energy profiles.
- Reaction conditions.
- Kinetics.
- Substrate comparison.
- Nucleophile comparison.
- Solvent effects.
- SN1 versus SN2 comparison.

## Stage 8 — Final refinement

Complete:

- Scientific validation.
- Interaction testing.
- Performance optimization.
- Responsive design.
- Accessibility.
- Teacher presentation mode.
- Interface simplification.

Complete and test each stage before progressing.

Do not attempt to implement every optional feature simultaneously at the expense of the core molecular interaction.

---

# 39. FINAL PEDAGOGICAL AND TECHNICAL REVIEW

Before finalizing the simulation, review it from the perspective of:

- A student learning nucleophilic substitution for the first time.
- An experienced chemistry teacher.
- A molecular visualization specialist.
- A software engineer.

Evaluate whether:

- Students can immediately understand how to interact with the molecules.
- The teacher can manually control the reaction.
- The transition-state geometry is scientifically appropriate.
- The SN2 inversion is clearly visible.
- The SN1 carbocation is genuinely planar.
- Opposite-face attack is possible.
- Molecular transformations are continuous.
- Curly arrows are correct.
- Reaction equations conserve atoms and charge.
- The main workspace remains uncluttered.
- Optional information is genuinely optional.
- The simulation performs smoothly.
- The underlying architecture can support future reaction mechanisms.

If a feature introduces unnecessary complexity, identify a simpler and more effective way to achieve the same learning objective.

Go beyond this prompt wherever your independent judgment improves scientific accuracy, pedagogy, interaction quality or technical reliability.

Do not expand the scope into unrelated reaction families.

---

# 40. FINAL DELIVERY REPORT

After implementation, provide a concise report containing:

- Implemented investigations.
- Major architectural decisions.
- Existing e-Lab.school components reused.
- Molecular data sources.
- Scientific validation methods.
- Reaction pathways supported.
- Tests completed.
- Known scientific limitations.
- Known technical limitations.
- Unsupported reaction combinations.
- Incomplete features.
- Significant deviations from this prompt and their reasons.

Do not claim that functionality has been completed unless it has been implemented and tested.

Preserve all existing unrelated e-Lab.school functionality.

---

# 41. NON-NEGOTIABLE REQUIREMENTS

**1. SN1 and SN2 must be included in one standalone simulation titled Nucleophilic Substitution — Reactions & Mechanisms.**

**2. All primary molecular models must be genuinely three-dimensional and interactively rotatable.**

**3. Manual molecular manipulation must be the default interaction.**

**4. Students and teachers must be able to physically drag the nucleophile towards the substrate.**

**5. Further dragging must control reaction progression continuously rather than simply trigger an automatic animation.**

**6. The teacher must be able to stop, inspect, rotate and continue the reaction at any stage.**

**7. SN2 must demonstrate simultaneous bond formation and bond breaking, partial transition-state bonds and genuine local tetrahedral inversion.**

**8. SN2 must not contain a carbocation intermediate.**

**9. SN1 must demonstrate manually controlled leaving-group departure, carbocation formation, planar geometry and nucleophilic attack from either accessible face.**

**10. Neutral nucleophiles must include chemically necessary proton-transfer steps.**

**11. Molecular structures, charges, lone pairs, electron-pair movement and stereochemical outcomes must be scientifically validated.**

**12. Energy profiles, kinetics, reaction conditions, theoretical explanations, orbital overlays and key takeaways must remain optional.**

**13. The molecular workspace must occupy the maximum available screen space.**

**14. No permanent Key Tools panel, no overcrowded dashboards and no unnecessary information cards.**

**15. Provide optional conventional 2D curly-arrow mechanisms for examination preparation without compromising the main 3D experience.**

**16. Develop a reusable reaction mechanism engine for future organic chemistry simulations.**

**17. Clearly distinguish the controlled educational reaction-coordinate model from actual molecular dynamics.**

**18. Scientific accuracy must take priority over visual appearance.**

**19. Exercise independent judgment and improve the simulation beyond this prompt wherever it genuinely enhances teaching and learning.**

**20. Do not deliver a visual mockup or prerecorded animation as the completed simulation. Implement the actual interactive functionality.**

---

# FINAL VISION

The teacher should be able to stand in front of a classroom, select a halogenoalkane, physically drag a nucleophile towards the electrophilic carbon, stop at the transition state, rotate the molecular structure, explain the partial bonds, continue dragging and demonstrate the inversion of tetrahedral geometry.

For SN1, the teacher should be able to control leaving-group departure, inspect the planar carbocation, approach from either face and compare the resulting products.

Students should be able to repeat these investigations independently and discover why the two mechanisms differ.

The simulation should not merely show students a reaction mechanism.

**It should give them control over the molecular transformation so they can discover, investigate and understand the mechanism themselves.**

Build a scientifically accurate, visually elegant, genuinely interactive and classroom-ready Nucleophilic Substitution laboratory for e-Lab.school.