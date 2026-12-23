# Premium experience — Batch 1: shared design system

Base: Classroom Workspace Batch 2. This is a cumulative release, not a partial patch.

## Design changes

- Shared semantic UI tokens: 4px-based spacing, control/card/menu/dialog radii, readable UI type hierarchy, light/dark elevation, focus, action and danger colours.
- Shared Button, Card, Badge, EmptyStatePanel and new LoadingState use the same visual vocabulary; the original animated e-Lab icon is reused.
- Opt-in existing-workspace adapters for common headings, fields, panels, controls and segmented tabs. The question builder, Teacher Deck, Class Planner, resources, student practice/progress, profile, library and classroom have been brought onto those styles without changing navigation, lesson content, or task workflows.
- Stronger light-mode control borders. Dark mode uses a readable solid indigo action fill, explicit white button text, outlines and theme-aware elevation. Locally light document surfaces keep light tokens, including green badges.
- Retained labelled actions and the existing colour-coded top navigation, with keyboard focus, touch-friendly shared buttons, compact controls, reduced-motion handling and printing without elevation.

## Integration

No new database migration, credentials, libraries, or hosted assets. Existing login/access controls, original classroom SQL files, resource permissions, PPT presenter, question/markscheme printing, and scientific simulation engines are retained. This update does not introduce student or teacher file uploads. Do not re-run existing SQL simply because this visual update is installed. If Classroom Batch 2 has not yet been installed, follow that release's separate database instructions.

## Verification

- 61 new Node design-system checks (palette and scoped integration).
- 20 existing portal palette checks.
- 6 existing typography checks.
- 6 existing classroom-rules checks.
- 5 existing native-assignment checks (pure/static and mocked service, not a production database test).
- Changed JavaScript/JSX parsed successfully using a local Babel parser.
- Full production build and rendered-page checks remain pending: npm dependencies are unavailable in the offline environment, and the installed Chromium launcher has no executable. Run npm ci, npm run build, and smoke-test desktop/mobile in both themes before deploying to production. The above checks are not a complete accessibility or security audit.

Next batch: detailed Question Builder workspace refinement. Later batches: Teacher Deck and Class Planner/presenter, student learning and practice, classroom/progress, simulation presentation, and comprehensive QA.
