# e-Lab unified release — 26 December 2026

## Installation (existing deployed assessment repair)
1. Keep a copy of the current website release and the private verified numeric backup. Make a fresh Supabase database backup if content has since changed.
2. Run the entire file `supabase/migrations/20261226_05_numeric_answer_engine.sql` in Supabase SQL Editor. It changes functions/views, not question records.
3. Review the previous 32-item numeric approval CSV. Only when approved, run the entire `supabase/migrations/20261226_06_numeric_approved_ranges.sql`. It updates 21 private key records (32 reviewed part/question proposals); it refuses any outdated snapshot and rolls back atomically. Existing custom tolerances, EL-S1-2-040, question text, marks, markschemes and past challenge versions are preserved.
4. Run `supabase/tests/20261226_07_numeric_verify.sql`. Expect PASS.
5. Deploy this complete source ZIP using your existing build environment and Supabase credentials. Do not deploy the ZIP, SQL, backups or source repository as public static files; deploy the Vite build output only.
6. Sign in as a student and check Home, Learn, Solve, Progress, keyboard/mobile star toggle and light/dark modes. Test EL-S1-2-034 part (b): 55.9 accepted, 56.4 rejected; test 308 K and 308 for a key of 308.15 K; test multipart and lesson numeric checks. No migration is necessary for the badge icon.

Prior assessment migrations 20261224_01–04 are already installed per owner. They are preserved in the source ZIP; do not rerun them as part of this upgrade.

## Changes
- Shared numeric input for bank and lesson questions, including units and scientific notation. Units are projected to browser metadata from validated unit labels only; answer values, private ranges and markschemes stay server-side until submission.
- Explicit absolute or percentage ranges in both editors, including per-part units. New numeric keys default to 1%; old relative fractions and explicit absolute floors retain their meaning. Zero absolute tolerance means exact. Range review shows the server's exact numeric bounds.
- 24 proposed range additions, 7 legacy text-to-numeric conversions and 1 unit-only addition from verified snapshot. No existing custom range is overwritten; 249 preconfigured numeric settings retained. Uncertain key/markscheme discrepancies are not corrected. Published bank changes generate new versions rather than modifying old versions.
- Student star beside profile, compact horizontal attached gold pole, all earned medals from the same Progress data, adaptive size, subtle dropdown/glitter, keyboard/touch and reduced-motion support. Detailed badges remain in Progress. No fabricated awards.
- Full-background laboratory photo in sign-in for both roles, with theme-specific wash; existing sign-up layout preserved.
- All existing assessment, progress, simulation, admin, classroom, protected-media, lesson library and presentation sources retained.

## Validation
- Vite production build successful (existing bundle-size warnings).
- Node numeric parser/range, answer spec, badges, assessment repair, manual question image, signup and student/teacher header tests passed.
- PostgreSQL-compatible PGlite isolated test, using schema fixtures and exact backed-up target records: engine install, snapshot-guarded range migration, rerun, and requested numeric regression SQL passed. This is not a live Supabase installation nor a complete live RLS/network audit.
- Existing full npm suite stops at a backup-manifest inventory test: assessment-repair already introduced elab_learn_check_attempts and four derived assessment views that the manifest does not track. The actual attempt table warrants a separate backup/restore upgrade (including privacy and admin access review); views are derived. Existing backup behavior is unchanged in this release. Do not rely on the in-app export alone as a comprehensive database backup.
- Live student accounts, actual RLS/network responses and device-specific fullscreen layouts require existing site staging smoke test after deployment. No changes were made to the production database.
