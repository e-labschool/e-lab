import StimulusRenderer from "../../teacher/qbuilder/components/visuals/StimulusRenderer.jsx";
import StimulusErrorBoundary from "../../../components/ui/StimulusErrorBoundary.jsx";
import ZoomableImage from "../../../components/image-viewer/ZoomableImage.jsx";
import { ScientificText } from "../../../lib/scientificContent.jsx";
import QuestionStemLayout from "../../../components/questions/QuestionStemLayout.jsx";
import { getStimulusPlacement } from "../../../lib/questionLayout.js";
import { requiredSigFigs } from "../../../lib/answerParse.js";
import NumericAnswer from "../../../components/answer/NumericAnswer.jsx";
import ChemTextarea from "../../../components/answer/ChemTextarea.jsx";
import GraphAnswer from "../../../components/answer/GraphAnswer.jsx";
import MoleculeDrawer from "../../../components/answer/MoleculeDrawer.jsx";

// Renders a question during an active challenge — no correctness
// feedback, no explanations, no hints, ever (enforced by simply never
// receiving/passing that data down; see ChallengeSession.jsx, which only
// fetches question content, not markschemes, into this component).
// Supports the answer types the current Question Bank actually has data
// for (MCQ, Calculation/numeric, Short/Extended text) — Multi-part
// questions render each part as its own short-response field, keyed by
// part id, which is the honest way to support them without inventing
// per-part answer-type metadata the bank doesn't have yet.
//
// `questionNumber` is the challenge's own 1-based position — the ONLY
// number ever shown to the student. The underlying Question Bank id
// (question.id) is never rendered here.
export default function QuestionRenderer({ question, questionNumber, answer, onAnswer, onFocusInput }) {
  return (
    <div className="elab-content">
      <div className="mb-3 flex items-baseline justify-between">
        <p className="font-content text-xl font-bold text-[var(--color-ink)]">Question {questionNumber}</p>
        {question.marks != null && <span className="text-xs text-[var(--color-ink-faint)]">[{question.marks} mark{question.marks === 1 ? "" : "s"}]</span>}
      </div>

      {(() => {
        const media = question.stimulus && (
          <StimulusErrorBoundary questionId={question.id}>
            <StimulusRenderer stimulus={question.stimulus} questionId={question.id} />
          </StimulusErrorBoundary>
        );
        const stem = <p className="text-[var(--color-ink)]"><ScientificText text={question.questionText} /></p>;
        const placement = question.stimulus ? getStimulusPlacement(question.stimulus) : null;
        // No placement saved (every existing question): exactly the original markup.
        if (!placement) return (<>{question.stimulus && <div className="mb-5">{media}</div>}{stem}</>);
        return <QuestionStemLayout placement={placement} media={media} stem={stem} />;
      })()}

      <div className="mt-5">
        {question.parts?.length > 0 ? (
          <div className="flex flex-col gap-4">
            {question.parts.map((part) => (
              <div key={part.id}>
                <p className="flex items-baseline justify-between text-sm text-[var(--color-ink-soft)]">
                  <span><span className="font-medium text-[var(--color-ink)]">({part.id})</span> <ScientificText text={part.questionText} /></span>
                  {part.marks != null && <span className="ml-1.5 shrink-0 text-xs text-[var(--color-ink-faint)]">[{part.marks} mark{part.marks === 1 ? "" : "s"}]</span>}
                </p>
                <div className="mt-1.5">
                  <PartInput key={`${question.id}-${part.id}`} part={part} value={answer?.[part.id]} onFocusInput={onFocusInput}
                    onChange={(v) => onAnswer({ ...(answer ?? {}), [part.id]: v })} />
                </div>
              </div>
            ))}
          </div>
        ) : question.questionType === "MCQ" ? (
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Answer options">
            {question.options?.map((opt, index) => {
              // Canonical imports exist in two historical option shapes:
              // { id: "A", text: "..." } and "A. ...". Render both
              // consistently so older imported batches do not appear blank.
              const fallbackId = String.fromCharCode(65 + index);
              const rawText = typeof opt === "string" ? opt : opt?.text ?? "";
              const parsed = typeof opt === "string" ? rawText.match(/^\s*([A-Z])(?:[.)]|\s*-)?\s*(.*)$/s) : null;
              const optionId = typeof opt === "string" ? (parsed?.[1] ?? fallbackId) : (opt?.id ?? fallbackId);
              const optionText = typeof opt === "string" ? (parsed?.[2] || rawText) : rawText;
              // Optional per-option image (object options only). Clicking the
              // image enlarges it; ZoomableImage stops the click so the
              // surrounding <label> never selects/answers the option.
              const optionImage = typeof opt === "object" && opt ? (opt.imageUrl || opt.image?.src || (typeof opt.image === "string" ? opt.image : "")) : "";
              const optionImageAlt = typeof opt === "object" && opt ? (opt.imageAlt || opt.image?.alt || `Option ${optionId}`) : "";
              return (
                <label
                  key={optionId}
                  className={`flex cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2.5 text-sm transition-colors ${
                    answer === optionId ? "border-[var(--color-indigo)] bg-[var(--color-indigo-soft)]" : "border-[var(--color-line)] hover:border-[var(--color-ink)]"
                  }`}
                >
                  <input type="radio" name={`q-${question.id}`} checked={answer === optionId} onChange={() => onAnswer(optionId)} className="accent-[var(--color-indigo)]" />
                  <span className="font-medium text-[var(--color-ink-faint)]">{optionId}</span>
                  {optionText && <ScientificText text={optionText} className="text-[var(--color-ink)]" />}
                  {optionImage && <ZoomableImage src={optionImage} alt={optionImageAlt} title="Click to enlarge" className="max-h-40 w-auto max-w-full rounded-md border border-[var(--color-line)] bg-white object-contain" />}
                </label>
              );
            })}
          </div>
        ) : question.answerSpec?.type === "graph" && question.answerSpec.graph ? (
          <GraphAnswer key={question.id} spec={question.answerSpec.graph} value={answer} onChange={onAnswer} />
        ) : question.answerSpec?.type === "draw" ? (
          <MoleculeDrawer key={question.id} value={answer} onChange={onAnswer} hint={question.answerSpec.draw?.hint ?? ""} />
        ) : (question.answerSpec?.type === "numeric" || question.questionType === "Calculation") ? (
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-ink-soft)]" htmlFor={`ans-${question.id}`}>Your answer</label>
            <NumericAnswer key={question.id} id={`ans-${question.id}`} value={answer} onChange={onAnswer} onFocusInput={onFocusInput}
              sigFigs={requiredSigFigs(question.questionText)} unit={question.answerUnit ?? null} />
          </div>
        ) : (
          <ChemTextarea key={question.id} rows={question.questionType === "Extended Response" ? 8 : 4} value={answer} onChange={onAnswer}
            onFocusInput={onFocusInput} placeholder="Write your response" ariaLabel="Your response" />
        )}
      </div>
    </div>
  );
}

// One part of a multi-part question.  The answer box follows the part's declared `answerType` ("numeric", "graph",
// "text"); when none is declared, a part that asks for significant figures gets the number box, everything else the
// chemistry text box.  Existing questions therefore keep working unchanged.
function PartInput({ part, value, onChange, onFocusInput }) {
  const type = part.answerType ?? (requiredSigFigs(part.questionText) ? "numeric" : "text");
  if (type === "numeric") return <NumericAnswer value={value} onChange={onChange} onFocusInput={onFocusInput} sigFigs={requiredSigFigs(part.questionText)} unit={part.answerUnit ?? null} ariaLabel={`Answer for part ${part.id}`} />;
  if (type === "graph" && part.graph) return <GraphAnswer spec={part.graph} value={value} onChange={onChange} ariaLabel={`Graph answer for part ${part.id}`} />;
  if (type === "draw") return <MoleculeDrawer value={value} onChange={onChange} hint={part.drawHint ?? ""} ariaLabel={`Drawing answer for part ${part.id}`} />;
  return <ChemTextarea rows={2} value={value} onChange={onChange} onFocusInput={onFocusInput} ariaLabel={`Answer for part ${part.id}`} />;
}
