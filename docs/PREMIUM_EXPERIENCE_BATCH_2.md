# Premium experience — Batch 2: Question Builder

Base: Premium Experience Batch 1, including Classroom Workspace Batch 2. This is a complete cumulative website ZIP.

## User experience

- Question Bank has a prominent search field, readable cards, responsive grid, result counts, and 24-question pages. Existing curriculum and other filtering semantics are unchanged; search and filter selections and the selected page are retained while an editor/paper is open.
- Wide desktop: independent filter, question selection and draft regions. Medium screens: filters in a dialog, draft alongside questions. Narrow screens: filters and draft accessible through native modal drawers. Sticky desktop panels use the actual measured portal header height.
- Existing personal questions and saved papers have search, clear actions, consistent styling, and removal confirmation. The current draft remains accessible from personal questions and saved papers.
- Live paper question count and marks, shared sortable rows, keyboard drag and direct up/down controls in the full builder. Add/remove/clear controls respect loading and pending operations.
- Full paper workspace: Build → Paper details → Preview. Clearly labelled editable paper settings, actual maximum-mark comparison, question-paper/markscheme toggle, PDF/Word/Print actions. Existing document rendering and export implementation are unchanged.
- Question editor: separate content and settings, existing chemistry symbol toolbar and visuals, editable existing multipart content/marking points, editable MCQ choices, optional correct choice, and feedback for incomplete input. A copied canonical question is explicitly a personal snapshot, not a new canonical-version lookup.
- Native dialogs manage focus and Escape. Theme colors use Batch 1 variables; preview is locally light in dark mode. No new dependencies.

## Reliability and security boundaries

- Single-workspace synchronous mutation lock prevents simultaneous duplicate add/create/save/reorder requests in the same mounted workspace. It does not impose a cross-device lock.
- Confirm the server operation before displaying success or navigating; surface errors and retry for initial paper loading. Reorder failures reload persisted server order; a partially failed clear reflects each confirmed removal.
- Existing owned custom paper snapshots can be updated in their original item row; the update query explicitly excludes version-pinned rows and requires a returned row. Canonical items retain their existing frozen question-version references.
- The question bank still fetches only published public.questions data using the existing authenticated permissions. No new question_secrets access, RLS exceptions, storage buckets, file upload access, or export permissions have been added. If protected answer data is unavailable in an existing preview, it remains unavailable; the UI now labels missing marking guidance rather than showing a blank.
- Database schema, classroom SQL, student routes, existing simulation engines, and core print/export implementations remain byte-identical to Batch 1. No new SQL needed.
- Existing persistence model retained: personal questions and draft cover-page metadata are browser-local; question paper item data is stored using the existing Supabase service. A saved paper's title is restored when it is opened. The release does not introduce a cross-device cover-page metadata migration.

## Verification

- 14 new premium Question Builder pure/static and mocked-service checks.
- 61 existing design-system, 20 portal palette, 6 typography, 6 classroom-rules and 5 native-assignment checks.
- All 76 existing/current Question Builder JS/JSX modules parsed with a local Babel parser. Relative imports resolved.
- The existing teacher preview regression test was updated to verify preserved content and placement (instead of obsolete byte-identical modal markup); student/printed-paper byte-identity assertions remain in place. It could not run here because jsdom/Vite dependencies are missing. Offline npm install failed on an uncached dependency; full app production build, real database integration and rendered browser QA are pending.
- Run npm ci, npm run build, npm run test:qbuilder-premium, and node scripts/test-question-layout.mjs in the regular deployment environment. Smoke-test question filtering, adding multiple questions, reordering, custom copies, saving/reopening a paper, preview/export, keyboard interaction and both themes at desktop and mobile widths before production deployment.

Next: Batch 3 — Teacher Deck, Class Planner and PowerPoint presenter.
