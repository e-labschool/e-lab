# Welcome page update

- New welcome page: `src/components/welcome/` (WelcomeHero, WelcomeStats, WelcomeTabs); `src/pages/Home.jsx` now uses them.
- Stats strip is read from the data (`src/lib/welcomeStats.js`). Simulations are held at "20+" via `SIMS_LABEL_OVERRIDE`; set it to `null` for the automatic count (rounded down to steps of 5).
- NOTES files are now recognised as "revision" in `src/lib/resources/teacherLibrary.js`.
- Not done yet: new top navigation (Curricula menu, remove Pricing), curriculum chooser after login, "Start learning / Start teaching" homes, mobile check, remaining student/teacher rows.

## Navigation, curricula, signed-in home, SEO (batch 1 and 2)
- `PublicNav`: Curricula menu (IB live; IGCSE and AS & A Level "Coming soon"), For teachers, For students, Log in, Sign up. Pricing removed. Signed-in students/teachers get their own area links.
- `data/curricula.js`: `comingSoon` flag; Cambridge AS & A Level and IGCSE show as "Coming soon" in the student curriculum chooser (IB stays first and unchanged).
- `components/welcome/SignedInHome.jsx`: "/" shows "Start learning" (students) or "Start teaching" (teachers) with a card linking to each part of their area.
- `public/robots.txt`, `public/sitemap.xml`, `public/manifest.webmanifest`, icons 192/512; `index.html` metadata updated. Confirm the domain (e-lab.school) in robots/sitemap.

---

## Later batches (answer inputs, classes, speed, monitoring)

**Answer inputs** (`src/components/answer/`, `src/lib/answerParse.js`, `chemFormat.js`, `graphModel.js`, `markPoints.js`)
- Calculation answers accept `0.0013`, `1.3e-3`, `1.3 x 10^-3`, `1.3×10⁻³`; a ×10ⁿ button, a read-back line, and a significant-figure warning when the question asks for a number of s.f. The value is stored as normalised e-notation (e.g. `1.3e-3`).
  **Check:** the server-side marking function `submit_and_mark_challenge` is not in this repo. Confirm it accepts e-notation before relying on it.
- Written answers get chemistry keys (⇌, state symbols, ⁺ ⁻, Δ) and a formatted preview (CH₃COOH, SO₄²⁻).
- Graph answers (plot points, draw a line, gradient triangle) when a question has `answerSpec = {type:"graph", graph:{xLabel,yLabel,xMin,xMax,yMin,yMax,xStep,yStep}}`. Parts may set `part.answerType` ("numeric" | "graph" | text).
- Paper 2 answers can be self-marked against the mark scheme, point by point. Self-marks are saved only on the student's device (localStorage).
- Not built: structure drawing and curly-arrow mechanisms (need a third-party editor, e.g. JSME).

**Classes and assignments**
- Run once in Supabase: `supabase/migrations/classroom_join_assignments_incremental.sql` (after `classes_and_removals_incremental.sql`). Not yet run against a live database.
- Teachers: `/teacher/classes` (join code, roster, set assignments, completion counts). Students: `/student/classes` (join with code, see and tick off assignments).
- The three new tables are listed in `EXCLUDED_TABLES` in `src/lib/backup/constants.js`, so they are **not yet in the disaster backup**.

**Speed:** 26 admin/teacher pages are lazy-loaded. Main entry JS 1,919 kB → 967 kB (546 → 285 kB gzip).

**Monitoring and analytics** (both off until configured, see `.env.example`)
- `VITE_ERROR_ENDPOINT`: URL that receives a JSON POST per error (message, short stack, path, version only; max 10 per session; no personal data).
- `VITE_PLAUSIBLE_DOMAIN` (and optional `VITE_PLAUSIBLE_HOST`): cookie-free page-view counts; skipped when the visitor has Do Not Track on.

**SEO:** `public/robots.txt` and `sitemap.xml` assume the domain `https://e-lab.school`. Change them if the real domain differs.

**Not done by decision:** payments.

---

## Question Editor: answer box settings; teacher class overview

- **Question Editor → "Student answer box"**: Automatic / Number with a unit / Plot a graph (axis names, min, max, grid step). Saved inside the question's existing `visual_data` (no database change), see `src/lib/answerSpec.js`. A question with no visual gets a small hidden `answer-only` carrier that is never drawn and is not counted as a visual. The student view, Student Preview, Question Builder papers and the importer all read it. Imported JSON may include `answerSpec` / `answerUnit` in `visualData`; bad graph settings are reported as errors.
- For multi-part questions set `answerType` ("numeric" | "graph" | text) and optional `answerUnit` per part in the Parts JSON.
- **Teacher → Classes → "Who needs a nudge"**: a student × assignment grid (✓ done, ! overdue, · open), students most behind first.
- **Still not in the disaster backup:** `class_members`, `class_assignments`, `assignment_progress`. The restore is a hand-written server function (`disaster_recovery_rpc_incremental.sql`) with per-table ID remapping, so adding tables means editing and testing that SQL against a real database. I did not change it blind.
