# e-Lab premium experience — batches 5 and 6

Cumulative source distribution based on the completed Batches 3–4 release.
No intentional changes to scientific data/models, curricula, existing
content files, lesson library structure or database schema.

## Batch 5: teacher + student classroom, student progress
- Responsive class selector with desktop search for larger class lists and
  mobile dropdown. Teacher overview links directly to tasks awaiting review.
- Tasks, roster, submissions and gradebook remain distinct. Search submissions
  by student and filter gradebook by student and task; keep identity columns
  and headers visible when scrolling.
- Retry failed class/catalogue loads; prevent double operations. Validate
  marks, feedback and page/question notes before releasing or returning work.
- Students see task counts, sort by priority/date/title and search tasks.
  Returned and overdue work comes first by default; written responses show
  character count and warn about unsaved writing when using the task Back
  button. Existing feedback, marks and submission history remain private.
- No new individual teacher/student file uploads or storage duplication;
  assignments use existing e-Lab activities or on-platform written responses.
- Independent learning and practice metrics take priority on the Progress
  page. Class marks and feedback are a separate route, not blended into
  the independent progress/prediction calculations. Published Learn links
  use actual CMS lesson IDs at the student's level; practice recommendations
  preselect the valid syllabus topic. Failed progress reads show retry
  instead of silently representing missing data as zero.

## Batch 6: simulation library and presentation
- Consistent premium cards, separated shortcuts and topic filters, visible
  clear filters, and equal-height cards. Search, sorting, topic, curriculum
  and coming-soon selection persist in the user's current browser session.
  Hidden/obsolete tier filters cannot continue filtering the list.
- The portal measures actual header/footer height rather than reserving a
  fixed footer offset; the simulation area takes the remaining height.
- Touch presentation controls have larger hit areas. A rejected native
  fullscreen request cannot put a detached simulation into CSS fullscreen.
- Standalone simulations share an error boundary with the viewer and
  provide a reload action. Existing focus/fullscreen and local state
  policies remain. Individual simulation engines are unchanged; complete
  wide/narrow/embedded visual verification of each engine is still required.

## Protected Learn media
See PROTECTED_MEDIA_CORS_HOTFIX.md. OPTIONS 200, exact-origin CORS on all
permitted-origin results, no-store; Auth + permission RPC remain mandatory.
Clear loading/retry feedback in protected Learn images and rich text, and
admin image preview. No public storage fallback. Deploy protected-media
separately before the frontend; no new SQL for this release.

## Checks run
- Mocked production Edge handler: 200 preflight without credentials,
  origin and method validation, authenticated POST / missing/invalid
  token, permission and rate-limit responses; no privileged storage fetch
  before authorization.
- 19 new classroom/progress/library/helper and media source checks.
- 61 design-system, 6 typography, 22 teacher/student helper, 6 classroom
  rules, 5 native-assignment, 30 access-policy, 14 dashboard layout, 56
  gas-law model and 12 planner checks passed.
- JS/JSX syntax and relative import checks for edited modules; cumulative
  ZIP file integrity and comparison against Batches 3–4.

Not verified: live Supabase Edge deployment and authenticated media
requests; full Vite production build; live visual inspection of each
simulation and classroom. Dependency-based UI test harnesses require
installed project dependencies (including jsdom), which were not
available here. Do not treat the above mocked checks as live validation.

## Deployment
Extract the complete cumulative ZIP. Use the existing lockfile, existing
environment configuration and normal staging/production pipeline. Deploy
protected-media using the hotfix guide; no other function or SQL changes
are required for this release if prior migration prerequisites are met.
Run npm ci, npm run build, then the project UI and security test suites.
Confirm class task creation / student response / review / returned work /
released mark; check actual class marks vs independent Progress. Confirm
Learn image display as student and admin and denied access for unauthenticated
visitors. Check simulation library return, embedded, portal, native and CSS
fullscreen modes, narrow/large screens, and dark/light theme. If a simulation
is too tall or too narrow for its intrinsic visual, allow scoped scrolling
rather than crop controls or distort scientific diagrams.
