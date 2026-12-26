// How a question says what kind of answer box it wants (numeric with a unit, or a graph to plot) WITHOUT a database change.
// The settings travel inside the question's existing `visual_data` object, the same way the stem placement already does:
//   - a question that has a visual keeps it and gains `answerSpec` / `answerUnit` keys;
//   - a question with no visual gets a tiny carrier object { type: "answer-only", ... } that is never drawn.
// splitStimulus() separates the two again when the question is loaded, so the student view only ever sees a real visual.
export const ANSWER_ONLY = "answer-only";
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const num = (v) => (v === "" || v == null ? NaN : Number(v));

export function splitStimulus(visualData) {
  if (!isObj(visualData)) return { stimulus: visualData ?? null, answerSpec: null, answerUnit: null };
  const { answerSpec = null, answerUnit = null, ...rest } = visualData;
  const unit = typeof answerUnit === "string" && answerUnit.trim() ? answerUnit.trim() : null;
  return { stimulus: visualData.type === ANSWER_ONLY ? null : rest, answerSpec: isObj(answerSpec) ? answerSpec : null, answerUnit: unit };
}

/** Read the settings back for the editor form. */
export function readAnswerSettings(visualData) {
  const { answerSpec, answerUnit } = splitStimulus(visualData);
  const g = answerSpec?.type === "graph" ? answerSpec.graph ?? {} : {};
  return {
    kind: answerSpec?.type === "graph" ? "graph" : answerSpec?.type === "draw" ? "draw" : (answerSpec?.type === "numeric" || answerUnit) ? "numeric" : "auto",
    drawHint: answerSpec?.type === "draw" ? String(answerSpec.draw?.hint ?? "") : "",
    unit: answerUnit ?? "",
    xLabel: g.xLabel ?? "", yLabel: g.yLabel ?? "",
    xMin: g.xMin ?? 0, xMax: g.xMax ?? 10, yMin: g.yMin ?? 0, yMax: g.yMax ?? 10, xStep: g.xStep ?? 1, yStep: g.yStep ?? 1,
  };
}

/** Problems with the settings, as plain sentences (empty = fine). */
export function answerSettingsProblems(s) {
  if (s.kind !== "graph") return [];
  const p = [];
  if (!String(s.xLabel).trim() || !String(s.yLabel).trim()) p.push("Name both axes (with units), e.g. “Time (s)”.");
  for (const [a, b, n] of [["xMin", "xMax", "x"], ["yMin", "yMax", "y"]]) {
    if (!(num(s[b]) > num(s[a]))) p.push(`The ${n} axis maximum must be larger than its minimum.`);
  }
  for (const k of ["xStep", "yStep"]) if (!(num(s[k]) > 0)) p.push(`${k[0]} axis step must be more than 0.`);
  return p;
}

/** New visual_data carrying the settings. Keeps any real visual (and its placement) untouched. */
export function withAnswerSettings(visualData, s) {
  const base = isObj(visualData) && visualData.type !== ANSWER_ONLY ? { ...visualData } : null;
  const clean = base ? (({ answerSpec, answerUnit, ...r }) => r)(base) : null;
  let spec = null, unit = null;
  if (s.kind === "graph") {
    spec = { type: "graph", graph: { xLabel: String(s.xLabel).trim(), yLabel: String(s.yLabel).trim(), xMin: num(s.xMin), xMax: num(s.xMax), yMin: num(s.yMin), yMax: num(s.yMax), xStep: num(s.xStep), yStep: num(s.yStep) } };
  } else if (s.kind === "draw") {
    const hint = String(s.drawHint ?? "").trim().slice(0, 200);
    spec = { type: "draw", draw: hint ? { hint } : {} }; // a drawing box; the model structure (if any) lives in correctAnswerData so students never receive it
  } else if (s.kind === "numeric") { spec = { type: "numeric" }; if (String(s.unit).trim()) unit = String(s.unit).trim(); }
  if (!spec && !unit) return clean;
  const carrier = clean ?? { type: ANSWER_ONLY };
  if (spec) carrier.answerSpec = spec;
  if (unit) carrier.answerUnit = unit;
  return carrier;
}
