# Hydrocarbon Studio — Build, Visualize & Name

Engine: `src/engines/hydrocarbon-studio/`. Registered as `hydrocarbon-studio` (status live, **not** featured, curriculum `ib-dp` only, topic
Organic chemistry, syllabus S3.2). Specification: `HYDROCARBON_STUDIO_SPEC.md` and `HYDROCARBON_STUDIO_DESIGN_FREEDOM.md`. Honest status of
every requirement: `HYDROCARBON_STUDIO_STATUS.md`.

## What it is

A focused molecular construction and nomenclature environment for hydrocarbons (alkanes, branched alkanes, alkenes, alkynes, cycloalkanes,
benzene and alkylbenzenes). Three tabs, kept exactly as the spec asks:

1. **Learn** — a 54-molecule library (10 straight alkanes, 9 branched alkanes, 13 alkenes, 10 alkynes, 6 cycloalkanes, 6 aromatics), a 3D model,
   displayed / condensed / skeletal formulae, molecular and empirical formulae, an atom/bond inspector and a step-by-step naming guide.
   *Edit in Builder* copies the molecule into Explore & Build; the library entry is never modified.
   Representations follow spec section 10: six independent tick boxes (3D model, molecular, fully displayed, condensed, skeletal, empirical),
   any combination at once, compact *Show all* / *Reset to default*, defaults 3D + molecular + displayed + condensed. Each ticked formula is a
   stacked compact card; unticking the 3D model gives its space to the cards. The choices are shared by Learn, Explore & Build and the
   Naming Challenge and are remembered for the session. Explore & Build keeps its 3D model (that box is locked) because building happens there.
2. **Explore & Build** — a drag-and-drop molecular model kit (Smart and Manual mode), live name and every representation, the same naming guide.
   *Open in Learn* analyses a **copy** of the construction in Learn; the builder keeps the original. *Back to Learn* (shown after *Edit in Builder*)
   returns to the same Learn molecule and, if nothing was edited, restores the builder's previous structure (toggle partner of *Edit in Builder*).
3. **Naming Challenge** — Structure → Name (guided and independent) and Name → Structure, four levels, progressive hints, specific feedback.

Presentation Mode (Learn and Explore & Build only) enlarges the model, hides construction tools, keeps Previous / Next, representation choice and
the naming highlights. Carbon is charcoal, hydrogen white with a grey rim, bonds neutral grey (spec section 8). Display Options: ball-and-stick / space-filling, hydrogens on/off, atom labels, slow auto-rotate.

## Architecture

```
lib/            pure, tested logic (no React, no three)
  elements.js molecularGraph.js valencyValidator.js hydrogenCalculator.js smiles.js
  molecularIdentity.js formulaGenerator.js nomenclatureEngine.js backbone.js condensed.js
  layout2D.js vec3.js geometryEngine.js analysis.js historyManager.js builderOps.js
  challengeValidator.js guidedNaming.js
data/           hydrocarbonLibrary.js (54 entries as DATA), verifiedMolecularNames.js, challengeBank.js
components/     viewers and formula renderers (Scene3D, Viewer2D fallback, MolecularViewer, Displayed/Skeletal/Condensed, overlays)
ui/             tabs and panels (LearnTab, BuildTab, ChallengeTab, BuilderWorkbench, AnalysisPanel, PresentationView, ...)
HydrocarbonStudio.jsx  shell: tabs, session state, Presentation Mode, Edit in Builder / Open in Learn
```

**The molecular graph is the single source of truth.** Atoms (hydrogens are real atoms) and bonds (one edge per bond, with an order; aromatic
bonds have order 1.5 and `aromatic: true`) are immutable data. Coordinates live beside the graph (`{atomId: [x, y, z]}`); selection, camera and UI
state are separate again. Every formula, name, representation and 3D position is **derived** from the graph by `analysis.analyse(graph)`
(memoised per graph object), so panels cannot disagree with each other or with the model. Library molecules are stored as heavy-atom specs
(a SMILES subset, `lib/smiles.js`); hydrogens, formulae and geometry are derived, never typed in.

**Edits** go through `builderOps` (pure: `{graph, coords, mode}` in, `{ok, ws, message, select}` or `{ok:false, message}` out). A rejected edit
never changes the molecule and always explains why. `ui/useWorkspace.js` adds undo / redo (`historyManager`, 120 steps), the selection and a
status message.

**Synchronised highlighting.** One selection (`{atom|bond}`) and one overlay object (`components/overlays.js`) drive the 3D halos, the displayed
and skeletal SVGs and the condensed formula. A hydrogen belongs to its carbon in the skeletal and condensed views.

**State.** `useSimulationSessionState` keeps the tab, molecule, display options, representation and the builder workspace across a reload when the
Learn page provides a session scope. The three tabs share one mounted shell, so switching tabs never loses the construction.

**Embedding.** Same mechanism as every other simulation: `SIMULATION_COMPONENTS["hydrocarbon-studio"]`, `<Sim compact config={...} />`.
`config.molecule` (a library id) and `config.tab` choose what it opens on.

**Test hooks.** `globalThis.__HC_HOOKS` (workspace, selection, camera api) and `globalThis.__HC_NO_ANIM` exist for the verification scripts; they
change nothing for users.

## The builder: a model kit (drag and drop first)

* **Palette** (`ui/BuilderPalette.jsx`, `ui/builderTiles.js`): ball-and-stick tiles drawn like the 3D model: *C single*, *C=C double*, *C≡C triple*
  and, in Manual mode only, *H*. A tile is "an atom plus the stick that joins it".
* **Drag** (`ui/useTileDrag.js`): pointer events only (finger, pen, mouse), no HTML5 drag-and-drop and nothing hover-only. Movement under 8 px is a
  tap. While dragging, every *valid* bonding position lights up, the nearest one within 64 px (or any spot within ~46 px of a carbon) is the snap
  target, a translucent ghost of the new atom previews it and a card says what will happen or why it cannot (e.g. "This carbon is full…").
  Dropping on an empty workspace places the first carbon (a *C=C* tile places two bonded carbons). Dropping elsewhere changes nothing.
  `builderOps.canPlace(ws, atomId, el, order)` is the cheap, geometry-free pre-check; it agrees with `attachAtom` (tested).
* **Tap alternatives**: tap a tile (or press Enter / Space on it) to add it to the selected carbon; tap a blue marker on the selected carbon to add
  the last-used tile.
* **Orbit never builds**: dragging anywhere in the 3D area orbits; only a drag that starts on a palette tile builds.
* **Selection tools** (`ui/FloatingTools.jsx`): tapping an atom or bond selects it and a small floating bar appears beside it, kept in step with
  the camera through the viewer's per-frame `onView` hook: *trash* (one tap deletes, Undo restores), *Join* for a carbon, *single / double / triple*
  for a bond. All are >= 44 px. There is no Delete tool and no tool selection.
* **Toolbar** (minimal): Smart / Manual, Undo, Redo, Auto-fill H (Manual only), Fit view, Reset, and *More* (Optimize geometry, benzene template,
  load a library molecule; a true toggle).
* **Error boundary** (`ui/BuilderBoundary.jsx`) wraps the builder *and* its analysis panel: a rendering fault shows "Something went wrong" with
  **Undo** / **Start over** instead of a blank screen. The workspace lives outside the boundary, so Undo really recovers.
* **Toggle rule** for the whole simulation: every on/off control undoes itself when pressed again and returns to the exact previous state:
  Show all / Reset to default (restores the previous ticks), Presentation Mode (the same button enters and leaves; the camera pose is restored),
  Display options, naming steps (Show / Hide), Show / Hide the answer, Join, More, Edit in Builder / Back to Learn.

## Valency and the two build modes

Carbon has valence 4, hydrogen 1; only C and H exist in the toolkit. `valencyValidator` is the only place the rules live: a bond is allowed only if
both atoms keep a non-negative remaining valency; a double / triple bond needs the matching free valency.

* **Smart mode** — hydrogens are automatic. A new bond *replaces* hydrogens (`takeHydrogens`), freed carbons are refilled (`normaliseSmart`), so
  every carbon always has four bonds and the molecule is always complete and nameable.
* **Manual mode** — the student places every hydrogen; incomplete structures are allowed and reported honestly
  ("Incomplete: 1 atom has unfilled valency"), open valencies are drawn as dashed stubs, and *Auto-fill H* completes the molecule.
  Adding a hydrogen keeps the **carbon** selected (see "Hydrogen bug" below).

**Hydrogen bug (fixed).** Reported: "adding a hydrogen goes to error". Root cause: `attachAtom` selected the *new atom*, so after the first
hydrogen the selection was a hydrogen; the blue bonding markers belong to the selected *carbon* and vanished, and the next add reported "Select
a carbon atom first". Dropping an H on a full carbon also gave a confusing message ("only 0 free valency units… Delete tool"). Fix: a new hydrogen
leaves its carbon selected; refusals are friendly ("This carbon is full: it already has four bonds…", "A hydrogen already has its one bond…").
Regression tests: `H1`-`H5` in `test-hydrocarbon-builder.mjs`, the Manual drag tests in `test-hydrocarbon-ui.mjs`, and
`verify-hydrocarbon-builder.mjs` (real Chromium pointer drags).

Ring closure is **Join** (select a carbon, tap the floating *Join* chip beside it, tap the second carbon; tap *Join* again to cancel). One ring per molecule; benzene has a verified
template (aromatic bonds) for an empty workspace. Size limit: **20 carbon atoms** (C20H42 = 62 atoms), chosen for smooth rendering and layout; the
message `Construction limit reached…` is shown when it is hit.

## Canonical identity

`lib/molecularIdentity.canonicalKey(graph)`: colour refinement (1-WL) on the heavy-atom graph with hydrogen counts folded into the atom colour,
then individualisation–refinement search for the lexicographically smallest labelled adjacency string. Same molecule ⇔ same key, independent of
atom ids, drawing or coordinates. A node budget guards pathological symmetry: if exceeded the function returns `null` (no identity), never a wrong
one. Stereochemistry is **not** part of the key (cis/trans is out of scope). The verified-name table (`data/verifiedMolecularNames.js`) is built
from the library graphs; a structure whose key matches gets the verified (library) name, otherwise the derived IUPAC name, otherwise
`Valid construction — automatic naming is not available for this structure yet.` Names are never invented.

*Name → Structure* compares the student's construction with the target by canonical key, then explains the first difference (carbon count, ring,
multiple bonds, skeleton, multiple-bond position).

## Nomenclature rules (lib/nomenclatureEngine.js)

Supported: acyclic alkanes, alkenes (one C=C), alkynes (one C≡C) with saturated alkyl substituents of any branching; saturated monocycles with alkyl
substituents; benzene and alkylbenzenes. Everything else (dienes, enynes, cycloalkenes, alkenyl substituents, several rings) returns
`{supported:false, reason}`.

Chain rules, in order: chain must contain the multiple bond; longest such chain; lowest locant for the multiple bond; most substituents; lowest
locant set for all substituents (first point of difference, **not** the sum); first-cited substituent in alphabetical order gets the lowest locant.
Numbering direction uses the same rules. Rings are the parent over chains and numbered for the lowest substituent locants, then alphabetical order;
the locant is omitted for one substituent (methylcyclohexane, methylbenzene). Branched substituents get locants and brackets (1-methylethyl,
2-methylpropyl); alphabetisation uses the first letter of the complete substituent name; di/tri/tetra for simple, bis/tris for complex groups.
Punctuation: commas between locants, hyphens between locants and words.

`steps` (parent, numbering, substituents, multiple bond, assemble) are produced by the same pass that produces the name, so the guide cannot
disagree with the answer. Overlay colours: parent chain blue, substituents orange, multiple bond purple, numbering as small badges.

## Geometry (lib/geometryEngine.js) — an educational model

Not a quantum-chemical optimisation, and the UI says so ("Idealised educational model…"). Method: (1) hybridisation from bond orders (sp: triple or
two double bonds; sp2: double or aromatic; else sp3) gives ideal local geometry 109.47° / 120° / 180°; (2) a monocycle is placed first from a ring
template: planar regular polygon for aromatic / sp2 rings and for 3- and 4-membered rings, a **chair** for saturated six-membered rings
(alternating z = ±0.23 Å: C–C 1.53 Å, C–C–C ≈ 111°, torsions ≈ 55°), a puckered form for saturated five-membered rings; (3) every other atom is placed
from its parent with ideal slot directions, chains anti (zig-zag), alkene substituents in the plane; (4) a light spring relaxation (bond lengths,
1,3 distances, torsion restraints, soft repulsion) removes overlaps. Generation is deterministic (root = first atom). **Optimize Geometry** runs
more relaxation and never changes connectivity (tested: the graph is byte-identical before and after). Changes of bond order, ring closure etc.
regenerate the geometry and the viewer **tweens** old → new coordinates (`components/useTweenedCoords.js`; disabled for reduced motion).

## Default view orientation (lib/viewAlign.js)

The viewer rotates the *scene* (never the stored coordinates) by the principal-axis rotation of the carbon skeleton: longest axis left-right,
flattest direction towards the camera, so a zig-zag chain is seen side-on and a ring face-on. It is recomputed when the molecule changes and when
*Fit* / *Reset view* is pressed, not on every edit (the model does not spin while you build). Tested for every shape class.

## 2D formulae (lib/layout2D.js, lib/condensed.js)

One collision-aware placement engine for the fully displayed formula (orthogonal, every C and H, every bond) and the skeletal formula (line-angle,
zig-zag, 120° at branch points, 180° at sp carbons). Benzene is drawn with an aromatic circle (not alternating double bonds); other rings are plain
polygons. Condensed formulae are built from the graph (CH₃CH₂CH(CH₃)CH₃…, ring tokens such as C₆H₁₁CH₃) and unavailable structures say why.

## 3D scene and fallback

`components/Scene3D.jsx` (react-three-fiber, demand frameloop, OrbitControls): spheres and cylinders (double / triple bonds are parallel cylinders,
aromatic bonds a cylinder plus a translucent ring), translucent halos for selection and overlays (the molecule is never recoloured), ghost
bonding positions, click vs drag decided by pointer travel. Keyboard orbit / zoom / reset through the shared `GuardedFrame` (arrows, +/-, 0),
context-loss recovery, anti-aliasing fallback. **WebGL unavailable →** `Viewer2D.jsx`, a projected SVG of the same coordinates with the same
selection, bonding positions and click-to-build, plus rotate buttons; the simulation stays fully usable.

## Departures from the specification (and why)

* **Tabs** are exactly Learn / Explore & Build / Naming Challenge — no departure.
* **Open in Learn** shows a *copy* (snapshot) of the construction; later builder edits do not appear in it until it is opened again. This is how
  "without losing the original construction" is met.
* **Guided Structure → Name** is a short sequence of questions (parent, number of branches, locants, multiple bond, full name) checked against the
  nomenclature result, rather than showing the naming guide, because the guide's last step states the name. Highlights appear only after the
  student answers the step. Independent mode has progressive hints; hint 4 may switch on the parent/numbering highlight; the full answer is only
  shown by an explicit "Show the answer (no credit)" button that appears after three wrong attempts.
* **Smart mode hydrogen clicks** select the carbon the hydrogen belongs to (hydrogens often sit in front of their carbon, and Smart mode owns them).
* **Presentation Mode** is not offered in the Naming Challenge (it would reveal the target's name and highlights).
* **Name → Structure** deliberately hides the live name of the student's own construction.
* Library molecules are DATA (heavy-atom specs); their names are *verified* by an independent check in `scripts/test-hydrocarbon-naming.mjs`
  (derived name equals library name for every entry).

## Limits (honest)

* Hydrocarbons only (C, H). No functional groups, heteroatoms, charges, radicals, isotopes.
* One ring per molecule; no fused / bridged / spiro systems. 20 carbon atoms maximum in the builder.
* Names: no E/Z or R/S descriptors (stereochemistry is not modelled; `but-2-ene` is named without cis/trans), no dienes / cycloalkenes /
  alkenyl substituents / unsaturated side chains — these are *valid constructions with no automatic name*.
* Geometry is idealised; space-filling radii are standard van der Waals values.
* Drag-and-drop uses pointer events (finger / pen / mouse). Verified with Playwright mouse drags and CDP-synthesised touch events in Chromium,
  **not** on a real touch screen or smartboard.
* Verified in jsdom and headless Chromium (software WebGL) only — see the status file.

## Tests

`npm run test:hydrocarbon` (part of `npm test`): `test-hydrocarbon-model.mjs` (graph, valency, hydrogens, identity, geometry, 2D layout, condensed),
`test-hydrocarbon-builder.mjs` (every edit operation, undo, limits), `test-hydrocarbon-naming.mjs` (nomenclature engine, name table, challenge
checking, hints), `test-hydrocarbon-ui.mjs` (jsdom: registration, tabs, builder flows, naming guide, challenge, Presentation Mode, session state).
`npm run verify:hydrocarbon-builder` (not in `npm test`): real pointer / touch drags from the palette, hydrogen regression, floating trash and bond chip, orbit-without-building, Presentation toggle, 1366×768 / 1920×1080 / tablet screenshots in `/tmp/hydrocarbon-builder-verify`.
`npm run verify:hydrocarbon` (not in `npm test`): headless Chromium with SwiftShader at 1366×768 and tablet / phone sizes, real 3D clicks, drag
and drop, keyboard / mouse orbit, WebGL-unavailable fallback, context loss, reduced motion; screenshots in `/tmp/hydrocarbon-verify`.
