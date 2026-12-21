# Batch 8 — Personalized portal welcome and account registration

This cumulative release is based on the complete Batch 7 source. The public
landing page and its prominently placed student/teacher entry choices remain
intact. No original project files, migrations, simulation engines, question
bank, Lesson Library, presenter, Class Planner, or admin features have been
removed.

## Portal experience

- Signed-in students and teachers land on their own protected welcome page.
  The public root redirects authenticated users to their respective dashboard.
- Both role dashboards greet the user by their first name and show the saved
  curriculum, class and IB level where relevant, or teacher subject when saved.
- The same six category buttons, order, icons and colours appear in the header
  and on each role's welcome cards. The same protected layout stays mounted on
  normal subpages. Dedicated fullscreen presentations and examination sessions
  retain their focused navigation.
- Both the original e-Lab logo and Home button return to the appropriate
  dashboard. Learn still resumes the last IB lesson via the existing
  Learn-specific resume mechanism. Top-bar Back uses navigation history when
  available and falls back to the role's home; the Batch 6 admin Back and
  deletion work is unchanged.
- Search opens available simulations within the role's protected viewer.
  The header adapts to narrow windows; its measured height keeps the sticky
  Learn sidebar below it. The welcome illustrations are local, optimized WebP
  artwork, not lesson content. Theme-specific text and action colours use the
  existing design tokens.

## Mandatory account information

| Curriculum | Student class/year |
| --- | --- |
| IB Diploma Programme (DP) | DP1, DP2; also Standard Level (SL) or Higher Level (HL) |
| Cambridge IGCSE | Grade 9, Grade 10 |
| Cambridge International AS & A Level | AS Level, A Level |

The class control is disabled until curriculum is selected, then shows only
the valid choices. Switching curriculum clears incompatible class and level
selections. Full name, school name, email, country, curriculum, student class,
and passwords are required; IB study level is additionally required. Blank,
one-character and common placeholder school names are rejected. School names
are self-reported, not independently verified.

Teacher registration additionally requires professional field, subject
(Chemistry, Physics, Biology), and teaching level (Primary, Middle school,
High school, Higher secondary). Teachers can select multiple supported
curricula via an optional disclosure. No open-ended Other text is requested
on the new registration form. Existing users' profile metadata and older
curriculum choices remain compatible, and teacher subject and teaching level
can be edited in their profile.

No new production database migration is required for this UI update. Existing
profile columns and the existing auth signup metadata mechanism are reused.
The actual class is stored in grade_or_class. Non-IB learners retain the
existing internal SL compatibility flag; that is not displayed as their
course level. Subject/teaching level are informational auth user metadata,
not authorization claims. Existing accounts with missing IB course level still
receive the original course setup. The IGCSE course itself is planned; its
registration must not imply that full IGCSE lessons have already been built.

## Deployment and security

- Continue using the existing production environment variables and hosting
  process. Do not publish the source archive, private keys or environment files.
- Previous Lesson Library database migrations and private media configuration
  requirements remain in effect. No SQL/RLS/Storage policies have been changed
  in Batch 8, and no live database or production hosting changes were made.
- The required registration fields are enforced by the form and its validation.
  The current database trigger was not changed: direct API-level completeness
  enforcement is not included. It is separate from authorization, which still
  depends on protected routes and existing server policies.
- Existing content-access/download controls, including admin-authorized files,
  are retained. The browser must still receive the client code and visible
  content necessary to render interactive experiences; absolute prevention of
  copying or screen capture cannot be guaranteed.

## Verification and repeatable checks

- npm run build: production build succeeds; existing Vite chunk-size and
  mixed static/dynamic import advisories remain.
- npm run test:auth-signup: 50 mock-service DOM and logic tests, covering
  signup/confirmation, both welcome pages, all main tab links, logo/Home,
  actual dependent class options, saved metadata, profile edits and theme toggle.
- npm run test:simulation-library: 30 pass, including role tab order and
  entitlement/login gating.
- npm run test:private-media: both private-media and Edge handler tests pass.
- node scripts/test-portal-contrast.mjs: 20 checks of foreground/background
  token pairs in light/dark; all at least 4.5:1.
- node scripts/check-build-security.mjs: 548 public build files scanned;
  no source maps, Office originals, source ZIPs, SQL, environment files or
  obvious private credentials detected.
- The previous release's browser audit is documented in Batch 7. This batch
  was checked with DOM tests and token contrast calculation; a fresh rendered
  desktop/mobile browser audit could not be completed because the Chromium
  executable was unavailable in the execution environment. Run the updated
  verification scripts on staging or a machine with Chromium and Playwright.
  This does not certify the contrast of every authored lesson, simulation,
  image or uploaded deck. Live email delivery and real Supabase API behavior
  were not tested.

Keep a backup of the deployed source and database, run the earlier deployment
steps where applicable, and verify a real student and teacher login on staging
before publishing.
