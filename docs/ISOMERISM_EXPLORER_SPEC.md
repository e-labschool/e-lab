# DEVELOPMENT PROMPT — NEW SIMULATION FOR e-Lab.school

## Isomerism Explorer — Same Formula, Different Structures

Create a new standalone interactive chemistry simulation for e-Lab.school titled **Isomerism Explorer**, with the subtitle **Same Formula, Different Structures**.

The purpose of this simulation is to help students understand organic isomerism through genuine three-dimensional molecular visualization, construction, manipulation, internal bond rotation, comparison, reflection and superimposition.

The simulation should be comprehensive enough to support the organic chemistry requirements of both IB Chemistry and Cambridge International AS & A Level Chemistry, including relevant advanced concepts. However, do not display any curriculum-specific labels such as IB, SL, HL, AS Level or A Level anywhere within the simulation.

This must be an interactive virtual molecular laboratory, not a collection of static molecular diagrams, theoretical explanations or prerecorded animations.

Students should be able to discover the differences between isomers by physically manipulating molecular models.

---

# 1. DEVELOPMENT APPROACH

Before implementing the simulation, thoroughly inspect the existing e-Lab.school codebase, simulation architecture, molecular rendering infrastructure, design system and reusable components.

If Hydrocarbon Studio or another molecular simulation already contains a suitable molecular graph engine, 3D renderer or molecular construction system, reuse and extend it wherever appropriate.

Create Isomerism Explorer as a new independent simulation without disrupting existing simulations or unrelated website functionality.

Act as an experienced chemistry educator, molecular visualization specialist, instructional designer, UI/UX designer and senior software engineer.

Do not simply follow this prompt mechanically. Exercise independent judgment and improve the architecture, interactions, navigation and visual presentation wherever you identify a better approach to teaching and learning.

The scientific objectives and mandatory interactions described below must be preserved, but you may improve the implementation strategy.

Prioritize scientific accuracy, meaningful interaction, intuitive navigation and visual clarity over the number of features displayed.

---

# 2. CORE DESIGN PHILOSOPHY

The main screen must always focus on the scientific content, particularly the interactive 3D molecules.

Do not overcrowd the interface with theoretical notes, multiple information cards, unnecessary tools, graphs or additional representations.

The simulation should follow these principles:

- One screen, one primary learning objective.
- Large interactive molecular workspace.
- Minimal but meaningful controls.
- Progressive disclosure of additional information.
- Contextual tools that change according to the selected investigation.
- Smooth transitions between molecular examples.
- Easy exploration for students.
- Effective classroom demonstration for teachers.
- Scientifically accurate molecular models and interactions.

Use a clean, modern, light interface consistent with the existing e-Lab.school design language.

Use subtle pastel accents, readable typography, restrained borders, consistent icons and sufficient spacing.

Avoid excessive gradients, oversized headers, unnecessary decorative elements and large permanent information panels.

The simulation should be simple on the surface but scientifically powerful underneath.

---

# 3. MAIN NAVIGATION AND INTERFACE ARCHITECTURE

## 3.1 Two main categories

Provide only two primary isomerism categories:

**Structural Isomerism | Stereoisomerism**

Do not create separate primary tabs for chain, position, functional group, geometrical, optical and conformational isomerism.

When a student selects one of the two main categories, display its relevant subcategories in a narrow, collapsible side navigation panel.

An introductory experience may be integrated into the initial screen, but do not create numerous additional primary navigation tabs.

## 3.2 Structural Isomerism side navigation

Display:

- Chain Isomerism.
- Position Isomerism.
- Functional Group Isomerism.
- Ring–Chain Isomerism.

Provide an expandable Further Exploration section containing:

- Metamerism.
- Tautomerism.

## 3.3 Stereoisomerism side navigation

Display:

- Geometrical Isomerism.
- Optical Isomerism and Chirality.
- Conformational Isomerism.

Within these investigations, provide relevant contextual subtopics.

Geometrical Isomerism:

- Single versus double bond rotation.
- Cis/trans isomerism.
- E/Z configurations.
- Geometrical isomerism in cyclic compounds.

Optical Isomerism and Chirality:

- Chiral and achiral molecules.
- Stereogenic centres.
- Mirror images.
- Superimposition.
- Enantiomers.
- R/S configurations.
- Multiple stereogenic centres.
- Diastereomers.
- Meso compounds.
- Optical activity.
- Racemic mixtures.

Conformational Isomerism:

- Ethane conformations.
- Butane conformations.
- Cyclohexane conformations.
- Axial and equatorial positions.
- Ring flipping.

Do not display every subtopic simultaneously. Use expandable navigation groups, compact example selectors or contextual investigation controls.

## 3.4 Recommended screen layout

The desktop interface should contain:

1. A compact simulation header.
2. The two primary category selectors.
3. A narrow collapsible side navigation.
4. A large central 3D molecular workspace.
5. A compact contextual interaction toolbar.
6. A molecular information or comparison table beneath the workspace.
7. A short conclusion or Reveal Conclusion option.
8. Small Help and More Info buttons.
9. A fullscreen control.

The molecular workspace should occupy the majority of the available screen.

Do not create a permanent right-side Key Tools panel.

Do not permanently display detailed explanations, energy graphs, orbital diagrams or multiple structural representations.

Make these optional through compact controls.

## 3.5 Help and additional information

Provide a small Help button explaining how to use the current investigation.

Provide a More Info button containing relevant scientific explanations, definitions, examples and common misconceptions.

Use a compact popover, drawer or collapsible section.

Students should be able to complete the main investigation without opening lengthy theoretical notes.

---

# 4. MANDATORY GENUINE 3D MOLECULAR ENVIRONMENT

## 4.1 Real-time 3D rendering

Every primary molecular model in this simulation must be genuinely three-dimensional.

Use the existing molecular rendering infrastructure if suitable. Otherwise, implement an appropriate real-time 3D rendering engine, such as Three.js or another compatible WebGL-based solution.

Do not use:

- Static molecular images.
- Prerecorded molecular animations.
- Flat SVG models as substitutes for 3D molecules.
- CSS-based pseudo-3D effects.
- Fixed molecular orientations.
- Image sequences that merely imitate rotation.

Conventional two-dimensional chemical representations may be included as optional supplementary diagrams, but the primary molecular experience must always remain interactive and three-dimensional.

## 4.2 Molecular appearance

Use high-quality ball-and-stick molecular models with consistent conventional element colors.

Recommended colors:

- Carbon: dark grey or black.
- Hydrogen: white.
- Oxygen: red.
- Nitrogen: blue.
- Chlorine: green.
- Bromine: reddish brown.
- Fluorine: pale green.
- Iodine: violet.
- Sulfur: yellow.

Use smooth spheres, clearly visible bonds, subtle lighting and appropriate depth perception.

Provide an optional space-filling representation.

Temporary group highlighting may use additional colors, but do not permanently replace conventional element colors.

## 4.3 Molecular interactions

Every applicable molecular workspace must support:

- Free 360-degree rotation.
- Drag-to-rotate.
- Zoom.
- Pan.
- Camera reset.
- Atom selection.
- Bond selection.
- Substituent highlighting.
- Fullscreen viewing.

Where two or more molecules are displayed, support independent and synchronized viewing.

Where molecular manipulation is required, support independent object rotation and translation.

Distinguish camera movement from actual molecular movement.

## 4.4 Scientific molecular geometry

Maintain chemically appropriate:

- Bond lengths.
- Bond angles.
- Atomic connectivity.
- Bond orders.
- Valencies.
- Hybridization geometries.
- Stereochemical configurations.
- Ring conformations.

Use appropriate tetrahedral, trigonal planar and linear carbon geometries.

Use realistic three-dimensional conformations for cyclic compounds.

Do not render cyclohexane as a permanently flat hexagon.

Do not render tetrahedral stereogenic centres with four coplanar substituents.

Use validated molecular coordinates or scientifically appropriate geometry generation methods.

## 4.5 Distinguish molecular transformations

The molecular engine must distinguish between:

- Camera rotation.
- Whole-molecule rotation.
- Whole-molecule translation.
- Internal bond rotation.
- Conformational change.
- Configurational change.
- Molecular reflection.
- Atomic connectivity modification.

These operations must not be treated as interchangeable.

Rotating a molecule must not change its identity or stereochemical configuration.

Rotating around an eligible single bond must preserve connectivity.

Reflecting a chiral molecule must produce its correct mirror image.

Changing connectivity must produce an appropriately updated molecular structure.

---

# 5. MOLECULAR INFORMATION AND REPRESENTATIONS

## 5.1 Compact comparison table

Beneath the molecular workspace, display a compact information table aligned with the corresponding molecular models.

Include where relevant:

- IUPAC name.
- Molecular formula.
- Condensed structural formula.
- Boiling point.
- Configuration.
- Conformation.

For example:

| Property | Molecule 1 | Molecule 2 |
|---|---|---|
| Name | Butane | 2-Methylpropane |
| Molecular formula | C₄H₁₀ | C₄H₁₀ |
| Condensed formula | CH₃CH₂CH₂CH₃ | CH₃CH(CH₃)CH₃ |
| Normal boiling point | −0.5°C | −11.7°C |

Use a similar compact presentation throughout the simulation.

Adapt the displayed properties according to the investigation.

For optical isomerism, configuration and optical activity may be more relevant.

For conformational isomerism, dihedral angle and relative energy may be more relevant.

Do not assign separate bulk boiling points to conformers of the same compound.

## 5.2 Physical-property data

Use verified experimental physical-property data from reputable scientific sources.

Display appropriate units and measurement conditions.

Normal boiling points should refer to a pressure of 1 atm.

Do not invent missing physical-property values.

For compounds that decompose before boiling, display appropriate information rather than an invented normal boiling point.

Enantiomers must have identical boiling points under identical achiral conditions.

## 5.3 Optional representations

Provide a compact representation selector for relevant representations:

- Ball-and-stick.
- Space-filling.
- Fully displayed structural formula.
- Condensed structural formula.
- Skeletal formula.
- Wedge-and-dash representation.
- Sawhorse projection.
- Newman projection.

Allow relevant supplementary representations to be enabled or disabled independently.

All representations must correspond to the same underlying molecular structure and stereochemical state.

Do not permanently display every representation.

---

# 6. INTRODUCTORY DISCOVERY EXPERIENCE

Begin with a simple comparison of butane and 2-methylpropane.

Display both as large interactive 3D molecules.

Show their molecular formulas beneath them.

Allow students to rotate both molecules and inspect their connectivity.

Provide a short guiding question:

"These molecules have the same molecular formula. Are they the same compound?"

Allow students to explore before revealing the explanation.

Establish that isomers have the same molecular formula but differ in atomic connectivity or spatial arrangement.

Also include an example of two identical molecules shown in different orientations.

Allow students to rotate them and discover that different viewing angles do not create different isomers.

Keep this introductory experience short and interactive.

---

# 7. STRUCTURAL ISOMERISM

Structural isomerism should focus on differences in atomic connectivity.

Each investigation should provide:

- Predefined molecular examples.
- Interactive 3D comparison.
- Structural difference highlighting.
- Relevant molecular information.
- Optional molecular construction or rearrangement.
- A concise conclusion.

## 7.1 Chain isomerism

Demonstrate how molecules with the same molecular formula can have different carbon skeletons.

Include:

C₄H₁₀:

- Butane.
- 2-Methylpropane.

C₅H₁₂:

- Pentane.
- 2-Methylbutane.
- 2,2-Dimethylpropane.

C₆H₁₄:

- Hexane.
- 2-Methylpentane.
- 3-Methylpentane.
- 2,2-Dimethylbutane.
- 2,3-Dimethylbutane.

Provide additional examples where useful.

Allow students to highlight the carbon skeleton.

Provide an optional Hide Hydrogens control to make branching easier to observe.

Hydrogen atoms must remain part of the underlying molecular model even when visually hidden.

### Interactive carbon skeleton rearrangement

Provide an optional Rearrange or Build Isomer mode.

Allow students to select carbon atoms, disconnect eligible bonds and reconnect carbon atoms at other chemically valid positions.

Students should be able to create branches and discover different carbon skeletons.

Use automatic hydrogen adjustment where appropriate.

Maintain the target molecular formula.

Validate connectivity and valency before accepting the completed structure.

Provide Undo, Redo and Reset controls.

Allow incomplete intermediate editing states, but clearly distinguish them from valid completed molecules.

### Find All Isomers

Provide optional discovery activities such as:

"Construct all three constitutional isomers of C₅H₁₂."

Display a small discovery counter and a collection of successfully constructed isomers.

Recognize duplicate structures regardless of:

- Molecular orientation.
- Carbon numbering.
- Atom construction order.
- Drawing direction.
- Conformation.

Use canonical molecular graph identification.

For acyclic saturated alkanes, the constitutional isomer counts are:

- C₄H₁₀: 2.
- C₅H₁₂: 3.
- C₆H₁₄: 5.
- C₇H₁₆: 9.
- C₈H₁₈: 18.
- C₉H₂₀: 35.
- C₁₀H₂₂: 75.

Prioritize manageable molecular formulas for interactive discovery.

## 7.2 Position isomerism

Demonstrate how the position of a functional group, substituent or multiple bond can change while the carbon skeleton and functional-group class remain the same.

Include:

Alcohols:

- Propan-1-ol and propan-2-ol.
- Butan-1-ol and butan-2-ol.

Alkenes:

- But-1-ene and but-2-ene.
- Pent-1-ene and pent-2-ene.

Alkynes:

- But-1-yne and but-2-yne.

Halogenoalkanes:

- 1-Chloropropane and 2-chloropropane.
- 1-Bromobutane and 2-bromobutane.

Aromatic compounds:

- 1,2-Dibromobenzene.
- 1,3-Dibromobenzene.
- 1,4-Dibromobenzene.

Allow students to select a functional group or multiple bond and relocate it to another chemically valid position.

Update the molecular geometry, name and representations.

Recognize symmetry-equivalent positions and prevent them from being counted as different isomers.

## 7.3 Functional group isomerism

Demonstrate how compounds with the same molecular formula can contain different functional groups.

Include:

Alcohol and ether — C₂H₆O:

- Ethanol.
- Methoxymethane.

Aldehyde and ketone — C₃H₆O:

- Propanal.
- Propanone.

Carboxylic acid and ester — C₂H₄O₂:

- Ethanoic acid.
- Methyl methanoate.

Additional examples:

- Propanoic acid and methyl ethanoate.
- Appropriate nitrogen-containing functional-group isomers.
- Other chemically valid examples.

Allow students to highlight the functional group in each molecule.

Where appropriate, provide an interactive connectivity rearrangement that preserves the target molecular formula.

The functional group must genuinely change in the underlying molecular graph.

Do not merely change the name or label attached to an unchanged molecular structure.

## 7.4 Primary, secondary and tertiary compounds

Within the relevant structural investigations, include appropriate examples of:

- Primary, secondary and tertiary alcohols.
- Primary, secondary and tertiary halogenoalkanes.
- Primary, secondary and tertiary amines.

Provide optional highlighting of the atoms responsible for the classification.

Explain that these are structural classifications rather than independent formal categories of isomerism.

For amines, correctly determine classification from the number of carbon-containing groups directly attached to nitrogen.

## 7.5 Ring–chain isomerism

Include:

- Propene and cyclopropane.
- Butenes and appropriate C₄H₈ cycloalkanes.
- Additional suitable examples.

Provide an optional Build Ring interaction.

Allow students to modify connectivity to form a valid ring while preserving the target molecular formula.

Correctly adjust bond order and hydrogen count.

Do not simply bend an open-chain molecule into a circle without creating the required chemical bond.

Use appropriate three-dimensional ring geometry.

## 7.6 Metamerism

Include as an optional further exploration.

Use examples such as:

- Ethoxyethane.
- 1-Methoxypropane.

Both have the molecular formula C₄H₁₀O.

Allow students to compare the distribution of carbon groups on either side of the oxygen atom.

Explain metamerism as a traditional descriptive subdivision of constitutional isomerism.

## 7.7 Tautomerism

Include an optional keto–enol tautomerism investigation.

Display genuine 3D models of the keto and enol forms.

Highlight:

- Hydrogen relocation.
- Changes in connectivity.
- Changes in double-bond position.
- Reversible interconversion.

Clearly distinguish tautomerism from resonance.

Tautomers are distinct structures that may interconvert chemically. Resonance contributors are representations of the same electronic structure.

Do not depict tautomerism as an unrestricted spontaneous hydrogen movement without appropriate scientific context.

Detailed reaction mechanisms are not necessary within this simulation.

---

# 8. STEREOISOMERISM — INTRODUCTORY EXPERIENCE

Introduce stereoisomerism by comparing molecules with identical atomic connectivity but different spatial arrangements.

Use genuine 3D molecular models.

Establish the difference between:

- Structural connectivity.
- Molecular orientation.
- Conformation.
- Configuration.

The three principal interactive investigations should be:

**Conformational isomerism:** Spin and pause around an eligible single bond.

**Geometrical isomerism:** Attempt rotation around a double bond and observe rotational restriction.

**Optical isomerism:** Reflect, move, rotate and attempt molecular superimposition.

These must be the flagship interactive experiences of the simulation.

---

# 9. CONFORMATIONAL ISOMERISM

## 9.1 Genuine internal bond rotation

This is a mandatory core feature.

Students must be able to select a carbon–carbon single bond and make the attached molecular fragment spin around that bond.

One side of the molecule must remain stationary while the other side rotates continuously around the selected bond axis.

Do not rotate the entire molecule as a substitute for internal bond rotation.

Do not rotate the camera as a substitute for internal bond rotation.

Students must clearly observe the relative movement of the two molecular fragments.

Allow students to inspect the spinning molecule from different camera angles while internal rotation continues.

## 9.2 Spin controls

Provide a compact contextual toolbar containing:

- Spin.
- Pause.
- Resume.
- Reset.
- Current dihedral angle.
- Current conformation name.

Provide additional controls through a compact expandable menu:

- Rotation speed.
- Clockwise or anticlockwise rotation.
- Manual dihedral-angle slider.
- Snap to characteristic conformation.
- Previous conformation.
- Next conformation.

When the student presses Spin, the selected fragment should rotate continuously.

When Pause is pressed, the rotation must stop at the exact current angle.

Resume must continue from that angle.

The teacher must be able to pause the molecule at any desired orientation during classroom demonstrations.

## 9.3 Internal rotation implementation

For an eligible acyclic single bond:

- Identify the two atoms forming the rotation axis.
- Determine the connected molecular fragments on either side.
- Select the stationary and rotating fragments.
- Calculate the bond-axis vector.
- Apply an appropriate three-dimensional rotation to the selected fragment.
- Preserve bond lengths and local geometry.
- Update the authoritative dihedral angle.
- Synchronize all molecular views.

Use appropriate axis-angle or quaternion-based rotation mathematics.

Avoid cumulative numerical drift.

Do not permit unrestricted independent rotation of individual ring bonds.

Ring conformational changes require coordinated changes in geometry.

## 9.4 Sawhorse and Newman perspectives — mandatory

The student must be able to observe the same spinning molecule from both the oblique side perspective and directly along the bond axis.

Provide four compact viewing options:

**3D Free View | Sawhorse | Newman | Dual View**

### 3D Free View

Display the complete genuine 3D molecular model.

Allow the student to freely rotate the camera while the selected molecular fragment spins internally.

### Sawhorse View

Display the molecule from an appropriate oblique side perspective.

Both carbon atoms, the selected carbon–carbon bond and the attached substituents should be clearly visible.

The student must be able to observe one molecular fragment rotating relative to the other.

Provide an optional conventional Sawhorse projection generated from the molecular state.

### Newman View

Position the camera directly along the selected carbon–carbon bond axis.

The student should observe the front and rear substituents from an end-on perspective.

Provide an optional conventional Newman projection with:

- A central point representing the front carbon.
- A circle representing the rear carbon.
- Correctly positioned substituent bonds.
- Appropriate substituent labels.

The projection must be generated from the actual three-dimensional molecular geometry and current torsion angle.

### Dual View

Display the oblique side view and end-on view simultaneously.

Both molecular views must remain genuinely three-dimensional.

Both must display the same internal molecular rotation.

Use one shared Spin, Pause, Resume and Reset control.

Do not create independent animations for the two views.

When the teacher pauses the rotation, both views must stop at exactly the same angle.

## 9.5 Camera transition between perspectives

Provide an optional smooth camera transition from Sawhorse view to Newman view.

The camera should move around the molecule until it looks directly along the selected carbon–carbon bond.

This should demonstrate how the Newman projection is derived from the actual three-dimensional molecule.

Preserve the internal torsion angle throughout the transition.

Switching between viewing modes must not reset or alter the conformation.

## 9.6 Ethane conformations

Begin with ethane.

Allow continuous 360-degree internal rotation around the carbon–carbon single bond.

Using an eclipsed reference orientation at 0°, identify:

- 0° — Eclipsed.
- 60° — Staggered.
- 120° — Eclipsed.
- 180° — Staggered.
- 240° — Eclipsed.
- 300° — Staggered.
- 360° — Eclipsed.

When the molecule is paused, display the current dihedral angle and characteristic conformation.

For angles between characteristic conformations, display Intermediate Conformation or an appropriately qualified description.

Allow students to snap to characteristic angles.

Explain that staggered conformations have lower potential energy than eclipsed conformations.

Do not imply that rotation around a single bond is completely energy-free.

## 9.7 Butane conformations

Allow internal rotation around the central C2–C3 bond.

Use the methyl–carbon–carbon–methyl dihedral angle as the reference.

Identify:

- 0° — Fully eclipsed, methyl–methyl eclipsing.
- 60° — Gauche.
- 120° — Eclipsed.
- 180° — Anti.
- 240° — Eclipsed.
- 300° — Gauche.
- 360° — Fully eclipsed.

Provide optional methyl-group highlighting.

Students should observe how the two methyl groups move relative to one another as the bond spins.

When the teacher pauses the rotation, display the corresponding conformation and angle.

Allow students to move directly to characteristic conformations.

All molecular views must remain synchronized.

## 9.8 Optional potential-energy profile

Provide a Show Energy Profile button.

When enabled, display a compact graph of relative potential energy against dihedral angle.

Include a moving marker representing the current molecular angle.

Synchronize the energy graph with:

- The spinning 3D molecule.
- Sawhorse perspective.
- Newman perspective.
- Dihedral angle.
- Conformation name.

For ethane, show alternating energy minima and maxima.

For butane, show:

- Anti as the lowest characteristic energy.
- Gauche as local minima.
- Methyl–hydrogen eclipsing as higher-energy conformations.
- Methyl–methyl eclipsing as the highest characteristic maximum.

Use verified reference data or a scientifically validated torsional potential.

If quantitative data are unavailable, label the graph Qualitative Relative Energy.

Do not invent numerical energy values.

The Spin animation should be described as a controlled educational torsional scan rather than a literal thermal molecular dynamics simulation.

## 9.9 Cyclohexane conformations

Include genuine three-dimensional models of:

- Chair.
- Boat.
- Twist-boat.
- Half-chair, where appropriate.

Allow students to rotate and compare these conformations.

Provide an interactive conformation selector.

Provide a smooth, scientifically appropriate Ring Flip animation.

Allow the animation to be played, paused, resumed and reset.

Do not simulate a ring flip by merely rotating the entire molecule.

Use coordinated changes in ring geometry.

## 9.10 Axial and equatorial positions

Include methylcyclohexane and suitable substituted cyclohexanes.

Provide optional highlighting of:

- Axial bonds.
- Equatorial bonds.
- Up substituents.
- Down substituents.

During ring flipping:

- Axial becomes equatorial.
- Equatorial becomes axial.
- Up remains up.
- Down remains down.
- The stereochemical relationship between substituents remains unchanged.

Demonstrate how substituent position influences conformational stability.

Keep detailed energy explanations optional.

---

# 10. GEOMETRICAL ISOMERISM

## 10.1 Single bond versus double bond rotation

Begin with a direct interactive comparison of ethane and ethene.

Display both as genuine 3D molecular models.

Provide a shared Attempt Rotation control.

When activated:

- Ethane should undergo continuous internal rotation around its carbon–carbon single bond.
- Ethene should attempt a small internal twist around its carbon–carbon double bond.
- The ethene model should demonstrate rotational resistance.
- The twisted fragment should return smoothly to its original orientation.

The difference must be immediately visible.

This should help students discover why single bonds permit conformational changes while double bonds exhibit restricted rotation.

## 10.2 Restricted double-bond rotation animation

When a student selects a carbon–carbon double bond and presses Spin or Attempt Rotation:

1. Highlight the selected bond.
2. Keep one molecular fragment stationary.
3. Allow the other fragment to attempt a small torsional displacement.
4. Visually demonstrate increasing rotational resistance.
5. Return the molecule smoothly to its original configuration.
6. Display a short explanation.

Suggested message:

"Rotation is restricted because twisting disrupts the π bonding interaction."

The molecule must not undergo unrestricted continuous internal rotation around the double bond.

It must not automatically convert from cis to trans or E to Z.

Do not merely disable the Spin button. The attempted movement and restriction must be visually demonstrated.

Do not portray the double bond as a perfectly rigid mechanical object.

Clearly identify the attempted twist as a conceptual visualization of the rotational energy barrier rather than a quantitatively accurate molecular dynamics trajectory.

## 10.3 Side and end-on perspectives

Provide:

- 3D Free View.
- Side View.
- End-on View.
- Dual View.

Both perspectives must show the same attempted twist, resistance and return.

The end-on view should allow students to observe the relative orientation of substituents and p orbitals.

Do not incorrectly represent an sp² carbon using a tetrahedral Newman projection.

## 10.4 Optional sigma and pi orbital visualization

Provide a Show Orbitals control.

When enabled, display genuine three-dimensional representations of:

- The sigma bonding framework.
- The unhybridized p orbitals.
- Parallel p-orbital orientation.
- Sideways p-orbital overlap.
- π electron density.
- Reduced overlap during attempted twisting.

Use scientifically appropriate orbital shapes.

Distinguish orbital phase colors from electrical charge.

Do not depict the π bond as a separate mechanical rod blocking rotation.

The orbital overlay should remain optional.

## 10.5 Cis/trans isomerism

Include:

- Cis-but-2-ene and trans-but-2-ene.
- Cis-pent-2-ene and trans-pent-2-ene.
- Suitable additional substituted alkenes.

Display both isomers as independently rotatable 3D models.

Allow students to highlight the relevant substituents.

Provide an optional molecular-plane indicator.

Students must be able to rotate the entire molecule freely and inspect it from every direction.

Internal rotation around the double bond must remain restricted.

Provide an explicit Select Isomer or Switch Configuration control.

Switching configuration should select the other stereoisomer.

Do not present this as ordinary internal bond rotation.

## 10.6 Conditions for geometrical isomerism

Provide an interactive alkene substituent builder.

Allow students to select two substituents on each double-bonded carbon.

Determine whether geometrical isomerism is possible.

Teach that each double-bonded carbon must have two distinguishable substituents for E/Z stereoisomerism.

Include examples that do not exhibit E/Z isomerism:

- Ethene.
- Propene.
- But-1-ene.
- 2-Methylpropene.

Allow students to modify substituents and discover when geometrical isomerism becomes possible.

Do not infer geometrical isomerism solely from the presence of a double bond.

## 10.7 E/Z configurations

Provide a guided E/Z investigation using genuine 3D molecules.

Students should:

1. Select one double-bonded carbon.
2. Compare its two substituents.
3. Assign the higher-priority substituent.
4. Repeat for the other carbon.
5. Determine whether the higher-priority substituents are on the same or opposite sides.

Display:

- Z when the higher-priority substituents are on the same side.
- E when the higher-priority substituents are on opposite sides.

Use the Cahn–Ingold–Prelog priority rules.

Support appropriate atomic-number comparisons, first points of difference, multiple-bond conventions and isotope priorities.

Do not assign priority according to apparent group size or total molecular mass.

Include examples where cis/trans terminology is insufficient but E/Z terminology can be applied.

Do not imply that cis always means Z or trans always means E.

## 10.8 Geometrical isomerism in cyclic compounds

Include:

- Cis/trans-1,2-dimethylcyclopropane.
- Cis/trans-1,2-dimethylcyclobutane.
- Appropriate substituted cyclohexanes.

Use realistic three-dimensional ring geometries.

Allow students to highlight substituents on the same or opposite sides of the ring.

Explain how ring connectivity restricts independent bond rotation.

For cyclohexane, allow ring flipping while preserving the cis/trans relationship.

Do not allow ring flipping to convert a cis compound into a trans compound.

---

# 11. OPTICAL ISOMERISM AND CHIRALITY

## 11.1 Genuine interactive molecular superimposition

This is another mandatory flagship feature.

Optical isomerism must be taught through a genuine hands-on 3D molecular experiment.

Students must be able to:

- Generate a mirror image.
- Rotate the original molecule.
- Rotate the reflected molecule independently.
- Move the molecules towards one another.
- Rotate eligible internal bonds.
- Bring the molecules into the same spatial region.
- Attempt to align corresponding atoms and substituents.
- Inspect the overlapping structures from different perspectives.
- Discover whether complete superimposition is possible.

Do not simply display two mirror-image molecules and tell students that they cannot be superimposed.

Allow students to attempt the superimposition themselves.

## 11.2 Introductory tetrahedral model

Begin with a simple three-dimensional tetrahedral centre.

Allow students to select four substituents.

Include configurations with:

- Four distinguishable substituents.
- Two identical substituents.
- Other suitable repeated-group arrangements.

Generic group colors may be used in this introductory model, but clearly identify them as group labels rather than actual element colors.

Allow students to generate a mirror image and attempt superimposition.

Progress from the generic model to actual organic molecules.

## 11.3 Generate a genuine mirror image

Provide a Generate Mirror Image button.

When selected:

- Create a mathematically correct reflection of the original molecular coordinates.
- Display a subtle transparent mirror plane.
- Position the reflected molecule on the opposite side.
- Preserve connectivity and element identity.
- Correctly update stereochemical configuration.

Do not create the mirror image by merely rotating the original molecule.

The reflected structure must be a genuine geometric reflection.

For flexible molecules, initially generate the reflection from the same original conformation.

## 11.4 Mirror workspace

Initially display:

Original molecule | Transparent mirror | Mirror-image molecule

Both molecules should be large and interactively rotatable.

Allow the mirror to be hidden when the student begins the superimposition experiment.

Provide a shared three-dimensional workspace where both molecules can be moved and overlapped.

## 11.5 Independent molecular rotation

Allow each molecule to rotate independently in all three dimensions.

Provide intuitive drag-to-rotate interaction.

Where useful, provide optional X, Y and Z rotation controls.

Use proper three-dimensional rotations.

Do not use screen-plane rotation alone.

Students must be able to inspect each molecule from every orientation.

Rotating either molecule must not change its stereochemical configuration.

## 11.6 Independent molecular movement

Allow students to select a molecule and physically drag it towards or over the other molecule.

Support:

- Horizontal movement.
- Vertical movement.
- Depth movement.
- Free three-dimensional translation.
- Optional axis-constrained movement.

Use an intuitive Move control or contextual transformation tool.

Do not confuse camera panning with molecular translation.

Provide an optional Align Centres button.

This should align the selected central carbon atoms without automatically solving the rotational alignment.

## 11.7 Internal bond movement and rotation

Students must be able to manipulate eligible single bonds during the superimposition experiment.

For example, when comparing the enantiomers of butan-2-ol, allow students to select appropriate carbon–carbon single bonds and rotate the attached molecular fragments.

Provide contextual controls for:

- Spin.
- Pause.
- Resume.
- Manual bond rotation.
- Reset selected bond.

The internal rotation must genuinely change the conformation of the molecule.

Preserve:

- Molecular connectivity.
- Bond lengths.
- Appropriate local geometry.
- Stereochemical configuration.

Students should be able to explore different conformations while attempting to align the mirror images.

However, do not permit arbitrary bond detachment, substituent exchange or inversion of a stereogenic centre during ordinary manipulation.

Students must discover that changing conformation cannot convert one configurational enantiomer into the other.

If a separate chirality-building investigation permits substituent exchange, clearly identify it as a configuration-changing operation.

## 11.8 Manual superimposition

Allow both molecules to occupy the same spatial region.

Do not implement collision prevention between the two comparison models.

This is an abstract geometrical superimposition experiment rather than a simulation of two physical molecules colliding.

Students must be able to:

1. Remove the mirror.
2. Drag one molecule over the other.
3. Align the central carbon atoms.
4. Rotate either molecule independently.
5. Rotate eligible internal bonds.
6. Attempt to align corresponding substituents.
7. Inspect the overlap from different camera angles.

Do not artificially restrict the movement of enantiomers.

The inability to achieve complete superimposition must arise from their stereochemical geometry, not from disabled interface controls.

## 11.9 Overlay visualization

When the molecules overlap, make one model partially transparent.

Provide an optional opacity adjustment.

Allow corresponding substituents to be highlighted.

Use subtle green outlines or halos for aligned groups and orange outlines or halos for mismatched groups.

Maintain conventional molecular element colors.

Evaluate alignment using actual three-dimensional coordinates and chemically valid atom correspondence.

Do not treat two atoms as aligned merely because they appear to overlap in a two-dimensional screen projection.

Provide a concise alignment indicator when appropriate.

## 11.10 Optical viewing modes

Provide a compact selector:

**Mirror View | Free Manipulation | Overlay View**

Mirror View:

- Original molecule and reflected molecule.
- Optional transparent mirror plane.

Free Manipulation:

- Independent movement.
- Independent rotation.
- Eligible internal bond rotation.

Overlay View:

- Shared molecular position.
- Partial transparency.
- Corresponding group highlighting.
- Alignment feedback.

Preserve molecular orientation, position and conformation when switching views wherever appropriate.

## 11.11 Automatic superimposition

Provide an optional Try Superimposition or Best Alignment button.

Students should attempt manual superimposition before using this feature.

For rigid structures, use a mathematically valid proper-rotation alignment algorithm, such as a correctly implemented Kabsch or quaternion-based method.

Ensure that the rotation transformation has determinant +1.

Do not allow reflection as part of the alignment operation.

Consider chemically equivalent atom mappings and molecular symmetry.

For flexible molecules, account for relevant conformational differences using validated methods or curated conformational relationships.

Do not classify a molecule as chiral merely because two arbitrary conformations fail to align.

Determine the underlying stereochemical identity independently of the current molecular pose.

Clearly communicate the limitations of automatic alignment for unsupported complex molecules.

## 11.12 Chiral and achiral examples

Include achiral examples:

- Methane.
- Propan-2-ol.
- Appropriate tetrahedral models with repeated substituents.

Include chiral examples:

- Butan-2-ol.
- 2-Chlorobutane.
- 2-Bromobutane.
- Lactic acid.
- Alanine.
- Other appropriate organic molecules.

Include both successful and unsuccessful superimposition experiments.

Students should discover that some mirror images can be superimposed and others cannot.

For flexible molecules, distinguish the chirality of an individual conformation from the overall configurational stereochemical relationship where necessary.

## 11.13 Stereogenic centre identification

Allow students to click individual carbon atoms.

Highlight the complete attached substituent branches.

Determine whether the selected carbon is a tetrahedral stereogenic centre.

Do not compare only the immediately attached atoms.

For example, two substituents may both begin with carbon but differ further along their connectivity.

Use appropriate molecular graph-based ligand comparison.

Explain that a molecule containing stereogenic centres is not necessarily chiral, as demonstrated by meso compounds.

## 11.14 Interactive chirality builder

Provide an optional Build a Chiral Centre investigation.

Allow students to select chemically appropriate substituents such as:

- H.
- CH₃.
- C₂H₅.
- OH.
- Cl.
- Br.
- F.
- COOH.
- NH₂.

Generate the actual three-dimensional molecular geometry.

Allow students to create a mirror image and attempt superimposition.

If students exchange two substituents, clearly indicate that the stereochemical configuration has been changed.

Do not treat this as ordinary molecular rotation.

---

# 12. R/S CONFIGURATION

Provide an optional guided R/S investigation within Optical Isomerism and Chirality.

## 12.1 Assign substituent priorities

Display a large interactive 3D molecule.

Allow students to select the stereogenic centre.

Highlight its four attached substituents.

Ask students to assign priorities 1, 2, 3 and 4 using the Cahn–Ingold–Prelog rules.

Provide concise feedback.

Use progressively more complex examples.

Do not assign priorities according to apparent substituent size.

## 12.2 Orient lowest-priority group away

Provide an Orient Group 4 Away button.

When selected, smoothly rotate the actual molecule so that the lowest-priority group points away from the observer.

This must be a proper three-dimensional rotation.

Do not swap substituents or change the stereochemical configuration.

Allow students to achieve the same orientation manually.

## 12.3 Determine configuration

Once group 4 points away, highlight the sequence:

1 → 2 → 3.

Allow students to identify whether the sequence is clockwise or anticlockwise.

Display:

- R for clockwise.
- S for anticlockwise.

If group 4 points towards the observer, provide appropriate guidance about reversing the apparent assignment.

Determine configuration from the actual three-dimensional stereochemical state.

## 12.4 Wedge-and-dash representation

Provide an optional synchronized wedge-and-dash representation.

Ensure that:

- Solid wedges represent bonds directed towards the observer.
- Dashed wedges represent bonds directed away from the observer.
- Ordinary lines represent bonds approximately in the drawing plane.

The representation must preserve the correct stereochemical configuration.

Changing the viewing angle must not change R into S.

---

# 13. MULTIPLE STEREOGENIC CENTRES, DIASTEREOMERS AND MESO COMPOUNDS

## 13.1 Multiple stereogenic centres

Include verified examples such as:

- 2,3-Dichlorobutane.
- Tartaric acid.

Allow students to select each stereogenic centre independently.

Display its configuration.

Provide an explicit configuration selector for changing individual stereogenic centres.

Make clear that changing a configuration is different from ordinary bond rotation.

## 13.2 Enantiomers and diastereomers

Allow students to compare different stereoisomers of the same compound.

Determine whether the selected structures are:

- Identical.
- Enantiomers.
- Diastereomers.

Use molecular connectivity, stereochemical configuration and symmetry.

Do not classify structures solely by counting differences in R/S labels.

Allow students to generate mirror images and attempt superimposition where appropriate.

Present diastereomers as a stereochemical relationship, not as a category of compounds that must necessarily be optically active.

## 13.3 Meso compounds

Include meso-tartaric acid and meso-2,3-dichlorobutane.

Allow students to:

- Identify stereogenic centres.
- Generate mirror images.
- Rotate molecules.
- Rotate eligible internal bonds.
- Attempt superimposition.
- Reveal relevant molecular symmetry.

Provide an optional symmetry-plane visualization using an appropriate molecular conformation.

Explain how a molecule can contain stereogenic centres and still be achiral.

Do not imply that every arbitrary conformation of a meso compound must visibly contain the same symmetry plane.

## 13.4 Counting stereoisomers

Provide an optional stereoisomer discovery activity.

Explain that 2ⁿ represents an upper limit for configurations associated with n independent tetrahedral stereogenic centres.

Do not present it as a universal guaranteed number.

Symmetry and other constraints can reduce the actual number.

Use verified stereoisomer counts for predefined compounds.

Recognize identical configurations arising from molecular symmetry.

---

# 14. OPTICAL ACTIVITY AND RACEMIC MIXTURES

## 14.1 Interactive 3D polarimeter

Include a focused optical activity investigation within Optical Isomerism and Chirality.

Develop a clean three-dimensional conceptual polarimeter.

Include:

- Light source.
- Polarizer.
- Sample tube.
- Analyzer.
- Optical rotation indicator.

Allow students to rotate the apparatus and inspect it from appropriate perspectives.

Provide an optional end-on view showing polarization orientation.

Do not permanently display the polarimeter alongside the molecular superimposition workspace.

It should be a separate contextual investigation within the same optical isomerism section.

## 14.2 Plane-polarized light

Demonstrate:

- Unpolarized light.
- Plane-polarized light.
- Interaction with an optically active sample.
- Rotation of the polarization plane.

Use scientifically appropriate electromagnetic-wave visualization.

Do not depict optical activity as the light beam physically following a corkscrew-shaped propagation path.

The polarization orientation rotates, not the direction of propagation.

## 14.3 Enantiomer comparison

Allow students to compare two enantiomers.

Under identical measurement conditions, demonstrate equal-magnitude and opposite-sign optical rotation.

Do not associate R automatically with positive optical rotation.

Do not associate S automatically with negative optical rotation.

Explain that the sign of optical rotation is experimentally determined.

## 14.4 Racemic mixture investigation

Provide a compact slider controlling the proportions of two enantiomers.

Allow students to investigate:

- 100% of one enantiomer.
- Unequal proportions.
- A 50:50 racemic mixture.
- 100% of the opposite enantiomer.

Update the observed optical rotation in real time.

For an illustrative model, the pure enantiomers may be assigned hypothetical rotations of +30° and −30° under identical stated conditions.

The observed rotation should vary according to the enantiomeric composition under the stated linear-mixture assumptions.

At 50:50, the net optical rotation should be zero.

Clearly label hypothetical values as illustrative.

Use verified experimental data if actual compound-specific optical rotations are displayed.

Explain that individual molecules remain chiral even when the racemic mixture has zero net optical rotation.

Do not confuse racemic mixtures with meso compounds.

## 14.5 Enantiomeric excess

Provide an optional enantiomeric-excess calculation.

Calculate the absolute difference between the percentages of the two enantiomers.

For example:

75% of one enantiomer and 25% of the other gives 50% enantiomeric excess.

Keep this calculation optional.

---

# 15. FURTHER EXPLORATION

Provide an expandable Further Exploration section for additional organic stereochemistry.

Where scientifically and technically appropriate, include:

- Epimers.
- Anomers.
- Fischer projections.
- Haworth projections.
- Axial chirality.
- Atropisomerism.
- Appropriately substituted allenes.
- Restricted rotation in suitable substituted biphenyls.

Use genuine three-dimensional molecular models for every included investigation.

Keep these concepts secondary to the core investigations.

Do not overcrowd the main navigation.

Do not add static explanation pages merely to claim that these concepts are covered.

If an advanced concept cannot be implemented reliably, identify it transparently as pending.

Coordination-complex isomerism is outside the current organic isomerism scope and can be developed as a separate simulation.

---

# 16. GUIDED DISCOVERY AND STUDENT PRACTICE

Each investigation should follow a natural educational sequence:

**Observe → Manipulate → Compare → Discover → Conclude**

Do not reveal every answer before students interact.

Use short contextual guiding questions such as:

- Can you identify the difference between these carbon skeletons?
- Can you construct all three isomers of C₅H₁₂?
- Can you pause the molecule at a staggered conformation?
- Can you rotate the carbon–carbon double bond?
- Can you superimpose the molecule on its mirror image?
- Which carbon atoms are stereogenic centres?
- Can you assign the E/Z or R/S configuration?

Provide optional Try It or Practice activities within the relevant investigation.

Do not create a permanent additional Challenge tab.

Provide meaningful feedback explaining why a response is correct or incorrect.

Use progressive hints where appropriate.

Avoid excessive congratulatory animations and distracting gamification.

The molecular investigation must remain the main focus.

---

# 17. TEACHER PRESENTATION MODE

The simulation must be suitable for classroom projection.

Provide a fullscreen or Presentation Mode.

Allow teachers to:

- Collapse the side navigation.
- Enlarge the molecular workspace.
- Hide optional information.
- Select molecular examples quickly.
- Spin and pause molecular fragments.
- Display synchronized Sawhorse and Newman perspectives.
- Demonstrate restricted double-bond rotation.
- Generate mirror images.
- Move and rotate molecules independently.
- Rotate eligible internal bonds.
- Attempt molecular superimposition.
- Reveal conclusions when required.

Preserve the molecular state when changing viewing modes.

For example, if butane is paused at 60°, switching from Sawhorse to Newman view must retain the same torsion angle.

If an enantiomer has been moved towards its mirror image, enabling an optional structural representation must not reset its position.

Ensure that the controls remain readable and accessible on a classroom projector.

---

# 18. TECHNICAL ARCHITECTURE

## 18.1 Shared molecular data model

Use a common underlying molecular state containing, where appropriate:

- Atom identifiers.
- Element identity.
- Atomic connectivity.
- Bond order.
- Formal charge.
- Hydrogen count.
- Three-dimensional coordinates.
- Molecular formula.
- Stereochemical configuration.
- Conformational state.
- Dihedral angles.
- Molecular identity.
- Physical-property references.

All molecular views, representations, formulas, names and interactions should derive from this shared state.

Avoid independently hardcoding information that can become inconsistent.

## 18.2 Separate molecular identity from rendering state

Maintain separate representations for:

- Molecular formula.
- Constitutional connectivity.
- Stereochemical configuration.
- Conformation.
- Whole-molecule transformation.
- Camera orientation.

Recognize that molecules may have:

- Identical formulas but different connectivity.
- Identical connectivity but different configuration.
- Identical configuration but different conformation.
- Identical molecular states but different viewing orientations.

Do not use rendered coordinates alone to determine molecular identity.

## 18.3 Reusable molecular components

Design the molecular engine for future reuse across e-Lab.school.

Separate responsibilities appropriately, including:

- Molecular graph management.
- Molecular geometry.
- Molecular rendering.
- Molecular editing.
- Canonical molecular identity.
- Stereochemical analysis.
- CIP priority assignment.
- Internal bond rotation.
- Conformational state.
- Molecular reflection.
- Molecular alignment.
- Projection generation.
- Physical-property data.
- Animation management.
- Investigation state.
- User-interface state.

Choose the exact architecture according to the existing codebase.

## 18.4 Chemistry libraries and data

Investigate established chemistry libraries and molecular data formats where useful.

Use validated molecular data and suitable chemistry engines.

Verify the actual capabilities of any selected library.

Do not assume that a library automatically supports complete IUPAC naming, CIP ranking, stereochemical assignment, conformer generation or isomer enumeration.

Use curated validated molecular structures where necessary.

Check dependency licensing and compatibility.

Do not use generated reference images as scientific molecular data sources.

## 18.5 Synchronized animation

Maintain one authoritative torsion state for internal bond rotation.

Derive the 3D free view, Sawhorse view, Newman view, dihedral-angle indicator and energy graph from this same state.

For restricted double-bond rotation, maintain one authoritative attempted-twist animation state.

For optical superimposition, maintain separate molecular transformations and conformational states for each molecule.

Avoid independent animation timers that cause synchronized views to drift apart.

## 18.6 Performance

Optimize the molecular rendering system.

Where appropriate:

- Reuse geometries and materials.
- Use instanced rendering.
- Avoid unnecessary scene reconstruction.
- Avoid creating new geometry every animation frame.
- Dispose of unused GPU resources.
- Pause inactive animations.
- Maintain responsive interaction.
- Optimize multiple synchronized molecular views.

Target smooth performance on ordinary school laptops and classroom computers.

Provide graceful handling of unsupported graphics environments.

Do not silently replace the required interactive 3D experience with misleading static models.

## 18.7 Responsive design

Support desktop, tablet and mobile layouts.

On smaller screens:

- Collapse the side navigation.
- Preserve a large molecular workspace.
- Use touch-friendly controls.
- Support touch rotation and pinch-to-zoom.
- Provide appropriate molecular movement controls.
- Move optional information below the workspace.
- Allow fullscreen viewing.

Do not shrink the molecular models until they become unreadable.

## 18.8 Accessibility

Provide:

- Accessible control labels.
- Keyboard navigation where practical.
- Tooltips.
- Visible focus states.
- Appropriate contrast.
- Alternatives to color-only feedback.
- Reduced-motion options.
- Manual angle adjustment as an alternative to continuous animation.

---

# 19. SCIENTIFIC MISCONCEPTIONS TO PREVENT

Build scientific safeguards into the actual molecular interaction logic.

Ensure that the simulation does not reinforce the following misconceptions:

- Different viewing angles create different isomers.
- Rotation around a single bond has no energy barrier.
- Double bonds are perfectly rigid mechanical objects.
- Double bonds undergo unrestricted ordinary internal rotation.
- Every alkene exhibits geometrical isomerism.
- Cis and Z are universally interchangeable.
- Trans and E are universally interchangeable.
- All molecules containing stereogenic centres are chiral.
- All chiral molecules contain a tetrahedral stereogenic carbon.
- Rotating a molecule converts R into S.
- Internal bond rotation converts configurational enantiomers into one another.
- R always means positive optical rotation.
- S always means negative optical rotation.
- A racemic mixture is equivalent to a meso compound.
- Enantiomers have different boiling points under identical achiral conditions.
- Conformers necessarily represent separately isolable compounds.
- Ring flipping changes cis/trans configuration.
- Ring flipping changes up/down substituent orientation.
- Two-dimensional visual overlap proves three-dimensional superimposition.
- Resonance contributors are tautomers.
- A molecule with n stereogenic centres necessarily has exactly 2ⁿ stereoisomers.

The interactions themselves should demonstrate the correct scientific principles.

Do not rely only on explanatory text to correct inaccurate animations.

---

# 20. TESTING AND ACCEPTANCE CRITERIA

## 20.1 Structural isomerism

Verify that:

- Butane and 2-methylpropane are recognized as different constitutional isomers.
- Rotated butane remains the same compound.
- Reversed carbon numbering does not create a new isomer.
- C₅H₁₂ has exactly three accepted constitutional alkane isomers.
- C₆H₁₄ has exactly five accepted constitutional alkane isomers.
- Invalid valencies are rejected.
- Duplicate structures are detected.
- Functional-group changes update connectivity.
- Molecular formulas remain consistent.
- Symmetry-equivalent positions are recognized.

## 20.2 Conformational isomerism

Verify that:

- Spin rotates one molecular fragment relative to the other.
- The entire molecule is not merely rotating as a rigid object.
- Pause stops at the exact current torsion angle.
- Resume continues from that angle.
- Sawhorse and Newman perspectives remain synchronized.
- Camera switching preserves torsion.
- Ethane conformations are identified correctly.
- Butane conformations are identified correctly.
- Intermediate angles are not incorrectly labelled.
- Bond lengths remain stable.
- Repeated rotations do not cause numerical drift.
- Ring flipping preserves stereochemical configuration.

## 20.3 Geometrical isomerism

Verify that:

- Ethane undergoes continuous internal rotation.
- Ethene demonstrates an attempted twist and rotational restriction.
- The attempted twist returns to the original orientation.
- Cis-but-2-ene does not become trans-but-2-ene through ordinary Spin.
- Whole-molecule rotation remains unrestricted.
- Alkenes without E/Z isomerism are correctly identified.
- E/Z priorities are correct for supported examples.
- Ring flipping preserves cis/trans relationships.
- Side and end-on views remain synchronized.

## 20.4 Optical isomerism

Verify that:

- Mirror images are mathematically correct.
- Molecules can be translated independently.
- Molecules can occupy the same spatial region.
- Independent three-dimensional rotation works.
- Eligible internal bond rotations work.
- Internal rotation preserves stereochemical configuration.
- Achiral tetrahedral examples can be superimposed.
- Chiral mirror images cannot be falsely superimposed.
- Automatic alignment does not use reflection.
- Chemically equivalent atom mappings are considered.
- Flexible conformational differences are handled appropriately.
- Meso compounds are classified correctly.
- Screen-space overlap is not mistaken for three-dimensional alignment.
- Camera orientation does not alter R/S assignment.

## 20.5 Optical activity

Verify that:

- Pure enantiomers exhibit opposite optical rotation under identical conditions.
- Equal enantiomer proportions give zero net optical rotation.
- Enantiomeric excess is calculated correctly.
- R/S descriptors are not incorrectly associated with rotation sign.
- Hypothetical and experimental values are clearly distinguished.

## 20.6 Interface

Verify that:

- Only two primary isomerism categories are displayed.
- Side navigation changes according to the selected category.
- The molecular workspace dominates the screen.
- No permanent Key Tools panel exists.
- Irrelevant controls remain hidden.
- Help and More Info remain optional.
- Molecular information appears compactly beneath the workspace.
- Fullscreen presentation works.
- Mobile and tablet interactions remain usable.
- No curriculum-specific labels appear.
- Switching views preserves the molecular state.

---

# 21. IMPLEMENTATION SEQUENCE

Develop the simulation in scientifically validated stages.

Stage 1 — Core infrastructure:

- Existing architecture integration.
- Two-category navigation.
- Shared molecular state.
- Genuine 3D molecular rendering.
- Molecular information display.
- Contextual controls.

Stage 2 — Structural isomerism:

- Chain.
- Position.
- Functional group.
- Ring–chain.
- Molecular rearrangement.
- Duplicate detection.

Stage 3 — Conformational isomerism:

- Genuine internal single-bond rotation.
- Spin, Pause and Resume.
- Sawhorse and Newman perspectives.
- Synchronized dual view.
- Ethane.
- Butane.
- Cyclohexane conformations.

Stage 4 — Geometrical isomerism:

- Single versus double bond rotation.
- Restricted attempted rotation.
- Optional orbital visualization.
- Cis/trans examples.
- E/Z configurations.
- Cyclic geometrical isomerism.

Stage 5 — Optical isomerism:

- Genuine mirror-image generation.
- Independent molecular rotation.
- Molecular translation.
- Eligible internal bond manipulation.
- Manual superimposition.
- Automatic proper-rotation alignment.
- Chirality identification.
- R/S configurations.
- Multiple stereogenic centres.
- Meso compounds and diastereomers.

Stage 6 — Optical activity and further exploration:

- Interactive polarimeter.
- Racemic mixtures.
- Enantiomeric excess.
- Additional validated isomerism concepts.

Stage 7 — Final refinement:

- Scientific validation.
- Interaction testing.
- Performance optimization.
- Responsive design.
- Accessibility.
- Teacher presentation mode.
- Interface simplification.

Complete and test each investigation before progressing.

Do not attempt to implement every feature simultaneously at the expense of scientific accuracy or interaction quality.

Do not stop after producing a visual mockup.

Implement the actual molecular interactions.

Do not introduce placeholder functionality or nonfunctional buttons.

---

# 22. FINAL PEDAGOGICAL AND DESIGN REVIEW

Before finalizing the simulation, review it from the perspective of a student, a chemistry teacher, a molecular visualization specialist and a software engineer.

Ask:

- Is the interface intuitive without lengthy instructions?
- Does the molecular workspace remain the main focus?
- Are all molecular structures scientifically correct?
- Can students genuinely manipulate the molecules?
- Can teachers pause and demonstrate individual conformations?
- Are the side and end-on perspectives perfectly synchronized?
- Is restricted double-bond rotation clearly demonstrated?
- Can students physically attempt molecular superimposition?
- Do the interactions themselves support the scientific conclusions?
- Can unnecessary information be hidden?
- Is the interface suitable for classroom projection?
- Is the molecular architecture reusable?
- Are all implemented features tested?

If any feature creates unnecessary complexity, find a simpler and more effective way to achieve the same learning objective.

Go beyond this prompt wherever you identify a better pedagogical, scientific, technical or visual solution.

However, do not compromise the core scope or introduce unrelated chemistry topics.

---

# 23. FINAL DELIVERY REQUIREMENTS

After implementation, provide a concise report containing:

- Successfully implemented investigations.
- Major architectural decisions.
- Existing components reused.
- Scientific data sources.
- Molecular validation methods.
- Tests completed.
- Known limitations.
- Incomplete features.
- Significant deviations from this prompt and their reasons.

Do not claim that a feature works unless it has been implemented and tested.

Preserve all existing unrelated e-Lab.school functionality.

---

# 24. NON-NEGOTIABLE REQUIREMENTS

The final simulation must satisfy the following requirements:

**1. Every primary molecular model must be genuinely interactive and three-dimensional.**

**2. The main navigation must contain only Structural Isomerism and Stereoisomerism as primary categories.**

**3. The main screen must focus on molecular content rather than theoretical notes or excessive controls.**

**4. Structural isomerism must support genuine molecular comparison and chemically valid connectivity rearrangement.**

**5. Conformational isomerism must support continuous internal single-bond spinning, pausing, resuming and manual angle adjustment.**

**6. Sawhorse and Newman perspectives must show the same spinning molecular state simultaneously.**

**7. Geometrical isomerism must visually demonstrate attempted double-bond rotation, rotational restriction and return to the original configuration.**

**8. Optical isomerism must support genuine mirror-image generation, independent three-dimensional molecular rotation, molecular translation, eligible internal bond rotation and manual superimposition.**

**9. Students must be able to attempt the molecular experiments themselves rather than merely watch predetermined results.**

**10. Molecular names, formulas, condensed structures and relevant verified physical properties must appear compactly beneath the molecular workspace.**

**11. Additional explanations, orbital overlays, energy graphs and structural representations must remain optional.**

**12. No permanent Key Tools panel, no unnecessary information cards, no curriculum-specific labels and no overcrowding.**

**13. Scientific accuracy must take priority over visual appearance.**

**14. Exercise independent judgment and improve the simulation beyond this prompt wherever it genuinely enhances teaching and learning.**

The final product should feel like a professional interactive molecular laboratory rather than a textbook converted into a webpage.

The guiding principle is:

**Do not merely show students the differences between isomers. Give them the molecular tools to discover those differences themselves.**

Build a scientifically accurate, intuitive, visually elegant and genuinely interactive 3D Isomerism Explorer for e-Lab.school.