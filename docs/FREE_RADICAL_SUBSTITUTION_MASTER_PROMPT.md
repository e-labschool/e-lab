# MASTER DEVELOPMENT PROMPT — e-Lab.school

# Free Radical Substitution — Reactions & Mechanisms

**Explore bond breaking, radical formation and molecular chain reactions through interactive 3D chemistry.**

Develop a new standalone interactive chemistry simulation for e-Lab.school titled **Free Radical Substitution — Reactions & Mechanisms**.

The simulation should enable students to understand how covalent bonds undergo homolytic and heterolytic fission, how free radicals are generated, and how alkanes react with halogens through a free radical substitution mechanism to form halogenoalkanes.

The simulation must cover the relevant organic chemistry concepts from both IB Chemistry and Cambridge International AS & A Level Chemistry, together with suitable extensions that enhance conceptual understanding.

However, do not display curriculum-specific labels such as IB, SL, HL, AS Level or A Level anywhere within the simulation.

The primary objective is to create a scientifically accurate, genuinely interactive molecular laboratory where students and teachers can physically manipulate molecules, break bonds, observe electron movement, generate radicals, initiate reactions, propagate radical chains and investigate termination.

This must not be a collection of prerecorded animations.

The teacher should be able to control the reaction manually, stop at any stage, rotate the molecules, inspect electron movement and continue the transformation at their own pace.

---

# 1. DEVELOPMENT PHILOSOPHY AND INDEPENDENT JUDGMENT

Before implementation, thoroughly inspect the existing e-Lab.school codebase, molecular visualization infrastructure, simulation architecture, design system and reusable components.

Where appropriate, reuse functionality from:

- Hydrocarbon Studio.
- Isomerism Explorer.
- Nucleophilic Substitution — Reactions & Mechanisms.
- Collision Theory Visualizer.
- Existing molecular geometry and reaction visualization engines.

Do not unnecessarily duplicate existing functionality.

Act as an experienced chemistry educator, instructional designer, molecular visualization specialist, UI/UX designer and senior software engineer.

Combine the requirements in this prompt with your own independent ideas.

Do not mechanically follow every suggested layout or implementation detail if you identify a better approach.

You are encouraged to improve:

- Learning progression.
- Molecular interactions.
- Navigation.
- Reaction architecture.
- Scientific representations.
- Teaching tools.
- Student discovery activities.
- Technical performance.
- Accessibility.
- Visual clarity.

However, preserve the fundamental scientific requirements, manual interaction philosophy and uncluttered interface.

Do not expand the simulation into unrelated reaction mechanisms.

The design philosophy should be:

**Simple on the surface, scientifically powerful underneath.**

---

# 2. SIMULATION ARCHITECTURE

Provide only two main tabs.

**Bond Fission | Free Radical Substitution**

The Bond Fission tab should be a relatively small introductory investigation.

Free Radical Substitution should be the primary learning environment.

Do not create separate main tabs for initiation, propagation, termination, kinetics, theory, product distribution or practice.

These should be contextual investigations within the Free Radical Substitution tab.

## 2.1 Bond Fission tab

Include a compact contextual selector:

**Homolytic Fission | Heterolytic Fission | Compare**

This tab should introduce:

- Covalent bonding.
- Bonding electron pairs.
- Homolytic bond breaking.
- Heterolytic bond breaking.
- Radical formation.
- Ion formation.
- Single-electron arrows.
- Electron-pair arrows.

Keep this introductory tab focused and concise.

## 2.2 Free Radical Substitution tab

Include a compact contextual mechanism-stage selector:

**Initiation → Propagation → Termination**

Provide a small reaction-example selector.

Additional investigations such as multiple substitution, product distribution, chain reactions and selectivity should be accessible through contextual menus.

Do not permanently display every possible investigation.

---

# 3. INTERFACE AND VISUAL DESIGN

Maintain the established e-Lab.school design philosophy.

The primary molecular workspace should occupy approximately 80–90% of the available simulation content area when optional panels are closed.

The interface should contain:

1. Compact simulation title.
2. Two primary tabs.
3. Reaction-example selector.
4. Large interactive 3D molecular workspace.
5. Compact mechanism-stage indicator.
6. Essential interaction controls.
7. Compact reaction equation.
8. Optional Help and More Info controls.
9. Fullscreen or Presentation Mode.

Do not create:

- Permanent theoretical side panels.
- Large information cards.
- Permanent energy graphs.
- Permanent Key Tools panels.
- Excessive instruction boxes.
- Multiple competing animations.
- Large decorative headers.
- Unnecessary dashboard elements.

Use a clean, light interface with subtle pastel accents and readable typography.

The molecular models must be the primary visual focus.

The following features should be optional:

- Show Electrons.
- Show Curly Arrows.
- Show Orbitals.
- Show Charges.
- Show Energy Profile.
- Reaction Conditions.
- Chain Reaction View.
- Product Distribution.
- Key Takeaways.
- Further Explanation.

Group secondary controls intelligently to avoid clutter.

Opening and closing optional panels must not reset the current molecular investigation.

---

# 4. GENUINE INTERACTIVE 3D MOLECULAR ENVIRONMENT

All primary molecular models must be genuinely three-dimensional.

Use the existing real-time molecular rendering infrastructure where possible.

Otherwise, implement an appropriate WebGL-based molecular environment.

Do not use static images, prerecorded videos, flat molecular illustrations or CSS-based pseudo-3D representations as substitutes for interactive molecular models.

## 4.1 Molecular appearance

Use conventional ball-and-stick element colors:

- Carbon: dark grey or black.
- Hydrogen: white.
- Chlorine: green.
- Bromine: reddish brown.
- Fluorine: pale green.
- Iodine: violet.

Use consistent atomic radii, bond thickness, lighting and molecular scale.

Provide optional space-filling representations where useful.

## 4.2 Molecular manipulation

Support:

- Free 360-degree scene rotation.
- Independent molecular rotation.
- Independent molecular translation.
- Direct atom and molecule selection.
- Bond selection.
- Dragging molecules towards one another.
- Zooming.
- Panning.
- Camera reset.
- Fullscreen viewing.
- Optional axis-constrained movement.

Clearly distinguish camera rotation from molecular rotation and reaction-coordinate manipulation.

Teachers must be able to pause a molecular transformation and rotate the scene without advancing the reaction.

## 4.3 Scientific molecular geometry

Validate all molecular structures.

For example:

- Methane must have tetrahedral geometry with four hydrogen atoms.
- Chlorine must contain two chlorine atoms joined by one covalent bond.
- The methyl radical should have approximately trigonal planar geometry.
- Chloromethane must contain one carbon, three hydrogens and one chlorine.
- Ethane must contain two carbons and six hydrogens.
- Ethane and larger alkane models must maintain appropriate local tetrahedral geometry.

Do not introduce incorrect atom counts or impossible valencies.

---

# 5. CORE INTERACTION — MANUAL CONTROL

Manual interaction must be the default.

The teacher should not have to press Play to demonstrate a reaction.

Provide direct manipulation wherever scientifically and technically appropriate.

Examples include:

- Selecting a covalent bond and investigating its fission.
- Manually controlling the separation of bonded atoms.
- Applying virtual UV radiation.
- Dragging a chlorine radical towards a methane molecule.
- Controlling hydrogen abstraction.
- Inspecting the resulting methyl radical.
- Dragging the methyl radical towards a chlorine molecule.
- Observing chlorine transfer and radical regeneration.
- Bringing two radicals together to investigate termination.

The teacher should be able to:

- Progress slowly.
- Stop at any stage.
- Inspect the molecular geometry.
- Rotate the scene.
- Reveal electron movement.
- Continue the reaction.
- Return to a previous educational state.
- Reset the investigation.

Do not simply trigger an uncontrollable animation when two molecules come close together.

Where possible, map continued dragging to a scientifically constrained reaction coordinate.

Clearly explain that this is a conceptual educational reaction model, not a full molecular dynamics or quantum chemistry calculation.

Dragging atoms does not physically supply a quantitatively accurate activation energy.

Pausing and reversing the visualization are teaching tools.

---

# PART I — BOND FISSION

# 6. INTRODUCTION TO COVALENT BOND BREAKING

The Bond Fission tab should establish the foundation required for understanding radical mechanisms.

Begin with a simple covalent molecule.

Recommended examples:

- Cl₂.
- Br₂.
- H₂.
- HCl.
- HBr.
- A carbon–halogen bond in a suitable halogenoalkane.

Use carefully selected examples rather than implying that every bond undergoes either type of fission equally readily.

Display a bonding electron pair between two bonded atoms when Show Electrons is enabled.

Use two visually distinct electron markers if this helps students track electron allocation.

Explain that these markers are conceptual representations of electron accounting, not literal stationary electron positions.

Allow the student to select a bond and investigate how its bonding electrons are distributed when the bond breaks.

---

# 7. HOMOLYTIC FISSION

## 7.1 Default example

Use chlorine as the introductory example.

Cl₂ → 2Cl•

Initially display:

- Two chlorine atoms.
- One covalent bond.
- One shared bonding electron pair.
- Three lone pairs on each chlorine atom when electron overlays are enabled.

## 7.2 Manual bond-breaking interaction

Allow the teacher to select the Cl–Cl bond.

Provide a suitable educational interaction to control bond separation.

As the teacher progresses along the bond-fission coordinate:

- Gradually elongate the bond.
- Represent bond weakening.
- Show the bonding electron pair separating.
- Allocate one electron to each chlorine atom.
- Remove the bond when fission is complete.
- Display two chlorine radicals.

The teacher must be able to stop at intermediate visualization states.

Do not represent a partially broken bond as a stable new chemical species.

## 7.3 Radical formation

After homolytic fission, each chlorine atom should have:

- Three lone pairs.
- One unpaired valence electron.
- No formal electrical charge.

Display the radical dot clearly.

Use a subtle optional highlight to identify the unpaired electron.

Do not represent a radical as a positively or negatively charged ion merely because it contains an unpaired electron.

Explain that a radical is a species containing one or more unpaired electrons.

## 7.4 Single-electron arrows

Provide an optional Show Arrows control.

Display two single-headed curly arrows, commonly called fishhook arrows.

Both arrows originate from the breaking bonding electron pair.

One arrow points towards each chlorine atom.

Do not use full-headed electron-pair arrows for homolytic bond cleavage.

Allow students to hide the arrows and predict electron allocation themselves.

---

# 8. HETEROLYTIC FISSION

## 8.1 Default example

Use hydrogen chloride as an introductory example of electron-pair allocation:

H–Cl → H⁺ + Cl⁻

Clearly identify this as a formal bond-fission representation.

Explain through optional information that isolated gas-phase ion formation is energetically demanding and that in water the proton is transferred to water rather than remaining as a free bare proton.

An optional aqueous example may show:

HCl + H₂O → H₃O⁺ + Cl⁻

Keep the primary investigation focused on electron-pair allocation.

## 8.2 Interactive bond breaking

Display the covalent bond and shared bonding electron pair.

Allow the teacher to manually progress along the heterolytic bond-fission coordinate.

As the bond breaks:

- Gradually elongate the bond.
- Show both bonding electrons being assigned to the same atom.
- Display the resulting ions.
- Update the formal charges.

For the HCl example, both bonding electrons are assigned to chlorine.

The products are formally H⁺ and Cl⁻.

## 8.3 Electron-pair arrows

Use one full-headed curly arrow.

The arrow must originate from the H–Cl bonding electron pair and terminate at chlorine.

Do not use two fishhook arrows to represent heterolytic fission.

## 8.4 Carbon–halogen bond example

Provide an optional connection to nucleophilic substitution using a suitable tertiary halogenoalkane.

For example:

(CH₃)₃CBr → (CH₃)₃C⁺ + Br⁻

Show:

- Heterolytic carbon–bromine bond cleavage.
- Both bonding electrons moving to bromine.
- Carbocation formation.
- Tetrahedral-to-trigonal-planar geometry change at carbon.

Use appropriate ionizing conditions in the explanation.

Reuse relevant validated functionality from the Nucleophilic Substitution simulation.

Do not recreate the entire SN1 mechanism here.

---

# 9. HOMOLYTIC VERSUS HETEROLYTIC COMPARISON

Provide an optional side-by-side comparison.

Both molecular models should remain interactive.

Allow the teacher to control bond separation independently or synchronize the educational progression.

Show the essential difference:

| Property | Homolytic fission | Heterolytic fission |
|---|---|---|
| Electron allocation | One bonding electron to each fragment | Both bonding electrons to one fragment |
| Products in simple examples | Radicals | Ions |
| Arrow notation | Single-headed fishhook arrows | Full-headed curly arrow |
| Example | Cl₂ → 2Cl• | HCl → H⁺ + Cl⁻ |

Keep the comparison table optional.

Where suitable, provide a prediction activity:

- Select the bonding electron pair.
- Predict where the electrons will go.
- Predict the products.
- Reveal the correct electron allocation.

Do not overdevelop this introductory tab.

Its purpose is to prepare students for the main free radical substitution investigation.

---

# PART II — FREE RADICAL SUBSTITUTION

# 10. MAIN REACTION INVESTIGATION

Use the chlorination of methane as the default introductory reaction.

Overall reaction:

CH₄ + Cl₂ → CH₃Cl + HCl

Reaction condition: UV radiation or suitable photochemical initiation.

The simulation should explain that one hydrogen atom in methane is replaced by chlorine.

The reaction proceeds through a radical chain mechanism involving:

1. Initiation.
2. Propagation.
3. Termination.

Do not present the overall equation as a single elementary molecular collision.

Students must understand that the overall reaction results from a sequence of elementary steps.

Provide a compact mechanism navigator.

Each selected stage should occupy the same large 3D workspace.

Do not display three small molecular animations simultaneously by default.

---

# 11. INITIATION — INTERACTIVE UV RADIATION

The initiation investigation should allow students to understand how radicals are first generated.

Reaction:

Cl₂ → 2Cl•

## 11.1 Initial molecular scene

Display a chlorine molecule.

Optionally display a small number of methane molecules nearby to establish the reaction environment.

Do not overcrowd the scene.

The chlorine molecule should be freely rotatable.

Provide a compact virtual UV source control.

## 11.2 Virtual UV source

Create an interactive UV source, such as a virtual lamp or photon-emission tool.

Allow the teacher to:

- Switch the UV source on and off.
- Direct it towards the chlorine molecule.
- Trigger a conceptual photon absorption event.
- Inspect the resulting bond-fission process.

Represent ultraviolet radiation using a subtle visual effect.

Do not use excessive flashing, bright strobe effects or decorative animations.

Do not represent UV radiation as a physical object mechanically cutting the bond.

## 11.3 Photon absorption

When the selected chlorine molecule undergoes a valid conceptual absorption event:

- Highlight the Cl–Cl bond.
- Show that energy has been absorbed.
- Allow the teacher to control the visualization of bond cleavage.
- Show the bonding electron pair separating.
- Generate two chlorine radicals.

Provide an optional photon representation and the relationship:

E = hf

An optional advanced explanation may introduce:

E = hc/λ

If wavelength or energy controls are provided, distinguish photon energy from light intensity.

Do not imply that increasing intensity increases the energy of each photon.

Do not implement a universal rule that every photon above a calculated bond-energy threshold necessarily causes dissociation.

Actual photochemical absorption depends on the molecular absorption spectrum and accessible electronic states.

If accurate photochemical data are unavailable, use a clearly labelled qualitative model.

## 11.4 Manual inspection

Allow the teacher to stop after initiation.

The two chlorine radicals must remain available for subsequent interaction.

The teacher should be able to:

- Rotate each radical.
- Inspect the unpaired electron.
- Move the radicals independently.
- Select one radical for propagation.
- Retain the other radical in the conceptual reaction workspace.

Do not automatically move to propagation.

## 11.5 Scientific explanation

Initiation generates radicals from non-radical reactants.

It introduces reactive radical species into the reaction system.

UV radiation is involved in initiating the radical chain.

It is not necessary to supply a new photon for every subsequent propagation step.

Do not describe UV radiation as a chemical catalyst.

---

# 12. PROPAGATION — FIRST STEP

This should be one of the most important interactive investigations.

Reaction:

Cl• + CH₄ → HCl + CH₃•

A chlorine radical abstracts a hydrogen atom from methane.

## 12.1 Initial molecular scene

Display:

- One methane molecule.
- One chlorine radical.

Methane must have correct tetrahedral geometry.

The chlorine radical must be electrically neutral and contain an unpaired electron.

Provide optional electron overlays.

## 12.2 Free radical dragging

Allow the teacher to physically drag the chlorine radical around methane.

The teacher should be able to approach any of the four hydrogen atoms.

For methane, all four hydrogen positions are chemically equivalent.

The interaction should evaluate the selected hydrogen atom and the actual three-dimensional approach geometry.

The radical should approach the hydrogen being abstracted, rather than automatically attaching directly to carbon.

Provide an optional subtle approach guide.

## 12.3 Hydrogen abstraction

When a suitable abstraction pathway is engaged, continued dragging should control the molecular transformation.

As the chlorine radical approaches the selected hydrogen:

- Gradually develop the chlorine–hydrogen interaction.
- Gradually elongate and weaken the selected carbon–hydrogen bond.
- Represent the forming and breaking interactions using partial bonds.
- Transfer the selected hydrogen atom to chlorine.
- Retain the other three hydrogen atoms on carbon.
- Generate hydrogen chloride.
- Generate a methyl radical.

The teacher should be able to stop during the transformation.

Do not instantly delete a hydrogen atom and create a new hydrogen elsewhere.

Preserve the original atom identity throughout the reaction.

## 12.4 Transition-state representation

Where the teacher enables transition-state visualization, display a scientifically appropriate idealized hydrogen-abstraction geometry.

Show:

- A partially breaking C–H bond.
- A partially forming H–Cl bond.
- An appropriate C–H–Cl arrangement.
- The transition-state symbol ‡.

Do not present the transition state as a stable intermediate.

Do not claim that all hydrogen-abstraction transition states have identical geometries.

Use validated reference geometries or clearly identified idealized educational models.

## 12.5 Electron movement

Use scientifically correct single-electron accounting.

For the hydrogen-abstraction step, represent:

1. The chlorine radical's unpaired electron contributing to the new H–Cl bond.
2. One electron from the breaking C–H bond contributing to the new H–Cl bond.
3. The other electron from the breaking C–H bond remaining on carbon.

Use appropriate fishhook-arrow conventions.

Do not show a complete electron pair transferring to chlorine as though this were heterolytic fission.

Do not show a proton being removed.

The transferred species is a hydrogen atom in the net radical abstraction process.

## 12.6 Methyl radical formation

After hydrogen abstraction, the carbon-containing product must be CH₃•.

The methyl radical should have:

- Three carbon–hydrogen sigma bonds.
- Approximately trigonal planar geometry.
- Approximately 120-degree bond angles.
- One unpaired electron.
- No formal electrical charge.

The transformation from methane's tetrahedral geometry to the methyl radical's approximately planar geometry should be visible and continuous.

Do not retain a tetrahedral four-bond carbon structure after the hydrogen has been removed.

## 12.7 Interactive radical inspection

Allow the teacher to stop and inspect the methyl radical.

Provide optional overlays showing:

- Unpaired electron.
- Molecular plane.
- Singly occupied p orbital.
- Bond angles.
- Molecular formula.

The p orbital must not be represented as empty, as it would be for a simple carbocation.

Explain that the methyl radical has a singly occupied orbital.

Do not confuse the methyl radical with CH₃⁺ or CH₃⁻.

---

# 13. PROPAGATION — SECOND STEP

Reaction:

CH₃• + Cl₂ → CH₃Cl + Cl•

This step produces the halogenoalkane and regenerates a chlorine radical.

## 13.1 Initial molecular scene

Display:

- The methyl radical produced in the first propagation step.
- A chlorine molecule.
- The hydrogen chloride product, optionally retained in the scene or moved to a compact product tray.

Preserve the identity of the methyl radical generated in the previous step.

Do not replace it with an unrelated molecule.

## 13.2 Manual molecular approach

Allow the teacher to physically drag the methyl radical towards the chlorine molecule, or move the chlorine molecule towards the methyl radical.

The reaction should be evaluated using the positions of the relevant reacting atoms.

The student should be able to select either equivalent chlorine atom in Cl₂.

Allow free exploration before entering the constrained reaction pathway.

## 13.3 Continuous chlorine transfer

As the teacher continues dragging along a valid reaction pathway:

- Gradually develop the carbon–chlorine interaction.
- Gradually elongate the chlorine–chlorine bond.
- Represent partial bond formation and bond breaking.
- Transfer one chlorine atom to carbon.
- Separate the other chlorine atom as a radical.
- Restore tetrahedral geometry around carbon.

Do not instantly replace the methyl radical with chloromethane.

The teacher must be able to observe the continuous geometry transformation.

The original chlorine atoms must retain their identities.

## 13.4 Transition state

Provide an optional transition-state inspection showing:

- Partial C–Cl bond formation.
- Partial Cl–Cl bond breaking.
- An appropriate idealized reacting-atom arrangement.
- The transition-state symbol ‡.

Do not portray carbon as forming an invalid stable structure.

## 13.5 Electron movement

Represent the single-electron accounting correctly:

1. The methyl radical's unpaired electron contributes to the new C–Cl bond.
2. One electron from the breaking Cl–Cl bond contributes to the new C–Cl bond.
3. The other electron from the Cl–Cl bond remains with the departing chlorine atom.

Use appropriate fishhook arrows.

## 13.6 Product formation

The final products must be:

- Chloromethane, CH₃Cl.
- Chlorine radical, Cl•.

Chloromethane must have correct tetrahedral carbon geometry.

The regenerated chlorine radical must contain an unpaired electron and no formal charge.

## 13.7 Radical regeneration

Make the regenerated chlorine radical visually identifiable.

Use a subtle temporary highlight.

Allow the teacher to select this radical and immediately use it to attack another methane molecule.

This is essential for understanding why the mechanism is a chain reaction.

Do not automatically end the investigation after producing chloromethane.

---

# 14. UNDERSTANDING THE PROPAGATION CYCLE

The two propagation steps must be connected.

Display the following equations when requested:

Propagation 1:

Cl• + CH₄ → HCl + CH₃•

Propagation 2:

CH₃• + Cl₂ → CH₃Cl + Cl•

Allow students to observe that:

- A chlorine radical is consumed in the first step.
- A methyl radical is generated.
- The methyl radical is consumed in the second step.
- A chlorine radical is regenerated.

The total number of radicals is conserved in these idealized individual propagation steps.

The identity of the radical changes during the cycle.

## 14.1 Repeat propagation

Provide a compact Continue Chain control.

When selected, introduce another methane molecule and a chlorine molecule as required.

The teacher should be able to manually repeat the propagation cycle.

Allow several cycles without requiring additional UV initiation events.

Keep a small optional counter showing:

- Propagation cycles completed.
- Halogenoalkane molecules produced.
- Hydrogen chloride molecules produced.
- Current radical population.

Do not display these counters permanently unless useful.

## 14.2 Overall equation discovery

Provide an optional Combine Equations activity.

Allow students to cancel the radical species that appear on both sides of the propagation equations.

The resulting net equation should be:

CH₄ + Cl₂ → CH₃Cl + HCl

Explain that the radical intermediates participate in the mechanism but do not appear in the net equation for the completed propagation cycle.

---

# 15. TERMINATION — INTERACTIVE RADICAL RECOMBINATION

Termination should be a genuinely interactive molecular investigation.

The teacher should be able to select two radicals and bring them together.

The unpaired electrons should contribute to a new covalent bond.

No new radical should be generated in the simple recombination pathways.

Include all three standard termination reactions for methane chlorination.

## 15.1 Chlorine radical + chlorine radical

Cl• + Cl• → Cl₂

Allow the teacher to:

- Select two chlorine radicals.
- Drag them towards each other.
- Observe their unpaired electrons contributing to a new bond.
- Observe the formation of a chlorine molecule.

The resulting chlorine molecule should have one Cl–Cl covalent bond.

## 15.2 Methyl radical + chlorine radical

CH₃• + Cl• → CH₃Cl

Allow the teacher to bring the methyl radical and chlorine radical together.

Show:

- Appropriate molecular approach.
- Gradual C–Cl bond formation.
- Restoration of tetrahedral carbon geometry.
- Formation of chloromethane.
- Removal of the two radical species from the radical population.

## 15.3 Methyl radical + methyl radical

CH₃• + CH₃• → C₂H₆

Allow the teacher to bring two methyl radicals together.

Show:

- Appropriate alignment of the radical carbon atoms.
- Formation of a carbon–carbon sigma bond.
- Continuous geometry adjustment at both carbon atoms.
- Formation of ethane.

The resulting ethane must contain:

- Two carbon atoms.
- Six hydrogen atoms.
- One carbon–carbon single bond.

Both carbon atoms must have appropriate tetrahedral geometry.

## 15.4 Manual termination control

Do not provide termination only as a list of equations.

Students should be able to discover the product by choosing and combining radical species.

Provide optional prediction prompts:

"What product will form if these two radicals combine?"

"Will another radical be produced?"

"Why does this reaction terminate a radical chain?"

## 15.5 Scientific interpretation

Explain that a termination step removes radical species without generating replacement radicals.

A single termination event does not necessarily stop the entire reaction mixture if other radicals remain.

The overall radical chain reaction ceases when active radical chains are no longer sustained.

---

# 16. RADICAL REACTION SANDBOX

Provide an optional Explore Radicals mode within the Free Radical Substitution tab.

Do not make it a separate main tab.

Allow students to work with a small collection of chemically relevant species:

- Methane.
- Chlorine.
- Chlorine radicals.
- Methyl radicals.
- Chloromethane.
- Hydrogen chloride.
- Ethane.

Students should be able to select and drag species towards one another.

The reaction engine should determine whether a supported elementary pathway exists.

Examples:

- Chlorine radical + methane: hydrogen abstraction.
- Methyl radical + chlorine: chlorine transfer.
- Chlorine radical + chlorine radical: termination.
- Methyl radical + chlorine radical: termination.
- Methyl radical + methyl radical: termination.

Unsupported interactions should not produce arbitrary chemical products.

Do not allow students to create chemically invalid molecules simply by overlapping atoms.

Provide a compact explanation when no supported pathway is available.

Make it clear that the sandbox represents a curated set of reaction pathways, not an unrestricted chemical reaction predictor.

---

# 17. CHAIN REACTION VIEW — OPTIONAL PARTICLE-LEVEL INVESTIGATION

The main workspace should remain focused on individual molecular mechanisms.

However, provide an optional Chain Reaction View to help students understand how many elementary reactions collectively produce a macroscopic reaction.

## 17.1 Initial particle population

Display a limited population of:

- Alkane molecules.
- Halogen molecules.

Initially, there should be no radicals unless explicitly introduced.

Allow the teacher to activate the virtual UV source.

Generate radicals through supported initiation events.

## 17.2 Particle interactions

Allow particles to move through the conceptual reaction environment.

Represent:

- Initiation.
- Propagation.
- Termination.

The model should conserve atoms and track molecular identities.

Do not create reactant molecules automatically after they are consumed unless an explicitly labelled continuous-feed mode is enabled.

Do not silently replenish chlorine or methane.

## 17.3 Chain propagation

Highlight selected radical reaction events.

Allow the teacher to pause the particle simulation and select a reaction event.

When selected, enlarge that event into the main detailed 3D molecular workspace.

This should connect the microscopic mechanism with the larger reaction system.

## 17.4 Optional population graph

Provide an optional graph showing changes in:

- Alkane population.
- Halogen population.
- Halogenoalkane population.
- Hydrogen halide population.
- Radical population.

Graphs must be generated from actual simulated reaction events.

Do not display predetermined curves unrelated to the simulation state.

## 17.5 UV intensity investigation

Allow optional adjustment of the conceptual initiation frequency.

Explain that increasing absorbed light intensity may increase radical generation under appropriate conditions.

Do not imply that reaction rate must always increase linearly with light intensity.

Radical termination and other kinetic effects may alter the relationship.

When UV is switched off, allow existing radicals to continue reacting until they are consumed through termination or other supported pathways.

Do not instantly remove every radical when the lamp is switched off.

## 17.6 Scientific limitations

Clearly label this particle-level environment as a qualitative or simplified stochastic educational model unless validated kinetic parameters are implemented.

Do not claim quantitative reaction-rate predictions from arbitrary collision probabilities.

---

# 18. MULTIPLE SUBSTITUTION — CHLORINATION OF METHANE

This is an important learning objective.

Students should understand that the chloromethane produced during the reaction can undergo further substitution.

Provide an optional Further Substitution investigation.

## 18.1 Substitution sequence

Include:

CH₄ → CH₃Cl → CH₂Cl₂ → CHCl₃ → CCl₄

The corresponding compounds are:

- Methane.
- Chloromethane.
- Dichloromethane.
- Trichloromethane.
- Tetrachloromethane.

Display the molecular names and formulas in a compact information area.

## 18.2 Interactive further substitution

Allow the teacher to select chloromethane as the next substrate.

Drag a chlorine radical towards one of its remaining hydrogen atoms.

Demonstrate:

Cl• + CH₃Cl → HCl + •CH₂Cl

Then:

•CH₂Cl + Cl₂ → CH₂Cl₂ + Cl•

Allow the teacher to repeat the process for further substitution.

Each stage must use the same validated radical mechanism architecture.

## 18.3 Atom conservation

Every substitution must replace one hydrogen atom with one chlorine atom.

Do not accidentally add chlorine without removing the corresponding hydrogen.

Track the hydrogen atom into the hydrogen chloride product.

Validate all formulas and structures.

## 18.4 Final substitution limit

Tetrachloromethane contains no carbon-bound hydrogen atoms.

The ordinary hydrogen-abstraction substitution sequence cannot continue beyond this point.

Do not allow an additional chlorine atom to attach to its carbon.

## 18.5 Product mixtures

Explain that radical chlorination can produce mixtures of products because further substitution may occur.

Do not imply that every methane molecule necessarily progresses through all four substitutions.

The product distribution depends on reaction conditions, reactant proportions, conversion and relative reactivities.

Excess methane and controlled conversion can favor monosubstitution, but do not guarantee a completely pure product.

Do not invent experimental product percentages.

---

# 19. REACTION EXAMPLES

Provide a compact substrate and halogen selector.

Use curated, scientifically validated examples.

## 19.1 Core examples

Include:

- Methane + chlorine.
- Ethane + chlorine.
- Propane + chlorine.
- Butane + chlorine.
- 2-Methylpropane + chlorine.
- Suitable corresponding bromination examples.

Methane chlorination should remain the default.

## 19.2 Ethane

Demonstrate that all hydrogen positions are equivalent for the purpose of constitutional monosubstitution products.

The monosubstitution product is chloroethane.

## 19.3 Propane

Demonstrate two distinct hydrogen environments:

- Primary hydrogen atoms.
- Secondary hydrogen atoms.

Possible monochlorination products:

- 1-Chloropropane.
- 2-Chloropropane.

Allow the teacher to drag the chlorine radical towards either type of hydrogen.

The selected hydrogen position must determine the resulting radical and substitution product.

Do not randomly select the product after the student has explicitly chosen a hydrogen atom.

## 19.4 Butane

Demonstrate the formation of:

- 1-Chlorobutane.
- 2-Chlorobutane.

Explain equivalent hydrogen positions and distinct substitution sites.

Provide optional stereochemical exploration for 2-chlorobutane.

## 19.5 2-Methylpropane

Demonstrate primary and tertiary hydrogen environments.

Possible monosubstitution products:

- 1-Chloro-2-methylpropane.
- 2-Chloro-2-methylpropane.

Allow students to investigate how radical stability and hydrogen environment influence selectivity.

## 19.6 Additional examples

Include suitable examples involving:

- Pentane.
- Cyclohexane.
- Other small alkanes.

Only include additional examples when their molecular structures, equivalent hydrogen positions and reaction products have been validated.

Do not overcrowd the example selector.

Use a small curated core library with optional further examples.

---

# 20. HYDROGEN ENVIRONMENTS AND SELECTIVITY

Provide an optional Selectivity investigation.

This should help students understand why different substitution products may form in unequal amounts.

## 20.1 Hydrogen classification

Allow students to select individual hydrogen atoms.

Identify whether the hydrogen is attached to:

- A primary carbon.
- A secondary carbon.
- A tertiary carbon.

Classify the hydrogen according to the carbon to which it is bonded.

Do not classify hydrogen atoms according to their spatial position on the screen.

## 20.2 Equivalent hydrogen positions

Highlight constitutionally equivalent hydrogen positions.

For propane:

- Six primary hydrogens.
- Two secondary hydrogens.

For 2-methylpropane:

- Nine primary hydrogens.
- One tertiary hydrogen.

Use molecular connectivity and symmetry-aware analysis.

For more complex examples, distinguish constitutional equivalence from stereochemical equivalence where necessary.

## 20.3 Radical stability

Show the radicals formed after abstraction of different hydrogen atoms.

Compare:

- Methyl radical.
- Primary alkyl radical.
- Secondary alkyl radical.
- Tertiary alkyl radical.

For simple comparable alkyl radicals, explain the general stability trend:

Tertiary > Secondary > Primary > Methyl

Discuss hyperconjugation and electronic effects through optional explanations.

Do not confuse radical stability with carbocation stability.

Do not imply that radical stability alone determines every product ratio.

## 20.4 Statistical versus chemical factors

Allow students to investigate two contributing factors:

1. Number of equivalent hydrogen atoms.
2. Relative reactivity of each hydrogen environment.

Provide an optional product-distribution calculator using:

Relative product contribution = Number of equivalent hydrogens × Relative reactivity per hydrogen

Normalize the contributions to obtain illustrative product proportions.

If relative reactivity values are provided, use reputable scientific data with stated conditions or clearly label them as hypothetical teaching values.

Do not present one universal set of relative reactivity values as valid at all temperatures and conditions.

## 20.5 Interactive product prediction

Allow students to:

- Identify equivalent hydrogen environments.
- Predict possible constitutional products.
- Count the relevant hydrogen atoms.
- Compare statistical expectations with selectivity-weighted expectations.

Use actual molecular structures rather than only numerical exercises.

---

# 21. CHLORINATION VERSUS BROMINATION

Provide an optional contextual comparison.

Do not create another main tab.

Allow students to switch between chlorine and bromine while investigating the same alkane.

## 21.1 Bromination mechanism

Use the corresponding radical chain mechanism.

For methane:

Initiation:

Br₂ → 2Br•

Propagation 1:

Br• + CH₄ → HBr + CH₃•

Propagation 2:

CH₃• + Br₂ → CH₃Br + Br•

Termination:

Br• + Br• → Br₂

CH₃• + Br• → CH₃Br

CH₃• + CH₃• → C₂H₆

Use scientifically appropriate reaction conditions.

## 21.2 Relative reactivity

Explain that alkane bromination is generally less reactive and more selective than chlorination under comparable radical halogenation conditions.

Do not represent this difference merely by slowing down an animation.

Connect the difference to the energetics of hydrogen abstraction.

## 21.3 Hydrogen-abstraction energetics

Provide an optional qualitative explanation:

- Hydrogen abstraction by chlorine radicals is often exothermic for ordinary alkane C–H bonds.
- Hydrogen abstraction by bromine radicals is generally endothermic for ordinary alkane C–H bonds.
- Bromination is more sensitive to differences in the stability of the developing alkyl radical.

Where appropriate, introduce the Hammond postulate as an optional advanced explanation.

Use scientifically appropriate examples and qualifications.

Do not imply that every individual chlorine abstraction reaction is exothermic under all circumstances.

## 21.4 Fluorination and iodination

Provide a short optional explanation of why direct radical fluorination and iodination are not standard equivalents of ordinary alkane chlorination and bromination.

Explain qualitatively:

- Fluorination can be extremely vigorous and difficult to control.
- Direct iodination of ordinary alkanes is generally unfavorable under standard radical substitution conditions.

Do not include practical procedures for carrying out hazardous fluorination.

Keep the main interactive examples focused on chlorination and bromination.

---

# 22. OPTIONAL STEREOCHEMISTRY INVESTIGATION

Connect relevant concepts to Isomerism Explorer.

For suitable examples, demonstrate that an approximately planar alkyl radical can undergo bond formation from either accessible face.

For example, substitution at a secondary carbon of butane can produce 2-chlorobutane with a stereogenic centre.

Allow students to:

- Inspect the radical geometry.
- Approach from one face.
- Observe product formation.
- Return to the radical state.
- Approach from the opposite face.
- Compare the resulting stereochemical products.

Use genuine 3D molecular manipulation.

Validate the resulting stereochemical configurations.

Explain that in an ideal achiral reaction environment, equivalent pathways leading to enantiomers are expected to have equal probabilities.

Do not imply that all radical substitution reactions generate stereogenic centres.

Do not assume equal stereochemical outcomes when existing stereogenic centres or other asymmetric environments make the pathways inequivalent.

Keep this investigation optional.

---

# 23. ELECTRON REPRESENTATION AND RADICAL DOTS

Scientific electron accounting is essential.

## 23.1 Electron overlays

Provide optional representations of:

- Bonding electron pairs.
- Lone pairs.
- Unpaired electrons.
- Formal charges.

Electron markers should remain attached to the appropriate conceptual molecular features during rotation.

Use consistent colors and symbols.

## 23.2 Radical dots

Display radical dots near the appropriate atom.

Examples:

Cl•

Br•

CH₃•

C₂H₅•

Ensure the radical dot identifies the atom or region associated with the unpaired electron.

Do not display a radical dot as an additional atom.

## 23.3 Distinguish radicals and ions

Clearly distinguish:

- Cl• — chlorine radical.
- Cl⁻ — chloride ion.
- CH₃• — methyl radical.
- CH₃⁺ — methyl carbocation.
- CH₃⁻ — methyl carbanion.

Provide optional comparison of electron counts and formal charges.

Do not imply that all radicals are electrically neutral; the selected introductory radicals are neutral, but radical ions also exist.

## 23.4 Electron animation

Electron movement should be represented as a conceptual accounting model.

Do not portray electrons as classical particles following exact physical trajectories around the molecule.

The fishhook arrows represent formal single-electron redistribution during a mechanism.

---

# 24. INTERACTIVE FISHHOOK-ARROW MECHANISM

Provide an optional Draw Arrows mode.

Students should be able to construct the radical mechanism themselves.

## 24.1 Interaction

Allow students to:

- Select a bonding electron pair.
- Select an unpaired electron.
- Draw a single-headed curly arrow.
- Draw a full-headed curly arrow where appropriate in the Bond Fission investigation.
- Choose the correct destination.
- Remove incorrect arrows.
- Submit the current elementary step.

## 24.2 Validation

Validate:

- Electron source.
- Electron destination.
- Number of electrons represented.
- Arrow direction.
- Bond formation.
- Bond breaking.
- Resulting radical location.
- Formal charges.
- Atom conservation.
- Electron conservation.

Do not accept a full-headed arrow when the selected transformation requires single-electron accounting.

For a concerted elementary radical step, require the complete chemically consistent set of electron movements.

Do not execute individual arrows as independent completed chemical reactions.

## 24.3 Feedback

Provide concise feedback.

Examples:

"Homolytic fission assigns one bonding electron to each atom."

"A fishhook arrow represents one electron."

"The chlorine radical abstracts hydrogen rather than directly replacing hydrogen in one elementary step."

"The second propagation step regenerates a chlorine radical."

"This recombination consumes two radicals without generating a replacement radical."

Keep feedback compact and contextual.

## 24.4 Conventional 2D mechanisms

Provide an optional Show 2D Mechanism control.

Display standard structural formulas, radical dots and appropriate fishhook arrows suitable for examination practice.

Synchronize the 2D mechanism with the selected 3D reaction state.

Do not permanently display the 2D mechanism beside the 3D workspace.

---

# 25. OPTIONAL ORBITAL VISUALIZATION

Provide a compact Show Orbitals control.

The orbital visualization should enhance understanding without cluttering the default screen.

## 25.1 Halogen molecule

Where scientifically appropriate, show a qualitative representation of:

- The halogen–halogen sigma bonding interaction.
- The corresponding antibonding interaction.
- Photochemical excitation and bond dissociation as an optional conceptual explanation.

Do not imply that the complete photochemistry of every halogen molecule can be represented by one universal orbital-transition diagram.

## 25.2 Methyl radical

Display a qualitative singly occupied p orbital perpendicular to the approximately planar sigma framework.

Clearly distinguish:

- The orbital shape.
- Orbital phase.
- Single occupancy.

Do not depict one electron in each p-orbital lobe.

The two lobes are parts of one orbital.

## 25.3 Radical recombination

Where useful, show the qualitative interaction between singly occupied orbitals during new bond formation.

Use appropriate orbital orientation.

Do not present decorative overlapping spheres as scientifically validated molecular orbitals.

## 25.4 Optional controls

Provide:

- Orbital visibility.
- Transparency.
- Phase-color visibility.
- Electron occupancy labels.

Orbital phase colors must not be described as electrical charges.

Clearly identify idealized orbital illustrations.

---

# 26. OPTIONAL ENERGY PROFILES

Energy profiles must remain optional.

Provide a compact Energy Profile button.

Allow the teacher to reveal an energy diagram corresponding to the selected elementary reaction.

## 26.1 Initiation

Represent the energy requirement associated with homolytic bond dissociation.

Distinguish photochemical excitation from an ordinary ground-state thermal reaction coordinate.

Do not automatically represent photon absorption using a conventional thermal activation-energy hump if that is scientifically misleading.

Use a suitable qualitative photochemical representation or a bond-dissociation energy diagram.

## 26.2 Propagation 1

Display a suitable qualitative energy profile for hydrogen abstraction.

Show:

- Reactants.
- Activation barrier.
- Transition state.
- Products.

Synchronize the reaction-coordinate marker with manual molecular manipulation.

## 26.3 Propagation 2

Display a suitable energy profile for halogen transfer.

Show the relationship between bond breaking and bond formation.

Do not assume that every propagation step has the same activation energy or reaction enthalpy.

## 26.4 Termination

Explain that radical recombination is often energetically favorable.

Do not invent a large activation barrier for a process that may have little or no intrinsic barrier along an appropriate pathway.

Distinguish intrinsic reaction energetics from collisional and environmental effects.

## 26.5 Chlorination and bromination comparison

Provide optional side-by-side qualitative profiles for hydrogen abstraction.

Explain differences in energetics and selectivity.

Do not compare numerical activation energies unless reliable data are available.

## 26.6 Numerical data

If quantitative bond energies or reaction enthalpies are provided:

- Use reputable scientific sources.
- State units.
- Identify whether values are average bond enthalpies or specific bond-dissociation energies.
- Explain the limitations of estimates based on average bond enthalpies.

Do not fabricate numerical values.

---

# 27. OPTIONAL REACTION CONDITIONS

Provide a compact Reaction Conditions menu.

Include relevant factors:

- Halogen identity.
- Alkane identity.
- UV irradiation.
- Temperature.
- Reactant proportions.
- Extent of conversion.

Keep this menu closed by default.

## 27.1 Temperature

Explain qualitatively that temperature influences reaction rates and may affect product selectivity.

Do not treat animation playback speed as equivalent to chemical reaction rate.

## 27.2 Reactant proportions

Allow an optional conceptual investigation of alkane-to-halogen proportions.

Explain how excess alkane and controlled conversion can help favor monosubstitution.

Do not claim that changing proportions guarantees one exclusive product.

## 27.3 Light intensity

Distinguish light intensity from photon energy.

Higher intensity means more incident photons per unit time under comparable wavelength conditions.

The number of absorbed photons also depends on the system.

## 27.4 Oxygen and radical inhibition

Provide an optional advanced explanation that oxygen and radical scavengers can interfere with radical chain reactions.

If oxygen is represented interactively, use chemically validated radical-trapping pathways.

Do not simply delete radicals when they encounter oxygen.

Do not expand this into a full atmospheric chemistry or combustion simulation.

---

# 28. COMPACT MOLECULAR INFORMATION

Below the main molecular workspace, provide a compact information area.

Display relevant details such as:

- Current reaction stage.
- Reactant names.
- Product names.
- Molecular formulas.
- Elementary reaction equation.
- Overall reaction equation.

For example:

Stage: Propagation 1 — Hydrogen abstraction

Cl• + CH₄ → HCl + CH₃•

Product species: Hydrogen chloride and methyl radical.

Do not display lengthy theoretical notes beneath every molecular model.

Additional explanations should be available through More Info.

A short optional Key Takeaway may summarize the current stage.

For example:

"One radical is consumed and another is generated, allowing the chain reaction to continue."

---

# 29. GUIDED DISCOVERY AND PRACTICE

Provide optional learning challenges.

Do not interrupt the teacher's manual demonstration with compulsory quizzes.

Suggested activities:

- Predict the products of homolytic fission.
- Predict the products of heterolytic fission.
- Identify a radical.
- Distinguish a radical from an ion.
- Choose the correct arrow type.
- Initiate chlorine radical formation.
- Abstract a hydrogen atom from methane.
- Identify the radical formed.
- Complete the second propagation step.
- Explain radical regeneration.
- Combine two radicals to produce a termination product.
- Predict all three standard termination reactions.
- Identify equivalent hydrogen environments.
- Predict possible monosubstitution products.
- Compare chlorination and bromination selectivity.
- Investigate further substitution.
- Construct the complete mechanism.

Provide meaningful scientific feedback rather than only marking answers correct or incorrect.

Avoid excessive gamification.

---

# 30. TEACHER PRESENTATION MODE

This simulation must be particularly effective for live classroom teaching.

Provide fullscreen or Presentation Mode.

When activated:

- Maximize the molecular workspace.
- Hide optional panels.
- Collapse unnecessary menus.
- Retain essential interaction controls.
- Preserve the current reaction state.
- Maintain readable labels.

The teacher should be able to perform the following complete demonstration manually:

1. Display a chlorine molecule.
2. Reveal the bonding electron pair.
3. Apply virtual UV radiation.
4. Control homolytic bond cleavage.
5. Inspect the two chlorine radicals.
6. Drag one chlorine radical towards methane.
7. Stop during hydrogen abstraction.
8. Inspect the partial bonds.
9. Continue to form hydrogen chloride and a methyl radical.
10. Rotate and inspect the methyl radical.
11. Reveal its singly occupied p orbital.
12. Drag the methyl radical towards chlorine.
13. Stop during chlorine transfer.
14. Continue to form chloromethane.
15. Identify the regenerated chlorine radical.
16. Repeat the propagation cycle.
17. Select two radicals.
18. Bring them together.
19. Observe termination.
20. Reveal the complete conventional mechanism.

The teacher must control the pace of every molecular transformation.

Automatic playback may be provided as an optional convenience, but it must never replace manual interaction.

---

# 31. TECHNICAL ARCHITECTURE

Reuse or extend the shared reaction mechanism engine developed for nucleophilic substitution.

Do not build a completely unrelated animation system if the existing infrastructure can be extended reliably.

## 31.1 Molecular data model

Maintain:

- Persistent atom identifiers.
- Element identities.
- Three-dimensional coordinates.
- Bond connectivity.
- Bond orders.
- Formal charges.
- Lone-pair information.
- Unpaired-electron information.
- Radical-site information.
- Molecular formula.
- Molecular identity.
- Stereochemical configuration.
- Current reaction state.

Support radical species explicitly.

Do not represent radicals as ordinary closed-shell molecules with a decorative dot added afterward.

## 31.2 Electron accounting

Extend the reaction engine to support:

- Single-electron movement.
- Electron-pair movement.
- Homolytic bond cleavage.
- Heterolytic bond cleavage.
- Radical formation.
- Radical transfer.
- Radical recombination.

Ensure that stable chemical connectivity is distinct from transitional partial-bond visualization.

## 31.3 Reaction pathway definitions

Each supported elementary reaction should define:

- Reactant species.
- Product species.
- Participating atoms.
- Forming bonds.
- Breaking bonds.
- Electron redistribution.
- Radical-site changes.
- Formal-charge changes.
- Appropriate approach geometry.
- Reference molecular geometries.
- Reaction-coordinate intervals.
- Optional transition-state representation.
- Optional energy data.
- Scientific validation notes.

Use a data-driven architecture.

Avoid hardcoding every molecule as a completely independent animation.

## 31.4 Authoritative reaction state

Maintain one authoritative reaction state controlling:

- Molecular geometry.
- Bond visualization.
- Electron visualization.
- Radical dots.
- Formal charges.
- Reaction-stage labels.
- Reaction equations.
- Optional energy-profile markers.
- Optional 2D mechanisms.
- Product population.

All representations must remain synchronized.

## 31.5 Geometry transformations

Use scientifically constrained geometry interpolation.

For methane hydrogen abstraction:

Tetrahedral methane → Approximately planar methyl radical.

For methyl radical halogen transfer:

Approximately planar methyl radical → Tetrahedral chloromethane.

For methyl radical recombination:

Two approximately planar radical centres → Two tetrahedral carbon centres in ethane.

Preserve retained molecular connectivity and atom identity.

Do not simply rotate or replace complete molecules to imitate geometry changes.

## 31.6 Manual interaction mapping

Support two interaction phases:

**Free exploration:** Molecules can be moved independently.

**Constrained reaction progression:** Suitable molecular manipulation controls the selected reaction coordinate.

Transition smoothly between these phases.

Do not teleport molecules into predetermined product positions.

Do not allow arbitrary dragging to produce chemically invalid structures.

## 31.7 Reaction-event tracking

For the optional chain-reaction environment, maintain an event history.

Each event should record:

- Participating species.
- Reaction type.
- Reactant identities.
- Product identities.
- Atom correspondence.
- Radical population change.
- Current simulated time, if applicable.

Use these actual events to generate population graphs and counters.

## 31.8 Future extensibility

Design the engine so it can later support:

- Radical addition.
- Radical polymerization.
- Radical reactions in atmospheric chemistry.
- Other organic reaction mechanisms.

Do not implement these additional reaction families in the current simulation.

---

# 32. SCIENTIFIC MISCONCEPTIONS TO PREVENT

Ensure that the simulation does not reinforce the following misconceptions:

- Homolytic fission produces two ions.
- Heterolytic fission assigns one electron to each atom.
- All radicals carry a negative charge.
- All radicals carry a positive charge.
- Every radical contains an empty orbital.
- A radical dot represents an additional atom.
- A fishhook arrow represents two electrons.
- A full-headed curly arrow represents one electron.
- UV radiation physically cuts molecules.
- UV radiation is a chemical catalyst.
- Every propagation step requires a new photon.
- A chlorine radical directly replaces hydrogen in one elementary step.
- Hydrogen abstraction removes a proton.
- The methyl radical has four ordinary covalent bonds.
- The methyl radical has an empty p orbital.
- Radical propagation continuously increases the number of radicals in each elementary step.
- Propagation consumes radicals without generating replacement radicals.
- Termination generates replacement radicals.
- One termination event necessarily stops the entire reaction mixture.
- Chlorination always produces only one product.
- Methane always undergoes complete substitution.
- Chlorination and bromination have identical selectivity.
- Product ratios depend only on the number of hydrogen atoms.
- Product ratios depend only on radical stability.
- Every alkane radical has identical geometry.
- Every collision results in a chemical reaction.
- Higher UV intensity means higher photon energy.
- Animation speed represents a measured reaction rate.
- Transition states are stable intermediates.
- Pausing a molecular transformation physically stabilizes a transition state.

Scientific accuracy must be built into the reaction engine and molecular interactions.

Do not rely solely on explanatory text to correct inaccurate visuals.

---

# 33. SCIENTIFIC VALIDATION

Before accepting any reaction example, verify:

## Molecular structure

- Correct atom count.
- Correct molecular formula.
- Correct connectivity.
- Correct bond orders.
- Appropriate valency.
- Appropriate molecular geometry.
- Correct formal charges.
- Correct radical locations.
- Correct IUPAC names.

## Reaction conservation

Verify conservation of:

- Each chemical element.
- Total atom count.
- Overall electrical charge.
- Total electron count.
- Appropriate reaction stoichiometry.

## Radical accounting

For the core methane chlorination mechanism, verify:

- Initiation generates two radicals from one non-radical chlorine molecule.
- Each propagation step consumes one radical and generates one radical.
- Each standard termination recombination consumes two radicals and generates no replacement radical.

## Electron movement

Verify:

- Correct fishhook-arrow origins.
- Correct arrow destinations.
- Correct single-electron redistribution.
- Correct full-headed arrows for heterolytic fission.
- Appropriate simultaneous electron movements.

## Scientific data

Do not invent:

- Bond-dissociation energies.
- Activation energies.
- Rate constants.
- Photochemical absorption thresholds.
- Reaction yields.
- Product distributions.
- Radical lifetimes.
- Relative reactivity values.
- Quantum yields.

Use reliable sources when numerical data are included.

Otherwise, clearly identify the model as qualitative or illustrative.

---

# 34. ACCEPTANCE TESTS — BOND FISSION

Verify that:

1. The Bond Fission tab is concise and independently usable.
2. Chlorine contains two correctly bonded chlorine atoms.
3. The bonding electron pair is represented correctly.
4. Homolytic fission assigns one electron to each fragment.
5. Two neutral chlorine radicals are generated.
6. Each chlorine radical has the correct electron accounting.
7. Fishhook arrows are used correctly.
8. Heterolytic fission assigns both bonding electrons to one fragment.
9. The resulting formal charges are correct.
10. Full-headed curly arrows are used correctly.
11. The teacher can manually control bond separation.
12. The teacher can pause and inspect the molecular state.
13. Radicals and ions are visually distinguishable.
14. Atom and charge conservation are maintained.
15. The optional comparison functions correctly.

---

# 35. ACCEPTANCE TESTS — INITIATION

Verify that:

1. The virtual UV source functions correctly.
2. Photon absorption is represented conceptually and accurately.
3. The Cl–Cl bond undergoes homolytic fission.
4. Two chlorine radicals are generated.
5. No incorrect ionic charges appear.
6. The user can stop and inspect the radicals.
7. The radicals remain available for subsequent reactions.
8. Initiation does not automatically force the simulation into propagation.
9. Switching off UV does not automatically destroy existing radicals.
10. The optional explanation distinguishes photon energy from intensity.

---

# 36. ACCEPTANCE TESTS — PROPAGATION

Verify that:

1. Methane contains one carbon and four hydrogen atoms.
2. Methane has appropriate tetrahedral geometry.
3. The chlorine radical can be freely dragged.
4. The selected hydrogen atom determines the abstraction pathway.
5. Hydrogen abstraction is represented continuously.
6. The C–H bond breaks appropriately.
7. The H–Cl bond forms appropriately.
8. The hydrogen atom retains its identity.
9. The methyl radical contains one carbon and three hydrogen atoms.
10. The methyl radical has approximately planar geometry.
11. The methyl radical contains an unpaired electron.
12. No incorrect carbocation is generated.
13. Fishhook arrows are correct.
14. The methyl radical can be dragged towards chlorine.
15. C–Cl bond formation and Cl–Cl bond breaking are synchronized.
16. Chloromethane has correct tetrahedral geometry.
17. A chlorine radical is regenerated.
18. The regenerated radical can initiate another propagation cycle.
19. The user can stop, rotate and continue each molecular transformation.
20. No additional UV photon is required for each propagation step.
21. Atoms, electrons and overall charge are conserved.

---

# 37. ACCEPTANCE TESTS — TERMINATION

Verify that:

1. Two chlorine radicals can be manually combined.
2. The product is Cl₂.
3. A methyl radical and chlorine radical can be manually combined.
4. The product is CH₃Cl.
5. Two methyl radicals can be manually combined.
6. The product is C₂H₆.
7. Ethane contains two carbon atoms and six hydrogen atoms.
8. Appropriate molecular geometry is maintained.
9. Each standard recombination consumes two radicals.
10. No replacement radical is generated.
11. Electron accounting is correct.
12. Unsupported molecular combinations do not produce invalid products.

---

# 38. ACCEPTANCE TESTS — FURTHER INVESTIGATIONS

Verify that:

- Chloromethane can undergo further substitution.
- Dichloromethane, trichloromethane and tetrachloromethane are represented correctly.
- No additional hydrogen abstraction is permitted from tetrachloromethane.
- Propane produces the correct constitutional monosubstitution products.
- Butane produces the correct constitutional monosubstitution products.
- 2-Methylpropane produces the correct constitutional monosubstitution products.
- Equivalent hydrogen positions are identified correctly.
- Primary, secondary and tertiary hydrogen environments are classified correctly.
- Chlorination and bromination are distinguished scientifically.
- Product distributions are not fabricated.
- Stereochemical outcomes are validated where included.
- Optional graphs reflect actual simulation events.

---

# 39. ACCEPTANCE TESTS — USER EXPERIENCE

Verify that:

- Only two main tabs are present.
- Bond Fission remains a small introductory investigation.
- Free Radical Substitution is the main learning environment.
- The molecular workspace dominates the screen.
- All primary molecular models are genuinely 3D.
- Manual molecular manipulation is the default.
- The teacher can control reaction progression without pressing Play.
- Molecular rotation does not accidentally advance the reaction.
- Opening optional information does not reset the reaction.
- Energy profiles remain optional.
- Key takeaways remain optional.
- The interface contains no permanent Key Tools panel.
- The interface remains uncluttered.
- Fullscreen mode preserves the investigation.
- Controls work on ordinary school computers.
- Touch interactions are usable.
- No curriculum-specific labels appear.
- No nonfunctional placeholder controls remain.

---

# 40. PERFORMANCE AND ACCESSIBILITY

Optimize the simulation for ordinary school laptops, desktops and tablets.

Ensure:

- Smooth molecular dragging.
- Responsive molecular selection.
- Efficient rendering.
- Stable reaction-coordinate manipulation.
- Appropriate GPU resource management.
- Responsive layout.
- Readable labels.
- Keyboard navigation.
- Accessible controls.
- Reduced-motion options.
- Alternatives to color-only feedback.
- Alternative reaction-coordinate controls for users unable to perform precise dragging.

Avoid unnecessary scene rebuilding during every drag event.

Do not compromise scientific geometry for decorative performance effects.

---

# 41. RECOMMENDED IMPLEMENTATION SEQUENCE

Implement and validate the simulation progressively.

## Stage 1 — Shared infrastructure

Develop:

- Two-tab navigation.
- Genuine 3D molecular workspace.
- Radical-aware molecular data model.
- Manual molecular dragging.
- Compact interface.

## Stage 2 — Bond Fission

Develop:

- Homolytic fission.
- Heterolytic fission.
- Electron allocation.
- Radical and ion representation.
- Correct arrow conventions.

Keep this stage concise.

## Stage 3 — Initiation

Develop:

- Virtual UV interaction.
- Chlorine bond cleavage.
- Radical generation.
- Manual inspection.

## Stage 4 — Propagation

Develop:

- Chlorine radical hydrogen abstraction.
- Methyl radical formation.
- Chlorine transfer.
- Chloromethane formation.
- Radical regeneration.
- Repeatable propagation cycles.

Perfect the manual drag-and-react system before adding advanced features.

## Stage 5 — Termination

Develop:

- Chlorine radical recombination.
- Methyl and chlorine radical recombination.
- Methyl radical recombination.
- Interactive product discovery.

## Stage 6 — Additional reaction examples

Develop:

- Ethane.
- Propane.
- Butane.
- 2-Methylpropane.
- Bromination.
- Multiple substitution.

## Stage 7 — Optional investigations

Develop:

- Selectivity.
- Product prediction.
- Chain Reaction View.
- Energy profiles.
- Orbital overlays.
- Draw Arrows mode.
- Supplementary 2D mechanisms.

## Stage 8 — Final refinement

Complete:

- Scientific validation.
- Interaction testing.
- Interface simplification.
- Accessibility.
- Performance optimization.
- Teacher presentation mode.

Do not attempt every optional feature simultaneously at the expense of the primary molecular interaction.

---

# 42. INDEPENDENT PEDAGOGICAL AND TECHNICAL REVIEW

Before finalizing the simulation, evaluate it from the perspective of:

- A student encountering radical chemistry for the first time.
- An experienced chemistry teacher.
- A molecular visualization specialist.
- A software engineer.

Ask yourself:

- Can students immediately understand the difference between homolytic and heterolytic fission?
- Can the teacher physically control radical formation?
- Can students see where the unpaired electron comes from?
- Is hydrogen abstraction genuinely interactive?
- Can the teacher observe tetrahedral-to-planar geometry changes?
- Can students observe radical regeneration?
- Does the simulation clearly communicate why propagation is a chain reaction?
- Can students discover termination products by combining radicals?
- Are all electron movements scientifically correct?
- Are the optional investigations useful rather than distracting?
- Does the main workspace remain sufficiently large?
- Can the existing reaction engine be improved through this implementation?

Merge your own ideas with the requirements of this prompt.

If you identify a more effective learning sequence, interaction design or architecture, implement it where appropriate.

Do not add features merely because they are technically possible.

Every feature should have a clear learning purpose.

---

# 43. FINAL DELIVERY REPORT

After implementation, provide a concise report describing:

- Implemented investigations.
- Existing components reused.
- New reaction-engine functionality.
- Scientific validation methods.
- Supported molecular examples.
- Interaction design decisions.
- Tests completed.
- Known scientific limitations.
- Known technical limitations.
- Unsupported reaction combinations.
- Incomplete features.
- Significant improvements or deviations from this prompt.

Do not claim that a feature has been implemented unless it has been tested.

Preserve all unrelated existing e-Lab.school functionality.

---

# 44. NON-NEGOTIABLE REQUIREMENTS

**1. The simulation must contain only two main tabs: Bond Fission and Free Radical Substitution.**

**2. Bond Fission must remain a concise introductory investigation.**

**3. Both homolytic and heterolytic fission must be represented accurately.**

**4. All primary molecular models must be genuinely three-dimensional and interactively rotatable.**

**5. Manual molecular manipulation must be the default.**

**6. Students must be able to observe the allocation of bonding electrons during bond cleavage.**

**7. Initiation must demonstrate radical formation through homolytic fission.**

**8. Students must be able to physically drag a chlorine radical towards an alkane and control hydrogen abstraction.**

**9. The geometry transformation from tetrahedral methane to approximately planar methyl radical must be continuous and visible.**

**10. Students must be able to drag the methyl radical towards a chlorine molecule and observe chlorine transfer.**

**11. Radical regeneration must be clearly demonstrated.**

**12. The regenerated radical must be available for another propagation cycle.**

**13. All three standard termination pathways must be interactive.**

**14. Fishhook arrows and full-headed curly arrows must be scientifically correct.**

**15. Multiple substitution and the formation of product mixtures must be addressed.**

**16. Relevant alkane examples and chlorination versus bromination selectivity must be included.**

**17. Energy profiles, detailed explanations, orbital overlays and key takeaways must remain optional.**

**18. The molecular workspace must occupy the maximum available screen space.**

**19. Do not substitute prerecorded animations for genuine molecular manipulation.**

**20. Combine your own scientific, pedagogical, technical and UI/UX ideas with this prompt to create the most effective learning experience.**

---

# FINAL VISION

The teacher should be able to stand in front of a classroom, display a chlorine molecule, reveal its bonding electron pair, apply virtual UV radiation and manually demonstrate homolytic fission.

The teacher should then be able to select one chlorine radical, drag it towards methane, stop during hydrogen abstraction, explain the electron movement and observe the formation of an approximately planar methyl radical.

Next, the teacher should be able to drag the methyl radical towards chlorine, observe chloromethane formation and identify the regenerated chlorine radical.

That radical should remain available for another propagation cycle.

Finally, the teacher should be able to bring two radicals together and demonstrate termination.

The students should not merely memorize initiation, propagation and termination equations.

They should discover why these stages occur, where the electrons go, how radicals are regenerated, why the reaction continues and how the chain eventually terminates.

Build a scientifically accurate, visually elegant, genuinely interactive and classroom-ready Free Radical Substitution laboratory for e-Lab.school.