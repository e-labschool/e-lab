# Functional Group Studio — Explore, Build & Identify

A standalone e-Lab simulation (id `functional-group-studio`, topic Organic chemistry, syllabus S3.2, live, not featured, ib-dp). Authoritative spec: `FUNCTIONAL_GROUP_STUDIO_SPEC.md`. Honest status and verification limits: `FUNCTIONAL_GROUP_STUDIO_STATUS.md`.

## What it does
Three tabs: **Learn | Build & Explore | Identify & Name** (default: Build & Explore).

- **Learn**: 16 classes (alkanes, alkenes, alkynes, halogenoalkanes, alcohols, aldehydes, ketones, carboxylic acids, ethers, esters, amines, amides, nitriles, phenols, acyl chlorides, aromatic hydrocarbons), each with a validated default example, graph-driven group highlight, homologous-series chain stepper, group-position stepper, other examples, and **Compare** (5 pairs). Details drawer: groups with "not to be confused with", general formula and the series members, classification, ester parts, priority of groups, step-by-step naming (each step highlights its atoms), structural features.
- **Build & Explore**: blank canvas, tray (8 starting skeletons; 23 tools: groups, carbon groups, carbonyl groups, C=C / C≡C / C–C bond tools, remove). Drag a tile onto an atom or bond (live preview in the message line, valid target green, refused target amber) or tap a tile then an atom. Select / move (drag the molecule) / turn (round handle) / dustbin per molecule. Undo / Redo / Clear. Up to 6 molecules, up to 12 carbons each.
- **Identify & Name**: Identify Group, Classify, Name Molecule, Build from Name at Foundation / Intermediate / Advanced. Answers hidden until Check; feedback explains the specific confusion; the score counts first attempts.
- Representations (toolbar, all derived from the same graph): 3D, Displayed, Skeletal, Condensed. Options: highlight groups, space-filling, atom labels, show hydrogens, structural features.

Building is **structural editing, not reactions**. Smart mode only; Manual mode is not offered (see status).

## Architecture
- `src/lib/functional-groups/` — standalone recognition module (no engine imports; the API for Polymer Studio): `recogniseGroups(g)`, `structuralFeatures(g)`, `analyseMolecule(g)`, `principalGroups(groups)`, `hasRing(g)`, `classifyGroup(g, group)`, `classifyAll(g, groups)`, `GROUP_TYPES`, `GROUP_ORDER`, graph helpers. Input: `{atoms:[{id,el}], bonds:[{id,a,b,order,aromatic}]}` with explicit hydrogens (Hydrocarbon Studio format; aromatic bonds order 1.5).
- `src/engines/functional-group-studio/lib/` — pure: `mol.js` (SMILES parse, valency validation, Kekulé display graph), `geometry.js`, `naming.js` (general namer; hydrocarbons delegate to Hydrocarbon Studio's namer), `library.js`, `build.js`, `workspace.js` (state, undo/redo), `describe.js` (single derived state of a molecule), `condensed.js`, `challenges.js`, `view.js`.
- `ui/`, `FunctionalGroupStudio.jsx` — presentation. One `MolStage` (reused from Isomerism Explorer's scene code) serves all tabs and is never remounted; tab, workspace, selection and view toggles are held in the shell, so switching or toggling never resets anything.
- Shared code reused: Hydrocarbon Studio graph helpers, nomenclature engine, 2D layout; Isomerism Explorer canon / formula / embed / MolStage; `shared-learn-explore` Tray, LearnList, MoleculeTools etc.
- Small compatible patches to shared code: `isomerism-explorer/lib/embed.js` (aromatic bonds sp², planar amide N, aromatic bond length) and `elements.js` (sp² C–N length); `MolStage.jsx` got an optional `product` prop for its no-WebGL message.

## Scientific rules implemented
- Recognition is context aware: carboxyl O–H is not an alcohol; an ester is not a ketone or ether; an amide N is not an amine; a nitrile is not an alkyne; an acyl chloride is not a halogenoalkane; a phenol is not an alcohol.
- Classification counts carbons on the functional carbon (alcohols, halogenoalkanes) or organic groups on N (amines) or N-substituents (amides); never total carbons. Phenols / aryl halides: not applicable.
- Naming supports one principal group, at most one C=C or C≡C, at most one ring, alkyl / halo / hydroxy / amino / alkoxy / oxo prefixes, esters, ethers, N-substituted amines and amides, benzene derivatives. Anything else (rings as substituents, fused / heterocyclic rings, dienes, anhydrides, enols, carboxy / cyano prefix forms, charged species) keeps formula and groups and shows **no name**, with the reason. Alternative accepted names are listed, never merged.
- Build from Name compares the canonical **graph** (`canonicalKey`), never the formula alone.
- Geometry is an idealised teaching model, not an optimised structure (shown in About).

## Tests
`npm run test:functional-groups` = `scripts/test-functional-groups-engine.mjs` (38 pure-JS tests: recognition, classification, geometry, 76 names, all library positions, build ops incl. fuzz, workspace, challenges) + `scripts/test-functional-groups-ui.mjs` (jsdom). `scripts/verify-functional-group-studio.mjs [outDir]` drives real mouse input in headless Chromium (SwiftShader) and writes screenshots.

## Scientific references (cited from memory, not re-checked against the documents in this session)
IUPAC Blue Book recommendations 1979 / 1993 / 2013 (substitutive nomenclature; principal characteristic group seniority; "propan-2-ol" style locants); IUPAC Gold Book definitions of functional group and homologous series; standard textbook primary / secondary / tertiary conventions and typical bond lengths / angles (C–C 1.54 Å, C=C 1.34 Å, C≡C 1.20 Å, C=O 1.21 Å, aromatic C–C 1.40 Å). Verify before using in published teaching material.
