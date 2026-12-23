import { useState } from "react";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import DraftQuestionRow from "./DraftQuestionRow.jsx";
import QuestionPreviewModal from "./QuestionPreviewModal.jsx";

// One data source and one reorder implementation, used by both compact
// draft and full paper. No independent local ordering of paper items.
export default function DraftQuestionList({ compact = false, onEditQuestion }) {
  const { draft, reorderDraft, removeFromDraft, paperReady, paperBusy } = useQBuilder();
  const [preview, setPreview] = useState(null);
  const disabled = !paperReady || !!paperBusy;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint:{distance:4} }), useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
  function handleDragEnd({ active, over }) {
    if (disabled || !over || active.id === over.id) return;
    const oldIndex = draft.questions.findIndex((q) => q.id === active.id);
    const newIndex = draft.questions.findIndex((q) => q.id === over.id);
    if (oldIndex >= 0 && newIndex >= 0) reorderDraft(oldIndex,newIndex);
  }
  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={draft.questions.map((q)=>q.id)} strategy={verticalListSortingStrategy}>
          <div className="flex min-w-0 flex-col gap-2">{draft.questions.map((q,i) => <DraftQuestionRow key={q.id} question={q} index={i} compact={compact} disabled={disabled}
            onRemove={() => removeFromDraft(q.id)} onClick={() => setPreview(q)}
            onEdit={q.isCustom && onEditQuestion ? () => onEditQuestion(q) : undefined}
            onMoveUp={i>0 ? () => reorderDraft(i,i-1) : undefined}
            onMoveDown={i<draft.questions.length-1 ? () => reorderDraft(i,i+1) : undefined}/>)}</div>
        </SortableContext>
      </DndContext>
      <QuestionPreviewModal question={preview} onClose={() => setPreview(null)} />
    </>
  );
}
