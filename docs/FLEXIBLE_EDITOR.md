# Flexible lesson editor, content review and reuse

> **Current default editor: the compact block list (section 7).** Admin, Learn, lesson content shows one vertical list of slim one-line rows (the earlier card-with-preview layout is gone). Each row has a type chip and a one-line summary; the eye opens an inline preview. **Edit** opens the normal block editor inside the card (with a small **Tags / review** section), and the card has **Move up, Move down, Duplicate, Hide, Delete**. **Add block** is at the end of the list, and a sticky bar at the bottom has **Save Draft, Preview as Student, Publish**. There is no Classic | Canvas toggle, no tiles, no drag-resize, no drawer and no layout controls on that screen.
>
> **The tile / canvas workspace described in section 3 is retained but hidden.** No button or menu in the UI leads to it. It only opens when `?editor=layout` is added to the lesson URL (for example `/admin/learn-content/<lesson id>?editor=layout`); `?editor=list` or `?editor=classic` go back to the plain list. Nothing was deleted: the layout model (`blockLayout.js`, `blockCanvas.js`, `blockLayoutOps.js`), the workspace components (`src/pages/admin/learn/editor/*`) and the student renderer are unchanged.
>
> **What the plain list does with layout data.** Lessons that already have `content.layout` / `content.ui` (set earlier in the workspace) keep it exactly as saved: the list only changes block **order** and **never rewrites** another block's `layout`, `ui` or `meta` (a test saves such a lesson and compares them byte-for-byte). Students still see the saved layout (the renderer is untouched). A new or duplicated block gets no layout. Because the list only changes order, moving a block in a lesson with a saved column layout does not move it on the student page; use `?editor=layout` for that. The **Block library** panel belongs to the workspace and is therefore only reachable through `?editor=layout`. Content overview, review mode, export / import and Duplicate as new guide version are unchanged (section 4).

No database migration. No new table. Everything is stored inside JSON columns that already exist. Teacher-facing steps for guide updates: `docs/CONTENT_REUSE_GUIDE.md`.

## 1. One data model, two views

`learn_blocks.content.layout` (per block). A lesson is **Canvas** when any block has `col` and `gr`; otherwise **Classic**.

```json
Classic (v1, unchanged): { "v":1, "span":5, "row":"r-<firstBlockId>", "align":"start|center|end", "position":"left|center|right", "mobile":"default|first|last" }
Canvas  (v2):            { "v":2, "span":6, "col":7, "gr":3, "rs":4, "align":"start", "mobile":"default" }
Editor only (Classic):   content.ui = { "h": 6 }     preview height in rows (1 row = 28px); never read by the student renderer
```

- Blocks with no `layout` are legacy: the exact legacy DOM (`<div class="mt-6 space-y-5">`), proved by `scripts/test-learn-layout-render.mjs` against the frozen snapshot. Opening a lesson never writes to it.
- Grid: 12 columns. `col` 1-12, `span` = column span, `gr` = grid row (1+), `rs` = height in rows. Min widths per type (`MIN_SPAN`); `FULL_ONLY` types (page break, check understanding, worked example, practical, data graph, compare/contrast) are always 12 wide.
- Both shapes are read at any time. `placements()` repairs overlapping / out-of-range / missing positions deterministically (sweep in reading order, push down). Malformed data is normalised, never thrown.
- Switching view converts the whole lesson (`toCanvas`, `toClassic`), keeps every block's content, is ONE undo step, and rows / widths / order survive a round trip (tested). Classic `mobile` is kept in canvas data but only Classic uses it; the canvas keeps one extra detail: row `position` (left/centre/right) is re-derived from columns.
- The stored block order always equals reading order (top to bottom, left to right), so page breaks and pagination stay correct.

## 2. How students see it

- Classic: unchanged 12-column rows, one column below 640px (container query `lb`).
- Canvas: one CSS grid (`.lb-grid`). Each block gets `grid-column` from `col/span` and `grid-row` from the placements with empty row bands compacted, **natural height, full content** (the editor tile is only a preview). Below 640px the cells stack in reading order. `rs` only sizes the editor tile.
- Teacher pages that reuse `LearnBlocksLayout` get the same behaviour.

## 3. Editor (the hidden workspace, `?editor=layout`)

This section describes the workspace that is **not** the default any more (see the note at the top).

- Slim toolbar: **Classic | Canvas**, **Add block** (menu: types, presets, block library), **Undo / Redo**, **Preview as student**, **More** (collapse all, library, snap, canvas overlap mode, preview width, search, lesson shortcuts).
- Tiles are small rectangles: type icon, tag chips (codes, `v2025`, Review, HL), the first lines only (text is truncated to 220 characters in the DOM, CSS clamps to 3 lines and fades), thumbnail for image, simulation name, question count. Double-click or Enter opens the **drawer** with the unchanged block editors plus "Tags and review". The selected tile shows a mini toolbar: edit, duplicate, width presets, collapse, delete, and a More menu (hide, tags, library, review flag, move/size buttons).
- Classic: grip drag reorders (drop on a block's left/right quarter = beside, top/bottom = before/after). Drag the right edge to narrow or widen: narrowing a full-width block lets the next block flow beside it (`setSpanFlow`); widening pushes neighbours back to their own row. Drag the bottom edge for the preview height.
- Canvas: drag the grip to move, edges to resize. Drops snap to the nearest free slot (default) or push following blocks down (More menu). Width stops at obstacles; extra height pushes followers down. Blocks never overlap (random-operation tests).
- Keyboard (tile focused): Arrow = move (Classic: up/down reorder, left/right inside a row; Canvas: one column / row, followers pushed), Shift+Arrow = resize (Left/Right width, Up/Down height), Enter or F2 = edit, Delete = remove (Ctrl+Z restores), Space = collapse, Ctrl+Z / Ctrl+Y undo/redo. Alt+Arrow still works. Every change is announced in an `aria-live` region with the new position. The resize handles are keyboard focusable too.
- Phones (<640px): a simple linear list with Move up / Move down buttons (Canvas reorders by re-flowing the grid, keeping widths).
- Saving: layout and height writes are debounced (400 ms) and flushed before Save/Publish and on leaving. Undo/redo limit 100; content undo keeps the current layout.
- `?editor=layout` opens this workspace; without it (or with `?editor=list` / `classic`) the plain list opens.

## 4. Review and reuse (Admin, Learn Content, Content overview)

Listing (type, first line, words, images, simulation, questions), search over all lesson text with jump-to-block, filters (topic, status, syllabus code, guide version, needs review), per-lesson and per-block metadata, **Review mode**, **Duplicate as new guide version**, **Export / Import with dry run**, **Block library**. Storage table is in the guide. Limits: manual Check Your Understanding questions are not copied or exported; imports never overwrite; the library is per browser.

Question bank: the list has "Guide version" (existing `syllabus_version`) and "Needs review" (tag `needs-review`) filters. Stem placement is unchanged.

## 5. Code map

`src/lib/blockLayout.js` (classic model, `setSpanFlow`), `blockCanvas.js` (canvas model, conversions, renderer plan), `blockLayoutOps.js` (named ops for both views, keys, undo snapshots), `learnMeta.js` (metadata, summaries, filters, search), `learnReuse.js` (export/import validation, duplicate plan, library), `learnReuseService.js` (Supabase calls), `src/components/learn/LearnBlocksLayout.jsx` (renderer), `src/pages/admin/learn/editor/*` (workspace, tile, drawer, library panel, menu), `ContentOverview.jsx`, `CompactLesson.jsx`. New block type: add it to the registry; give it a `MIN_SPAN` / `FULL_ONLY` entry and a default height in `blockCanvas.js` `DEFAULT_ROWS` if needed.

## 6. Tests

`npm run test:flexible-editor` (part of `npm test`): classic model, canvas + reuse model (random operations, conversion round trips, export/import, duplicate), renderer + legacy identity, editor and overview (jsdom; CHANGED: the plain-list tests use the default URL, the workspace tests use `?editor=layout`; includes "default editor shows no Classic / Canvas toggle" and "saving a lesson with layout data keeps it byte-for-byte"), question placement. `npm run verify:flexible-editor`: Chromium with Supabase mocked through `page.route`, 1366x768 / 390x844, light and dark; screenshots in `$TMPDIR/flexible-editor-shots`, plus `docs/mockups/11-editor-classic.png` and `12-editor-canvas.png` (these two show the hidden workspace, not the default editor). CHANGED: the `admin-plain` sessions check the default list; the workspace sessions open `?editor=layout`.

## 7. Compact block list (current default editor)

The plain list is now a **compact list**: every block is ONE slim row (same height for all, 40 px plus borders, class `h-10` on `[data-compact-row-main]`) from the shared `src/components/admin/CompactRow.jsx` (`CompactList`, `CompactRow`).

- **Row**: drag handle, small coloured type chip (colour per type, `BLOCK_TONES` in `editor/editorUtils.js`), one-line truncated summary in the content font (`rowSummary()`: Image = alt text or file name + 28 px thumbnail, Rich Text = title + first words, Simulation = its title, Check Your Understanding = question count; sub/superscripts stay attached and entities are decoded), small badges (Hidden, HL only, Needs review) and icon actions: **Edit / Close, Move up, Move down, Duplicate, Hide from students / Show to students, Eye (preview), Delete**. Hover titles and `aria-label`s carry the names.
- **Eye** toggles an inline preview that expands just that row (image large, rich text rendered through the student renderer; live simulation / video / quiz get a short description instead of being started in the editor). **Expand all / Collapse all** in the list header; the second click restores exactly what was open before (toggle rule). Default: all collapsed. While a row's editor is open the preview is hidden; closing the editor brings it back as it was.
- **Lesson details** are one strip (code, title, status, level, topic, guide / needs review flags, block count) with an **Edit details** toggle (`editor/LessonDetails.jsx`); the fields, including **Guide version and review**, open underneath in a 4-column grid. Compact by default; a brand-new lesson starts open. Block list header: Expand all, Undo, Redo, Defaults for new blocks, Content overview, **Add block** (compact 3-column menu, `editor/AddBlockMenu.jsx`). A small **+** between two rows (hover / keyboard focus) inserts a block right there; "Add block at the end" is the last row. The sticky bottom bar (Save Draft / Preview as Student / Publish) is unchanged. At 1366x768 about 11 rows are visible without scrolling, at 1920x1080 about 14.
- **Drag and drop**: the same HTML5 drag as before for the mouse (press the grip, row becomes draggable) plus a pointer-events path on the grip for touch and pen (`touch-action: none`, Escape cancels). A blue line shows where the row will land. `onReorder(from, to)` pushes the usual undo step and saves order through the debounced flush; up / down buttons stay. Only order changes: `content.layout`, `content.ui` and `content.meta` are never rewritten (tests unchanged).
- **Same component elsewhere**: Learn Content lesson list (drag to reorder SL / HL flow), Content overview (checkbox, Open, New guide version, Mark reviewed, eye = the lesson's block table, duplicate form below the row), Question Bank (id chip, one-line question, badges, Edit, eye = full question and options, student preview, Duplicate), Simulation access (lock toggle, Featured star), Resources admin (publish / lock / edit / delete, view and download), and the selected questions of Check Your Understanding. Not converted on purpose: the folder **tree** (`FolderTree`, ARIA tree with keyboard navigation, also used by students) and tabular admin screens that are not lists of items (Users, Access, Backup).
- Tests: `scripts/test-compact-rows.mjs` (`npm run test:compact-rows`: uniform height class, summaries, eye and expand-all toggles, details strip, HTML5 and touch drag with drop indicator, insert here, up / down, hide-from-students, question bank rows). `scripts/verify-typography-compact.mjs` measures real row heights in Chromium, checks at least 10 visible rows at 1366x768 and 1920x1080, mouse drag and CDP touch drag, and saves screenshots.
- Changed for the new markup in existing tests: `test-learn-editor-ui.mjs` (details behind **Edit details**, summary instead of preview card, overview icon actions), `test-curricula-and-locks.mjs`, `test-resource-view-download.mjs`, `test-resource-folders-ui.mjs` (compact row selectors). The hidden `?editor=layout` workspace is unchanged.
