# Batch 9 — One Teaching Decks workspace

Based on the complete Batch 8 project. Existing session packages, editable
master slides, teacher copies, resources, saved class plans and access policies
are kept. No data migration, file relocation or re-upload is required for this
UI change.

## Administrator

Open **Admin → Teaching Decks** (`/admin/decks`). The default **Session
folders** view reuses the protected Lesson Library importer. Choose curriculum
and subject, upload a ZIP or full folder, review exact relative paths and
file roles, upload a draft, verify all previews and publish.

The **Editable decks** view (`/admin/decks?view=editable`) preserves all the
existing native slide creation, individual PPTX import, editing, placement,
publication, removal and restoration features. Both views are part of the same
workspace; switching views retains a loaded import review during that visit.
The earlier `/admin/lesson-library` URL still opens the workspace and is
highlighted under Teaching Decks. Native editor Back retains its originating
view. The separate Teacher Resources page remains for supplemental materials.

The protected importer continues to validate exact paths, duplicate paths,
file types and sizes and refuses overwrites. It retains the existing original
storage and protected rendered preview architecture. Office files still need
same-name PDF companions or attached PDF previews before publication; this is
not a faithful live PowerPoint animation renderer. Nothing grants automatic
permission to download the original PPTX or other Office file.

## Teacher

The **Teach** tab opens Teaching Decks → Session folders immediately. Teachers
browse the same curriculum/subject/topic/session tree, use **Start teaching**
to launch the protected presentation, and open accompanying session resources.
No class/date selection or new lesson plan is created. The instant-teach browse
selection and expanded session are remembered for the signed-in teacher in
this browser tab, so exiting a protected presentation returns to the same topic.
The editable-deck tab is still available.

**Class Planner → Schedule a session** opens the same published session files.
The teacher selects the class and date, and the existing server-side scheduling
function stores references to the presentation and supporting files. It does
not copy originals or create a second resource library. Planner browsing is
independent of Teach browsing, and does not inherit a potentially mismatched
curriculum from the instant-teach session. Scheduled plans remain subject to
the same current file access and publication checks.

Teacher Resources remains the independent catalogue for supplementary materials;
do not upload the same teaching session there again.

## Shared student and teacher navigation

- The existing colored tabs retain their labels, routes, accessible names and
  theme-aware active states. Tab text decreases from 13px to 12px; icons are
  16px; desktop tab gap increases from 5px to 10px.
- The logo still returns to the respective personalized portal home.
- The smaller **Home** text control is separated from the arrow-only Back
  button. Back retains accessibility label “Go back” and its history behavior.
- The header uses additional spacing between brand, tab and tool groups and
  a second row on narrower screens rather than squeezing the tabs. Mobile
  horizontal navigation stays scrollable; all actions remain keyboard accessible.
- The earlier shared theme colors, document header measurement, and learning
  sidebar behavior remain in place.

## Validation and deployment

The production build succeeds, with the existing Vite chunk and mixed import
warnings. The new mock-service DOM integration test covers the unified admin
route and previous alias, both upload controls, editable tab, actual folder
selection, instant-present link with no new plan, restoration of the browse
location, schedule dialog, class/date assignment, and matching underlying file
references without duplication. Run `npm run test:teaching-decks-workspace`.
The Lesson Library importer/backup/scheduler tests, planner tests, deck tests,
simulation-library tests, previous registration and shared header tests, palette
contrast checks and private-media tests are retained and exercised separately.

A fresh real-browser responsive visual audit was not possible because the
Chromium binary was unavailable. DOM checks and palette checks are not a
substitute for rendered desktop/mobile verification. No actual production
account, RLS policy, storage bucket, database, live email or deployment was
changed or tested in this release. Before deployment, retain any Batch 1–8
migration/security prerequisites; verify the folder import, publication,
instant presentation and scheduling in staging using real protected resources.

No change to prior security or download rules. As before, authorized viewers
can capture displayed content even when original file releases are prohibited.
