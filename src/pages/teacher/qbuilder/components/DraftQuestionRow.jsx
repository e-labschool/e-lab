import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, X, Pencil, ChevronUp, ChevronDown } from "lucide-react";
import { getCurriculumCode } from "../lib/paperUtils.js";

export default function DraftQuestionRow({ question, index, onRemove, onClick, onEdit, onMoveUp, onMoveDown, disabled = false, compact = false }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: question.id, disabled });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? .6 : 1 };
  const firstLine = (question.questionText ?? "").split("\n")[0];
  return (
    <div ref={setNodeRef} style={style} className={`qb-draft-row ${compact ? "qb-draft-row--compact" : ""}`}>
      <button type="button" {...attributes} {...listeners} disabled={disabled} aria-label={`Reorder question ${index+1}, ${getCurriculumCode(question)}`}
        className="qb-icon-button cursor-grab touch-none active:cursor-grabbing"><GripVertical size={16} /></button>
      <button type="button" onClick={onClick} className="qb-draft-row-main" title={firstLine}>
        <span className="qb-row-meta"><strong className="text-[var(--color-indigo)]">Q{index+1}</strong><span>{getCurriculumCode(question)}</span>{!compact && <span>{question.level}</span>}</span>
        <span className="qb-row-text text-sm font-medium text-[var(--color-ink)]">{firstLine || "Question"}</span>
      </button>
      <span className="shrink-0 text-xs font-semibold text-[var(--color-ink-soft)]">{Number(question.marks) || 0} m</span>
      {!compact && <div className="flex items-center">
        <button type="button" className="qb-icon-button" disabled={disabled || !onMoveUp} onClick={onMoveUp} aria-label={`Move question ${index+1} up`}><ChevronUp size={15}/></button>
        <button type="button" className="qb-icon-button" disabled={disabled || !onMoveDown} onClick={onMoveDown} aria-label={`Move question ${index+1} down`}><ChevronDown size={15}/></button>
      </div>}
      {onEdit && <button type="button" className="qb-icon-button" disabled={disabled} onClick={onEdit} aria-label={`Edit question ${index+1}`}><Pencil size={15}/></button>}
      <button type="button" className="qb-icon-button qb-icon-button--danger" disabled={disabled} onClick={onRemove} aria-label={`Remove question ${index+1} from paper`}><X size={17}/></button>
    </div>
  );
}
