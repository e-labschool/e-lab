import AssessmentReviewQueue from "../../../components/answer/AssessmentReviewQueue.jsx";
import { useState, useEffect, lazy, Suspense } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Search, Loader2, ChevronLeft, ChevronRight, Plus, HelpCircle, Upload, Copy, Pencil, MonitorPlay } from "lucide-react";
import { getStimulusPlacement } from "../../../lib/questionLayout.js";
import { listQuestions, listQuestionsForVisualStats } from "../../../lib/questionBankService.js";
import { getVisualStatus, matchesVisualFilter, VISUAL_FILTER_OPTIONS } from "./visualStatus.js";
import { CompactList, CompactRow } from "../../../components/admin/CompactRow.jsx";
import { ScientificText } from "../../../lib/scientificContent.jsx";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useSessionState, sessionKey } from "../../../lib/sessionState.js";
import { adminReturnState } from "../../../lib/adminNavigation.jsx";
import Button from "../../../components/ui/Button.jsx";

const StudentQuestionPreviewModal = lazy(() => import("./StudentQuestionPreviewModal.jsx"));

const PAGE_SIZE = 25;
const LEVELS = ["SL", "HL", "SL/HL"];
const PAPERS = ["Paper 1A", "Paper 1B", "Paper 2"];
const QUESTION_TYPES = ["MCQ", "Calculation", "Short Response", "Extended Response", "Data-based"];
const DIFFICULTIES = ["Easy", "Medium", "Hard", "Challenge"];
const STATUSES = ["draft", "reviewed", "published", "archived"];
const DEFAULT_FILTERS = { search: "", topicCode: "", concept: "", level: "", paper: "", questionType: "", difficulty: "", status: "", guide: "", needsReview: false, letteredWithoutParts:false };

const VISUAL_BADGE_TONE = {
  "no-visual": "neutral", "possible-visual-needed": "amber", "elab-visual": "indigo",
  "uploaded-image": "teal", "visual-issue": "coral",
};
const VISUAL_BADGE_LABEL = {
  "no-visual": "No Visual", "possible-visual-needed": "Possible Visual Needed",
  "uploaded-image": "Uploaded Image", "visual-issue": "Visual Issue",
};

export default function AdminQuestionBank() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const key = name => user?.id ? sessionKey("admin", user.id, "question-bank", name) : null;
  const openPage = to => navigate(to, { state: adminReturnState(location) });
  const [rows, setRows] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useSessionState(key("page"), 1);
  const [filters, setFilters] = useSessionState(key("filters"), DEFAULT_FILTERS);
  const [visualFilter, setVisualFilter] = useSessionState(key("visual"), "all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [previewQuestion, setPreviewQuestion] = useState(null);
  const [openRows, setOpenRows] = useState(() => new Set()); // rows whose inline preview (eye) is open
  // Real counts, computed from actual data — never hard-coded — via one
  // lightweight fetch of visual-relevant fields for every question.
  const [visualCounts, setVisualCounts] = useState(null);

  useEffect(() => {
    let live=true;setLoading(true);setError(null);
    listQuestions({ filters, page, pageSize: PAGE_SIZE })
      .then(({ rows: r, totalCount: t }) => { if(live){setRows(r); setTotalCount(t);} })
      .catch((err) => {if(live)setError(err.message || "Couldn't load questions.");})
      .finally(() => {if(live)setLoading(false);});return()=>{live=false;};
  }, [filters, page]);

  useEffect(() => {
    listQuestionsForVisualStats()
      .then((allRows) => {
        const counts = { "no-visual": 0, "possible-visual-needed": 0, "elab-visual-or-image": 0, "visual-issue": 0 };
        for (const q of allRows) {
          const status = getVisualStatus(q);
          if (status === "elab-visual" || status === "uploaded-image") counts["elab-visual-or-image"] += 1;
          else counts[status] = (counts[status] ?? 0) + 1;
        }
        setVisualCounts(counts);
      })
      .catch(() => setVisualCounts(null));
  }, []);

  function updateFilters(patch) {
    setLoading(true);
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  }

  // The visual filter is applied client-side, on top of the server-paginated
  // page already fetched — a known limitation for very large result sets
  // (a page of 25 may show fewer rows after filtering), disclosed rather
  // than silently accepted as fully accurate at scale.
  const displayedRows = rows.filter((q) => matchesVisualFilter(q, visualFilter));
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-ink)]">Question Bank</h1>
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Canonical e-Lab questions, shared across Assess, Question Builder, and Quick Assess.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => openPage("/admin/question-bank/import")}><Upload size={15} /> Import Questions</Button>
          <Button onClick={() => openPage("/admin/question-bank/new")}><Plus size={15} /> New Question</Button>
        </div>
      </div>

      {visualCounts && (
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ["no-visual", "No Visual", visualCounts["no-visual"]],
            ["possible-visual-needed", "Possible Visual Needed", visualCounts["possible-visual-needed"]],
            ["elab-visual-or-image", "Has Visual", visualCounts["elab-visual-or-image"]],
            ["visual-issue", "Visual Issues", visualCounts["visual-issue"]],
          ].map(([id, label, count]) => (
            <button
              key={id} type="button" onClick={() => setVisualFilter(id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                visualFilter === id ? "border-[var(--color-indigo)] bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]" : "border-[var(--color-line)] text-[var(--color-ink-soft)] hover:border-[var(--color-ink)]"
              }`}
            >
              {label} · {count}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-faint)]" />
          <input
            type="text" placeholder="Search ID or question text" value={filters.search}
            onChange={(e) => updateFilters({ search: e.target.value })}
            className="w-56 rounded-md border border-[var(--color-line)] bg-transparent py-1.5 pl-7 pr-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
          />
        </div>
        <input
          type="text" placeholder="Topic code (e.g. S1.1)" value={filters.topicCode}
          onChange={(e) => updateFilters({ topicCode: e.target.value })}
          className="w-36 rounded-md border border-[var(--color-line)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--color-ink-soft)]"
        />
        <input
          type="text" placeholder="Guide version (e.g. 2025)" aria-label="Guide version" value={filters.guide}
          onChange={(e) => updateFilters({ guide: e.target.value })}
          className="w-44 rounded-md border border-[var(--color-line)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--color-ink-soft)]"
        />
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--color-ink-soft)]" title='Questions tagged "needs-review" in the Tags field'>
          <input type="checkbox" checked={filters.needsReview} onChange={(e) => updateFilters({ needsReview: e.target.checked })} /> Needs review
        </label>
        <input
          type="text" placeholder="Concept" value={filters.concept}
          onChange={(e) => updateFilters({ concept: e.target.value })}
          className="w-40 rounded-md border border-[var(--color-line)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--color-ink-soft)]"
        />
        <label className="flex items-center gap-2 text-xs text-[var(--color-ink-soft)]"><input type="checkbox" checked={!!filters.letteredWithoutParts} onChange={e=>updateFilters({letteredWithoutParts:e.target.checked})}/> Lettered parts but no answer boxes</label>
        <FilterSelect label="Level" value={filters.level} options={LEVELS} onChange={(v) => updateFilters({ level: v })} />
        <FilterSelect label="Paper" value={filters.paper} options={PAPERS} onChange={(v) => updateFilters({ paper: v })} />
        <FilterSelect label="Type" value={filters.questionType} options={QUESTION_TYPES} onChange={(v) => updateFilters({ questionType: v })} />
        <FilterSelect label="Difficulty" value={filters.difficulty} options={DIFFICULTIES} onChange={(v) => updateFilters({ difficulty: v })} />
        <FilterSelect label="Status" value={filters.status} options={STATUSES} onChange={(v) => updateFilters({ status: v })} />
        <select
          aria-label="Visual" value={visualFilter} onChange={(e) => setVisualFilter(e.target.value)}
          className="rounded-md border border-[var(--color-indigo)]/40 bg-[var(--color-indigo-soft)] px-2 py-1.5 text-xs font-medium text-[var(--color-indigo)] focus:border-[var(--color-indigo)]"
        >
          {VISUAL_FILTER_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        {(JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS) || visualFilter !== "all") && (
          <button type="button" onClick={() => { updateFilters(DEFAULT_FILTERS); setVisualFilter("all"); }} className="text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]">Clear filters</button>
        )}
        <span className="ml-auto text-xs text-[var(--color-ink-faint)]">{totalCount} question{totalCount === 1 ? "" : "s"}</span>
      </div>

      {error && <p className="mt-4 text-sm text-[var(--color-coral)]">{error}</p>}

      {loading ? (
        <div className="mt-16 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-[var(--color-ink-faint)]" /></div>
      ) : displayedRows.length === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-2 text-center">
          <HelpCircle size={20} className="text-[var(--color-ink-faint)]" />
          <p className="text-sm text-[var(--color-ink-faint)]">No questions match these filters.</p>
        </div>
      ) : (
        <>
          <CompactList ariaLabel="Questions" className="mt-6" testId="question-list">
            {displayedRows.map((q, index) => {
              const visualStatusId = getVisualStatus(q);
              const visualLabel = visualStatusId === "no-visual" ? null
                : visualStatusId === "elab-visual" ? `Visual \u00B7 ${q.visual_data.type}${getStimulusPlacement(q.visual_data) ? ` \u00B7 ${getStimulusPlacement(q.visual_data).side}` : ""}`
                : VISUAL_BADGE_LABEL[visualStatusId];
              const text = String(q.question_content ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
              return (
                <CompactRow
                  key={q.id}
                  id={q.id}
                  index={index}
                  rowProps={{ "data-question-row": q.id }}
                  noGrip
                  chip={{ label: q.id, tone: q.status === "published" ? "teal" : q.status === "draft" ? "neutral" : "amber" }}
                  summary={text}
                  onActivate={() => openPage(`/admin/question-bank/${q.id}`)}
                  badges={[q.topic_code && { label: q.topic_code, tone: "indigo" }, q.level && { label: q.level, tone: "neutral" }, q.paper && { label: q.paper, tone: "neutral" }, q.question_type && { label: q.question_type, tone: "neutral" }, q.difficulty && { label: q.difficulty, tone: "violet" }, q.marks != null && { label: `${q.marks} mk`, tone: "neutral" }, visualLabel && { label: visualLabel, tone: VISUAL_BADGE_TONE[visualStatusId] === "coral" ? "coral" : VISUAL_BADGE_TONE[visualStatusId] === "amber" ? "amber" : "teal" }].filter(Boolean)}
                  preview={
                    <div>
                      <p className="text-[var(--color-ink)]"><ScientificText text={q.question_content} /></p>
                      {Array.isArray(q.options) && q.options.length > 0 && <ul className="mt-2 list-none space-y-0.5 text-[var(--color-ink-soft)]">{q.options.map((o) => <li key={o.id}>{o.id}. <ScientificText text={o.text} /></li>)}</ul>}
                      <p className="mt-2 text-xs text-[var(--color-ink-faint)]">{[q.topic_title || q.topic_code, q.concept, q.status].filter(Boolean).join(" \u00B7 ")}</p>
                    </div>
                  }
                  previewLabel={`Show ${q.id}`}
                  hidePreviewLabel={`Hide ${q.id}`}
                  previewOpen={openRows.has(q.id)}
                  onTogglePreview={() => setOpenRows((prev) => { const n = new Set(prev); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; })}
                  actions={[
                    { key: "edit", label: `Edit ${q.id}`, icon: Pencil, tone: "primary", onClick: () => openPage(`/admin/question-bank/${q.id}`) },
                    { key: "__preview" },
                    { key: "student", label: `Try ${q.id} as student`, icon: MonitorPlay, onClick: () => setPreviewQuestion(q) },
                    { key: "dup", label: `Duplicate ${q.id}`, icon: Copy, onClick: () => openPage(`/admin/question-bank/new?from=${encodeURIComponent(q.id)}`) },
                  ]}
                />
              );
            })}
          </CompactList>

          <div className="mt-5 flex items-center justify-between text-xs text-[var(--color-ink-faint)]">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-1.5">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-line)] disabled:opacity-40"><ChevronLeft size={13} /></button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-line)] disabled:opacity-40"><ChevronRight size={13} /></button>
            </div>
          </div>
        </>
      )}

      <AssessmentReviewQueue/>
      {previewQuestion && (
        <Suspense fallback={null}>
          <StudentQuestionPreviewModal tryMode question={previewQuestion} onClose={() => setPreviewQuestion(null)} />
        </Suspense>
      )}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange }) {
  return (
    <select
      aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-[var(--color-line)] bg-transparent px-2 py-1.5 text-xs text-[var(--color-ink-soft)] focus:border-[var(--color-ink)]"
    >
      <option value="">{label}: All</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
