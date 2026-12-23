import { useState } from "react";
import { Eye, Copy, Check, Plus, Pencil, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import Card from "../../../../components/ui/Card.jsx";
import Badge from "../../../../components/ui/Badge.jsx";
import Button from "../../../../components/ui/Button.jsx";
import { getQuestionMarks } from "../../../../data/questions/schema.js";
import { getCurriculumCode } from "../lib/paperUtils.js";
import { ScientificText } from "../../../../lib/scientificContent.jsx";

export default function QuestionCard({question, inDraft, addDisabled = false, onPreview, onAddToPaper, onEditCopy, onEdit, onDelete}) {
  const [markschemeOpen, setMarkschemeOpen] = useState(false);
  const [addError, setAddError] = useState(false);
  async function add() {
    setAddError(false);
    try { if (!(await onAddToPaper())) setAddError(true); }
    catch { setAddError(true); }
  }
  const marks = getQuestionMarks(question);
  const hasParts = Array.isArray(question.parts) && question.parts.length > 0;
  const hasVisual = question.stimulus && question.stimulus.type !== "text";
  const stem = question.questionText ?? "";
  const difficultyTone = { Easy:"green", Medium:"amber", Hard:"coral", Challenge:"violet" }[question.difficulty] ?? "neutral";
  const markschemeAvailable = hasParts ? question.parts.some((p) => p.markscheme) : !!question.markscheme;
  return (
    <Card as="article" className="qb-question-card" data-added={inDraft}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="indigo">{getCurriculumCode(question)}</Badge>
          {question.level && <Badge>{question.level}</Badge>}
          {hasVisual && <Badge tone="teal">Visual</Badge>}
          {question.status && question.status !== "published" && <Badge tone="amber">{question.status}</Badge>}
          {question.isCustom && <Badge tone="violet">Custom</Badge>}
        </div>
        <Badge tone="teal">{marks} {marks === 1 ? "mark" : "marks"}</Badge>
      </div>
      <div className="qb-meta"><span>{question.paper}</span><span aria-hidden="true">·</span><span>{question.questionType}</span>{question.difficulty && <Badge tone={difficultyTone}>{question.difficulty}</Badge>}</div>
      <p className="qb-question-stem"><ScientificText text={stem.length > 260 ? `${stem.slice(0,260)}…` : stem} />{hasParts && <span className="ml-1 text-xs text-[var(--color-ink-soft)]">({question.parts.length} parts)</span>}</p>
      {question.questionType === "MCQ" && Array.isArray(question.options) && <ul className="grid gap-1.5 text-sm text-[var(--color-ink-soft)]">
        {question.options.map((opt) => <li key={opt.id} className="flex items-start gap-2"><span className="font-semibold text-[var(--color-ink)]">{opt.id}.</span><span className="min-w-0"><ScientificText text={opt.text}/></span></li>)}
      </ul>}
      <button type="button" aria-expanded={markschemeOpen} onClick={() => setMarkschemeOpen((v) => !v)} className="inline-flex w-fit items-center gap-1.5 py-1 text-xs font-semibold text-[var(--color-indigo)]">
        {markschemeOpen ? <ChevronUp size={14}/> : <ChevronDown size={14}/>} {markschemeOpen ? "Hide" : "View"} markscheme
      </button>
      {markschemeOpen && <div className="rounded-[10px] border border-[var(--color-line)] bg-[var(--color-paper)] p-3 text-sm text-[var(--color-ink-soft)]">
        {!markschemeAvailable ? <p>Markscheme is not available in this view.</p> : hasParts ?
          <div className="grid gap-3">{question.parts.map((part,i) => <div key={part.id ?? i}>
            <p className="font-semibold text-[var(--color-ink)]">({part.id ?? String.fromCharCode(97+i)}) — {part.marks} {part.marks === 1 ? "mark" : "marks"}</p>
            <p className="whitespace-pre-line"><ScientificText text={part.markscheme || "Not available"} /></p>
          </div>)}</div> : <p className="whitespace-pre-line"><ScientificText text={question.markscheme}/></p>}
      </div>}
      {addError && !inDraft && <p className="text-xs text-[var(--color-coral)]" role="alert">Question not added. Please try again.</p>}
      <div className="qb-card-actions">
        {onAddToPaper && (inDraft ? <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-teal-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-teal)]"><Check size={15}/> Added</span> :
          <Button size="sm" onClick={add} disabled={addDisabled}><Plus size={15}/> Add to paper</Button>)}
        <Button size="sm" variant="secondary" onClick={onPreview}><Eye size={15}/> Preview</Button>
        {onEditCopy && <Button size="sm" variant="ghost" onClick={onEditCopy}><Copy size={15}/> Edit copy</Button>}
        {onEdit && <Button size="sm" variant="ghost" onClick={onEdit}><Pencil size={15}/> Edit</Button>}
        {onDelete && <button type="button" className="qb-icon-button qb-icon-button--danger ml-auto" aria-label="Delete custom question" onClick={onDelete}><Trash2 size={16}/></button>}
      </div>
    </Card>
  );
}
