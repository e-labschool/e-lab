# e-Lab premium experience — batches 3 and 4

Cumulative base: elab-site-v6-premium-experience-batch-2.zip.
This is a source distribution, not a deployed production build.

## Batch 3 — teacher
- Teaching Decks: two distinct views (Lesson Library and editable decks). Last view and browsed session are remembered within the signed-in user's browser session. Search spans the chosen curriculum/subject; folder tree and original session paths are retained.
- Start teaching directly from a session card, regardless of expansion. Supporting assets can be expanded and opened. Schedule mode instead presents Schedule session and class/date selection. Existing ZIP/folder ingestion, file authorization, original-download rules and scheduling service are unchanged.
- Class Planner: searchable planned lessons with real titles, classes, dates and syllabus codes; date group and class/folder views retained. Clear retry feedback and more responsive plan cards; selected class/date summary in scheduler; more room for the timeline in the individual plan.
- Presenters: compact bars and responsive controls for protected imported presentations and classroom plans. Editable native decks now support browser fullscreen, slide strip and notes toggles, keyboard paging and a compact slide count/progress indicator. On narrow screens, optional panels overlay rather than squeeze the stage. Protected pages still fetch from existing authorized endpoint; original files are not exposed by this change. Temporary annotation and zoom functions are retained.

## Batch 4 — student
- Learn: on mobile an accessible Topics dialog replaces a floating overlay button; choosing a lesson closes it. Desktop collapse preference remains. Internal page navigation has a compact page rail and a dropdown for chapters exceeding eight pages. The rail indicates position, NOT learning mastery. Late lesson-fetch results are rejected and invalid stored page indexes clamped. Existing explicit Finish workflow, SL/HL checks, rendering and completion rules remain.
- Assess: focused practice and timed exam-style challenge are alternative presets for the SAME existing challenge engine; these do not create new assessment types, new scoring or separate progress records. Returning to an available challenge takes priority. A stale challenge can be discarded before starting again. All real assessment stats and history remain available.
- Challenge setup: validate custom question count 1–40 (whole numbers), prevent duplicate start submissions, provide question bank retry and accessible selected states.
- Challenge session: compact tools, mobile question navigator that expands on demand, greater question area, flag and paging controls. Existing timing, focus monitoring, answer input, scoring, authorization and markscheme retrieval remain. Report uses existing results rather than estimates or sample data.

## Deployment and verification
No new SQL migrations, access policies or data model changes are introduced in these two batches. Existing database migrations from earlier versions are still required where applicable. Do not reset or delete existing database content.
Use the normal deployment pipeline. Extract this project as a complete cumulative source ZIP. Run the locked dependency installation and production build before deployment. Test on staging before deploying to the live domain.

Checks completed in the available environment:
- 22 new pure helper tests (page bounds, challenge count, preset parsing).
- 61 premium palette/integration checks, 6 typography checks, 14 question builder checks.
- 12 planner tests, 30 access policy checks, 6 classroom-rule checks, 5 native-assignment checks, lesson-library schedule model checks.
- JavaScript/JSX syntax parsing and relative import resolution of changed files.
- ZIP completeness, CRC verification and comparison with Batch 2.

Limitations: Node dependencies jszip, jsdom and @electric-sql/pglite are unavailable in this workspace, so the relevant full lesson-library, deck UI, classroom integration and database harnesses could not run. Production build, live browser checks, and live Supabase tests remain to be completed in a deployed staging environment. No claim of complete visual or security validation is made.

Suggested staging smoke checks:
1. Teacher: navigate to a real folder, start teaching, exit and verify the folder returns. Expand slides and resources; verify unauthorized original downloads remain unavailable. Check planned and instant routes separately.
2. Class Planner: search by class, lesson name and syllabus code; schedule a session to an existing class/date and retry the same assignment (no duplicate); open/finish; compare actual saved plan.
3. Native deck, imported PPT and planned lesson: try fullscreen, slide paging, notes, zoom, annotations, outline, keyboard and exit, on laptop and phone.
4. Student: open a multi-page chapter, navigate and return, verify resume and SL/HL gating; on mobile open/close the Topics drawer and confirm page content remains legible.
5. Start question-count and timed challenges; invalid custom counts should not start; verify timer, navigation, marking, report and assessment/progress data under real accounts.
6. Repeat in dark and light modes, at narrow and wide widths, with an account with restricted access.
