# Electrophilic Addition — Reactions & Mechanisms
## e-Lab.school | Development Brief

### 1. Start from the latest project architecture

Develop an Electrophilic Addition simulation incorporating Markovnikov's rule.

Before implementation, study the current versions of Hydrocarbon Studio, Isomerism Explorer, Nucleophilic Substitution and particularly Free Radical Substitution following the latest owner-approved rework dated 30 November 2026.

Read the relevant specifications, status reports, source files and verification scripts.

The new simulation should feel like a natural continuation of the existing organic chemistry simulation family.

Do not revert to earlier interface patterns that we have already simplified or removed.

### 2. Reuse the existing scientific infrastructure

The current project already contains:

- `src/lib/reactions/chem.js`
- `src/lib/reactions/radical.js`
- `src/lib/reactions/pchip.js`
- `src/engines/free-radical-substitution/lib/scene.js`
- `src/engines/free-radical-substitution/lib/paths.js`
- `src/engines/free-radical-substitution/lib/molecules.js`
- `src/engines/free-radical-substitution/ui/Tray.jsx`
- `src/engines/free-radical-substitution/ui/MechDrawer.jsx`
- `src/engines/nucleophilic-substitution/lib/controller.js`
- `src/engines/nucleophilic-substitution/lib/geometry.js`
- `src/engines/nucleophilic-substitution/lib/orbitals.js`
- `src/engines/isomerism-explorer/lib/stereo.js`
- `src/engines/hydrocarbon-studio/lib/molecularGraph.js`
- `src/engines/shared-3d/`

Inspect their current implementation and reuse or carefully generalize compatible functionality.

The existing chemistry core already supports persistent atom identities, molecular graphs, formal charges, derived lone pairs, conservation checks and radical accounting.

The Free Radical Substitution scene controller already separates stable molecular graphs, freely movable molecular bodies and engaged reaction complexes.

The Nucleophilic Substitution controller already supports continuous reaction-coordinate progression and camera-independent molecular manipulation.

Extend these capabilities for electrophilic addition rather than unnecessarily duplicating them.

However, do not force electrophilic addition into the existing linear atom-transfer geometry model. Alkene protonation, halonium formation and ring opening require appropriate new geometric constraints.

Avoid breaking existing simulations while introducing shared functionality.

### 3. Independent design contribution

I want you to combine my ideas with your own expertise.

Act as a chemistry educator, scientific visualization specialist, instructional designer, UI/UX designer and software architect.

Review whether my suggested tabs and investigations are optimal.

You may improve the navigation, interaction flow, shared architecture and learning sequence wherever you identify a better approach.

The non-negotiable requirements are:

- Scientific accuracy.
- Genuine molecular interaction.
- Maximum available molecular workspace.
- Minimal visual clutter.
- Consistency with the latest e-Lab simulations.
- Effective classroom teaching.
- Independent student exploration.

Do not introduce features merely because they appeared in an earlier prompt.

### 4. Suggested investigations

Use three compact investigations:

**π Bond | Electrophilic Addition | Markovnikov's Rule**

Within Electrophilic Addition, provide contextual choices for hydrogen halide addition, halogen addition and acid-catalyzed hydration.

Follow the existing Learn | Explore mode convention.

You may refine this structure after evaluating the current simulation architecture.

Do not use curriculum-specific labels in the interface.

### 5. Learn mode

Follow the latest Free Radical Substitution Learn-mode approach.

Provide predefined reactions organized in a meaningful sequence.

Each reaction selection should display only the molecular species relevant to that investigation.

Provide:

- Play / Replay.
- Previous / Next.
- Rotatable molecular structures.
- A clearly readable reaction equation.
- A concise explanatory caption.
- Optional mechanism drawer.
- Fine control where appropriate.

Learn mode should help students understand the mechanism before independently exploring it.

Avoid displaying all reaction stages simultaneously.

### 6. Explore mode

Follow the latest owner-approved blank-canvas design.

The workspace should initially be completely empty.

Provide a collapsible molecular tray containing relevant alkenes and reagents.

Students should be able to drag molecular species from the tray into the workspace or use the existing accessible tap-to-place alternative.

Provide independent molecule selection, translation, rotation and deletion.

Use the existing selected-molecule tools and tray conventions wherever possible.

Clear should restore a completely blank workspace.

Do not automatically populate the workspace with unnecessary reactants, intermediates or products.

When compatible species approach each other appropriately, allow them to engage in a validated reaction pathway.

For unsupported combinations, provide concise feedback rather than generating an incorrect reaction.

### 7. Manual reaction progression

The teacher must retain control over molecular transformations.

Follow the continuous interaction principles established in Nucleophilic Substitution.

Support:

- Free molecular movement before engagement.
- Chemically appropriate approach detection.
- Continuous engagement without teleportation.
- Manual reaction-coordinate progression.
- Stopping during bond formation or cleavage.
- Inspection of transition states.
- Inspection of intermediates.
- Continuation from the current state.
- Independent camera rotation.
- Fine-control alternatives.

Automatic reaction playback may follow the existing Free Radical Substitution conventions, but manual fine control must allow the teacher to control the reaction continuously.

Selecting, rotating or deleting a free molecule must not accidentally advance a reaction.

Do not represent the educational reaction coordinate as actual molecular dynamics.

### 8. π Bond investigation

Use ethene as the introductory molecule.

Show the correct planar geometry of ethene, including two carbon atoms and four hydrogen atoms.

Provide optional representations of:

- Sigma framework.
- Unhybridized p orbitals.
- Sideways orbital overlap.
- Pi bonding electron density.
- Approximately 120-degree bond angles.
- Electron-rich regions.

The double bond consists of one sigma and one pi bond.

The two regions of π bonding electron density must not be represented as two separate pi bonds.

Use orbital phase colors consistently and distinguish them from charge colors.

Allow students to introduce HBr and investigate the interaction between the electrophilic hydrogen and the alkene π bond.

Explain that the alkene acts as an electron-pair donor.

Keep the introductory investigation focused.

### 9. Hydrogen halide addition

Begin with ethene and HBr.

CH₂=CH₂ + HBr → CH₃CH₂Br

Allow the teacher to drag the hydrogen end of HBr towards the alkene.

Show optional partial charges on HBr.

During protonation:

- The new C–H bond develops.
- The H–Br bond weakens and breaks heterolytically.
- The C=C bond order decreases to one.
- The carbon–carbon sigma bond remains intact.
- The protonated carbon develops tetrahedral geometry.
- Positive charge develops at the other carbon.
- Bromide separates.

Represent the conventional carbocation teaching intermediate with appropriate trigonal planar geometry and an optional empty p orbital.

Do not imply that a localized primary carbocation necessarily exists as a long-lived free species under actual reaction conditions.

Allow manual bromide attack to form the final product.

Show appropriate tetrahedral geometry and neutralization of the formal charges.

Preserve atom identity throughout.

Include HCl and HI where scientifically appropriate.

### 10. Electron-pair movement

Use the existing reaction chemistry core to derive or validate electron movement.

For alkene protonation, the conventional arrows must originate from:

1. The alkene π bond, directed towards the electrophilic hydrogen.
2. The H–X bonding pair, directed towards the halogen.

For subsequent nucleophilic attack, the arrow must originate from a nucleophile lone pair and point towards the electrophilic carbon.

The arrows belonging to an elementary step must be chemically consistent.

Do not create invalid stable structures between simultaneous electron movements.

Provide optional synchronized electron and curly-arrow overlays.

Do not reintroduce a compulsory Draw Arrows mode. The latest Nucleophilic Substitution rework removed this mode in favor of a simpler teaching experience.

### 11. Mechanism drawer

Reuse the latest conventional mechanism drawer design.

The teacher should be able to open and close it using the existing toolbar pattern.

Provide:

- Conventional displayed structural formulas.
- Full-headed curly arrows.
- Appropriate charges and lone pairs.
- Previous / Next.
- All steps.
- Match 3D, where appropriate.

The drawer should follow the current reaction or selected learning example.

Viewing a different mechanism step must not unexpectedly change the 3D reaction state.

Validate the 2D mechanism against the same authoritative molecular graph and electron-movement model used by the 3D workspace.

### 12. Markovnikov's rule — interactive discovery

Use propene and HBr as the primary example.

CH₃CH=CH₂ + HBr

Allow the teacher to choose either carbon of the double bond by physically directing the electrophile towards the desired reaction site.

The selected reaction site must determine the pathway.

Do not automatically force the major-product pathway.

#### Favored pathway

Hydrogen adds to the terminal carbon.

The conventional intermediate is the secondary carbocation:

CH₃–CH⁺–CH₃

Bromide attack produces:

CH₃–CHBr–CH₃

2-Bromopropane.

#### Less-favored pathway

Hydrogen adds to the central alkene carbon.

The corresponding localized teaching structure is:

CH₃–CH₂–CH₂⁺

The formal alternative product is:

CH₃–CH₂–CH₂Br

1-Bromopropane.

Present this as a conceptual comparison of the less-favored ionic pathway, not a guarantee of an experimentally observable minor product or a long-lived primary carbocation.

Both pathways must be explorable, but they must not be presented as equally probable.

### 13. Compare reaction pathways

Provide an optional comparison of the two protonation pathways.

Reuse compatible comparison components from Nucleophilic Substitution and Isomerism Explorer.

Allow the teacher to inspect:

- Protonation site.
- Developing positive charge.
- Carbocation structure.
- Carbocation classification.
- Relative stability.
- Qualitative activation barriers.
- Resulting regioisomer.

Only display side-by-side molecular workspaces when the comparison is explicitly requested.

Do not permanently divide the main workspace.

### 14. Carbocation stability

Reuse the existing carbocation stability investigation from Nucleophilic Substitution where possible.

For comparable simple alkyl carbocations, explain the general trend:

Tertiary > Secondary > Primary > Methyl

Provide optional visual explanations of:

- Empty p orbital.
- Hyperconjugation.
- Inductive effects.
- Resonance stabilization, where relevant.

Do not represent hyperconjugation as complete electron transfer or a permanent extra covalent bond.

Explain the limitations of the simple alkyl carbocation stability trend.

Avoid unnecessary duplication of an existing investigation.

### 15. Discover the rule

Allow the student to investigate the competing pathways before revealing Markovnikov's rule.

For conventional ionic addition of HX to suitable unsymmetrical alkenes, hydrogen generally adds to the carbon already bearing more hydrogen atoms, while the halogen adds to the other carbon.

Connect this pattern to the preferred protonation pathway and stabilization of the developing positive charge.

Emphasize mechanistic understanding rather than memorization.

Do not treat the rule as universal.

### 16. Halogen addition

Include bromine and chlorine addition to alkenes.

Use ethene and Br₂ as the introductory example under suitable nonaqueous conditions.

CH₂=CH₂ + Br₂ → BrCH₂CH₂Br

Allow Br₂ to be dragged towards the alkene.

Initially, Br₂ is nonpolar.

Show optional qualitative induced polarization during approach.

Do not invent numerical partial charges.

### 17. Bromonium ion formation

Develop a scientifically appropriate pathway for the formation of a cyclic bromonium ion.

Show:

- Participation of the alkene π bond.
- Heterolytic Br–Br cleavage.
- Formation of the bridged bromonium structure.
- Separation of bromide.
- Correct formal charges.

The bridging bromine must be bonded to both former alkene carbons.

Do not use an open carbocation as the standard bromination intermediate.

The existing linear atom-transfer pathway model will need extension to represent this bridged geometry correctly.

Allow the teacher to rotate and inspect the intermediate.

### 18. Anti addition

Allow bromide to approach from the opposite face of the bromonium bridge.

During manual reaction progression:

- Develop the new carbon–bromine bond.
- Break the corresponding bond to the bridging bromine.
- Open the three-membered ring.
- Develop the final tetrahedral carbon geometries.

Demonstrate anti addition clearly.

Validate the resulting stereochemistry.

Do not allow an ordinary same-face attack to generate an incorrect syn-addition product.

Include cyclohexene as an example producing trans-1,2-dibromocyclohexane.

Use appropriate nonplanar product geometry.

### 19. Stereochemical investigations

Include optional comparisons of cis- and trans-but-2-ene bromination.

For idealized stereospecific anti bromination:

- cis-But-2-ene produces a pair of enantiomers.
- trans-But-2-ene produces meso-2,3-dibromobutane.

Reuse the existing stereochemical analysis and molecular comparison functionality from Isomerism Explorer.

Calculate stereochemical descriptors from the molecular configuration rather than assigning them as decorative labels.

### 20. Bromine water

Provide an optional explanation of alkene-induced bromine water decolorization.

Distinguish aqueous reaction conditions from nonaqueous halogen addition.

Water can act as a nucleophile and produce bromohydrins.

Do not universally claim that bromine water produces only vicinal dibromides.

Implement bromohydrin formation only if the complete mechanism, including proton transfer, is scientifically validated.

### 21. Acid-catalyzed hydration

Include hydration of ethene and suitable unsymmetrical alkenes.

Use an appropriate acidic aqueous teaching model.

The complete mechanism must account for:

1. Protonation of the alkene.
2. Formation of the carbocation teaching intermediate.
3. Nucleophilic attack by water.
4. Formation of the protonated alcohol.
5. Deprotonation.
6. Regeneration of the acid catalyst.

Allow manual molecular interaction for each elementary step.

Water attack must not directly produce a neutral alcohol without accounting for the additional proton.

Connect hydration regioselectivity to Markovnikov's rule.

### 22. Molecular library

Include a focused collection of validated substrates:

- Ethene.
- Propene.
- But-1-ene.
- But-2-ene.
- 2-Methylpropene.
- 2-Methylbut-2-ene.
- Cyclohexene.
- Appropriate cis and trans alkene examples.

Include relevant reagents and intermediates contextually.

Do not overcrowd the molecular tray with every possible species.

Use existing molecular graph, formula, geometry and naming infrastructure.

### 23. Advanced extensions

The following may be implemented as optional investigations if the core simulation is complete and scientifically reliable.

**Carbocation rearrangements**

Demonstrate suitable 1,2-hydride and 1,2-alkyl shifts.

The migrating group must move with its bonding electron pair.

The current Nucleophilic Substitution status report identifies these transformations as not yet implemented. Do not assume an existing working rearrangement engine.

**Anti-Markovnikov radical addition**

Demonstrate the conventional peroxide effect for HBr.

Reuse the radical-aware chemistry core from Free Radical Substitution.

Explain that this is a different reaction mechanism, not merely reversed electrophilic addition.

For propene, demonstrate the essential propagation reactions:

Br• + CH₃CH=CH₂ → CH₃CH•CH₂Br

CH₃CH•CH₂Br + HBr → CH₃CH₂CH₂Br + Br•

Use appropriate fishhook arrows and radical accounting.

Do not generalize the peroxide effect to HCl or HI.

Keep both extensions optional.

### 24. Optional information and tools

Following the latest e-Lab design, keep the following hidden by default:

- Energy profiles.
- Detailed explanations.
- Carbocation stability comparisons.
- Reaction conditions.
- Key takeaways.
- Orbital overlays.
- Electron-pair overlays.
- Stereochemical analysis.
- Practice questions.

Use the existing Options, Help, More Info and Mechanism patterns.

Do not introduce a permanent Key Tools sidebar.

Every toggle must genuinely toggle off when selected again.

Opening or closing a panel must not reset the molecular scene.

Do not introduce unexplained guide lines or unnecessary visual overlays.

### 25. Energy profiles

Reuse the existing optional energy-profile design.

Provide qualitative reaction-coordinate diagrams appropriate to each supported mechanism.

Synchronize the marker with the authoritative reaction state.

For Markovnikov comparisons, illustrate the appropriate qualitative difference in competing kinetic barriers.

Do not fabricate activation energies, rate constants or product percentages.

Do not automatically assume every conceptual carbocation structure corresponds to a genuine energy minimum.

Do not confuse reaction coordinate with time.

### 26. Scientific state and geometry

Use a single authoritative reaction model.

Preserve:

- Atom identities.
- Element counts.
- Formal charges.
- Electron counts.
- Molecular connectivity.
- Stereochemical configuration.

Represent stable graph connectivity separately from transitional partial bonds.

Commit each elementary step only at the appropriate completion point.

Use smooth geometry transformations that respect local bonding constraints.

Validate:

- Planar alkene geometry.
- Trigonal planar carbocation geometry.
- Tetrahedral product geometry.
- Halonium bridge geometry.
- Anti addition.
- Proton-transfer accounting.

The existing reaction engines use idealized educational transition-state geometries. Maintain transparent labeling of this limitation.

Do not claim computational chemistry accuracy without supporting calculations.

### 27. Interface consistency

Follow the latest Free Radical Substitution and Nucleophilic Substitution design language.

Reuse:

- Shared simulation shell.
- Learn / Explore navigation.
- Molecular tray.
- Molecule selection tools.
- Mechanism drawer.
- Optional graph conventions.
- Fine-control interaction.
- Presentation mode.
- Shared element colors.
- Responsive container sizing.
- Existing session-state infrastructure.

Maximize the usable 3D workspace.

Ensure the simulation remains effective on classroom smartboards.

Use sufficiently large touch targets.

Support keyboard alternatives to dragging.

Do not permanently occupy the workspace with lengthy theoretical content.

### 28. Platform integration

Register the simulation through the current e-Lab catalogue, registry and engine-loading architecture.

Integrate with the existing Learn pages, simulation libraries, standalone pages, presentation functionality and admin management.

Follow existing access-control and permission policies.

Do not modify unrelated platform functionality.

### 29. Testing and verification

Follow the testing patterns established in the existing organic simulations.

Create focused pure-JavaScript chemistry tests, UI tests and real-pointer browser interaction tests.

Verify:

- Atom and charge conservation.
- Electron accounting.
- Correct molecular formulas.
- Correct reaction products.
- Both Markovnikov pathway selections.
- Continuous drag engagement.
- Independent molecule rotation.
- Camera independence.
- Correct halonium formation.
- Anti addition.
- Stereochemical outcomes.
- Acid catalyst regeneration.
- Blank Explore workspace.
- Tray placement and deletion.
- Clear behavior.
- Mechanism drawer synchronization.
- Optional panel toggles.
- Learn replay.
- Responsive layouts.
- Existing platform integration.

Run the relevant existing verification scripts and ensure the new simulation is included in the verification coverage.

Do not claim testing on physical touch hardware, real GPUs, browsers or accessibility tools unless those tests were actually performed.

### 30. Development priorities

Implement in the following order, unless your architectural review identifies a better sequence:

1. Shared architecture and Learn / Explore workspace.
2. Ethene π bond investigation.
3. Hydrogen halide addition with genuine manual interaction.
4. Markovnikov pathway selection and comparison.
5. Halonium ion formation and anti addition.
6. Acid-catalyzed hydration.
7. Optional advanced investigations.
8. Scientific validation and interaction refinement.

Do not sacrifice the quality of the core interaction to complete every optional feature.

### 31. Final review and documentation

Prepare a specification and honest status report consistent with the existing organic chemistry simulation documentation.

Identify:

- Features implemented.
- Existing components reused.
- New shared functionality.
- Scientific references.
- Architectural decisions.
- Improvements beyond my suggestions.
- Tests performed.
- Known scientific and technical limitations.
- Features deferred.
- Deviations from this prompt and their reasons.

Review the final simulation from the perspective of a teacher using a classroom smartboard and a student exploring independently.

### Final objective

The teacher should be able to begin with an empty workspace, drag an alkene and a reagent from the molecular tray, independently position and rotate them, manually control their interaction, inspect the changing bonds and complete the reaction.

Students should discover Markovnikov's rule by investigating alternative molecular pathways rather than simply reading a definition.

The simulation should demonstrate the differences between carbocation-mediated addition, halonium-mediated addition and acid-catalyzed hydration.

Maintain the simplicity of the latest Free Radical Substitution interface and the continuous molecular control of Nucleophilic Substitution.

Build upon the work we have already completed, contribute your own improvements and deliver a scientifically accurate, intuitive and genuinely interactive learning experience.