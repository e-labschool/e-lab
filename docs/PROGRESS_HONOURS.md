# Progress page rework and Honours

## What changed
- **Progress page** (`src/pages/student/StudentProgressPage.jsx`): colour tiles for the four headline numbers, a purple Estimated IB Grade card with a coloured confidence pill (orange = Low, amber = Medium, green = High), four coloured Current Performance tiles, solid S1–R3 tiles, tinted rows.
- **By syllabus | By topic switch.** The topic view groups the syllabus subtopics into the topics students revise (`src/lib/progressThemes.js`): Atomic structure & periodicity, Particles/moles/gases, Bonding & structure, Organic chemistry, Energetics, Kinetics, Equilibrium, Acids & bases, Redox & electrochemistry. A test checks that every syllabus subtopic belongs to exactly one topic. The choice is remembered for the visit (sessionStorage).
- **Honours** (`src/lib/badges.js`, `src/components/badges/`): 30 badges in six groups. Nothing is stored; every badge is computed from the data the page already loads, so no SQL and no new table.
  - The profile and the Progress page show only the **ribbon colours**, joined into one continuous strip (no gaps, no medals). Clicking it opens every medal.
  - Each ribbon is 2–3 thick colours; no two badges share a ribbon (checked by `npm run test:badges`).

## Rules
| Group | Badges |
|---|---|
| Syllabus journey | 20 / 40 / 60 / 80 / 100 % of the syllabus learned |
| Topic complete | one per topic, every concept learned |
| Assessment | Debut, Sharp Shooter (80%+), Perfect Round (100%), Challenge Veteran (10), Century (100 questions) |
| Consistency | Steady 5 / 6 / 7: that grade or better on 3 / 5 / 3 Challenges in a row (same boundaries as the Estimated IB Grade) |
| Progress | Comeback Kid, Rising Trend, Grade Up, Well Rounded |
| Weekly habits | Weekly Regular (4 weeks), Steady Learner (8), Triple Play (3+ activities a week for 4 weeks), Perfect Term (12 weeks) |

A week counts when the student completed a Learn concept or a Challenge in it. Study *time* is not measured anywhere in e-Lab yet, so the habit badges count activity, not hours.
Weeks start on Monday (UTC); the current, unfinished week never breaks a run.

## Checks
`npm run test:badges` (rules) and `node scripts/verify-progress.mjs` (browser: seeded student on the mock server; screenshots in /tmp/progress-verify).
