import { FileText, ArrowRight, ListPlus, Loader2 } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import Button from "../../../../components/ui/Button.jsx";
import EmptyStatePanel from "../../../../components/ui/EmptyStatePanel.jsx";
import DraftQuestionList from "./DraftQuestionList.jsx";

export function PaperStats({ count, marks }) {
  return <div className="qb-draft-stats" aria-live="polite"><div className="qb-draft-stat"><strong>{count}</strong><span>Questions</span></div><div className="qb-draft-stat"><strong>{marks}</strong><span>Total marks</span></div></div>;
}

export default function PaperDraftPanel({ onViewPaper, hideHeading = false }) {
  const { draft, draftTotalMarks, clearDraft, paperReady, paperBusy, loadingPaper, paperError } = useQBuilder();
  const disabled = !paperReady || !!paperBusy || !draft.questions.length;
  return (
    <section className="qb-draft-panel">
      {!hideHeading && <div className="qb-draft-header"><h2><FileText size={18} className="text-[var(--color-indigo)]" /> Paper draft</h2></div>}
      <PaperStats count={draft.questions.length} marks={draftTotalMarks}/>
      <div className="qb-draft-list">
        {loadingPaper ? <p className="flex items-center gap-2 text-sm text-[var(--color-ink-soft)]"><Loader2 className="animate-spin" size={16}/> Loading draft…</p> :
          !paperReady ? <p className="text-sm text-[var(--color-ink-soft)]">Your draft is unavailable. Retry from the workspace.</p> :
          draft.questions.length ? <DraftQuestionList compact /> :
          <EmptyStatePanel icon={ListPlus} title="Your draft is empty" description="Add questions from the bank." />}
      </div>
      {paperError && <div className="qb-alert" role="alert">{paperError}</div>}
      {paperBusy && <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-ink-soft)]"><Loader2 className="animate-spin" size={14}/> Updating paper…</p>}
      <div className="qb-draft-footer">
        <Button disabled={disabled} onClick={onViewPaper}>Review paper <ArrowRight size={16}/></Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => { if (window.confirm("Remove all questions from the active paper?")) clearDraft(); }}>Clear paper</Button>
      </div>
    </section>
  );
}
