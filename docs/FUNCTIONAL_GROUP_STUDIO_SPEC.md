# e-Lab.school — Functional Group Studio

> **Revision (UX rework).** Sections of this spec that describe Identify & Name with atom selection, a Check button, the structural-features option or multi-step answers are superseded by `FUNCTIONAL_GROUP_STUDIO.md`: each question is one step (tap one big name button; Classify has the atom auto-highlighted; Name Molecule is typed with a Show hint).

## Explore, Build & Identify

## 1. Project objective

Develop a new standalone interactive chemistry simulation titled **Functional Group Studio — Explore, Build & Identify**.

The simulation should enable students to understand organic functional groups through interactive 3D molecular exploration, structural construction, functional group recognition, classification and systematic nomenclature.

This must be a completely independent simulation.

It must have its own:

- Simulation catalogue entry.
- Engine.
- Navigation.
- Molecular workspace.
- Session state.
- Learning activities.
- Scientific validation tests.
- Documentation.

Do not merge Functional Group Studio with Polymer Studio, Hydrocarbon Studio or any reaction simulation.

Reuse compatible underlying molecular infrastructure without combining their user interfaces.

## 2. Review the existing project

Before implementation, inspect the latest working e-Lab.school codebase.

In particular, review:

- Hydrocarbon Studio.
- Isomerism Explorer.
- Shared molecular graph infrastructure.
- Existing nomenclature logic.
- Existing molecular geometry generation.
- Shared element styling.
- Existing molecular representations.
- Free Radical Substitution molecular tray and manipulation controls.
- Shared simulation dashboard.
- Shared presentation and session architecture.

Relevant previously identified infrastructure includes:

- `src/engines/hydrocarbon-studio/lib/molecularGraph.js`
- `src/engines/isomerism-explorer/lib/stereo.js`
- `src/engines/shared-3d/`
- `src/lib/reactions/chem.js`
- `src/engines/free-radical-substitution/ui/Tray.jsx`
- `src/components/simulation/SimulationDashboard.jsx`
- `src/data/simulationCatalogue.js`
- `src/data/simulationRegistry.js`
- `src/data/simulationEngineComponents.js`

Confirm the current paths and capabilities.

Extend the existing molecular-building and naming functionality wherever possible.

Do not create another unrelated molecular editor.

## 3. Independent contribution

I want you to combine your own scientific, educational and technical ideas with this prompt.

Act as:

- An organic chemistry educator.
- A molecular visualization specialist.
- An instructional designer.
- A nomenclature specialist.
- A UI/UX designer.
- A senior software architect.

Determine whether the proposed navigation, interaction model and learning sequence can be improved.

You may refine the interface and architecture where necessary.

However, maintain the intended scope.

Do not turn this into a complete organic chemistry reaction, synthesis, spectroscopy or physical properties laboratory.

The primary focus is functional groups, molecular structure, classification and naming.

## 4. Learning objectives

Students should be able to:

- Identify common organic functional groups.
- Recognize homologous series.
- Distinguish functional groups from entire molecules.
- Understand the structural features of different homologous series.
- Construct molecules containing selected functional groups.
- Identify functional group positions.
- Understand changes in molecular formula.
- Identify primary, secondary and tertiary structures where applicable.
- Apply appropriate systematic nomenclature.
- Recognize molecules containing multiple functional groups.
- Distinguish structurally similar functional groups.
- Interpret displayed, condensed, skeletal and 3D molecular representations.

Cover relevant international secondary and pre-university chemistry requirements.

Do not display curriculum-specific labels inside the simulation.

## 5. Main navigation

My preferred structure is three main tabs:

**Learn | Build & Explore | Identify & Name**

### Learn

Explore a curated functional group library using validated interactive molecular examples.

### Build & Explore

Construct molecules by attaching functional groups to appropriate molecular sites.

### Identify & Name

Practice functional group recognition, classification, nomenclature and molecular construction.

Primary, secondary and tertiary classification should be contextual rather than requiring another permanent main tab.

You may improve the navigation if the latest project architecture supports a better learning experience.

## 6. Interface design

Follow the latest e-Lab design conventions.

The molecular workspace must dominate the screen.

The default interface should contain:

- Compact simulation title.
- Three main tabs.
- Functional group selector or collapsible tray.
- Large interactive molecular workspace.
- Essential molecular manipulation tools.
- Compact molecular information.
- Help, Options and fullscreen controls.

Keep the following optional:

- Detailed functional group explanations.
- Nomenclature rules.
- General formula information.
- Classification explanations.
- Multiple structural representations.
- Advanced naming information.
- Additional examples.

Do not permanently display large theory panels.

Do not introduce a permanent Key Tools sidebar.

Do not display all functional groups and their descriptions simultaneously.

Use progressive disclosure.

Opening or closing optional information must not reset the molecular workspace.

# PART I — LEARN

## 7. Functional group library

Provide a curated library of common organic functional groups and homologous series.

Include the following core examples:

| Homologous series or class | Structural feature | Default example |
|---|---|---|
| Alkanes | C–C and C–H single bonds | Propane |
| Alkenes | C=C | Ethene |
| Alkynes | C≡C | Ethyne |
| Halogenoalkanes | C–X | Chloroethane |
| Alcohols | –OH on a saturated carbon | Ethanol |
| Aldehydes | –CHO | Ethanal |
| Ketones | >C=O | Propanone |
| Carboxylic acids | –COOH | Ethanoic acid |
| Ethers | C–O–C ether linkage | Methoxymethane |
| Esters | –C(=O)–O– | Ethyl ethanoate |
| Amines | Amino functionality | Ethanamine |
| Amides | –C(=O)–N– | Ethanamide |
| Nitriles | –C≡N | Ethanenitrile |
| Phenols | –OH directly attached to an aromatic ring | Phenol |
| Acyl chlorides | –C(=O)Cl | Ethanoyl chloride |
| Aromatic hydrocarbons | Aromatic ring system | Benzene |

Include additional examples only when their molecular structures, recognition rules and naming are validated.

Explain that alkanes do not contain a conventional characteristic functional group comparable to alcohols or carbonyl compounds.

Do not incorrectly identify every aromatic compound as containing a phenyl substituent.

## 8. Functional group selection

When the student selects a functional group or homologous series, display one scientifically correct 3D molecular example.

Allow the student to:

- Rotate the molecule.
- Zoom.
- Pan.
- Select atoms.
- Select bonds.
- Highlight the functional group.
- Hide or reveal hydrogen atoms.
- Switch between ball-and-stick and space-filling models.
- Reveal relevant lone pairs or bond polarity where appropriate.

Reuse existing shared molecular rendering components.

Do not use static images as the primary molecular investigation.

## 9. Functional group highlighting

The functional group must be visually distinguishable without permanently changing standard element colors.

Use an appropriate combination of:

- Atom outlines.
- Bond highlighting.
- Subtle halos.
- Selection boundaries.
- Optional labels.

For example:

- Highlight the oxygen and hydrogen of the alcohol hydroxyl group.
- Highlight the carbonyl carbon and oxygen in a ketone.
- Highlight the complete carboxyl group in a carboxylic acid.
- Highlight the carbonyl and single-bond oxygen in an ester.
- Highlight the carbonyl carbon, oxygen and nitrogen in an amide.

Use the molecular graph to determine the highlighted atoms and bonds.

Do not manually place unrelated colored overlays that become disconnected when the molecule rotates.

Allow the teacher to toggle highlighting off.

## 10. Functional group information

Provide a compact information strip beneath the molecular workspace.

Display:

- Molecule name.
- Molecular formula.
- Functional group.
- Homologous series or compound class.

Additional information should be available through an optional drawer:

- General formula, where applicable.
- Characteristic structural features.
- Naming prefix or suffix.
- Relevant classification.
- Related examples.

General formulas must include their applicable conditions.

For example:

- Acyclic saturated monohydric alcohols: CₙH₂ₙ₊₂O.
- Acyclic saturated aldehydes and ketones containing one carbonyl group: CₙH₂ₙO.
- Acyclic saturated monocarboxylic acids: CₙH₂ₙO₂.
- Acyclic monoalkenes: CₙH₂ₙ.

Do not present these formulas as universal for every molecule containing the corresponding functional group.

## 11. Homologous series investigation

Allow students to increase or decrease the carbon chain length.

For example, within alcohols:

- Methanol.
- Ethanol.
- Propan-1-ol.
- Butan-1-ol.
- Pentan-1-ol.
- Hexan-1-ol.

Show how successive members differ by a CH₂ unit.

Update:

- Molecular structure.
- Molecular formula.
- Condensed formula.
- Systematic name.
- Carbon count.

Use the existing Hydrocarbon Studio chain-building functionality where appropriate.

Respect minimum carbon requirements.

For example:

- Ketones require at least three carbon atoms.
- Ethers require at least two carbon atoms.
- Esters require at least two carbon atoms.
- Aldehydes can begin with methanal.
- Carboxylic acids can begin with methanoic acid.

Do not generate chemically impossible members of a homologous series.

## 12. Functional group position

Allow students to move a functional group between chemically valid positions.

For example:

- Propan-1-ol and propan-2-ol.
- Butan-1-ol and butan-2-ol.
- 1-Chlorobutane and 2-chlorobutane.
- Pentan-2-one and pentan-3-one.

Update the molecular structure and systematic name.

Identify equivalent positions where appropriate.

Do not generate duplicate constitutional structures merely because a chain is numbered from the opposite end.

Clearly identify this as structural editing, not an actual chemical migration reaction.

## 13. Related functional group comparisons

Provide an optional Compare control.

Allow two molecular examples to be displayed side by side only when comparison is requested.

Useful comparisons include:

### Alcohol versus ether

Ethanol and methoxymethane.

Both have the molecular formula C₂H₆O but different connectivity.

### Aldehyde versus ketone

Propanal and propanone.

Both have the molecular formula C₃H₆O but different carbonyl environments.

### Carboxylic acid versus ester

Ethanoic acid and methyl methanoate.

Both have the molecular formula C₂H₄O₂ but different connectivity.

### Alcohol versus phenol

Cyclohexanol and phenol, or other suitable examples.

Highlight the distinction between hydroxyl attachment to a saturated carbon and direct attachment to an aromatic ring.

### Amine versus amide

Ethanamine and ethanamide.

Highlight the presence of a carbonyl group directly bonded to nitrogen in the amide.

Reuse the existing Isomerism Explorer comparison functionality where appropriate.

Do not duplicate the entire Isomerism Explorer.

# PART II — BUILD & EXPLORE

## 14. Molecular construction workspace

The signature interaction should be a functional group molecular kit.

Provide two ways to begin:

### Blank workspace

Students construct or introduce a carbon skeleton.

### Selected skeleton

Students choose a predefined carbon framework and modify it.

Reuse the existing Hydrocarbon Studio molecular-building infrastructure.

Support:

- Straight chains.
- Branched chains.
- Selected cyclic structures.
- Aromatic frameworks where supported.
- Chemically valid unsaturation.

Do not introduce arbitrary structures that the geometry or naming engine cannot handle reliably.

## 15. Functional group tray

Provide a collapsible tray containing molecular fragments or structural editing tools.

Include:

- Hydroxyl.
- Halogen.
- Amino.
- Aldehyde.
- Carbonyl.
- Carboxyl.
- Alkoxy.
- Ester.
- Amide.
- Cyano.
- Selected acyl functionality.
- Alkyl substituents where useful.

Each tray item should include:

- Recognizable structural representation.
- Functional group name.
- Clearly identified attachment point or editing behavior.

Do not represent a fragment as an independently stable molecule unless it actually is one.

Distinguish attachment ports from radical sites.

## 16. Drag-and-attach interaction

Allow students to physically drag functional group fragments towards a selected molecular site.

When a compatible site is approached:

- Highlight the target atom or bond.
- Preview the proposed structural change.
- Identify any atoms or bonds that must be replaced.
- Validate the proposed connectivity.
- Allow the student to confirm or complete the attachment.

The system must automatically adjust hydrogen atoms where appropriate.

Preserve valid valency.

Update geometry continuously or smoothly where appropriate.

Do not permit invalid carbon, oxygen or nitrogen bonding arrangements.

The interaction represents structural construction, not a spontaneous chemical reaction.

## 17. Different functional groups require different editing operations

Do not treat every functional group as a simple one-bond substituent.

Implement chemically meaningful editing operations.

### Hydroxyl attachment

Replace an appropriate hydrogen with an –OH group.

### Halogen attachment

Replace an appropriate hydrogen with a halogen atom.

### Amino attachment

Attach an appropriate amino fragment while preserving valid connectivity.

### Carbonyl introduction

Transform an appropriate carbon environment into a carbonyl-containing structure.

Adjust the required hydrogens and bond orders.

### Aldehyde construction

Create an appropriate terminal carbonyl carbon bearing hydrogen.

### Ketone construction

Create an appropriate carbonyl carbon bonded to two carbon groups.

### Carboxyl construction

Provide a clearly defined operation for introducing or converting a terminal carbon into a carboxyl group.

### Nitrile construction

Attach the cyano group through its carbon atom in the supported nitrile model.

### Ester and amide construction

Provide appropriate fragment-building or linkage-construction operations with chemically correct attachment sites.

Do not simply attach every fragment to an already saturated carbon without removing or adjusting existing bonds.

## 18. Carbon-count transparency

Students must understand when a functional group introduces an additional carbon atom.

For example:

Attaching a –CHO fragment to an existing carbon skeleton may increase the total carbon count.

Converting an existing terminal carbon into an aldehyde does not necessarily increase the carbon count.

The interface should distinguish:

- Attach a new carbon-containing group.
- Convert an existing carbon.
- Replace an existing substituent.

Do not silently change the carbon count.

Update the molecular formula and systematic name based on the actual graph.

## 19. Smart construction mode

Provide a convenient default mode in which the system:

- Automatically adjusts implicit hydrogens.
- Validates local valency.
- Updates bond orders.
- Generates appropriate geometry.
- Identifies functional groups.
- Updates molecular formula.
- Updates supported systematic names.

This should make classroom construction fast and intuitive.

## 20. Manual construction mode

Where compatible with the existing Hydrocarbon Studio architecture, provide optional more detailed construction controls.

Allow students to:

- Select individual atoms.
- Add or remove atoms.
- Change bond order.
- Select attachment sites.
- Add substituents.
- Remove functional groups.
- Move functional groups between valid positions.
- Undo and redo actions.

Do not duplicate advanced molecular editing functionality if it already exists.

Reuse it through the appropriate shared components.

## 21. Multiple functional groups

Allow students to construct selected molecules containing more than one functional group.

Examples:

- Ethane-1,2-diol.
- Propane-1,2,3-triol.
- 2-Hydroxypropanoic acid.
- 2-Aminoethanoic acid.
- Butanedioic acid.
- Hexane-1,6-diamine.
- Selected haloalcohols.
- Selected amino alcohols.

The recognition engine should identify all relevant functional groups.

Highlight each group independently.

Provide an optional Show All Functional Groups control.

Do not permanently overcrowd the molecule with labels.

## 22. Functional group recognition hierarchy

Recognition must be chemically contextual.

For example:

- The hydroxyl portion of a carboxylic acid is not an independent alcohol functional group.
- The carbonyl in an ester does not make the molecule a ketone.
- The carbonyl in an amide does not make the molecule an aldehyde or ketone.
- The oxygen linkage in an ester should not automatically be classified as an independent ether group.
- An amide nitrogen should not automatically be classified as an ordinary amine group.
- A phenolic hydroxyl group should be distinguished from an alcohol hydroxyl group.
- A nitrile triple bond should not be classified as an alkyne.

Distinguish characteristic functional groups from structural submotifs.

It may be useful to provide an optional Structural Features mode that highlights all carbonyl groups, including those within acids, esters and amides.

However, functional group classification must remain chemically correct.

## 23. Molecular geometry

Use scientifically appropriate geometry for supported structures.

Include:

- Approximately tetrahedral sp³ carbon.
- Approximately trigonal planar carbonyl carbon.
- Approximately trigonal planar alkene carbon.
- Linear nitrile and alkyne bonding environments.
- Bent oxygen environments where appropriate.
- Trigonal pyramidal ordinary amines.
- Approximately planar amide nitrogen environments due to conjugation.
- Planar aromatic frameworks where appropriate.

Do not use a generic tetrahedral geometry for every carbon atom.

Do not treat all nitrogen atoms as geometrically identical.

Use validated geometry generation or curated reference structures.

Avoid unsupported claims of exact experimental bond angles or bond lengths.

## 24. Molecular representations

Reuse the existing Hydrocarbon Studio representation controls.

Allow students to select:

- 3D ball-and-stick.
- Space-filling.
- Molecular formula.
- Displayed formula.
- Condensed structural formula.
- Skeletal formula.

Allow selected representations to be viewed together when useful.

Do not permanently display all representations.

All representations must remain synchronized with the authoritative molecular graph.

Skeletal structures must correctly represent heteroatoms, multiple bonds and functional groups.

Do not omit heteroatoms or required attached hydrogens in ways that make the structure ambiguous.

# PART III — CLASSIFICATION

## 25. Primary, secondary and tertiary alcohols

Provide a contextual classification investigation.

Use suitable examples:

- Propan-1-ol.
- Propan-2-ol.
- 2-Methylpropan-2-ol.

Allow students to select the carbon atom bearing the hydroxyl group.

Highlight the carbon groups directly attached to that carbon.

Explain:

- Primary alcohol: the hydroxyl-bearing carbon is attached to one other carbon.
- Secondary alcohol: the hydroxyl-bearing carbon is attached to two other carbons.
- Tertiary alcohol: the hydroxyl-bearing carbon is attached to three other carbons.

Treat methanol explicitly as a special case rather than incorrectly claiming its hydroxyl-bearing carbon is attached to one other carbon.

Do not classify an alcohol by counting the total carbon atoms in the molecule.

## 26. Interactive alcohol classification

Allow students to move the hydroxyl group to different valid positions or select alternative carbon skeletons.

Update the classification based on the actual local molecular graph.

For example:

Propan-1-ol → Primary

Propan-2-ol → Secondary

The transformation represents construction of a different constitutional structure, not spontaneous movement of a hydroxyl group.

Provide optional feedback explaining the relevant carbon attachments.

## 27. Primary, secondary and tertiary halogenoalkanes

Use suitable examples:

- 1-Bromopropane.
- 2-Bromopropane.
- 2-Bromo-2-methylpropane.

Allow students to select the carbon directly bonded to the halogen.

Highlight the number of carbon groups directly attached to that carbon.

Classify the structure accordingly.

Distinguish methyl halides as a separate structural case where appropriate.

Do not classify aryl or vinyl halides using ordinary saturated alkyl-halide classification without qualification.

## 28. Primary, secondary and tertiary amines

This investigation must use different classification logic from alcohols and halogenoalkanes.

For amines, classification depends on the number of carbon-containing groups directly attached to nitrogen.

Use suitable examples:

- Ethanamine.
- Dimethylamine.
- Trimethylamine.

Explain:

- Primary amine: one organic group attached to nitrogen.
- Secondary amine: two organic groups attached to nitrogen.
- Tertiary amine: three organic groups attached to nitrogen.

Allow students to select nitrogen and inspect its attached groups.

Do not classify amines by examining the carbon atom adjacent to nitrogen.

Do not confuse quaternary ammonium ions with tertiary amines.

Quaternary ammonium ions may be included as an optional contextual extension.

## 29. Optional amide classification

Where educationally useful, provide examples of:

- Primary amides.
- Secondary amides.
- Tertiary amides.

Base the classification on the substitution pattern at the amide nitrogen.

Distinguish amides from ordinary amines.

Use appropriate naming conventions, including N-substitution where relevant.

Keep this investigation optional.

# PART IV — NOMENCLATURE

## 30. Reuse the existing naming infrastructure

Inspect the Hydrocarbon Studio naming engine.

Extend it to recognize supported functional groups and their naming conventions.

Do not create an unrelated naming engine if the existing architecture can be generalized reliably.

Use validated rules for the supported molecular scope.

Where generalized IUPAC naming is not reliable, restrict automatic naming to supported structures and clearly communicate the limitation.

Do not invent plausible-looking names.

## 31. Naming rules

Support appropriate naming of:

- Alcohols.
- Aldehydes.
- Ketones.
- Carboxylic acids.
- Halogenoalkanes.
- Ethers.
- Esters.
- Amines.
- Amides.
- Nitriles.
- Selected aromatic derivatives.
- Selected multifunctional molecules.

The naming engine should consider:

- Principal characteristic group.
- Appropriate parent structure.
- Inclusion of relevant characteristic-group carbons.
- Numbering rules.
- Multiple bonds.
- Substituent positions.
- Prefixes.
- Suffixes.
- Multiplicative prefixes.
- N-substitution where applicable.
- Relevant stereochemical descriptors where supported.

Do not apply a simplistic longest-carbon-chain rule when functional group priority requires a different parent selection.

## 32. Guided naming mode

Provide an optional step-by-step naming explanation.

For example, for 3-methylbutan-2-ol:

### Step 1

Identify the principal functional group.

### Step 2

Identify the appropriate parent chain containing the hydroxyl-bearing carbon.

### Step 3

Number the chain according to the applicable rules.

### Step 4

Identify the methyl substituent and its position.

### Step 5

Construct the systematic name.

Highlight the corresponding atoms during each step.

Reuse existing naming visualization components where appropriate.

Do not permanently display every naming step.

## 33. Functional group priority

Provide a contextual investigation of principal characteristic group selection for supported multifunctional molecules.

Use suitable examples such as:

- 2-Hydroxypropanoic acid.
- 2-Aminoethanoic acid.
- Selected haloalcohols.
- Selected hydroxyketones.

Show why one group determines the suffix while another is represented using a prefix.

Do not present a simplified priority table as universally sufficient for every possible organic nomenclature problem.

Use the relevant validated rules for the supported structures.

## 34. Ester nomenclature

Provide a focused naming investigation for esters.

For example:

CH₃COOCH₂CH₃

Allow students to identify:

- The alcohol-derived alkyl group.
- The acid-derived alkanoate portion.

Construct the name:

Ethyl ethanoate.

Allow students to independently change both structural portions.

Update the name and formula.

Do not treat ester naming as ordinary single-parent-chain naming.

## 35. Ether nomenclature

Use suitable alkoxyalkane examples.

For example:

CH₃OCH₂CH₃

Methoxyethane.

Allow students to identify the parent structure and alkoxy substituent according to the supported naming rules.

Include common names only as optional alternative information where appropriate.

## 36. Aldehyde, acid and nitrile carbon counting

Explicitly demonstrate that the characteristic carbon is included in the parent carbon count in appropriate acyclic naming examples.

For example:

- Ethanal contains two carbon atoms.
- Ethanoic acid contains two carbon atoms.
- Ethanenitrile contains two carbon atoms.

Highlight the characteristic carbon.

Prevent the common misconception that these functional group carbons are always excluded from the parent chain.

# PART V — IDENTIFY & NAME

## 37. Challenge architecture

Provide four contextual challenge types:

**Identify Group | Classify | Name Molecule | Build from Name**

Use one main challenge workspace at a time.

Do not permanently display the functional group library alongside every challenge.

Hide answers until the student submits or requests a reveal.

## 38. Identify Group

Display a validated molecular structure.

Ask students to identify the functional group by:

- Selecting the relevant atoms.
- Selecting the relevant bonds.
- Choosing the functional group name.
- Identifying all groups in a multifunctional molecule.

Validate the selected molecular subgraph.

Do not rely exclusively on multiple-choice questions.

The student should be able to rotate the molecule before answering.

## 39. Functional group discrimination

Include examples designed to address common misconceptions.

Examples:

- Alcohol versus ether.
- Aldehyde versus ketone.
- Carboxylic acid versus ester.
- Amine versus amide.
- Alcohol versus phenol.
- Alkyne versus nitrile.
- Ester versus ether.
- Acyl chloride versus halogenoalkane.

Provide feedback explaining the relevant connectivity.

For example:

An ester contains an oxygen atom directly bonded to a carbonyl carbon. An ordinary ether does not contain this carbonyl–oxygen arrangement.

Do not merely display Correct or Incorrect.

## 40. Classify

Present suitable alcohols, halogenoalkanes and amines.

Ask students to classify the molecule as primary, secondary or tertiary where applicable.

Require the student to identify the relevant atom.

Then provide feedback showing the attached groups that determine the classification.

Include special cases only when the classification options and explanation are appropriate.

## 41. Name Molecule

Display a molecule in 3D, displayed or skeletal form.

Ask the student to enter its systematic name.

Validate the response using supported nomenclature rules.

Handle reasonable differences in:

- Capitalization.
- Whitespace.
- Hyphen formatting.
- Comma formatting.
- Accepted equivalent systematic names where applicable.

Do not accept a chemically different name merely because it is textually similar.

Provide optional hints:

- Identify the principal functional group.
- Select the appropriate parent chain.
- Check numbering.
- Identify substituents.
- Check the suffix.

## 42. Build from Name

Provide a systematic name and ask the student to construct the corresponding molecule.

Examples:

- Propan-2-ol.
- 2-Methylpropan-2-ol.
- Butan-2-one.
- 2-Methylpropanal.
- Ethyl ethanoate.
- Propan-1-amine.
- 2-Aminoethanoic acid.
- 2-Hydroxypropanoic acid.

Validate the actual molecular graph.

Accept chemically equivalent constructions regardless of:

- Atom creation order.
- Molecular orientation.
- Screen position.
- Equivalent numbering direction.
- Conformation.

Do not validate answers solely by molecular formula.

Include stereochemical validation only when the question specifies a stereochemical configuration and the engine supports it.

## 43. Difficulty progression

Provide optional levels.

### Foundation

- Recognize common functional groups.
- Identify homologous series.
- Match names and structures.

### Intermediate

- Identify functional group positions.
- Classify alcohols, amines and halogenoalkanes.
- Name simple branched molecules.
- Construct molecules from names.

### Advanced

- Recognize multiple functional groups.
- Apply principal characteristic group rules.
- Name selected multifunctional molecules.
- Distinguish structurally similar compounds.

Do not display curriculum-specific labels.

Teacher demonstrations should not be interrupted by compulsory assessments.

# PART VI — TEACHING AND LEARNING EXPERIENCE

## 44. Predict–Observe–Explain

Follow the existing e-Lab learning philosophy.

Allow the teacher to ask students to predict:

- The functional group formed by a structural edit.
- The new molecular formula.
- The systematic name.
- The classification.
- Whether two structures belong to the same homologous series.
- Whether two structures are constitutional isomers.

Allow predictions before revealing the explanation.

Do not introduce compulsory pop-ups during normal exploration.

## 45. Teacher presentation mode

The teacher should be able to:

1. Display propane.
2. Attach a hydroxyl group.
3. Construct propan-1-ol.
4. Move the hydroxyl group to a valid alternative position.
5. Construct propan-2-ol.
6. Compare primary and secondary alcohols.
7. Introduce a branched carbon skeleton.
8. Construct a tertiary alcohol.
9. Introduce a carbonyl group.
10. Compare an aldehyde and ketone.
11. Construct a carboxylic acid.
12. Construct an ester.
13. Highlight the ester linkage.
14. Construct an amine.
15. Compare primary, secondary and tertiary amines.
16. Construct a multifunctional molecule.
17. Explain its systematic name.
18. Switch between molecular representations.

The interaction should be sufficiently smooth for live classroom teaching.

Use the existing fullscreen and presentation infrastructure.

## 46. Scope boundaries

Do not expand Functional Group Studio into:

- Detailed organic reaction mechanisms.
- Oxidation and reduction pathways.
- Complete organic synthesis networks.
- Spectroscopy.
- Quantitative physical property predictions.
- Complete polymerization mechanisms.
- Comprehensive aromatic substitution.
- A duplicate Isomerism Explorer.

Structural edits must not be presented as chemical reactions.

For example, converting a displayed alcohol structure into an aldehyde using the editor is a molecular construction operation unless a separately validated reaction mechanism is explicitly being demonstrated.

# PART VII — TECHNICAL ARCHITECTURE

## 47. Shared functional group recognition

Develop or extend a reusable functional group recognition module.

This module should evaluate molecular graph patterns using:

- Element identities.
- Bond orders.
- Neighboring atoms.
- Local connectivity.
- Formal charges.
- Aromaticity.
- Relevant hydrogen counts.

It should return the recognized functional group and the corresponding atom and bond identifiers.

Where useful, provide:

- Functional group classification.
- Relevant attachment sites.
- Structural feature recognition.
- Principal characteristic group information for supported naming.

The module may be reusable by future simulations, including Polymer Studio and Organic Reaction Pathway Studio.

However, Functional Group Studio must remain an independent application.

Do not create a runtime dependency requiring another simulation to be loaded.

## 48. Shared molecular construction operations

Generalize compatible Hydrocarbon Studio editing operations to support heteroatoms and functional groups.

Ensure support for:

- Persistent atom identities.
- Explicit or implicit hydrogens.
- Valency validation.
- Bond-order changes.
- Fragment attachment.
- Atom replacement.
- Functional group conversion.
- Molecular graph comparison.
- Undo and redo.

Avoid unnecessarily duplicating graph manipulation logic.

## 49. Fragment definitions

Represent functional group fragments using validated molecular definitions.

Each fragment should specify, where relevant:

- Atom types.
- Bond connectivity.
- Bond orders.
- Attachment ports.
- Required local valency.
- Allowed attachment environments.
- Required hydrogen adjustments.
- Geometry constraints.

Distinguish fragments from complete molecules.

Do not introduce hidden radical states merely to make fragment attachment easier.

## 50. Authoritative molecular state

Maintain one authoritative molecular graph.

Derive or synchronize:

- Molecular formula.
- Functional group recognition.
- Molecular geometry.
- Systematic name.
- Classification.
- Displayed formula.
- Condensed formula.
- Skeletal formula.
- Selection highlights.

Do not allow the 3D molecule and displayed structural formula to disagree.

Do not maintain independent hard-coded versions of the same molecule unless validated against a common definition.

## 51. Unsupported structures

If a user constructs a chemically valid molecule that exceeds the supported naming scope:

- Preserve the valid molecular structure.
- Display the correct molecular formula where available.
- Identify supported functional groups.
- Clearly state that automatic naming is not available for that structure.

Do not assign a fabricated systematic name.

If geometry generation is unsupported, provide an appropriate limitation rather than displaying an incorrect molecular model.

## 52. Performance and responsiveness

Use the existing shared 3D infrastructure.

Maintain:

- Smooth molecule dragging.
- Responsive selection.
- Stable camera movement.
- Efficient geometry updates.
- Appropriate GPU resource management.
- Readable labels.
- Touch interaction.
- Keyboard alternatives.

Test the simulation in Learn embeds, standalone pages, fullscreen, desktop, tablet and mobile layouts.

Follow the latest e-Lab container-based dashboard conventions.

# PART VIII — SCIENTIFIC VALIDATION

## 53. Misconceptions to prevent

The simulation must not reinforce the following misconceptions:

- Every oxygen-containing molecule is an alcohol.
- Every hydroxyl group belongs to the alcohol homologous series.
- Every carbonyl-containing molecule is a ketone.
- Aldehydes and ketones have identical connectivity.
- Carboxylic acids contain an independent alcohol group.
- Esters are ordinary ethers.
- Amides are ordinary amines.
- Nitriles are alkynes.
- Phenols and alcohols are identical functional group classes.
- All aromatic compounds contain a phenyl substituent.
- Primary alcohol classification depends on total carbon count.
- Primary amine classification depends on the carbon adjacent to nitrogen.
- Functional group attachment never changes the carbon count.
- All functional groups attach through the same type of editing operation.
- Every homologous-series general formula applies to cyclic or multifunctional compounds.
- Molecular formula alone uniquely identifies a structure.
- The longest chain is always the correct parent regardless of functional group rules.
- Moving a functional group in the editor represents an actual chemical reaction.
- Molecular conformation changes constitutional identity.

Scientific correctness must be built into the molecular recognition and construction logic.

## 54. Acceptance tests

Verify at minimum:

1. Every default molecule has the correct molecular formula.
2. Every default molecule has valid connectivity.
3. All functional group highlights follow the actual atoms and bonds.
4. Alcohols and ethers are distinguished correctly.
5. Aldehydes and ketones are distinguished correctly.
6. Carboxylic acids and esters are distinguished correctly.
7. Amines and amides are distinguished correctly.
8. Phenols and alcohols are distinguished correctly.
9. Nitriles and alkynes are distinguished correctly.
10. Acyl chlorides and ordinary halogenoalkanes are distinguished correctly.
11. Carbonyl-containing derivatives are not incorrectly classified as ketones.
12. Functional group attachment preserves valid valency.
13. Automatic hydrogen adjustment is correct.
14. Carbon-count changes are transparent.
15. Carbonyl introduction uses appropriate bond-order changes.
16. Nitrile attachment uses the correct atom.
17. Homologous-series generation respects minimum carbon counts.
18. Functional group position changes update the name correctly.
19. Equivalent constitutional structures are recognized.
20. Alcohol classification uses the hydroxyl-bearing carbon.
21. Halogenoalkane classification uses the halogen-bearing carbon.
22. Amine classification uses nitrogen substitution.
23. Methanol and methyl halides are handled appropriately.
24. Multiple functional groups are recognized correctly.
25. Principal characteristic group rules are applied correctly for supported examples.
26. Ester names are constructed correctly.
27. N-substitution is handled correctly where supported.
28. Equivalent molecular constructions are accepted.
29. Formula-only matching does not validate incorrect structures.
30. Unsupported structures do not receive fabricated names.
31. Undo and redo restore the correct molecular state.
32. All structural representations remain synchronized.
33. Optional panels do not reset the workspace.
34. The blank workspace behaves correctly.
35. Fullscreen and responsive layouts remain usable.

# PART IX — PLATFORM INTEGRATION

## 55. Independent simulation registration

Register Functional Group Studio as its own simulation.

Integrate independently with:

- Simulation catalogue.
- Simulation library.
- Learn-page blocks.
- Standalone simulation pages.
- Teacher presentation.
- Admin management.
- Existing access policies.
- Session persistence.
- Fullscreen mode.

Do not merge it with Polymer Studio.

Do not make it a subtab of Hydrocarbon Studio.

Do not change unrelated platform permissions or access tiers.

## 56. Suggested implementation sequence

### Stage 1

Review and extend the shared molecular graph and recognition infrastructure.

### Stage 2

Implement the validated functional group library and Learn workspace.

### Stage 3

Implement the interactive functional group tray and molecular construction operations.

### Stage 4

Implement primary, secondary and tertiary classification.

### Stage 5

Extend supported nomenclature and guided naming.

### Stage 6

Implement Identify & Name challenges.

### Stage 7

Complete scientific validation, responsive testing and platform integration.

Keep the initial release focused.

Do not delay the core experience by attempting unrestricted organic nomenclature or arbitrary molecular construction beyond the reliable capabilities of the existing engine.

## 57. Final testing and documentation

Follow the latest e-Lab testing conventions.

Add focused tests for:

- Molecular graph recognition.
- Functional group pattern matching.
- Fragment attachment.
- Valency.
- Hydrogen accounting.
- Classification.
- Nomenclature.
- Molecular equivalence.
- Real-pointer interaction.
- Responsive layouts.
- Platform integration.

Run relevant existing build, lint and verification scripts.

Prepare a separate specification and status report.

Report:

- Features implemented.
- Existing components reused.
- New shared components.
- Scientific references.
- Architectural decisions.
- Improvements beyond this prompt.
- Tests actually performed.
- Known limitations.
- Unsupported molecular structures.
- Deferred features.
- Significant deviations and their reasons.

Do not claim functionality that has not been implemented and tested.

## Final vision

The teacher should be able to select or construct a carbon skeleton, physically attach a functional group, observe the updated molecular structure, identify the homologous series, classify the molecule and explain its systematic name.

Students should learn functional groups through direct structural investigation rather than memorizing a static table.

The simulation should remain compact, focused, intuitive and scientifically reliable.

Build upon the latest e-Lab molecular infrastructure, contribute your own improvements and deliver Functional Group Studio as a completely independent, premium-quality educational simulation.