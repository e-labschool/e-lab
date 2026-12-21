# e-Lab — final cumulative premium UI release (Batch 7)

This source archive incorporates Batches 1–6, plus the approved premium homepage and light/dark UI improvements. It is a source-code release, not a change to the live website or database.

## Homepage and navigation

- Recreated the approved bright, premium landing-page direction with clear student/teacher entry points in the desktop header and hero, responsive mobile navigation, and a concise product introduction.
- The demonstration uses a real capture of the e-Lab voltaic cell engine (one capture per theme), with a standard-cell voltage of +1.10 V. It is a public static preview; opening the actual simulation still requires authentication. The default featured item is Voltaic Cells; saved administrator featured selections remain authoritative.
- Retains the original e-Lab wordmark (a cropped derivative removes unused transparent margins), existing curricula information and role-specific content. Only currently available curriculum content is advertised as available.
- Teach remains instant access to Lesson Library and existing teaching decks; Class Planner remains date/class-based scheduling.
- Improved auth routing between account types and sign-in tabs, student and teacher top navigation, responsive wrapping/scrolling, search, and shared controls.

## Theme changes

- Separate tokens for accent text, filled action buttons and action foregrounds; brighter/clearer secondary text, borders and focus indicators.
- Reviewed the login, public homepage, student and teacher portals, Learn, Assess/Solve, resources, administration, simulations and native deck editing/presenting.
- Applied targeted fixes for legacy filled buttons, tabs, danger actions, labels, selection states and simulation control styles.
- Native deck editing now follows the site theme; classroom presentation chrome stays dark for projection in both modes, with readable buttons. Original uploaded slide/PDF visuals and scientific colour conventions are not inverted or recoloured.
- No endpoint, entitlement rule, authentication requirement, download authorization, database policy or private bucket requirement was loosened.

## Verification

- Production build completed successfully (existing Vite chunk-size and dynamic-import advisories remain).
- Chromium, using the test-only mock Supabase harness: 148 page/theme combinations (34 public/portal routes and 40 registered simulation defaults, twice) plus 6 native deck editor/presenter theme combinations. Across these 154 checks, 5,422 rendered control text/icon checks produced no automated contrast candidates. The mobile homepage fits its viewport in both themes; role links, sign-in, theme switch and simulation login redirect were tested.
- Protected Lesson Library and Class Planner browser integration passed in both light and dark themes: scheduling, duplicate prevention, selected class/date, slide navigation, annotation, zoom, mobile width, teacher-only answer exclusion and revoked access.
- Admin Learn/navigation regression: 22 checks pass, including previous selection/scroll destination, save/publish, cancellation, deletion, deck save and Back.
- Existing unit and integration checks were exercised across the release. Updated obsolete test fixtures to reflect explicit administrator download approval, existing login gates, the featured simulation default and changed label copy. Replaced a machine-specific external ethanol test fixture with a self-contained equivalent. These are test-only changes.
- Protected delivery and anonymous-route checks passed with mocked services; no live account or real production database was used.

The contrast audit measures visible enabled text and standard icons over resolvable solid backgrounds, at a desktop viewport, and checks the homepage on mobile. It is not a certification of accessibility or of every possible authored lesson, hover state, image, gradient, simulation setting, or uploaded deck. PDF and PowerPoint slide contents can have their own contrast issues. A final live staging check with actual users/content is recommended, including the protected presenter, a student account, a teacher account, and an admin account.

To repeat the audit, start `VITE_SUPABASE_URL=http://127.0.0.1:5301 VITE_SUPABASE_PUBLISHABLE_KEY=test-only npx vite --config scripts/harness/vite.harness.config.js` and run `npm run verify:premium-theme`; provide environment-specific `PLAYWRIGHT_MODULE` and `CHROMIUM` paths if needed. All mock fixtures are restricted to the test harness.

## Deployment

Read the Batch 1–6 notes in docs/ before replacing the deployed source. Apply earlier database migrations and private-storage steps only as necessary, in their documented order, after backup and staging. Batch 7 does not add a database migration. Keep production environment variables outside the archive and deploy the successful production build from this project using the existing hosting process. 
