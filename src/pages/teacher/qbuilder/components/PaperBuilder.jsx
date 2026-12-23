import { ListChecks } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import EmptyStatePanel from "../../../../components/ui/EmptyStatePanel.jsx";
import DraftQuestionList from "./DraftQuestionList.jsx";

export default function PaperBuilder({ onEditQuestion }) {
  const { draft } = useQBuilder();
  return (
    <section className="qb-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-base font-semibold">Question order</h2>
        {draft.questions.length > 1 && <p className="text-xs text-[var(--color-ink-soft)]">Drag or use the arrows to reorder.</p>}
      </div>
      {draft.questions.length ? <DraftQuestionList onEditQuestion={onEditQuestion}/> : <EmptyStatePanel icon={ListChecks} title="No questions added" description="Return to the question bank to select questions." />}
    </section>
  );
}
