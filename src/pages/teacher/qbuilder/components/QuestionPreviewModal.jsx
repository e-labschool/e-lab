import { useState } from "react";
import { Check, Plus } from "lucide-react";
import Badge from "../../../../components/ui/Badge.jsx";
import Button from "../../../../components/ui/Button.jsx";
import { getQuestionMarks } from "../../../../data/questions/schema.js";
import StimulusRenderer from "./visuals/StimulusRenderer.jsx";
import { ScientificText } from "../../../../lib/scientificContent.jsx";
import QuestionStemLayout from "../../../../components/questions/QuestionStemLayout.jsx";
import { getStimulusPlacement } from "../../../../lib/questionLayout.js";
import { getCurriculumCode } from "../lib/paperUtils.js";
import WorkspaceDialog from "./WorkspaceDialog.jsx";

function Preview({ question, onClose, onAddToPaper, inDraft, addDisabled }) {
  const [addError, setAddError] = useState("");
  const marks = getQuestionMarks(question);
  const hasParts = Array.isArray(question.parts) && question.parts.length > 0;
  const stem = <p className="elab-content text-[var(--color-ink)]"><ScientificText text={question.questionText ?? ""}/></p>;
  const placement = question.stimulus ? getStimulusPlacement(question.stimulus) : null;
  const answer = question.correctAnswer ?? question.answer;
  async function add() {
    setAddError("");
    if (!(await onAddToPaper())) setAddError("Unable to add this question. Please try again.");
  }
  return (
    <WorkspaceDialog title="Question preview" onClose={onClose}
      footer={<><Button variant="secondary" size="sm" onClick={onClose}>Close</Button>{onAddToPaper && (inDraft ? <Badge tone="teal"><Check size={15}/> Added to paper</Badge> : <Button disabled={addDisabled} onClick={add}><Plus size={16}/> Add to paper</Button>)}</>}>
      <div className="flex flex-wrap gap-1.5 mb-5">
        <Badge tone="indigo">{getCurriculumCode(question)}</Badge><Badge>{question.level}</Badge><Badge>{question.paper}</Badge>
        <Badge tone="teal">{marks} {marks===1 ? "mark" : "marks"}</Badge><Badge>{question.difficulty}</Badge><Badge>{question.questionType}</Badge>
      </div>
      {placement ? <QuestionStemLayout placement={placement} media={<StimulusRenderer stimulus={question.stimulus}/>} stem={stem}/> :
        <>{stem}{question.stimulus && <div className="mt-3"><StimulusRenderer stimulus={question.stimulus}/></div>}</>}
      {question.questionType==="MCQ" && Array.isArray(question.options) && <ul className="elab-content elab-content-sm mt-4 flex flex-col gap-2 text-[var(--color-ink)]">
        {question.options.map((opt)=><li key={opt.id}>{opt.id}. <ScientificText text={opt.text}/></li>)}
      </ul>}
      {hasParts && <div className="mt-5 grid gap-3">{question.parts.map((part,i)=><p key={part.id??i} className="elab-content text-[var(--color-ink)]">({part.id??String.fromCharCode(97+i)}) <ScientificText text={part.questionText ?? ""}/> <span className="text-sm text-[var(--color-ink-soft)]">[{part.marks}]</span></p>)}</div>}
      <div className="mt-6 rounded-[12px] border border-[var(--color-line)] bg-[var(--color-paper)] p-4">
        <h3 className="mb-3 text-base font-semibold text-[var(--color-ink)]">Answer &amp; markscheme</h3>
        {hasParts ? <div className="grid gap-3">{question.parts.map((part,i)=><div key={part.id??i}>
          <p className="text-sm font-semibold text-[var(--color-ink)]">({part.id??String.fromCharCode(97+i)}) · {part.marks} marks</p>
          <p className="whitespace-pre-line text-sm text-[var(--color-ink-soft)]"><ScientificText text={part.markscheme || "Not available in this view."}/></p>
        </div>)}</div> : <div className="grid gap-3">
          {answer != null && answer !== "" && <p className="whitespace-pre-line text-sm text-[var(--color-ink-soft)]"><strong>Answer: </strong><ScientificText text={String(answer)}/></p>}
          <p className="whitespace-pre-line text-sm text-[var(--color-ink-soft)]"><ScientificText text={question.markscheme || "Markscheme is not available in this view."}/></p>
        </div>}
      </div>
      {addError && <p className="qb-alert" role="alert">{addError}</p>}
    </WorkspaceDialog>
  );
}
export default function QuestionPreviewModal(props) {
  return props.question ? <Preview key={props.question.id} {...props}/> : null;
}
