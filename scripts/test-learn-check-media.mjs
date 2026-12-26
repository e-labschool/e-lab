// Dependency-free regression of the real Learn service and shared question mapper.
// Supabase itself is mocked; these tests do not claim to verify live RLS or CORS.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { questionForLearnCheck, learnCheckStimulus } from "../src/lib/learnCheckQuestion.js";
import { validateStimulus } from "../src/lib/stimulusSchema.js";
import { managedMediaRef } from "../src/lib/protectedMediaRefs.js";

const pageId = "lesson-1";
const link = { type: "image", src: "https://images.example.test/diagram.png", alt: "Linked diagram", caption: "Figure 1" };
const upload = { type: "image", src: "https://project.supabase.co/storage/v1/object/public/learn-media/lessons/l/check-a/diagram.png", alt: "Uploaded diagram", caption: "Figure 2" };
const options = [{ id: "A", text: "one" }, { id: "B", text: "two" }];
const rawManual = (id, stimulus, type = "mcq") => ({ id, page_id: pageId, source_type: "manual", question_text: "Interpret the image.", question_type: type, options, stimulus });
const row = (id, stimulus, source = "manual") => ({
  item_id: id, question_id: source === "manual" ? null : "bank-id", position: 0, source_type: source,
  question_content: { id: "q-" + id, questionText: "Interpret the image.", questionType: "mcq", options, parts: [], ...(stimulus === undefined ? {} : { stimulus }) },
});
let rpcRows = [], rpcError = null, mediaError = null, mediaRows = [], calls = [];
globalThis.__elabLearnCheckMock = {
  rpc: async (name, args) => {
    calls.push({ name, args });
    if (name === "get_learn_check_items") return { data: rpcRows, error: rpcError };
    if (name === "admin_save_learn_manual_question") return { data: { id: args.p_question_id || "new", ...args.p_question }, error: null };
    if (name === "elab_mark_learn_check_v2") return { data: [{ item_id: "id", is_correct: true }], error: null };
    assert.fail("Unexpected RPC " + name);
  },
  from(table) {
    assert.equal(table, "learn_manual_questions", "never request secrets or unrelated tables");
    return { select(columns) {
      assert.equal(columns, "id,stimulus");
      return { eq(key, value) {
        assert.equal(key, "page_id"); assert.equal(value, pageId);
        return { async in(key2, ids) {
          assert.equal(key2, "id");
          calls.push({ table, columns, pageId: value, ids });
          return { data: mediaRows, error: mediaError };
        } };
      } };
    } };
  },
};
registerHooks({ resolve(spec, ctx, next) {
  if (spec.endsWith("supabaseClient.js") && ctx.parentURL?.endsWith("/learnContentService.js")) {
    return { url: "data:text/javascript,export const supabase=globalThis.__elabLearnCheckMock;", shortCircuit: true };
  }
  return next(spec, ctx);
} });
const { addManualCheckQuestion, updateManualCheckQuestion, getPublishedLearnCheckItems, submitLearnCheckAnswers } = await import("../src/lib/learnContentService.js");

// Admin create/edit uses the exact persisted shape; no URL rewriting or secret leakage.
for (const [i, image] of [link, upload].entries()) {
  const form = { questionType: i ? "short_answer" : "mcq", questionText: "Interpret the image.", options, stimulus: image,
    correctAnswerData: i ? { type: "text", value: "one" } : { type: "mcq", value: "A" }, explanation: "Private explanation" };
  const created = await addManualCheckQuestion(pageId, form, i);
  assert.deepEqual(calls.at(-1).args.p_question.stimulus, image);
  assert.deepEqual(questionForLearnCheck(created).stimulus, image);
  const edited = await updateManualCheckQuestion(created.id, pageId, form);
  assert.deepEqual(questionForLearnCheck(edited).stimulus, image);
  assert.equal(validateStimulus(questionForLearnCheck(edited).stimulus).valid, true);
}
assert.deepEqual(questionForLearnCheck(rawManual("preview", JSON.stringify(upload))).stimulus, upload);
const partItems=[{id:"a",questionText:"First",marks:1},{id:"b",questionText:"Second",marks:1}];
assert.deepEqual(questionForLearnCheck({...rawManual("multipart",upload,"short_answer"),parts:partItems,marks:2}).parts,partItems);
assert.equal(questionForLearnCheck(rawManual("no-image", {})).stimulus, null);
assert.equal(learnCheckStimulus("{}"), null);
assert.equal(learnCheckStimulus("null"), null);
assert.equal(learnCheckStimulus("not-json"), "not-json"); // renderer reports invalid data
assert.equal(managedMediaRef(upload.src).bucket, "learn-media");

// Modern RPC passes native JSON or JSON strings without extra metadata reads.
calls = [];
rpcRows = [row("link", link), row("upload", JSON.stringify(upload)), row("bank", { type: "image", ...link }, "canonical")];
let loaded = await getPublishedLearnCheckItems(pageId);
assert.equal(calls.length, 1);
assert.deepEqual(loaded[0].question.stimulus, link);
assert.deepEqual(loaded[1].question.stimulus, upload);
assert.equal(loaded[1].question.questionType, "MCQ");
assert.deepEqual(loaded[1].question.options, options);
assert.deepEqual(loaded[2].question.stimulus, link);

// Old RPC omits stimulus or returns null; scope fallback to the page and its
// authorized manual IDs. Even an unexpected extra response cannot attach an image.
calls = [];
rpcRows = [row("old-link", undefined), row("old-upload", null), row("text-only", null), row("canonical-no-image", undefined, "canonical"),
  { ...row("flat", undefined), question_content: null, question_text: "Short answer", question_type: "short_answer", stimulus: JSON.stringify(link) }];
mediaRows = [{ id: "old-link", stimulus: link }, { id: "old-upload", stimulus: JSON.stringify(upload) }, { id: "text-only", stimulus: {} }, { id: "canonical-no-image", stimulus: upload }];
loaded = await getPublishedLearnCheckItems(pageId);
assert.deepEqual(calls[1].ids, ["old-link", "old-upload", "text-only"]);
assert.deepEqual(loaded.map(item => item.question.stimulus), [link, upload, null, null, link]);
assert.equal(loaded[4].question.questionType, "Short Response");
assert.ok(loaded.every(item => !("correctAnswerData" in item.question) && !("explanation" in item.question)));

// Denied RPC must not fall back to a table query.
calls = []; rpcError = { code: "42501", message: "Not authorized" };
await assert.rejects(getPublishedLearnCheckItems(pageId), error => error.code === "42501" && error.message === "Not authorized");
assert.equal(calls.length, 1);
rpcError = null;

// If legacy lockdown denies the metadata read, keep text questions usable.
calls = []; rpcRows = [row("denied", null)]; mediaError = { code: "42501", message: "permission denied" };
loaded = await getPublishedLearnCheckItems(pageId);
assert.equal(loaded[0].question.stimulus, null);
assert.equal(loaded[0].question.questionText, "Interpret the image.");
mediaError = null;
assert.deepEqual(await submitLearnCheckAnswers(pageId, [{ itemId: "id", sourceType: "manual", studentAnswer: "A" }]), [{ item_id: "id", is_correct: true }]);

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
assert.match(read("src/components/learn/CheckYourUnderstanding.jsx"), /const question = questionForLearnCheck\(item\)/);
assert.match(read("src/pages/teacher/qbuilder/components/visuals/ImageDiagram.jsx"), /<ZoomableImage\s+showMediaStatus/);
assert.match(read("supabase/migrations/learn_sl_hl_access_and_flow_incremental.sql"), /'stimulus', case when coalesce\(m\.stimulus->>'src',''\) <> '' then m\.stimulus else null end/);
assert.match(read("supabase/migrations/learn_sl_hl_access_and_flow_incremental.sql"), /can_access_learn_check_for_current_user\(p_page_id\)/);
console.log("PASS: manual image create/edit, raw preview, student RPC JSON and legacy metadata, access scope, no-image and canonical behavior, marking, renderer wiring");
