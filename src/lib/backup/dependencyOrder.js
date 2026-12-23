// Restore dependency order — derived from the actual foreign-key edges
// audited across supabase/schema.sql and every supabase/*.sql /
// supabase/migrations/*.sql migration (see docs/DISASTER_RECOVERY.md for
// the citation of every edge below). This is a genuine topological sort
// over a declared edge list, not a hand-typed sequence the spec's example
// order was blindly copied into (spec §22: "DO NOT blindly use this
// order — derive the correct dependency graph from the actual schema").
//
// A node here is either a real table name, or one of two non-table
// prerequisites that must conceptually happen first: "schema" (the SQL
// migrations must already be applied to the target database) and
// "storage_buckets" (the buckets themselves — learn-media/resources/
// question-media — must exist before any object can be uploaded into
// them). `auth_users` is a placeholder node representing "the restored
// target already has, or this restore session has just created/relinked,
// the auth.users row each profiles.id will reference" — see
// disasterRestore.js and docs/DISASTER_RECOVERY.md for why this can't be
// automated from the browser.

// [from, to] meaning "from must be restored before to" (to depends on from).
const EDGES = [
  ["schema", "storage_buckets"],
  ["storage_buckets", "media_files"],

  // Educational content (matches the existing restore_elab_content order).
  ["schema", "learn_pages"],
  ["learn_pages", "learn_blocks"],
  ["learn_pages", "learn_check_questions"],
  ["learn_pages", "learn_manual_questions"],
  ["learn_manual_questions", "learn_manual_question_secrets"],
  // Media referenced from block/question JSONB content should exist
  // before the content that points at it is considered fully restored
  // (content rows can be inserted first — Postgres does not enforce
  // this — but verification/link-rewriting depends on media being in place).
  ["media_files", "learn_blocks"],
  ["media_files", "learn_manual_questions"],

  // Identity: a profile requires its auth user to already exist (either
  // preserved, or freshly created/relinked — see docs/DISASTER_RECOVERY.md).
  ["auth_users", "profiles"],

  // Everything else with a user_id FK requires profiles first.
  ["profiles", "user_access"],
  ["profiles", "user_preferences"],
  ["profiles", "learning_progress"],
  ["profiles", "concept_attempts"],
  ["profiles", "prediction_cycles"],
  ["prediction_cycles", "prediction_snapshots"],
  ["profiles", "student_streaks"],
  ["profiles", "student_challenges"],
  ["student_challenges", "challenge_questions"],
  ["profiles", "lesson_folders"],
  ["profiles", "teacher_classes"],
  ["lesson_folders", "class_plans"], // class_plans.folder_id
  ["profiles", "class_plans"],
  ["class_plans", "lesson_blocks"],
  ["teacher_classes", "class_members"],
  ["profiles", "class_members"],
  ["teacher_classes", "class_assignments"],
  ["class_assignments", "assignment_progress"],
  ["profiles", "assignment_progress"],
  ["class_assignments", "classroom_submissions"],
  ["profiles", "classroom_submissions"],

  // Singleton settings has no FK dependency at all but is listed for
  // completeness of the graph.
  ["schema", "platform_settings"],

  // resources.created_by is a NULLABLE FK to auth.users — a resource row
  // restores fine with no mappable creator (attribution is simply null),
  // so it only depends on the schema existing, not on profiles/auth_users.
  ["schema", "resources"],
  // Uploaded resource files must exist before the metadata row that
  // references them is considered fully restored (same non-enforced-by-
  // Postgres-but-verification-matters rationale as media_files -> learn_blocks).
  ["media_files", "resources"],

  // 2026-10 Question Bank / Question Paper gap closure (SCHEMA RECOVERY
  // GAP — see constants.js/docs/DISASTER_RECOVERY.md: these six tables
  // have no migration in this repository, so "schema" here really means
  // "whatever schema reconstruction the admin has performed for these
  // specific tables", not a guarantee this repo's migrations provide it).
  // questions is the root of the whole graph; question_secrets and
  // question_versions both depend only on questions; question_version_secrets
  // depends on question_versions; question_papers is independent of the
  // Question Bank itself (a paper can reference custom/legacy questions
  // only); question_paper_items depends on BOTH its parent paper and
  // (when set) a question_versions row, and ids are preserved exactly, so
  // no remapping step sits between them the way profiles/auth_users does.
  ["schema", "questions"],
  ["questions", "question_secrets"],
  ["questions", "question_versions"],
  ["question_versions", "question_version_secrets"],
  // question-media stimulus images referenced from questions.visual_data/
  // options/parts and question_versions.content_snapshot — same
  // media-before-content-that-points-at-it rationale as learn-media.
  ["media_files", "questions"],
  ["media_files", "question_versions"],
  ["schema", "question_papers"],
  ["question_papers", "question_paper_items"],
  ["question_versions", "question_paper_items"],
];

/** Kahn's algorithm topological sort over the declared EDGES above. */
export function computeRestoreOrder(nodes) {
  const nodeSet = new Set(nodes);
  const inDegree = new Map(nodes.map((n) => [n, 0]));
  const adj = new Map(nodes.map((n) => [n, []]));

  for (const [from, to] of EDGES) {
    if (!nodeSet.has(from) || !nodeSet.has(to)) continue;
    adj.get(from).push(to);
    inDegree.set(to, (inDegree.get(to) || 0) + 1);
  }

  const queue = nodes.filter((n) => (inDegree.get(n) || 0) === 0);
  const order = [];
  while (queue.length) {
    // Stable order: always take the earliest-declared ready node, not an
    // arbitrary one, so results are deterministic across runs.
    queue.sort((a, b) => nodes.indexOf(a) - nodes.indexOf(b));
    const n = queue.shift();
    order.push(n);
    for (const m of adj.get(n) || []) {
      inDegree.set(m, inDegree.get(m) - 1);
      if (inDegree.get(m) === 0) queue.push(m);
    }
  }

  if (order.length !== nodes.length) {
    const remaining = nodes.filter((n) => !order.includes(n));
    throw new Error(`Dependency cycle detected among: ${remaining.join(", ")}`);
  }
  return order;
}

export const DISASTER_RESTORE_NODES = [
  "schema",
  "storage_buckets",
  "auth_users",
  "learn_pages",
  "learn_blocks",
  "learn_check_questions",
  "learn_manual_questions",
  "learn_manual_question_secrets",
  "media_files",
  "profiles",
  "user_access",
  "user_preferences",
  "learning_progress",
  "concept_attempts",
  "prediction_cycles",
  "prediction_snapshots",
  "student_streaks",
  "student_challenges",
  "challenge_questions",
  "lesson_folders",
  "teacher_classes",
  "class_plans",
  "lesson_blocks",
  "class_members",
  "class_assignments",
  "assignment_progress",
  "classroom_submissions",
  "platform_settings",
  "resources",
  "questions",
  "question_secrets",
  "question_versions",
  "question_version_secrets",
  "question_papers",
  "question_paper_items",
];
