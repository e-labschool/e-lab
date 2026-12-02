# Shared organic UX (global UX pass)

Owner feedback (a teacher on a smartboard): every organic simulation must teach without being told. This pass put the common behaviour in the shared folders so that
Polymer Studio and Functional Group Studio (not touched by this pass) can adopt it with a few imports. Everything below is already used by Free Radical Substitution
(FRS), Nucleophilic Substitution (NS), Electrophilic Addition (EA), Hydrocarbon Studio (HS) and Isomerism Explorer (IS).

Tests: `npm run test:organic-ux` (pure + jsdom), `npm run verify:organic-ux` (headless Chromium, real mouse; `PREVIEW_DIST=<built dist>` reuses a build).

## 1. Learn: the big NEXT bar (`shared-learn-explore/NextBar.jsx`)

```jsx
import { LearnList, NextBar } from "../shared-learn-explore/index.js";
<NextBar index={sel} total={items.length} busy={running}
  title={item.label} caption={item.caption} endHint="That was the last step. Try Explore: ..."
  onNext={() => play(sel + 1)} onBack={() => play(sel - 1)} onReplay={() => play(sel)} onFinish={() => setMode("explore")}
  testId="xx-nextbar" />
```

* Put it directly UNDER the canvas, as the last child of the centre column (see section 2). It is centred. Next is 58 px tall (>= 56), Back / Replay 48 px.
* `index` = the step shown now (`-1` = nothing yet: the button says "Start"). At the last step the button becomes the green "Try Explore" (`onFinish`, `finishLabel`) and the
  caption becomes `endHint`. While `busy`, Next is still pressable: the host fast-forwards the running animation, then moves on.
* The host owns the sequence (the same list the `LearnList` shows) and the animation: `play(i)` runs step i's animation; Next / Back / list buttons all call it.
* Test ids: `learn-next`, `learn-back`, `learn-replay`, `learn-finish`, `learn-count` ("Step 2 of 6"), `learn-equation` (title), `learn-caption`, `learn-captionline`, and the bar itself
  (`data-index`, `data-total`, `data-busy`, `data-end`).
* `LearnList` no longer has Back / Next arrows (Next is only in the bar). The list highlights the next step ("NEXT") and the selected one.

## 2. Space: the centre column fills the height

`learnExplore.css` provides `.le-center` (flex column, `min-height: 0`) and `.le-fill` (`flex: 1 1 0; min-height: 0`): the canvas wrapper takes `le-fill`, the NextBar / info line is
`flex: 0 0 auto`. Rules every adopting sim follows:

* No fixed `min-height` on the canvas (use `min-height: 0` and let the flex column decide); no blank band below it. The side panels are slim (tray 268 px, list 250 px).
* Header and sub-header are compact: header padding `3px 12px`, the standalone page's `px-3 py-0.5` header and the one-line copyright foot (`SimulationDashboard.css`).
* Info lines that repeat the Next caption are not shown in Learn (they stay in Explore, where there is no Next bar).
* A lab with a tall toolbar (IS) keeps a canvas of at least 300 px and its own area scrolls; the list and the Next bar stay put.

Measured with `verify:organic-ux` (headless Chromium, the real build): canvas height as a share of the viewport in Learn, first step.

| viewport | FRS | NS | EA | HS | IS (first lab) |
|---|---|---|---|---|---|
| 1366 x 768 | 66 % | 64 % | 62 % | 73 % | 53 % |
| 1920 x 1080 | 76 % | 76 % | 75 % | 81 % | 55 % (table open) |
| 1024 x 768 | 57 % | 61 % | 53 % | 62 % | 43 % |

The owner's target is 65 %: met by FRS and HS at 1366 x 768, NS and EA are within 3 points (their two-line caption), IS is lower because its labs carry a two-row toolbar and a
comparison table. These are the real numbers, not a threshold; the script's floors are set just under them.

## 3. Pointer model (`shared-3d/pointerModel.js`, `shared-3d/moleculeGestures.js`)

| gesture | result |
|---|---|
| press ANY part of a molecule (atom, bond, or inside its hit sphere) and drag | moves THAT molecule in the camera plane |
| press empty canvas and drag | orbits the whole view |
| wheel / pinch | zoom |
| two fingers, right or middle drag, Shift-drag | pan |
| tap a molecule | select it (turn handle + dustbin appear where the sim has them); never advances a reaction |

```js
import { ORBIT_PROPS, pickMolecule } from "../shared-3d/pointerModel.js";
import { attachMoleculeGestures } from "../shared-3d/moleculeGestures.js";
<OrbitControls ref={controls} {...ORBIT_PROPS} />            // LEFT rotate, MIDDLE/RIGHT pan, touch ONE rotate / TWO dolly+pan, screen-space pan
// inside the <Canvas> (a component that has useThree()):
useEffect(() => attachMoleculeGestures({
  el: gl.domElement, getControls: () => controls.current, invalidate,
  pick: (cx, cy) => { const hit = pickMolecule({ origin, dir }, molecules /* [{ id, atoms: [{ id, pos, r }], bonds: [[idA, idB]] }] in WORLD coordinates */); return hit ? { atom: hit.atom, kind: ... } : null; },
  isLocked: () => false,                       // true: molecules cannot be grabbed (the press falls through to the camera)
  onStart: (hit, e) => {}, onDrag: (dx, dy, hit, e) => {}, onEnd: ({ moved, hit }) => { if (moved < 4) select(hit.atom); },
  onBackgroundTap: () => deselect() }), [gl, controls, invalidate /* only STABLE deps */]);
```

* `pickMolecule` returns `{ molId, atom, kind: "atom" | "bond" | "body", depth }` or `null`. A direct atom / bond hit wins (nearest to the camera), else the molecule whose bounding
  sphere the ray is inside (`kind: "body"`: pressing the gap between atoms still grabs the molecule).
* `attachMoleculeGestures` disables OrbitControls only while a molecule is dragged. Shift / Ctrl / Meta, non-primary buttons and a second finger are never molecule grabs. A drag
  threshold of 3 px separates a drag from a tap (< 4 px total = tap).
* IMPORTANT: the effect must have STABLE dependencies. Read host callbacks and the molecule list through a ref (`live.current = {...}`): selecting a molecule re-renders the host, and
  an effect that re-subscribes in the middle of a drag cancels it (this bug was found and fixed in IS while writing the Chromium check).
* The camera is not part of any reaction state: orbiting, zooming and panning cannot change a reaction coordinate.
* Single-molecule viewers (HS) only need `ORBIT_PROPS`: dragging orbits / zooms / pans that one molecule; tap-select is unchanged.

## 4. BondElectrons (`shared-3d/bondElectrons.js`, `BondElectrons.jsx`; 2D: `shared-mechanism`)

The two electrons of a bond are two LARGE dots ON the bond: dot 0 amber `#f59e0b`, dot 1 blue `#2563eb` (diameter 0.22 x bond length, never < 0.18 of it for bonds 1.0 to 2.2),
drawn without depth test with a dark rim so they read from the back of a classroom.

* Homolytic: the dots start touching at the bond centre and SEPARATE, one travelling to each atom (one electron each, two radicals).
* Heterolytic: both dots travel TOGETHER to one atom (`to: "a" | "b"`), which keeps the pair (lone pair, negative charge); the other atom is left positive.
* Forming a bond is the same animation backwards: pass `t = 1 - progress`.

```jsx
import BondElectrons from "../shared-3d/BondElectrons.jsx";
// inside the <Canvas>:
<BondElectrons max={4} getBonds={() => view.current.bondE === false ? [] : [{ id, A, B, mode: "homolytic" | "heterolytic", to, t, rA, rB }]} />
```

`getBonds()` runs every frame and returns the bonds to decorate (world coordinates, `t` 0 intact .. 1 broken). The pure model is
`bondElectronState({ A, B, mode, to, t, rA, rB, view })` -> `{ stage: "intact" | "separating" | "separated", dots: [{ pos, color, atom }], radius, charges }`; `view` is the camera's
forward vector so the heterolytic pair sits side by side across the bond on screen.

* Per-sim sources: FRS `lib/electrons.js bondElectronBonds(scene)` (breaking bond of every engaged step, recombination reversed), EA `lib/bondElectrons.js` (curly arrows that start on
  a bond), NS `lib/bondElectrons.js` (breaking [C, X] or the proton transfer, `t = 1 - bond progress`).
* On by default while a bond breaks / forms in Learn; one Options toggle (`opt-bond-electrons`, view key `bondE`) turns it off. Toggle rule: clicking twice restores the state.
* 2D mechanism figures: a frame may carry `be: [{ a, b, mode, to?, kind: "break" | "form" }]` (see `shared-mechanism/frame.js`). `MechanismFigure` draws the same two coloured dots ON the
  bond in the row where it exists and tints the dots / lone pairs on the atoms in the other row, so 2D and 3D agree. FRS Bond Fission frames and NS / EA frames already carry `be`.

## 5. Fixed panels and the Learn embed

* Every sim root is a fixed-height box (`--xx-h: clamp(620px, 100dvh - 4.5rem, 900px)` embedded, `100%` standalone / fullscreen). Header, toolbar, side panels (tray, Learn list, details,
  Mechanism drawer) are `position: sticky; top: 0` inside it, or sit in grid rows that do not scroll; only the canvas area, a panel's own list, or (on small screens) the root scrolls.
* Page-scrolling (medium / narrow) layouts use a flex column root (a sticky grid item cannot stick outside its own row): HS shows the pattern at the end of its CSS.
* `SimulationDashboard.css`: `.sd-frame--embedded .elab-sim { overscroll-behavior: contain }` keeps wheel / touch scrolling inside a panel from chaining to the Learn page.
* Fullscreen / Presentation Mode keep working (`data-presenting`, `sd-frame--viewport`). No double scrollbars: the root is the only scroller on small screens.

## 6. Dark theme toolbar

`SimulationDashboard.css` (imported by every sim) ends with one rule that gives every toolbar row (`[data-testid="toolbar"]`, `*-toolbar`) the dark navy `--le-toolbar-dark` (default
`#12243d`) with the card border in dark mode, so the washed-out grey band under the title is gone in any sim that imports the dashboard CSS. Polymer Studio and Functional Group
Studio get it automatically once they import `components/simulation/SimulationDashboard.css` (check the first screenshot in dark mode; if a sim styles its own toolbar with `!important`
it must drop that, or set `--le-toolbar-dark`). IS keeps its own card toolbar (`.iso-toolbar`, already themed).

## 7. How to adopt it in another sim (checklist)

1. Learn: build the list (`LearnList`) and a `play(i)` for one fixed sequence; add `<NextBar .../>` as the last child of the centre column; Explore stays as it is. Use `onFinish` to switch to Explore.
2. Wrap the centre column in `.le-center`, the canvas wrapper in `.le-fill`; remove fixed canvas heights and any info line that repeats the caption; make side panels sticky.
3. Replace the stage's pointer code by `ORBIT_PROPS` + `pickMolecule` + `attachMoleculeGestures` (stable deps!). Delete Depth / Move / Spin buttons.
4. Reaction sims: render `<BondElectrons getBonds=.../>` and add `be` to the mechanism frames; add the Options toggle (`bondE`).
5. Tests: copy the `walk()` helper of `scripts/test-organic-ux.mjs` (Next visits every step, ends at Try Explore) and the Chromium checks of `scripts/verify-organic-ux.mjs`.

## Honest limits

* Verified with software WebGL (SwiftShader, about 1 fps) and a mouse; real touch hardware, a real GPU, Safari and Firefox were not available.
* The Learn embed was checked through the standalone page (the same sim root, `sd-frame--viewport`) and the sim box sizes; the embedded `sd-frame--embedded` box uses the same root rules.
* Canvas shares are below the 65 % target where noted in section 2 (NS, EA 62-64 %, IS 43-55 %).
* IS investigations do not "auto-play" on Next: each lab opens ready, and its own controls (Spin, Compare, ...) animate it. Next moves to the next investigation.
