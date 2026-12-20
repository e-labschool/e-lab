# Batch 6 — admin navigation and lesson deletion

This cumulative patch is based on batch 5 (private media). Homepage design concepts
are approval previews only; the public homepage and existing visual themes have
not been redesigned in this ZIP.

## Changes

- Learn Content remembers the selected syllabus subtopic, expanded curriculum
  sections, SL/HL order flow and captured list scroll when an editor opens.
  Topic and flow are encoded in the list URL, and same-tab UI preferences are
  stored per admin. Native browser Back and both editor/header Back controls
  return to the correct list. The editor's local student preview closes first
  when the admin header Back is used. A direct lesson URL falls back to the
  lesson's actual parent topic.
- Saved/Published lessons reload their status in the previous list. Creation
  replaces the new-lesson URL while preserving the list origin. Overview search
  filters and review position persist on return. Question Bank filters and
  pagination, Lesson Library selected import, and admin presenter exits retain
  their context.
- A confirmation dialog is available in the Learn Content list, lesson editor,
  and Content overview. Deletion targets one authored learn_pages row, with
  its existing FK cascades for lesson-owned blocks and check links/manual
  questions. The fixed syllabus tree, shared media and canonical question bank
  remain untouched. Published lessons disappear from Student Learn after
  deletion. A zero-row/RLS-denied response shows an error rather than success.
  Do not delete actual lessons until you have the backups you need.
- Teaching Decks: Back flushes debounced edits before navigating; newly created
  deck deletion verifies the returned ID. An adopted bundled starter is archived
  rather than reappearing from the source bundle. The existing archived-status
  migration must already be applied for that starter-specific behaviour.
- No new SQL migration is required for the Learn Content fix. Existing
  admin-only RLS and private-media/access policies must remain enabled. No
  permission or entitlement was loosened.

## Validation

- Browser integration: scripts/verify-admin-learn-navigation.mjs, 22 checks
  passing with mock Supabase (publish, local/global/browser Back, preview,
  creation, selection, cancellation, deletion, zero-row failure, overview
  filters, Question Bank, Library review and teaching decks).
- Production Vite build passed (existing chunk-size/dynamic import advisories).
- Existing state-persistence, compact rows, flexible editor/question layout,
  access policy, Lesson Library and private-media, and teaching-deck tests passed.

The browser tests use synthetic data and a test-only mock, not production
Supabase. Verify the actual hosted deployment and existing migrations on a
disposable draft before deleting valuable content. This archive contains source
changes only; it does not deploy to the live site or delete any live content.
