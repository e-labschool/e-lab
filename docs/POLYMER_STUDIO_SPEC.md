# e-Lab.school — Polymer Studio

> **Revision (UX rework).** Sections of this spec that describe the Repeating Unit Explorer tab, the six-way representation control, the properties activities (packing, forces between chains, material classes) and "instantaneous first dimerisation" are superseded by `POLYMER_STUDIO.md` and `POLYMER_STUDIO_STATUS.md`. The simulation now has three tabs (Addition, Condensation, Structure), bond-level electron animation behind a Polymerise button, and two toggles (Show repeating unit, Find monomer(s)).

## From Monomers to Materials

## 1. Project objective

Develop a new standalone interactive chemistry simulation titled **Polymer Studio — From Monomers to Materials**.

The simulation should enable students to understand polymerization through direct molecular interaction, construction of polymer chains, identification of repeating units, reconstruction of monomers and investigation of the relationship between polymer structure and material properties.

This must be an independent simulation with its own catalogue entry, engine, navigation, workspace, session state and verification tests.

Do not merge it with Functional Group Studio or Hydrocarbon Studio.

Compatible underlying molecular infrastructure may be shared.

## 2. Review the latest e-Lab architecture

Before implementing anything, inspect the latest working version of the e-Lab.school project.

In particular, review:

- Hydrocarbon Studio.
- Isomerism Explorer.
- Free Radical Substitution.
- Nucleophilic Substitution.
- Electrophilic Addition, if implemented.
- Shared 3D visualization components.
- Shared molecular graph infrastructure.
- Shared reaction chemistry infrastructure.
- Simulation dashboard and presentation architecture.
- Latest simulation specifications and status reports.

Relevant infrastructure identified in the previously reviewed project includes:

- `src/lib/reactions/chem.js`
- `src/lib/reactions/radical.js`
- `src/lib/reactions/pchip.js`
- `src/engines/shared-3d/`
- `src/engines/hydrocarbon-studio/lib/molecularGraph.js`
- `src/engines/isomerism-explorer/lib/stereo.js`
- `src/engines/free-radical-substitution/lib/scene.js`
- `src/engines/free-radical-substitution/lib/paths.js`
- `src/engines/free-radical-substitution/ui/Tray.jsx`
- `src/components/simulation/SimulationDashboard.jsx`
- `src/data/simulationCatalogue.js`
- `src/data/simulationRegistry.js`
- `src/data/simulationEngineComponents.js`

These are reference paths from an earlier reviewed version. Confirm the current paths and capabilities before making architectural decisions.

Reuse validated components wherever possible.

Do not create a completely different molecular visualization system or duplicate existing scientific logic unnecessarily.

## 3. Independent contribution and design freedom

I want you to combine your own ideas with the requirements in this prompt.

Act as:

- An experienced chemistry educator.
- A polymer chemistry specialist.
- A scientific visualization specialist.
- An instructional designer.
- A UI/UX designer.
- A senior software architect.

Consider whether my suggested navigation, molecular interaction, learning sequence and architecture can be improved.

Do not follow this prompt mechanically if a better educational or technical solution is available.

However, retain the fundamental requirements of scientific accuracy, genuine interaction, maximum workspace, minimal visual clutter and consistency with the latest e-Lab platform.

The objective is not to maximize the number of features.

The objective is to create a premium-quality learning experience.

## 4. Curriculum scope

Cover the polymer chemistry concepts relevant to international secondary and pre-university chemistry courses.

Include:

- Monomers and polymers.
- Addition polymerization.
- Condensation polymerization.
- Polymer chain growth.
- Repeating units.
- Identification of monomers from polymers.
- Identification of polymers from monomers.
- Polyester formation.
- Polyamide formation.
- Characteristic linkages.
- Small-molecule elimination.
- Polymer structure and properties.
- Hydrolysis and degradation.
- Selected advanced polymer chemistry concepts.

The simulation should support IB and Cambridge chemistry learning requirements.

Do not display curriculum-specific labels such as IB, SL, HL, AS Level or A Level inside the simulation.

Curriculum mapping may remain in the existing platform metadata.

## 5. Main navigation

My preferred structure is four main tabs:

**Addition Polymerization | Condensation Polymerization | Repeating Unit Explorer | Structure & Properties**

### Addition Polymerization

Investigate the transformation of unsaturated monomers into polymer chains.

### Condensation Polymerization

Investigate polyester and polyamide formation through functional group interactions.

### Repeating Unit Explorer

Identify, construct and extract repeating units and reconstruct monomers.

### Structure & Properties

Investigate polymer architecture, branching, cross-linking, packing and material behavior.

Within the first two tabs, follow the latest e-Lab Learn and Explore conventions.

You may improve this organization if a better learning flow is identified.

Do not create unnecessary main tabs for every individual polymer or theoretical concept.

## 6. Interface design

Follow the latest e-Lab simulation dashboard conventions.

Use the previously discussed Polymer Studio visual concept as a design reference, but simplify the layout wherever necessary.

The molecular workspace must occupy the maximum available space.

Do not permanently display separate Learn and Explore workspaces simultaneously.

The active mode should determine the content of the main workspace.

When optional panels are closed, aim to dedicate approximately 80–90% of the usable investigation area to the primary interaction wherever the existing dashboard permits.

The default interface should contain:

- Compact simulation title.
- Main navigation tabs.
- Learn / Explore selector where relevant.
- Large molecular workspace.
- Compact molecular or monomer tray.
- Essential interaction controls.
- Current reaction or construction information.
- Help, Options and fullscreen controls.

Keep the following optional or collapsible:

- Key ideas.
- Detailed theory.
- Polymer information.
- Reaction mechanisms.
- Molecular mass calculations.
- Energy considerations.
- Advanced polymer properties.
- Practice activities.
- Additional structural representations.

Do not introduce permanent Key Tools panels or unnecessarily large sidebars.

Opening or closing an information panel must not reset the molecular workspace.

Maintain the existing e-Lab theme, accessibility, responsive layout and presentation conventions.

# PART I — ADDITION POLYMERIZATION

## 7. Introductory Learn investigation

Begin with ethene as the default monomer.

Display a scientifically correct, interactive 3D ethene molecule.

Ethene must contain exactly:

- Two carbon atoms.
- Four hydrogen atoms.
- One carbon–carbon double bond.
- Four carbon–hydrogen bonds.

The geometry around each carbon should be approximately trigonal planar.

Allow the teacher to rotate the molecule and optionally reveal:

- Carbon–carbon sigma bond.
- Pi bonding interaction.
- Unhybridized p orbitals.
- Bond angles.
- Molecular formula.
- Displayed formula.

Introduce additional ethene molecules and demonstrate their incorporation into a growing polymer chain.

Explain that addition polymerization involves the conversion of the alkene double bonds into single bonds and formation of new carbon–carbon bonds between monomer-derived units.

The original carbon–carbon sigma bonds remain intact.

Do not describe the entire double bond as disappearing.

No small-molecule by-product is released in this conventional alkene addition polymerization model.

## 8. Continuous molecular transformation

The teacher must be able to control the polymer-building process.

During incorporation of a monomer:

- The relevant pi bonding interaction is removed.
- The original carbon–carbon sigma bond remains.
- A new carbon–carbon bond develops.
- Local geometry changes from approximately trigonal planar to tetrahedral.
- The growing chain adjusts its conformation appropriately.

Preserve atom identities throughout.

Do not replace the monomer with an unrelated product model.

Allow the teacher to pause during the transformation, rotate the scene, inspect the bonding changes and continue.

Use the existing reaction-coordinate and geometry interpolation infrastructure where scientifically appropriate.

Do not depict a carbon atom with five fully formed covalent bonds.

## 9. Learn mode controls

Provide the existing e-Lab guided-learning controls where appropriate:

- Previous / Next.
- Play / Pause.
- Replay.
- Reset.
- Fine Control.
- Rotate.
- Zoom.
- Optional mechanism drawer.

The teacher should be able to demonstrate one incorporation step slowly and then repeat the process to grow the chain.

Automatic playback may be available, but it must not be the only interaction.

## 10. Explore mode — Blank molecular workspace

Follow the latest Free Radical Substitution Explore-mode design.

Begin with a completely blank workspace.

Provide a collapsible monomer tray.

Students should be able to:

- Drag monomers into the workspace.
- Independently select molecules.
- Move and rotate individual molecules.
- Delete selected molecules.
- Select reactive or connection sites.
- Construct a growing polymer chain.
- Undo and redo construction actions.
- Clear the entire workspace.

Support the existing accessible tap-to-place alternative for touch devices.

Camera movement must remain independent of molecular movement.

## 11. Distinguish construction from reaction mechanisms

This is an important scientific requirement.

Simply bringing two neutral ethene molecules together must not be presented as a spontaneous chemical reaction.

Provide two clearly distinguished interaction contexts:

### Polymer construction

A simplified structural model in which students connect monomer-derived units to understand polymer connectivity and repeating structures.

### Reaction mechanism

A chemically appropriate model showing how a growing reactive chain incorporates a monomer under suitable initiation or catalytic conditions.

The construction mode should remain easy to use without requiring students to understand detailed polymerization mechanisms.

Clearly identify it as a structural construction model.

Do not present it as actual molecular dynamics or spontaneous polymerization.

## 12. Monomer tray and library

Include the following core examples.

| Monomer | Polymer |
|---|---|
| Ethene | Polyethene |
| Propene | Polypropene |
| Chloroethene | Polyvinyl chloride |
| Tetrafluoroethene | Polytetrafluoroethene |
| Phenylethene | Polystyrene |
| Methyl methacrylate | Poly(methyl methacrylate) |
| Acrylonitrile | Polyacrylonitrile |

Include suitable additional examples only when their structures and polymerization models are validated.

Display a compact molecular preview, monomer name and formula in the tray.

Do not overcrowd the tray with lengthy descriptions.

Allow filtering or searching if the library becomes large.

## 13. Interactive chain builder

The signature interaction should be manual polymer chain construction.

Students should physically drag monomers or monomer-derived units towards a valid growing chain end.

The system should identify compatible connection sites and provide a subtle visual indication.

When a valid connection is made:

- Update the molecular graph.
- Adjust the relevant bond orders.
- Preserve all atoms in the addition-polymer construction model.
- Generate appropriate local geometry.
- Update the chain length.
- Update the repeating-unit information.
- Update the molecular representations.

Provide a chain-length slider or Add Units control for quickly generating larger chains during classroom demonstrations.

Manual construction must remain available.

For substituted vinyl monomers, distinguish head-to-tail connectivity from other possible arrangements.

Use a regular head-to-tail model as the default where appropriate, without claiming that every real polymer has perfect regioregularity.

## 14. Chain ends and continuation bonds

Distinguish clearly between:

- An idealized repeating-unit representation.
- A finite molecular chain.
- A growing reactive polymer chain.
- A terminated polymer molecule.

Continuation bonds at the ends of a repeating-unit diagram are not actual unpaired electrons.

A finite molecular model must have chemically appropriate end groups or explicitly identified open connection ports.

A radical chain end must be represented as a radical only in the relevant mechanism model.

Do not leave carbon atoms with unexplained invalid valency.

Do not confuse the subscript n with a fixed number of atoms.

## 15. Structural representations

Reuse the existing Hydrocarbon Studio representation architecture.

Allow students to switch between:

- 3D ball-and-stick.
- Space-filling representation.
- Displayed formula.
- Condensed structural formula.
- Skeletal formula.
- Repeating-unit representation.

For example:

Ethene:

CH₂=CH₂

Polyethene:

[–CH₂–CH₂–]ₙ

Ensure that continuation bonds cross the repeating-unit brackets correctly.

All representations must derive from the same authoritative molecular graph or validated repeating-unit model.

Do not independently hard-code inconsistent structures for different representations.

## 16. Compact polymer information

Provide an optional information drawer containing:

- Monomer name.
- Monomer molecular formula.
- Polymer name.
- Repeating-unit formula.
- Repeating-unit molar mass.
- Number of repeating units displayed.
- Number of backbone atoms.
- Chain-end information.
- Degree of polymerization, where defined.

For finite chains, calculate molecular mass using the actual molecular graph and end groups.

For an idealized chain represented by n repeating units, distinguish n times the repeat-unit molar mass from the exact molar mass of a finite polymer molecule.

Explain that real polymer samples generally contain a distribution of chain lengths and molar masses.

Do not label every polymer sample with one exact molecular formula or molar mass.

## 17. Optional free radical polymerization mechanism

Reuse the radical-aware chemistry infrastructure from Free Radical Substitution.

Provide an optional mechanism investigation demonstrating:

### Initiation

Formation of initiating radicals from a suitable initiator and addition of a radical to an alkene monomer.

### Propagation

Addition of further monomers to the growing radical chain.

### Termination

Suitable examples of combination and, where validated, disproportionation.

During propagation:

- The radical site must be correctly transferred to the new chain end.
- Atom identities must be preserved.
- The new carbon–carbon bond must form correctly.
- The alkene bond order must change appropriately.
- Electron accounting must remain consistent.

Use single-headed fishhook arrows.

Allow the teacher to manually introduce successive monomers.

Do not require a new initiating radical for every propagation step.

Do not imply that all addition polymers are manufactured using free radical polymerization.

Explain that coordination, ionic and other polymerization mechanisms are also possible.

Keep detailed industrial mechanisms outside the core scope unless they provide genuine educational value.

# PART II — CONDENSATION POLYMERIZATION

## 18. Introductory investigation

Begin with a simple explanation of condensation polymerization using bifunctional monomers.

Students should understand that polymer chain growth can occur when suitable functional groups react and form covalent linkages.

In the selected conventional condensation examples, a small molecule is released during linkage formation.

The monomers must contain appropriate reactive functionality for continued chain growth.

Do not imply that every step-growth polymerization necessarily releases a small molecule.

## 19. Polyester formation

Use a simple diol and dicarboxylic acid example before introducing more complex industrial polymers.

Suggested introductory monomers:

- Ethane-1,2-diol.
- Butanedioic acid.

Then introduce:

- Ethane-1,2-diol.
- Benzene-1,4-dicarboxylic acid.

The latter pair provides a direct condensation teaching model for polyethylene terephthalate, PET.

Display both monomers as genuine interactive 3D structures.

Allow students to reveal their functional groups.

Highlight:

- Hydroxyl groups.
- Carboxyl groups.
- Compatible reacting sites.

Use the existing or newly generalized functional group recognition infrastructure where appropriate.

## 20. Interactive ester linkage formation

Allow the teacher to drag the appropriate functional groups towards one another.

Demonstrate the net transformation:

Carboxylic acid + Alcohol → Ester + Water

For the conventional net atom-mapping model:

- The alcohol oxygen becomes the ester single-bond oxygen.
- The carboxyl carbon remains the carbonyl carbon.
- The relevant atoms removed from the reactants form a water molecule.
- The ester linkage is formed.
- Remaining functional groups are available for further chain growth.

Use an actual water molecule in the molecular workspace.

Do not simply delete the eliminated atoms.

Preserve atom identities and validate atom conservation.

Clearly identify this as a net condensation model, not a complete elementary esterification mechanism.

Do not imply that direct contact between the monomers automatically causes esterification under ordinary conditions.

Provide a concise optional explanation of appropriate reaction conditions.

## 21. PET repeating unit

Display and validate the conventional PET repeating structure:

[–O–CH₂–CH₂–O–C(=O)–C₆H₄–C(=O)–]ₙ

The aromatic ring must have the correct para substitution pattern.

The ester linkages must be chemically correct.

Allow students to:

- Highlight the diol-derived segment.
- Highlight the dicarboxylic-acid-derived segment.
- Identify the ester linkages.
- Identify the repeating unit.
- Reconstruct the original monomers.

The repeating unit contains two ester linkages when the continuation across the repeat boundary is included.

## 22. Polyamide formation

Use hexane-1,6-diamine and hexanedioic acid as the default example.

These provide the conventional direct condensation teaching model for nylon-6,6.

Allow students to identify:

- Amine groups.
- Carboxyl groups.
- Compatible reacting sites.

Demonstrate the net transformation:

Carboxylic acid + Amine → Amide + Water

Show formation of the amide linkage:

–C(=O)–NH–

Account for the eliminated atoms by forming a water molecule.

Do not portray direct acid–amine contact as automatically producing an amide at room temperature.

Explain that acid–base salt formation may occur and that suitable conditions are needed for condensation.

## 23. Nylon-6,6 repeating unit

Display the conventional repeating unit:

[–NH–(CH₂)₆–NH–C(=O)–(CH₂)₄–C(=O)–]ₙ

Validate the carbon counts carefully.

Hexanedioic acid contains six carbon atoms in total, including the two carboxyl carbons.

The diamine contains six methylene carbons.

Do not incorrectly display six methylene groups in the dicarboxylic-acid-derived segment.

Allow students to identify both monomer-derived segments and the amide linkages.

## 24. Condensation chain builder

Follow the blank-workspace Explore convention.

Provide a tray containing suitable:

- Diols.
- Dicarboxylic acids.
- Diamines.
- Hydroxycarboxylic acids.
- Selected amino acids.
- Optional diacyl chlorides.

Allow students to construct polymer chains by manually selecting compatible functional groups.

The system should:

- Detect the selected functional groups.
- Validate the proposed connection.
- Form the correct linkage.
- Generate the appropriate small-molecule by-product.
- Preserve remaining reactive chain ends.
- Update the molecular graph.
- Update the chain geometry.
- Update all molecular representations.

Allow monomer–monomer, monomer–oligomer and oligomer–oligomer connections where appropriate.

Do not restrict condensation polymerization to growth exclusively at one active chain end.

This distinction is important when comparing step-growth condensation models with chain-growth addition polymerization.

## 25. Functional group compatibility

The system must not allow arbitrary functional groups to join and produce chemically invalid structures.

Provide validated rules for supported net transformations.

Examples:

- Carboxyl group + hydroxyl group → Ester linkage.
- Carboxyl group + amine group → Amide linkage.
- Acyl chloride + hydroxyl group → Ester linkage + HCl.
- Acyl chloride + amine group → Amide linkage + HCl.

For acyl chloride examples, represent suitable conditions and account for hydrogen chloride or its neutralization where explicitly modeled.

Do not claim that all condensation polymerizations release water.

Unsupported combinations should produce concise feedback rather than incorrect molecules.

## 26. Monofunctional versus bifunctional monomers

Include a small investigation explaining why functionality matters.

Allow students to compare:

- A monofunctional alcohol.
- A diol.
- A monocarboxylic acid.
- A dicarboxylic acid.
- A diamine.

Demonstrate that monofunctional molecules may cap a growing chain rather than support continued linear growth through that end.

Bifunctional monomers can support linear chain formation when their functional groups are compatible.

Monomers with functionality greater than two may support branching or network formation under suitable conditions.

Keep advanced network formation optional.

## 27. Small-molecule elimination counter

Provide a compact optional counter showing:

- Number of monomer molecules incorporated.
- Number of new condensation linkages formed.
- Number of water molecules released.
- Number of other small molecules released, if applicable.
- Remaining functional groups.

For a single linear chain formed from m initially separate bifunctional monomer molecules through one condensation linkage per joining event:

Number of new linkages = m − 1

If each joining event releases one water molecule:

Number of water molecules = m − 1

Derive the actual counts from the molecular graph and reaction history.

Do not apply this formula indiscriminately to multiple chains, cyclic polymers, branched networks or reactions with different stoichiometry.

## 28. Additional condensation examples

Include selected examples such as:

- PET.
- Nylon-6,6.
- A simple aliphatic polyester.
- Polylactic acid using an explicitly identified direct condensation model.
- A simple model polypeptide.

For PLA, acknowledge that industrial production commonly uses lactide ring-opening polymerization rather than relying exclusively on direct condensation.

For polypeptides, distinguish a simplified peptide-linkage construction model from actual biological protein synthesis.

Do not expand this simulation into a complete biochemistry laboratory.

# PART III — REPEATING UNIT EXPLORER

## 29. Dedicated repeating-unit investigation

This must be a primary tab.

Students frequently struggle with identifying the smallest repeating structure, placing brackets correctly and reconstructing monomers.

The investigation should provide four contextual activities:

**Identify Repeating Unit | Monomer to Polymer | Polymer to Monomer | Identify Polymerization Type**

Do not permanently display all activities simultaneously.

## 30. Identify the repeating unit

Display a sufficiently long polymer segment.

Allow students to physically drag and resize selection brackets along the polymer backbone.

Support:

- Selecting the starting boundary.
- Selecting the ending boundary.
- Moving the entire selection.
- Resizing the selected region.
- Highlighting the selected atoms and bonds.
- Previewing the repeating-unit representation.
- Checking the answer.
- Revealing the correct unit when requested.

The selected region must include all relevant side groups.

Do not validate an answer merely by counting backbone carbon atoms.

Validate the actual molecular connectivity, atom types, bond orders and repeating pattern.

Accept chemically equivalent representations where appropriate.

## 31. Repeating-unit equivalence

The validation engine should recognize:

- Equivalent starting positions in a periodic chain.
- Reversed representations.
- Chemically equivalent orientations.
- Valid alternative repeat boundaries.
- Appropriate stereochemical information.

Distinguish between:

- A valid constitutional repeating unit.
- A multiple of the smallest repeating unit.
- An incomplete repeating fragment.
- A conventional monomer-derived repeating-unit representation.

For polyethene, the smallest constitutional repeating pattern may be represented by –CH₂–, whereas the conventional school-level monomer-derived repeating unit is –CH₂–CH₂–.

Explain this distinction rather than incorrectly rejecting a chemically meaningful representation.

For stereoregular polymers, account for the stereochemical periodicity where relevant.

## 32. Repeating-unit feedback

Provide meaningful feedback.

Examples:

- Your selection contains two complete repeating units. Try identifying a smaller repeating pattern.
- A side group is missing from your selection.
- The continuation bonds must connect to the neighboring repeating units.
- Your selection has the correct atoms but does not reproduce the correct connectivity.
- Your representation is chemically equivalent to the expected repeating unit.

Avoid feedback that only says Correct or Incorrect.

## 33. Monomer to polymer

Give students a monomer and ask them to construct the conventional polymer repeating unit.

For example:

CH₂=CHCl

Students should:

- Identify the alkene double bond.
- Change the double bond to a single bond.
- Preserve the chlorine substituent.
- Add the appropriate continuation bonds.
- Place repeating-unit brackets.
- Add the subscript n.

Expected conventional representation:

[–CH₂–CHCl–]ₙ

Support other addition polymers from the validated library.

For condensation examples, provide the appropriate monomer pair and ask students to construct the repeating unit.

Validate the linkage and eliminated atoms.

## 34. Polymer to monomer

Provide a polymer segment or repeating unit.

Students should reconstruct the original monomer or monomers.

For conventional vinyl addition polymers:

- Identify the appropriate backbone segment.
- Remove the continuation bonds conceptually.
- Restore the appropriate carbon–carbon double bond.
- Preserve all substituents.

For condensation polymers:

- Identify ester or amide linkages.
- Select appropriate disconnection sites.
- Restore the appropriate terminal functional groups.
- Reconstruct the original monomer pair.

For PET, reconstruct a suitable diol and dicarboxylic acid.

For nylon-6,6, reconstruct a suitable diamine and dicarboxylic acid.

Where multiple synthetic routes could produce the same polymer, accept appropriate alternatives or specify the expected starting-monomer family.

Do not claim that a polymer structure uniquely identifies its industrial synthesis route.

## 35. Identify the polymerization type

Present a validated unknown polymer structure.

Ask students to identify:

- Characteristic repeating unit.
- Characteristic linkage.
- Likely polymerization category in the selected context.
- Suitable monomer or monomers.
- Small molecule eliminated, where applicable.

Use examples with clear school-level interpretations.

Do not imply that the presence of a particular linkage always uniquely establishes the polymerization mechanism.

## 36. Challenge progression

Provide optional difficulty levels.

### Foundation

- Identify addition-polymer repeating units.
- Match monomers to polymers.
- Identify ester and amide linkages.

### Intermediate

- Construct repeating units.
- Reconstruct monomers.
- Compare addition and condensation polymerization.

### Advanced

- Identify equivalent repeating-unit representations.
- Analyze substituted or multifunctional monomers.
- Investigate stereochemical periodicity.
- Evaluate alternative synthetic routes.

Do not display curriculum-specific level labels.

Do not interrupt teacher demonstrations with compulsory challenges.

# PART IV — POLYMER STRUCTURE AND PROPERTIES

## 37. Molecular architecture

Provide a focused investigation of:

- Linear polymers.
- Branched polymers.
- Cross-linked polymers.

Use scientifically appropriate molecular or coarse-grained representations.

Allow the teacher to switch between detailed molecular structures and simplified chain representations.

Clearly distinguish the two visualization scales.

Do not represent simplified colored chains as atomically resolved molecular models.

## 38. Linear and branched polymers

Use polyethylene as a suitable comparison.

Include HDPE and LDPE as contextual examples.

Allow students to:

- Compare chain architecture.
- Introduce branches in a structural model.
- Observe qualitative differences in packing.
- Compare ordered and disordered regions.
- Investigate the influence of branching on crystallinity.

Explain that branching can disrupt regular packing in polyethylene.

Do not imply that branching alone determines density, melting behavior or mechanical properties for every polymer.

Use verified material data where quantitative comparisons are displayed.

## 39. Cross-linking

Allow students to introduce validated covalent cross-links between compatible polymer chains in a conceptual network model.

Show how cross-links restrict independent chain movement.

Provide a qualitative comparison between:

- Uncross-linked chains.
- Lightly cross-linked networks.
- Highly cross-linked networks.

Do not confuse covalent cross-links with intermolecular attractions.

If simplified cross-linking is used, clearly label it as a network construction model.

## 40. Stretch and release

Provide an interactive mechanical concept model.

The teacher should be able to stretch a polymer chain or network manually.

Observe:

- Chain uncoiling.
- Chain alignment.
- Relative chain movement.
- Restrictions caused by cross-links.
- Recovery after release in an appropriate elastic network.

Use a qualitative model unless a validated mechanical model is available.

Do not display invented force values, stress–strain data or quantitative elasticity predictions.

Do not imply that ordinary elastic stretching primarily involves large changes in covalent bond lengths.

## 41. Intermolecular forces

Include a contextual investigation comparing interactions between polymer chains.

Suitable examples:

- Polyethene: London dispersion interactions.
- Polyesters: dispersion and permanent dipole interactions.
- Polyamides: dispersion, dipole interactions and hydrogen bonding.

Allow students to move neighboring chains towards and away from one another.

Use the existing intermolecular force visualization infrastructure where appropriate.

Hydrogen bonds must occur between chemically appropriate donor and acceptor sites.

Do not show every pair of polar atoms forming a hydrogen bond.

Distinguish intermolecular attractions from covalent backbone bonds.

## 42. Crystallinity and chain packing

Provide a qualitative investigation of:

- Ordered chain regions.
- Disordered chain regions.
- Chain packing.
- Influence of chain regularity.
- Influence of branching.
- Influence of intermolecular interactions.

Explain that many polymers are semicrystalline rather than completely crystalline or completely amorphous.

Do not invent exact crystallinity percentages.

If numerical data are displayed, use validated material-specific data with appropriate conditions.

## 43. Thermoplastics, thermosets and elastomers

Provide an optional comparison.

Explain:

- Thermoplastics can soften and flow under suitable heating conditions.
- Highly cross-linked thermosetting networks generally do not melt and flow like thermoplastics.
- Elastomeric behavior depends on chain flexibility, network structure and temperature.

Use conceptual chain mobility visualizations.

Do not imply that heating a thermoplastic necessarily breaks its covalent backbone.

Do not present every elastomer as having the same chemical structure.

## 44. Optional tacticity investigation

Use polypropene as the primary example.

Provide:

- Isotactic arrangements.
- Syndiotactic arrangements.
- Atactic arrangements.

Reuse validated stereochemical infrastructure from Isomerism Explorer.

Generate actual stereochemical configurations rather than merely moving substituents above and below an arbitrary screen plane.

Allow students to rotate the chain and inspect the configuration sequence.

Explain how stereoregularity can influence packing and crystallinity.

Do not confuse changes in molecular conformation with changes in stereochemical configuration.

Keep tacticity optional.

## 45. Hydrolysis and degradation

Provide a contextual investigation of hydrolysis of selected ester and amide linkages.

Allow the teacher to select a linkage and introduce water in an appropriate net hydrolysis model.

Show:

- Cleavage of the selected linkage.
- Formation of appropriate terminal functional groups.
- Atom conservation.
- Reduction in chain length.

Distinguish chemical degradation from physical fragmentation.

Explain that hydrolysis depends on polymer structure and environmental or reaction conditions.

Do not imply that all condensation polymers biodegrade readily.

Do not present hydrolysis as spontaneous merely because water is dragged near a polymer.

# PART V — SHARED LEARNING AND INTERACTION TOOLS

## 46. Predict–Observe–Explain

Follow the existing e-Lab learning philosophy.

Provide optional prediction opportunities before revealing:

- The resulting polymer.
- The repeating unit.
- The characteristic linkage.
- The small molecule released.
- The original monomers.
- The influence of branching.
- The effect of cross-linking.

Students should be able to investigate before receiving the explanation.

Avoid permanently revealing answers in challenge mode.

## 47. Teacher presentation mode

The simulation should be especially suitable for classroom smartboards.

The teacher should be able to:

1. Display an ethene molecule.
2. Reveal its double bond.
3. Introduce additional monomers.
4. Construct a growing polymer chain.
5. Inspect changing bond orders and geometry.
6. Highlight a repeating unit.
7. Switch to propene or chloroethene.
8. Compare the resulting polymers.
9. Introduce a diol and dicarboxylic acid.
10. Form an ester linkage.
11. Observe water elimination.
12. Construct a polyester.
13. Construct a polyamide.
14. Identify repeating units.
15. Reconstruct original monomers.
16. Compare linear, branched and cross-linked structures.
17. Investigate qualitative material properties.

The teacher must control the pace.

Use large, readable controls and the existing fullscreen presentation infrastructure.

## 48. Optional mechanism drawer

Reuse the existing conventional mechanism drawer where appropriate.

For addition polymerization, provide validated radical mechanism representations for selected examples.

For condensation polymerization, provide clear net reaction diagrams.

Do not confuse a net condensation transformation with a complete elementary mechanism.

Detailed esterification or acyl substitution mechanisms may be optional extensions.

The drawer should not permanently reduce the primary workspace.

# PART VI — TECHNICAL ARCHITECTURE

## 49. Polymer-aware molecular model

Extend the existing molecular graph infrastructure to support:

- Persistent atom identities.
- Monomer provenance.
- Bond connectivity.
- Bond orders.
- Formal charges.
- Radical sites.
- Chain ends.
- Connection ports.
- Repeating-unit boundaries.
- Polymer chain topology.
- Branches.
- Cross-links.
- Stereochemical configurations.

Maintain a clear distinction between:

- Finite molecular graphs.
- Idealized repeating-unit graphs.
- Reactive growing chains.
- Coarse-grained material models.

Do not force all four representations into an unsuitable single data structure.

Use shared abstractions only where they improve reliability and maintainability.

## 50. Atom provenance

Track which monomer each atom originated from.

Provide an optional Color by Monomer visualization.

Students should be able to see how different monomer-derived segments contribute to the polymer.

Use subtle outlines or overlays so standard element colors remain recognizable.

For condensation reactions, preserve the identities of atoms transferred into water or other by-products.

## 51. Repeating-unit recognition engine

Develop a reusable recognition model that evaluates periodic molecular connectivity.

It should consider:

- Atom types.
- Bond orders.
- Side groups.
- Backbone connectivity.
- Equivalent orientations.
- Repeat boundaries.
- Relevant stereochemistry.

Do not rely exclusively on formula matching or fixed atom counts.

Use curated validated examples for the initial release.

If generalized periodic graph recognition is not reliable for arbitrary polymers, limit the supported scope and document it.

Do not fabricate correct-looking results for unsupported structures.

## 52. Authoritative state

Maintain one authoritative state for each active investigation.

Synchronize:

- Molecular graph.
- Geometry.
- Chain length.
- Reaction or construction stage.
- Monomer identities.
- Repeating-unit selection.
- Molecular formulas.
- Structural representations.
- By-product counts.
- Optional information panels.

Do not allow different representations to contradict one another.

Opening a panel must not silently rebuild or reset the chain.

## 53. Geometry and performance

Use the existing Three.js and React Three Fiber infrastructure where appropriate.

For short chains, display atomically detailed models.

For longer chains, use efficient rendering, instancing, level-of-detail strategies or clearly labeled coarse-grained models.

Avoid generating thousands of unnecessary individual React components.

Use scientifically reasonable polymer conformations.

Do not force every polymer into a permanently straight or planar zigzag structure.

Maintain smooth interaction on ordinary school laptops.

## 54. Responsive design and accessibility

Follow the existing e-Lab dashboard contract.

Test:

- Learn-page embeds.
- Standalone pages.
- Fullscreen presentation.
- Desktop landscape layouts.
- Tablet layouts.
- Mobile layouts.

Provide keyboard and touch alternatives for:

- Monomer placement.
- Molecular selection.
- Connection-site selection.
- Chain construction.
- Repeating-unit bracket movement.
- Zoom and rotation.
- Undo and reset.

Use readable contrast and sufficiently large interaction targets.

# PART VII — SCIENTIFIC VALIDATION

## 55. Misconceptions to prevent

The simulation must not reinforce the following misconceptions:

- The entire alkene double bond disappears during addition polymerization.
- The original carbon–carbon sigma bond breaks.
- Neutral monomers spontaneously polymerize whenever they touch.
- Every addition polymer is formed by a radical mechanism.
- Every polymer molecule has the same chain length.
- A continuation bond represents an unpaired electron.
- Every repeating unit is necessarily identical to an isolated monomer molecule.
- Every condensation reaction releases water.
- Every step-growth polymerization releases a small molecule.
- Condensation polymerization can only occur at one active chain end.
- Monofunctional monomers always support continued chain growth.
- Polyester and polyamide linkages are identical.
- Atoms eliminated during condensation simply disappear.
- A polymer structure always uniquely determines its synthesis route.
- All condensation polymers are biodegradable.
- All polymers are completely crystalline or completely amorphous.
- Branching alone determines every material property.
- Cross-links are ordinary intermolecular attractions.
- Elastic stretching primarily involves breaking covalent bonds.
- Tacticity is merely a change in chain conformation.

Scientific correctness must be implemented in the underlying model, not merely explained through text.

## 56. Acceptance tests

Verify at minimum:

1. Ethene has the correct atom count and geometry.
2. Addition-polymer construction preserves all monomer atoms.
3. Alkene bond orders change correctly.
4. New backbone bonds form correctly.
5. Finite chains have valid end groups or explicitly modeled connection ports.
6. Radical chain ends are represented correctly.
7. Radical propagation preserves electron accounting.
8. Monomers can be independently dragged and rotated.
9. Camera movement does not change the reaction state.
10. The Explore workspace begins empty.
11. Clear restores an empty workspace.
12. Polyester formation produces the correct ester linkage.
13. Polyamide formation produces the correct amide linkage.
14. Eliminated atoms form the correct by-product.
15. PET has the correct repeating-unit structure.
16. Nylon-6,6 has the correct repeating-unit structure.
17. Condensation linkage counts match the reaction history.
18. Monofunctional molecules behave appropriately in the construction model.
19. Equivalent repeating-unit representations are accepted.
20. Incomplete repeating fragments are rejected.
21. Multiple repeating units receive appropriate feedback.
22. Monomer reconstruction is chemically valid.
23. Stereochemical information is preserved where relevant.
24. Optional panels do not reset the workspace.
25. All molecular representations remain synchronized.
26. Polymer-property models are appropriately labeled as qualitative.
27. Responsive and presentation layouts remain usable.

# PART VIII — PLATFORM INTEGRATION AND DELIVERY

## 57. Standalone simulation integration

Register Polymer Studio independently through the current e-Lab catalogue and engine-loading architecture.

Ensure independent integration with:

- Simulation library.
- Learn-page simulation blocks.
- Standalone simulation pages.
- Teacher presentation.
- Admin management.
- Existing access policies.
- Session persistence.
- Fullscreen mode.

Do not merge its state or navigation with Functional Group Studio.

Do not change existing permissions or access tiers without approval.

## 58. Implementation sequence

Suggested implementation priorities:

### Stage 1

Shared architecture, dashboard integration and molecular workspace.

### Stage 2

Addition-polymer construction, monomer tray and structural representations.

### Stage 3

Condensation-polymer construction, linkage formation and by-product accounting.

### Stage 4

Repeating Unit Explorer and monomer reconstruction.

### Stage 5

Polymer structure and qualitative material properties.

### Stage 6

Optional radical mechanism, tacticity and hydrolysis investigations.

### Stage 7

Scientific validation, interaction testing, performance and platform integration.

Do not sacrifice the quality of the core investigations to complete every optional feature.

## 59. Testing and documentation

Follow the latest e-Lab verification conventions.

Add focused chemistry tests, molecular graph tests, repeating-unit validation tests and real-pointer browser interaction tests.

Run the relevant existing platform, dashboard, shared 3D, accessibility, build and lint checks.

Ensure the new simulation is included in the verification coverage.

Prepare an independent specification and status report.

Report:

- Implemented features.
- Existing components reused.
- New shared components introduced.
- Scientific references.
- Architectural decisions.
- Improvements beyond this prompt.
- Tests actually performed.
- Known limitations.
- Deferred features.
- Significant deviations and their reasons.

Do not claim a feature works unless it has been implemented and tested.

## Final vision

The teacher should be able to introduce monomers, physically construct polymer chains, inspect the changing bonds, identify repeating units, reconstruct monomers and demonstrate how polymer architecture influences material properties.

Students should understand polymer chemistry through construction and investigation rather than memorizing repeating-unit diagrams.

The simulation should be simple to operate, scientifically reliable, visually engaging and powerful enough for effective classroom teaching.

Build upon the latest e-Lab architecture, contribute your own improvements and deliver Polymer Studio as a completely independent, premium-quality simulation.