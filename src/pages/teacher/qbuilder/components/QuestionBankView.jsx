import { useMemo, useRef, useState } from "react";
import { FileText, SlidersHorizontal, X, Search, ChevronLeft, ChevronRight, ListFilter } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import { filterQuestions, DEFAULT_FILTERS, countActiveFilters } from "../lib/filterQuestions.js";
import { QUESTION_TYPE_MATCHERS } from "../lib/paperUtils.js";
import { pageOfQuestions } from "../lib/workspaceUi.js";
import Button from "../../../../components/ui/Button.jsx";
import EmptyStatePanel from "../../../../components/ui/EmptyStatePanel.jsx";
import LoadingState from "../../../../components/ui/LoadingState.jsx";
import FilterPanel from "./FilterPanel.jsx";
import QuestionCard from "./QuestionCard.jsx";
import QuestionPreviewModal from "./QuestionPreviewModal.jsx";
import PaperDraftPanel from "./PaperDraftPanel.jsx";
import WorkspaceDialog from "./WorkspaceDialog.jsx";

export default function QuestionBankView({ onEditCopy, onViewPaper, filters, onChangeFilters, requestedPage, onPageChange }) {
  const { sampleQuestions, loadingQuestions, questionError, retryQuestions, isInDraft, addToDraft, draft, draftTotalMarks, paperReady, paperBusy } = useQBuilder();
  const [previewQuestion, setPreviewQuestion] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const resultsTop = useRef(null);
  const results = useMemo(() => filterQuestions(sampleQuestions, filters, QUESTION_TYPE_MATCHERS), [sampleQuestions, filters]);
  const activeFilterCount = countActiveFilters(filters);
  const { page, totalPages, first, last, items } = pageOfQuestions(results, requestedPage);
  const filterProps = { filters, onChange: onChangeFilters, onClear: () => onChangeFilters(DEFAULT_FILTERS), allQuestions: sampleQuestions, resultCount: results.length };
  const locked = !paperReady || !!paperBusy;
  function changePage(next) { onPageChange(next); resultsTop.current?.scrollIntoView({ block:"start", behavior:"instant" }); }
  function viewPaper() { setDrawer(null); onViewPaper(); }
  return (
    <div className="qb-bank-layout">
      <aside className="qb-bank-filters qb-panel" aria-label="Question filters"><FilterPanel {...filterProps} /></aside>
      <section className="qb-bank-results" aria-label="Question bank results" ref={resultsTop} style={{ scrollMarginTop: "var(--qb-sticky-top)" }}>
        <div className="qb-bank-top">
          <div className="qb-search"><Search size={17} />
            <input type="search" aria-label="Search questions" placeholder="Search questions, topics or keywords" value={filters.search} onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })} />
            {filters.search && <button type="button" className="qb-icon-button" aria-label="Clear search" onClick={() => onChangeFilters({ ...filters, search: "" })}><X size={15} /></button>}
          </div>
          <Button className="qb-filter-trigger" size="md" variant="secondary" onClick={() => setDrawer("filters")}><SlidersHorizontal size={16} /> Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}</Button>
        </div>
        {!loadingQuestions && !questionError && <div className="qb-summaryline" role="status"><span><strong className="text-[var(--color-ink)]">{results.length}</strong> {results.length === 1 ? "question" : "questions"}{activeFilterCount ? " matching filters" : " available"}</span>
          {activeFilterCount > 0 && <button type="button" className="font-semibold text-[var(--color-indigo)]" onClick={() => onChangeFilters(DEFAULT_FILTERS)}>Reset filters</button>}
        </div>}
        {loadingQuestions ? <LoadingState className="min-h-40" label="Loading question bank" /> : questionError ?
          <div className="qb-panel"><p role="alert" className="mb-3 text-[var(--color-coral)]">{questionError}</p><Button onClick={retryQuestions} variant="secondary">Retry</Button></div> :
          results.length === 0 ? <EmptyStatePanel icon={ListFilter} title={activeFilterCount ? "No matching questions" : "Question bank is empty"} description={activeFilterCount ? "Change the search or remove some filters to see more questions." : "Published practice questions will appear here."} /> :
          <>
            <div className="qb-result-grid">{items.map((question) => (
              <QuestionCard key={question.id} question={question} inDraft={isInDraft(question.id)} addDisabled={locked}
                onPreview={() => setPreviewQuestion(question)} onAddToPaper={() => addToDraft(question)} onEditCopy={() => onEditCopy(question)} />
            ))}</div>
            {totalPages > 1 && <nav className="qb-pagination" aria-label="Question pages">
              <span>Showing {first}–{last} of {results.length}</span>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => changePage(page - 1)}><ChevronLeft size={16} /> Previous</Button>
                <span>Page {page} / {totalPages}</span>
                <Button size="sm" variant="secondary" disabled={page === totalPages} onClick={() => changePage(page + 1)}>Next <ChevronRight size={16} /></Button>
              </div>
            </nav>}
          </>}
      </section>
      <aside className="qb-bank-draft qb-panel" aria-label="Paper draft"><PaperDraftPanel onViewPaper={viewPaper} /></aside>
      <div className="qb-mobile-draft">
        <Button variant="secondary" onClick={() => setDrawer("draft")}><span className="flex items-center gap-2"><FileText size={17} /> Paper draft</span><span>{draft.questions.length} Q · {draftTotalMarks} marks <ChevronRight className="inline" size={15}/></span></Button>
      </div>
      <div className="qb-mobile-spacer" aria-hidden="true" />
      {drawer === "filters" && <WorkspaceDialog title={`Filters${activeFilterCount ? ` (${activeFilterCount})` : ""}`} drawer onClose={() => setDrawer(null)} footer={<Button className="w-full" onClick={() => setDrawer(null)}>Show {results.length} questions</Button>}><FilterPanel {...filterProps} hideHeading /></WorkspaceDialog>}
      {drawer === "draft" && <WorkspaceDialog title="Paper draft" drawer onClose={() => setDrawer(null)}><PaperDraftPanel onViewPaper={viewPaper} hideHeading /></WorkspaceDialog>}
      <QuestionPreviewModal question={previewQuestion} onClose={() => setPreviewQuestion(null)} onAddToPaper={previewQuestion ? () => addToDraft(previewQuestion) : null} inDraft={!!previewQuestion && isInDraft(previewQuestion.id)} addDisabled={locked} />
    </div>
  );
}
