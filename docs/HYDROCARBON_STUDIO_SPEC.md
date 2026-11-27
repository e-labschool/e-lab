# MASTER IMPLEMENTATION PROMPT
## e-Lab.school — Hydrocarbon Studio
### Build, Visualize & Name

## 1. Objective and scope

Create a new interactive organic chemistry simulation within the existing e-Lab.school platform called:

**Hydrocarbon Studio — Build, Visualize & Name**

The simulation must help students understand hydrocarbon structures, construct molecules using an interactive molecular model kit, interpret different structural representations and learn IUPAC nomenclature.

It must be equally useful for teachers demonstrating organic chemistry concepts and students independently exploring and constructing molecules.

The primary learning progression is:

**BUILD → VISUALIZE → REPRESENT → NAME**

Do not overload this simulation with unrelated organic chemistry concepts.

The following topics will be developed as separate simulations later:

- Intermolecular forces.
- Boiling-point trends.
- Molecular polarizability.
- Heating and phase changes.
- Resonance and electron delocalization.
- Detailed aromaticity investigations.
- Organic reaction mechanisms.
- Functional group chemistry.
- Advanced stereoisomerism.
- Spectroscopy.

The current simulation must concentrate on hydrocarbon structure, construction, representation and nomenclature.

---

## 2. Existing e-Lab.school integration

Before implementation, inspect the existing repository and understand:

- Simulation registration architecture.
- Existing simulation engines.
- Existing molecular visualization components.
- Existing 3D rendering libraries.
- Existing geometry and hybridization engines.
- Embedded Learn simulation architecture.
- Fullscreen simulation functionality.
- Existing responsive design system.

Reuse existing components wherever scientifically and technically appropriate.

Create a dedicated Hydrocarbon Studio engine following the established project architecture.

Do not modify unrelated simulations, authentication, database permissions or existing Learn content.

Ensure that Hydrocarbon Studio can be embedded within an existing Learn lesson using the same mechanism as other simulations.

---

## 3. Overall interface design

Use the supplied reference images as interface inspiration.

Do not copy scientific inaccuracies, incorrect molecular structures, formulas or atom counts from the reference images.

Create a premium, clean, professional scientific interface with:

- White or very light neutral background.
- Subtle pastel blue and lavender accents.
- Dark readable text.
- Restrained shadows.
- Compact rounded panels.
- Consistent iconography.
- Large interactive molecular workspace.
- Minimal wasted screen space.
- Responsive controls.
- Clear scientific labels.

Avoid excessive cards, unnecessary decorative elements, large headings and crowded information panels.

The molecular model must remain the main visual focus.

Use the existing e-Lab.school branding.

---

## 4. Main navigation

Provide exactly three primary tabs:

1. Learn
2. Explore & Build
3. Naming Challenge

Each tab must serve a distinct educational purpose.

Only the selected tab should occupy the main workspace.

Do not display all three tabs' content simultaneously as shown in the composite reference image.

Switching between tabs must not reload the entire webpage.

Preserve the selected molecule and relevant workspace state.

If a student constructs a molecule in Explore & Build, allow that molecule to be opened in Learn for structural analysis without losing the original construction.

---

# PART A — LEARN MODE

## 5. Learn Mode purpose

Learn Mode is intended for:

- Teacher demonstrations.
- Independent student learning.
- Introduction to homologous series.
- Comparison of structural representations.
- Understanding molecular geometry.
- Learning the relationship between structure and nomenclature.

All molecules in this mode must be predefined, chemically verified and immediately available.

Students should not need to construct a molecule before viewing it.

---

## 6. Learn Mode layout

Use three main regions.

### Left panel — Molecular library

Approximately 18–22% of the available desktop width.

Include:

- Hydrocarbon category selector.
- Search by molecule name or formula.
- Carbon-number filter.
- Scrollable molecule list.
- Small molecular thumbnails.
- Selected molecule highlighting.

The molecule list should remain compact.

### Central panel — Interactive molecular viewer

Approximately 50–60% of the available width.

This must be the largest component.

Include:

- Selected molecule name.
- Large interactive 3D model.
- Previous and Next molecule buttons.
- Ball-and-stick/space-filling selector.
- Camera controls.
- Representation display controls.

### Right panel — Molecular representations and information

Use compact tabs or collapsible sections:

- Representations.
- Molecular information.
- Naming guide.

Do not permanently display every available scientific property.

Allow the side panels to collapse so that the teacher can maximize the molecular viewer.

---

## 7. Predefined molecular library

Include the following hydrocarbon categories.

### Alkanes

General formula for acyclic saturated hydrocarbons:

CₙH₂ₙ₊₂

Include:

- Methane
- Ethane
- Propane
- Butane
- Pentane
- Hexane
- Heptane
- Octane
- Nonane
- Decane

### Branched alkanes

Include:

- 2-Methylpropane
- 2-Methylbutane
- 2,2-Dimethylpropane
- 2-Methylpentane
- 3-Methylpentane
- 2,2-Dimethylbutane
- 2,3-Dimethylbutane
- 3-Ethylpentane
- 2,2,3-Trimethylbutane

### Alkenes

General formula for acyclic hydrocarbons containing one double bond:

CₙH₂ₙ

Include:

- Ethene
- Propene
- But-1-ene
- But-2-ene
- 2-Methylpropene
- Pent-1-ene
- Pent-2-ene
- 2-Methylbut-1-ene
- 3-Methylbut-1-ene
- 2-Methylbut-2-ene
- Hex-1-ene
- Hex-2-ene
- Hex-3-ene

Where stereochemistry is relevant, use a clearly identified verified conformer or stereoisomer. Do not introduce a separate stereoisomerism lesson in this version.

### Alkynes

General formula for acyclic hydrocarbons containing one triple bond:

CₙH₂ₙ₋₂

Include:

- Ethyne
- Propyne
- But-1-yne
- But-2-yne
- Pent-1-yne
- Pent-2-yne
- Hex-1-yne
- Hex-2-yne
- Hex-3-yne
- 3-Methylbut-1-yne

### Cycloalkanes

General formula for saturated monocyclic hydrocarbons:

CₙH₂ₙ

Include:

- Cyclopropane
- Cyclobutane
- Cyclopentane
- Cyclohexane
- Methylcyclopentane
- Methylcyclohexane

### Aromatic hydrocarbons

Include:

- Benzene
- Methylbenzene
- Ethylbenzene
- 1,2-Dimethylbenzene
- 1,3-Dimethylbenzene
- 1,4-Dimethylbenzene

Aromatic hydrocarbons are included only for structural representation and naming.

Do not create a resonance or aromaticity investigation in this simulation.

Use chemically appropriate aromatic bond representation.

Do not assign a single universal general formula to all aromatic hydrocarbons.

---

## 8. Interactive 3D molecular viewer

All molecular models must be genuinely interactive 3D objects.

Do not use static molecular images as the main visualization.

Required interactions:

- Drag to rotate.
- Scroll or pinch to zoom.
- Pan.
- Reset camera.
- Fit molecule to viewport.
- Optional automatic rotation.
- Fullscreen.
- Select individual atoms.
- Select individual bonds.

Provide a small, unobtrusive instruction showing how to rotate and zoom.

Use conventional molecular colors:

- Carbon: charcoal or black.
- Hydrogen: white or very light grey.
- Covalent bonds: neutral grey.

Hydrogen atoms must remain visible against the light background.

Use realistic sphere shading and clean cylindrical bond connectors.

Avoid overly glossy, metallic or cartoon-like rendering.

Maintain consistent atom sizes and appropriate bond-length proportions.

---

## 9. Ball-and-stick and space-filling models

Provide a compact model selector:

- Ball-and-stick.
- Space-filling.

Both must use the same molecular graph and molecular coordinates.

Ball-and-stick mode should clearly display:

- Individual atoms.
- Single bonds.
- Double bonds.
- Triple bonds.
- Molecular geometry.

Space-filling mode should use appropriate relative atomic radii.

Switching representations must preserve the selected molecule, camera orientation and selected atom where practical.

Do not reset the entire viewer when changing representation.

---

## 10. Structural representations

This is a mandatory core feature.

Provide independent checkboxes for:

- Molecular formula.
- Fully displayed formula.
- Condensed structural formula.
- Skeletal formula.
- Empirical formula.
- 3D molecular model.

Students and teachers must be able to display any combination of these representations simultaneously.

Do not restrict users to viewing one representation at a time.

Default selection:

- 3D molecular model.
- Molecular formula.
- Condensed structural formula.
- Fully displayed formula.

Skeletal and empirical formulas can be enabled when required.

Provide a compact Show All option.

All representations must be derived from the same molecular graph.

---

## 11. Fully displayed formula requirements

The fully displayed formula must show:

- Every carbon atom.
- Every hydrogen atom.
- Every covalent bond.
- Correct bond multiplicity.
- Correct branching.
- Correct ring connectivity.

For example, butane must contain:

- Four carbon atoms.
- Ten hydrogen atoms.
- Three carbon–carbon single bonds.
- Ten carbon–hydrogen single bonds.

Generate a clear two-dimensional structural diagram using appropriate SVG or another scalable rendering method.

Do not generate displayed formulas using poorly aligned plain-text characters.

Prevent:

- Overlapping atom labels.
- Overlapping bonds.
- Missing hydrogen atoms.
- Incorrect bond orders.
- Bonds passing through unrelated atom labels.

The diagram should remain readable when the user changes the size of the panel.

Provide a zoom or expand option for larger molecules.

The fully displayed formula is a connectivity representation. It does not need to reproduce the actual three-dimensional bond angles.

---

## 12. Condensed structural formula requirements

Generate condensed structural formulas from molecular connectivity.

Examples:

Methane:

CH₄

Ethane:

CH₃CH₃

Propane:

CH₃CH₂CH₃

Butane:

CH₃CH₂CH₂CH₃

2-Methylpropane:

CH₃CH(CH₃)CH₃

2-Methylbutane:

CH₃CH(CH₃)CH₂CH₃

2,2-Dimethylpropane:

C(CH₃)₄

But-1-ene:

CH₂=CHCH₂CH₃

But-2-ene:

CH₃CH=CHCH₃

But-1-yne:

HC≡CCH₂CH₃

Use proper numerical subscripts.

Preserve double and triple bond symbols.

Use parentheses to indicate branches clearly.

Do not confuse condensed structural formulas with molecular formulas.

For cyclic or complex structures, use an unambiguous supported representation rather than generating a misleading linear condensed formula.

If a valid condensed representation is unavailable, explicitly indicate that limitation.

---

## 13. Skeletal formula requirements

Generate chemically correct line-angle structures.

Apply the following conventions:

- Carbon atoms are implied at line ends and vertices.
- Hydrogens attached to carbon are normally omitted.
- Single bonds appear as single lines.
- Double bonds appear as two parallel lines.
- Triple bonds appear as three parallel lines.
- Branches must originate from the correct carbon.
- Rings must have correct connectivity.
- Aromatic rings must use a suitable aromatic representation.

For example:

Butane must contain four implied carbon positions and three connected line segments.

2-Methylpropane must show a central carbon connected to three terminal carbon positions.

Do not add an extra carbon by drawing an additional unnecessary line segment.

For methane, use an explicitly labeled appropriate representation rather than an empty skeletal diagram.

---

## 14. Molecular formula and empirical formula

Calculate molecular formulas from actual atom counts.

For example:

Butane:

Molecular formula: C₄H₁₀

Empirical formula: C₂H₅

Ethene:

Molecular formula: C₂H₄

Empirical formula: CH₂

Benzene:

Molecular formula: C₆H₆

Empirical formula: CH

Use the greatest common divisor of the elemental counts when calculating empirical formulas.

Never hardcode formulas independently of the molecular structure.

---

## 15. Synchronized structural highlighting

This is an important teaching feature.

When a student selects an atom in the 3D viewer:

- Highlight the corresponding atom in the fully displayed formula.
- Highlight the corresponding carbon group in the condensed structural formula.
- Highlight the corresponding vertex or endpoint in the skeletal formula.

When a student selects a bond in any representation:

- Highlight the corresponding bond in the 3D viewer.
- Display its bond order.
- Identify the connected atoms.

Use stable atom and bond identifiers.

All representations must remain synchronized.

Use a subtle blue highlight for selected atoms or bonds.

Avoid replacing the standard carbon and hydrogen colors permanently.

---

## 16. Molecular information panel

Display essential information:

- IUPAC name.
- Common name, where relevant.
- Molecular formula.
- Hydrocarbon category.
- Number of carbon atoms.
- Number of hydrogen atoms.
- Molar mass.
- Saturated or unsaturated classification.

Optional collapsible information:

- Sigma bond count.
- Pi bond count for supported nonaromatic structures.
- Hybridization of a selected carbon.
- Approximate local bond angle.

Do not include boiling points, intermolecular forces, electron-cloud animations or unrelated physical properties.

---

## 17. Homologous series navigation

Provide Previous and Next buttons.

For straight-chain alkanes, allow students to move through:

Methane → Ethane → Propane → Butane → Pentane → Hexane → Heptane → Octane → Nonane → Decane

When moving to the next member:

- Update the 3D molecule.
- Update all selected representations.
- Update the IUPAC name.
- Update the molecular formula.
- Temporarily highlight the additional CH₂ composition.

Display a short explanation:

"Successive members of this homologous series differ in molecular formula by CH₂."

This is a structural comparison, not a chemical reaction animation.

Apply similar navigation to supported straight-chain alkene and alkyne sequences.

---

# PART B — EXPLORE & BUILD

## 18. Explore & Build purpose

Create an interactive digital molecular model kit.

Students must be able to construct their own hydrocarbons rather than only select predefined structures.

The construction process must be simple, intuitive and suitable for classroom use.

A teacher should be able to construct methane, ethane, ethene, ethyne and a branched alkane within a few interactions.

Avoid complicated construction workflows.

---

## 19. Explore & Build layout

Use three main regions.

### Left — Construction toolkit

Include:

- Manual/Smart mode selector.
- Add Carbon.
- Add Hydrogen.
- Single Bond.
- Double Bond.
- Triple Bond.
- Connect Atoms.
- Delete.

### Center — Interactive molecular workspace

Provide a large editable 3D workspace.

Display:

- Constructed atoms.
- Existing bonds.
- Selected atoms.
- Available bonding positions.
- Temporary construction previews.

### Right — Live representations and molecule summary

Display:

- Molecular validation status.
- Molecular formula.
- Supported IUPAC name.
- Selected structural representations.
- Essential molecular information.

Use a compact top or bottom toolbar for:

- Undo.
- Redo.
- Reset.
- Auto-fill hydrogen.
- Optimize geometry.
- Fit to view.

---

## 20. Smart construction mode

Smart Mode should be the default construction mode.

Students construct the carbon skeleton, and the simulation automatically adds the required hydrogen atoms.

The hydrogen atoms must be visible in the 3D model unless hidden using the display control.

Example:

Add one carbon:

Methane, CH₄.

Attach a second carbon using a single bond:

Ethane, C₂H₆.

Change the carbon–carbon bond to a double bond:

Ethene, C₂H₄.

Change it to a triple bond:

Ethyne, C₂H₂.

All hydrogen counts, formulas, names and molecular geometry must update immediately.

Automatically generated hydrogen atoms must not prevent students from extending the carbon skeleton.

When a new carbon–carbon bond is created, replace the necessary automatically generated hydrogens.

Do not reject a valid carbon extension merely because the selected carbon currently has four automatically completed bonds.

---

## 21. Manual construction mode

In Manual Mode, students add carbon and hydrogen atoms individually.

Allow incomplete molecular structures during construction.

Display available valency positions as subtle ghost connectors or highlighted attachment points.

For example:

A carbon atom with three single bonds should show one available valency unit.

A carbon atom with one double bond and one single bond should show one remaining valency unit.

Do not automatically add hydrogen atoms in Manual Mode unless the student explicitly selects Auto-fill Hydrogen.

Allow students to discover carbon tetravalency through construction.

---

## 22. Click-to-build interaction

Implement the following primary construction workflow.

Step 1:

The student selects Add Carbon.

Step 2:

If the workspace is empty, clicking the workspace places the first carbon atom.

Step 3:

The student selects an existing carbon atom.

Step 4:

The simulation highlights chemically available attachment positions.

Step 5:

The student chooses the bond order.

Step 6:

Clicking an available attachment position adds the next carbon atom.

Step 7:

The new atom is connected using the selected bond order.

Step 8:

Hydrogen requirements and geometry update.

Step 9:

All selected structural representations update.

After adding an atom, automatically select the newly added carbon so that a student can continue extending the chain easily.

Provide a quick Add CH₂/Extend Chain action for supported straight-chain construction in Smart Mode.

This must extend the structure correctly rather than literally inserting an isolated CH₂ fragment.

---

## 23. Drag-and-drop construction

Also support dragging a carbon or hydrogen atom from the toolkit into the workspace.

When the dragged atom approaches a valid attachment position:

- Highlight the attachment point.
- Display a preview bond.
- Show the intended bond order.

On release:

- Validate the operation.
- Create the bond if valid.
- Update the molecular graph.
- Recalculate geometry.

If the attachment is invalid, do not modify the molecule.

Provide a concise explanation.

Do not require drag-and-drop as the only construction method because click-to-build is easier on many classroom devices.

---

## 24. Bond editing

Allow students to select an existing carbon–carbon bond and change it between:

- Single.
- Double.
- Triple.

In Smart Mode:

Automatically recalculate attached hydrogens after changing bond order.

In Manual Mode:

Prevent overbonding and explain which existing bonds must be removed before increasing bond order.

Allow students to reduce bond order.

Display single, double and triple bonds clearly.

Do not treat multiple bonds as separate unrelated graph edges.

A double or triple bond must be represented as one molecular graph bond with the appropriate bond order.

---

## 25. Branching

Students must be able to attach new carbon atoms to any chemically valid carbon position.

For example:

Start with propane.

Select the middle carbon.

Add one carbon branch.

The resulting Smart Mode structure must be recognized as 2-methylpropane.

Students must also be able to construct:

- 2-Methylbutane.
- 3-Methylpentane.
- 2,2-Dimethylpropane.
- Multiple methyl branches.
- Ethyl branches.
- Branched alkenes.
- Branched alkynes.

The builder must not be restricted to linear carbon chains.

---

## 26. Ring construction

Provide a Connect Atoms tool.

Allow students to select two existing carbon atoms and create a bond between them when chemically valid.

For example:

Construct a six-carbon chain.

Select the first and sixth carbon atoms.

Connect them with a single bond.

In Smart Mode, recalculate hydrogen counts to produce cyclohexane, C₆H₁₂.

Support basic monocyclic hydrocarbons.

Do not allow self-bonding or duplicate connections.

Use chemically appropriate ring geometry.

Cyclohexane must not be rendered as a permanently flat regular hexagon in the 3D viewer.

Use a verified chair conformer as the default cyclohexane geometry.

Advanced polycyclic construction is outside the required first-version scope.

For benzene and simple aromatic derivatives, provide verified aromatic-ring templates rather than forcing the basic bond editor to implement unrestricted aromatic chemistry.

---

## 27. Molecular graph architecture

Use a molecular graph as the single source of truth.

Do not implement the molecule builder as independent draggable spheres without chemical connectivity.

Each atom should contain:

- Unique atom ID.
- Element.
- Atomic number.
- Coordinate information.
- Explicit or implicit hydrogen status.
- Optional stereochemical information.

Each bond should contain:

- Unique bond ID.
- First atom ID.
- Second atom ID.
- Bond order.
- Aromatic status where applicable.

Maintain a clear separation between:

- Chemical connectivity.
- Molecular geometry.
- Rendering state.
- Camera state.
- Selection state.
- User interface state.

Changing the camera must not change the chemical identity of the molecule.

All structural representations, formulas, validation and naming must derive from the molecular graph.

Design the graph engine to support additional elements in future organic chemistry simulations.

Do not expose oxygen, nitrogen or halogens in the current hydrocarbon toolkit.

---

## 28. Valency validation

For the neutral closed-shell hydrocarbons supported in this version:

Carbon requires a total bond order of four.

Hydrogen requires a total bond order of one.

Single bond contributes one valency unit.

Double bond contributes two.

Triple bond contributes three.

For ordinary nonaromatic carbon:

Remaining valency = 4 − sum of existing bond orders.

Prevent:

- Carbon exceeding its allowed valency.
- Hydrogen forming more than one bond.
- Hydrogen forming double or triple bonds.
- Self-bonding.
- Duplicate bonds.
- Unsupported bond types.

Use appropriate aromaticity-aware validation for aromatic templates.

Do not apply simplistic integer valency rules to delocalized aromatic bond representations.

Distinguish three states:

**Valid:** Completed supported hydrocarbon.

**Incomplete:** Construction contains unsatisfied valencies or disconnected fragments.

**Invalid operation:** Attempted action would violate the supported chemical rules.

Provide concise feedback.

Example:

"This carbon has no remaining valency for another bond."

Example:

"Remove one attached hydrogen before increasing this bond to a double bond."

Valency validation alone does not prove that every possible molecular structure is stable or experimentally known. Clearly distinguish graph-valid constructions from verified molecules.

---

## 29. Automatic molecular geometry

Use chemically appropriate local geometry.

For ordinary sp³ carbon:

- Approximately tetrahedral.
- Ideal bond angle approximately 109.5°.

For ordinary sp² carbon:

- Approximately trigonal planar.
- Ideal bond angle approximately 120°.

For ordinary sp carbon:

- Approximately linear.
- Ideal bond angle 180°.

When a bond changes from single to double or triple:

- Recalculate local geometry.
- Reposition attached hydrogen atoms.
- Preserve correct connectivity.
- Prevent unrealistic atom overlap.

Use smooth transitions when practical.

Do not force ideal bond angles into strained ring structures.

Use verified conformer data for predefined molecules.

For custom molecules, implement an appropriate geometry generation or optimization method.

If the generated geometry is approximate, identify it as an educational model.

---

## 30. Geometry optimization

Provide an Optimize Geometry button.

This should:

- Improve bond arrangements.
- Reduce unrealistic atom overlap.
- Restore appropriate local geometry.
- Improve overall molecular readability.

Do not change molecular connectivity during geometry optimization.

Do not silently change stereochemical identity.

Do not claim that the model is a quantum-mechanically optimized structure unless that calculation has actually been performed.

Avoid arbitrary random repositioning of atoms.

---

## 31. Atom and bond selection

When an atom is selected:

- Display a subtle selection outline.
- Show its element.
- Show current bond-order sum.
- Show available valency.
- Highlight related structural representations.

When a bond is selected:

- Highlight the bond.
- Show its bond order.
- Provide appropriate editing actions.

Allow students to deselect by clicking empty workspace space.

Clearly distinguish construction gestures from camera rotation gestures.

Do not accidentally add atoms when the user is attempting to rotate the molecule.

---

## 32. Undo, redo and reset

Implement reliable Undo and Redo.

Every chemical editing operation should be reversible.

Include:

- Atom addition.
- Atom deletion.
- Bond addition.
- Bond deletion.
- Bond-order change.
- Ring closure.
- Hydrogen auto-fill.
- Switching between Manual and Smart modes.

Undo and Redo must restore the complete relevant molecular state.

Camera rotation should not normally create a chemical undo-history entry.

Reset should clear the current construction after appropriate confirmation when significant work would be lost.

Provide a separate Reset Camera control.

Do not confuse Reset Molecule with Reset Camera.

---

## 33. Live molecular calculations

For a completed neutral hydrocarbon CₓHᵧ:

Molar mass = 12.011x + 1.008y g mol⁻¹.

Calculate the molecular formula directly from atom counts.

For supported nonaromatic structures:

- Every connected atom pair contributes one sigma bond.
- Every double bond contributes one additional pi bond.
- Every triple bond contributes two additional pi bonds.

Do not present aromatic delocalized pi bonding as independent permanently localized pi bonds.

For incomplete constructions, display the current atom count but clearly label the structure as incomplete.

Do not assign a completed molecular identity to an incomplete graph.

---

## 34. Automatic molecule identification

Use a verified molecular identity system.

The same molecule must be recognized regardless of:

- Viewing angle.
- Atom placement order.
- Atom IDs.
- Camera orientation.
- Equivalent valid conformations.

Use molecular graph canonicalization or another validated cheminformatics method.

For supported molecular identities, retrieve the verified IUPAC name.

For unsupported structures, display:

"Valid construction — automatic naming is not available for this structure yet."

Never invent an IUPAC name.

Do not restrict the construction workspace to molecules that already exist in the predefined library.

---

# PART C — IUPAC NOMENCLATURE

## 35. Naming guide

Provide an interactive naming guide in Learn Mode and Explore & Build.

The naming guide should be collapsible.

When opened, teach nomenclature step by step.

The student must be able to see how the final name is derived from the structure.

Do not merely display the final name.

---

## 36. Basic naming components

Teach the following components:

### Parent-chain roots

| Carbon atoms | Root |
|---|---|
| 1 | meth- |
| 2 | eth- |
| 3 | prop- |
| 4 | but- |
| 5 | pent- |
| 6 | hex- |
| 7 | hept- |
| 8 | oct- |
| 9 | non- |
| 10 | dec- |

### Bond-type suffixes

- -ane
- -ene
- -yne

### Common alkyl substituents

- Methyl.
- Ethyl.
- Propyl, where supported.

### Multiplicative prefixes

- di-
- tri-
- tetra-

### Locants

Teach the numerical positions of substituents and multiple bonds.

Use current appropriate IUPAC naming conventions for the supported molecule classes.

---

## 37. Step-by-step naming workflow

### Step 1 — Identify the parent structure

Highlight the appropriate parent chain or ring.

For simple branched alkanes, identify the longest eligible carbon chain.

For unsaturated hydrocarbons, apply the appropriate parent-selection rules, including the relevant multiple bonds.

Do not use one simplistic longest-chain algorithm for every molecule.

### Step 2 — Number the parent structure

Display carbon numbers directly on the molecule.

Allow students to compare numbering directions.

Explain why the selected numbering is correct.

Apply the appropriate locant rules for the supported molecule class.

Do not use the sum of locants as a universal numbering rule.

### Step 3 — Identify substituents

Highlight branches.

Display their names and positions.

### Step 4 — Identify multiple bonds

Highlight double or triple bonds.

Identify their positions and appropriate suffixes.

### Step 5 — Assemble the name

Construct the complete name from the identified components.

Display the final verified IUPAC name.

---

## 38. Visual naming highlights

Use consistent highlighting:

- Parent chain: blue.
- Substituents: orange.
- Carbon numbering: clear dark labels or contrasting number markers.
- Selected multiple bond: purple or another distinguishable accent.

Provide a legend only when highlighting is enabled.

Allow each overlay to be toggled independently.

Do not permanently recolor the molecule.

When the student selects a naming step, highlight only the relevant portion of the structure.

Synchronize highlights between the 3D model and structural representations.

---

## 39. Naming example — 2-methylbutane

The guided sequence must demonstrate:

1. Identify the appropriate four-carbon parent chain.
2. Compare numbering directions.
3. Select the direction placing the methyl substituent at carbon 2.
4. Identify one methyl substituent.
5. Identify the alkane suffix.
6. Assemble the name: 2-methylbutane.

The student should be able to select the parent chain directly on the molecular structure.

Do not reveal the correct highlighted chain before the student attempts the selection in Challenge Mode.

---

## 40. Naming example — 3-methylpentane

Demonstrate:

- Five-carbon parent chain.
- Methyl substituent at carbon 3.
- Alkane suffix.
- Final name: 3-methylpentane.

The molecule must contain six carbon atoms and fourteen hydrogen atoms.

Molecular formula: C₆H₁₄.

Condensed structural formula:

CH₃CH₂CH(CH₃)CH₂CH₃

Verify that the 3D model, displayed formula, skeletal formula and condensed formula all represent the same connectivity.

---

## 41. Naming example — 2,2-dimethylbutane

Demonstrate:

- Four-carbon parent chain.
- Two methyl substituents.
- Both substituents attached to carbon 2.
- Multiplicative prefix di-.
- Final name: 2,2-dimethylbutane.

Teach the use of commas between numerical locants and hyphens between locants and words.

---

## 42. Naming examples — Alkenes and alkynes

Include:

- But-1-ene.
- But-2-ene.
- Pent-2-ene.
- 3-Methylbut-1-ene.
- But-1-yne.
- But-2-yne.
- 3-Methylbut-1-yne.

Highlight the multiple bond and its locant.

Explain why the selected parent chain and numbering direction are appropriate.

Ensure the nomenclature engine follows the supported IUPAC rules rather than merely numbering from the nearest branch.

---

## 43. Naming cyclic and aromatic hydrocarbons

Teach basic naming of:

- Cyclopropane.
- Cyclobutane.
- Cyclopentane.
- Cyclohexane.
- Methylcyclohexane.
- Benzene.
- Methylbenzene.
- Ethylbenzene.
- Dimethylbenzene positional isomers.

Use appropriate parent-ring and numbering rules.

For aromatic compounds, provide only the structural and naming information necessary for this simulation.

Do not introduce resonance energy, orbital overlap animations or detailed aromaticity theory.

---

# PART D — NAMING CHALLENGE

## 44. Challenge Mode interface

Provide two primary challenge types:

**Structure → Name**

**Name → Structure**

Use a clean segmented selector.

Display:

- Current challenge.
- Difficulty level.
- Progress.
- Molecular workspace.
- Answer controls.
- Hint.
- Check Answer.
- Next.
- Reset Challenge.

Avoid excessive gamification.

Focus on learning and meaningful feedback.

---

## 45. Structure → Name

Display a verified molecule.

Allow the student to choose which representations are visible.

The student enters its IUPAC name.

Provide two answer methods:

### Guided naming

Students complete the naming steps individually:

- Parent structure.
- Numbering direction.
- Substituents.
- Multiple-bond position.
- Parent root.
- Suffix.
- Final name.

### Independent naming

Students type the complete name directly.

Do not display the correct name in the molecule title or information panel before submission.

Do not reveal carbon numbering or parent-chain highlights unless requested as a hint.

---

## 46. Name → Structure

Display a verified target IUPAC name.

Open an editable molecular construction workspace.

Students construct the molecule using the same toolkit as Explore & Build.

Allow Manual or Smart Mode.

On Check Answer:

- Validate molecular completeness.
- Validate supported chemical rules.
- Compare molecular connectivity with the target.
- Compare stereochemistry only when explicitly required.

Do not validate based solely on molecular formula.

For example:

Butane and 2-methylpropane both have the formula C₄H₁₀, but they are different structures.

If the formula is correct but connectivity is wrong, provide specific feedback.

Example:

"Your molecular formula is correct, but the carbon skeleton does not match 2-methylpropane."

---

## 47. Difficulty levels

### Level 1 — Basic hydrocarbons

- Methane.
- Ethane.
- Propane.
- Butane.
- Pentane.
- Ethene.
- Ethyne.

### Level 2 — Simple branching and unsaturation

- 2-Methylpropane.
- 2-Methylbutane.
- But-1-ene.
- But-2-ene.
- Pent-2-yne.

### Level 3 — Multiple substituents

- 3-Methylpentane.
- 2,2-Dimethylbutane.
- 2,3-Dimethylbutane.
- 3-Ethylpentane.
- 3-Methylbut-1-ene.

### Level 4 — Cyclic and aromatic structures

- Cyclopentane.
- Cyclohexane.
- Methylcyclohexane.
- Methylbenzene.
- Ethylbenzene.
- Dimethylbenzene positional isomers.

Only include challenges with verified answers and supported molecular construction.

---

## 48. Hint system

Provide progressive hints.

Hint 1:

Identify the appropriate parent structure.

Hint 2:

Consider the numbering direction.

Hint 3:

Identify the substituent or multiple-bond position.

Hint 4:

Highlight the relevant structural feature.

Final reveal:

Display the complete naming explanation.

Do not immediately reveal the entire answer when the student requests the first hint.

---

## 49. Answer validation and feedback

Accept harmless differences in:

- Letter capitalization.
- Leading or trailing whitespace.
- Equivalent hyphen characters.

Validate chemically meaningful naming differences carefully.

Do not automatically accept incorrect locants or incorrect parent chains.

Where an alternative name is scientifically valid but not the preferred answer, distinguish between valid nomenclature and the preferred name being taught.

Provide meaningful feedback.

Example:

"Correct parent chain, but the methyl substituent should receive locant 2 rather than 3."

Example:

"You identified the correct number of carbon atoms. Now locate the longest eligible parent chain."

Example:

"The triple bond begins at carbon 1, so the correct suffix component is -1-yne."

After successful completion, reveal the complete structure and naming explanation.

---

# PART E — TEACHER AND STUDENT EXPERIENCE

## 50. Teacher presentation mode

Provide a compact Presentation Mode control.

When enabled:

- Enlarge the 3D model.
- Hide unnecessary construction tools.
- Preserve selected representations.
- Increase readability.
- Preserve Previous and Next controls.
- Preserve rotation and zoom.
- Allow naming highlights.

Teachers must be able to demonstrate the entire naming process without leaving the simulation.

---

## 51. Open in Explore & Build

Every predefined molecule in Learn Mode should have an Edit in Builder action.

When selected:

- Copy the molecule into Explore & Build.
- Preserve its chemical structure.
- Allow the student to modify it.
- Preserve the original predefined library entry.

For example:

Open butane.

Remove or rearrange a carbon connection.

Construct 2-methylpropane.

Observe that the molecular formula remains C₄H₁₀ while the structure and name change.

This naturally introduces structural isomerism without requiring a separate isomerism module.

---

## 52. Display controls

Provide independent controls for:

- Show hydrogen atoms.
- Show atom labels.
- Show carbon numbering.
- Highlight parent chain.
- Highlight substituents.
- Show approximate bond angles.

These controls should be compact and hidden within a Display Options panel when not needed.

Hiding hydrogen atoms must not remove them from the molecular graph.

The molecular formula and chemical identity must remain unchanged.

---

# PART F — TECHNICAL IMPLEMENTATION

## 53. Suggested modular architecture

Adapt the following architecture to the existing project conventions.

hydrocarbon-studio/

- HydrocarbonStudio
- components/
  - MolecularLibrary
  - MolecularViewer
  - MoleculeBuilder
  - AtomToolbar
  - BondEditor
  - RepresentationPanel
  - DisplayedFormula
  - CondensedFormula
  - SkeletalFormula
  - MolecularFormula
  - MolecularInformation
  - NamingGuide
  - ParentChainSelector
  - CarbonNumbering
  - NamingChallenge
  - ChallengeFeedback
  - PresentationMode
- lib/
  - molecularGraph
  - valencyValidator
  - hydrogenCalculator
  - geometryEngine
  - formulaGenerator
  - molecularIdentity
  - nomenclatureEngine
  - challengeValidator
  - historyManager
- data/
  - hydrocarbonLibrary
  - verifiedMolecularNames
  - conformerData
  - challengeBank
- tests/

Follow existing file extensions and naming conventions.

Do not duplicate existing reusable molecular components.

---

## 54. Chemistry and visualization libraries

Inspect existing dependencies first.

Where appropriate, evaluate established cheminformatics libraries for:

- Molecular graph operations.
- Canonical molecular identifiers.
- Aromaticity perception.
- Chemical validation.
- Two-dimensional structure generation.

Use an appropriate existing 3D rendering library for molecular visualization.

If considering RDKit.js, verify its actual available capabilities.

Do not assume that it automatically provides arbitrary IUPAC naming or unrestricted 3D conformer generation.

Use verified molecular names and conformers for the predefined library.

For custom molecules, implement only naming and geometry features that can be scientifically validated.

Check licensing compatibility before introducing new dependencies.

Prefer local data and calculations rather than external API requests for every student interaction.

---

## 55. Future extensibility

Design the molecular graph engine so that it can later support:

- Oxygen.
- Nitrogen.
- Halogens.
- Functional groups.
- Alcohols.
- Aldehydes.
- Ketones.
- Carboxylic acids.
- Esters.
- Amines.
- Amides.

These features must not appear in the current Hydrocarbon Studio interface.

Do not implement the entire organic chemistry curriculum within this simulation.

Create a reusable molecular foundation for future separate simulations.

---

## 56. Performance

The simulation must run smoothly on ordinary school laptops.

Requirements:

- Efficient 3D rendering.
- Geometry reuse.
- Proper resource disposal.
- No unnecessary continuous rerendering.
- No duplicate animation loops.
- No memory leaks.
- Responsive molecule editing.
- Efficient structural formula updates.
- Lazy loading where appropriate.

Provide a reasonable construction-size limit based on tested performance.

The limit must be clearly communicated.

Do not silently allow unsupported structures that cause the application to freeze.

Provide a usable 2D fallback when WebGL is unavailable.

---

## 57. Responsive behavior

Support desktop, laptop and tablet layouts.

On smaller screens:

- Collapse the molecular library.
- Collapse secondary information panels.
- Preserve the central molecular workspace.
- Allow touch-based rotation and zoom.
- Keep construction controls accessible.
- Prevent horizontal page overflow.

Fullscreen and embedded Learn modes must both remain functional.

Do not make the simulation usable only on a large desktop monitor.

---

# PART G — SCIENTIFIC VALIDATION

## 58. Mandatory molecular tests

Verify the following structures.

| Molecule | Formula | Sigma bonds | Pi bonds |
|---|---|---:|---:|
| Methane | CH₄ | 4 | 0 |
| Ethane | C₂H₆ | 7 | 0 |
| Ethene | C₂H₄ | 5 | 1 |
| Ethyne | C₂H₂ | 3 | 2 |
| Propane | C₃H₈ | 10 | 0 |
| Propene | C₃H₆ | 8 | 1 |
| Propyne | C₃H₄ | 6 | 2 |
| Butane | C₄H₁₀ | 13 | 0 |
| 2-Methylpropane | C₄H₁₀ | 13 | 0 |
| Cyclohexane | C₆H₁₂ | 18 | 0 |

For benzene, verify:

- Molecular formula C₆H₆.
- Six carbon atoms.
- Six hydrogen atoms.
- Twelve sigma bonds.
- Planar aromatic ring.
- Appropriate aromatic representation.

Do not describe benzene as containing three permanently localized double bonds.

---

## 59. Mandatory structural representation tests

For every predefined molecule, verify:

- Correct molecular formula.
- Correct carbon count.
- Correct hydrogen count.
- Correct bond order.
- Correct connectivity.
- Correct displayed formula.
- Correct condensed formula where supported.
- Correct skeletal formula.
- Correct empirical formula.
- Consistency between all representations.

Test specifically that butane does not accidentally display a five-carbon skeletal structure.

Test that pentane displays C₅H₁₂, not C₃H₁₂ or another incorrect formula.

Test that 3-methylpentane contains six carbon atoms in total, not six parent-chain carbons plus an additional branch.

---

## 60. Mandatory construction tests

Verify that:

1. Adding one carbon in Smart Mode produces methane.
2. Adding a second carbon with a single bond produces ethane.
3. Changing the bond to double produces ethene.
4. Changing the bond to triple produces ethyne.
5. Changing the triple bond back to single restores ethane.
6. Hydrogen counts update correctly.
7. Invalid carbon overbonding is prevented.
8. Hydrogen cannot form multiple bonds.
9. Branches attach to the selected carbon.
10. Ring closure updates the molecular formula.
11. Incomplete structures are identified.
12. Undo and Redo restore chemical connectivity.
13. Geometry optimization preserves connectivity.
14. Hiding hydrogen atoms does not change the formula.
15. Rotating a molecule does not change its chemical identity.
16. Deleting an atom removes its associated bonds correctly.
17. Disconnected fragments are not identified as one completed hydrocarbon.
18. All selected representations update after every chemical edit.

---

## 61. Mandatory naming tests

Verify the naming of:

- Butane.
- 2-Methylpropane.
- 2-Methylbutane.
- 2,2-Dimethylpropane.
- 3-Methylpentane.
- 2,2-Dimethylbutane.
- 2,3-Dimethylbutane.
- 3-Ethylpentane.
- But-1-ene.
- But-2-ene.
- 3-Methylbut-1-ene.
- But-1-yne.
- But-2-yne.
- Cyclohexane.
- Methylcyclohexane.
- Methylbenzene.
- 1,2-Dimethylbenzene.
- 1,3-Dimethylbenzene.
- 1,4-Dimethylbenzene.

Verify that:

- Parent chains are selected correctly.
- Numbering follows appropriate IUPAC rules.
- Substituent positions are correct.
- Multiplicative prefixes are correct.
- Multiple-bond locants are correct.
- Equivalent molecular constructions receive the same verified identity.
- Unsupported structures do not receive fabricated names.

---

## 62. Mandatory interface tests

Verify:

- Learn Mode works.
- Explore & Build works.
- Naming Challenge works.
- Previous and Next controls work.
- Multiple representation checkboxes work independently.
- Atom selection synchronizes representations.
- Bond selection synchronizes representations.
- Camera controls work.
- Fullscreen works.
- Presentation Mode works.
- Embedded Learn mode works.
- Switching tabs preserves relevant state.
- Reset Camera does not delete the molecule.
- Reset Molecule clears the appropriate workspace.
- Challenge answers are not revealed prematurely.
- Existing e-Lab.school simulations remain unaffected.

---

## 63. Implementation sequence

Implement in the following order.

### Phase 1 — Molecular foundation

- Molecular graph.
- Valency validation.
- Hydrogen calculation.
- Verified molecular library.
- Molecular identity.

### Phase 2 — Molecular visualization

- Interactive 3D rendering.
- Verified geometry.
- Ball-and-stick model.
- Space-filling model.
- Camera controls.

### Phase 3 — Structural representations

- Molecular formula.
- Fully displayed formula.
- Condensed structural formula.
- Skeletal formula.
- Empirical formula.
- Synchronized highlighting.

### Phase 4 — Interactive construction

- Manual Mode.
- Smart Mode.
- Click-to-build.
- Drag-and-drop.
- Bond editing.
- Branching.
- Basic ring construction.
- Undo and Redo.

### Phase 5 — Nomenclature

- Verified naming.
- Parent-chain highlighting.
- Carbon numbering.
- Substituent identification.
- Step-by-step naming guide.

### Phase 6 — Challenges

- Structure → Name.
- Name → Structure.
- Difficulty levels.
- Hints.
- Scientific feedback.

### Phase 7 — Integration and testing

- Embedded lesson support.
- Fullscreen.
- Presentation Mode.
- Responsive behavior.
- Automated tests.
- Scientific validation.
- Production build.

Complete all required phases.

Do not stop after creating the visual interface.

---

## 64. Final delivery report

After implementation, provide:

- Summary of implemented functionality.
- Files created.
- Files modified.
- Dependencies introduced.
- Molecular graph architecture.
- Molecular geometry method.
- Supported molecule categories.
- Supported nomenclature rules.
- Scientific validation results.
- Automated test results.
- Production build results.
- Known limitations.

Clearly distinguish fully functional features from unsupported or partially implemented features.

Do not claim that arbitrary molecule naming is supported unless it has actually been validated.

---

# FINAL EXPECTATION

Hydrocarbon Studio must be a focused, premium interactive molecular construction and nomenclature environment.

The student should be able to:

1. Select a predefined hydrocarbon.
2. Rotate and inspect its 3D structure.
3. Display multiple structural representations simultaneously.
4. Construct a new hydrocarbon.
5. Add carbon and hydrogen atoms easily.
6. Create single, double and triple bonds.
7. Understand carbon tetravalency.
8. Construct straight-chain, branched and basic cyclic structures.
9. Obtain the correct molecular formula.
10. Understand how the IUPAC name is derived.
11. Practice naming molecules.
12. Construct molecules from given names.

The teacher should be able to demonstrate these concepts quickly without navigating through unnecessary panels or unrelated investigations.

Prioritize:

**Scientific accuracy. Simple construction. Clear structural representations. Correct nomenclature. Smooth interaction.**

Do not add intermolecular forces, boiling-point investigations, resonance animations, spectroscopy or reaction mechanisms to this simulation.

Deliver a genuinely functional Hydrocarbon Studio for e-Lab.school, not a static interface mockup.