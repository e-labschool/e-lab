import { useMemo, useState } from "react";
import { FolderOpen, Copy, Trash2, FolderOutput, Upload, Loader2, Search, X, FileText } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import { calcTotalMarks, formatDateStamp } from "../lib/paperUtils.js";
import { loadLegacyLocalPapers, loadLegacyDraftPaper, clearLegacyLocalPapers } from "../lib/storage.js";
import { createPaper, addItem } from "../lib/paperService.js";
import Card from "../../../../components/ui/Card.jsx";
import Button from "../../../../components/ui/Button.jsx";
import Badge from "../../../../components/ui/Badge.jsx";
import EmptyStatePanel from "../../../../components/ui/EmptyStatePanel.jsx";

export default function MyPapersView({ onOpenPaper, onBrowse }) {
  const { myPapers, duplicateSavedPaper, deleteSavedPaper, loadPaperIntoDraft, draft, paperReady, paperBusy, loadingPaper } = useQBuilder();
  const [legacyPapers, setLegacyPapers] = useState(() => {
    const local = loadLegacyLocalPapers();
    const draft = loadLegacyDraftPaper();
    const draftHasContent = draft?.questions?.length > 0;
    return draftHasContent ? [{ ...draft, title: draft.details?.assessmentTitle || "Untitled (unsaved draft)" }, ...local] : local;
  });
  const [importing, setImporting] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [search, setSearch] = useState("");
  const [importError, setImportError] = useState("");
  const filtered = useMemo(() => myPapers.filter((p) => (p.title ?? "").toLowerCase().includes(search.trim().toLowerCase())), [myPapers, search]);
  const disabled = importing || !!paperBusy || !paperReady;

  async function handleImportLocalPapers() {
    setImporting(true);
    setImportError("");
    try {
      for (const legacy of legacyPapers) {
        // Every question from an old local paper becomes a frozen
        // custom_question snapshot — never an attempt to re-resolve a
        // Supabase version for old data, which could silently change
        // what an old paper meant. This preserves exactly what the
        // teacher had, per the same "frozen at the moment" principle
        // used everywhere else in this architecture.
        const paper = await createPaper({ title: legacy.title || "Imported paper", status: "saved" });
        await Promise.all(
          (legacy.questions ?? []).map((q, i) => addItem(paper.id, { position: i, customQuestion: q, marksOverride: null }))
        );
      }
      clearLegacyLocalPapers();
      setLegacyPapers([]);
      window.location.reload(); // simplest reliable way to refresh myPapers from the context's own load-on-mount logic
    } catch {
      setImportError("Import did not finish. Check your saved papers before trying again.");
      setImporting(false);
    }
  }

  if (loadingPaper) return null;
  if (myPapers.length === 0 && legacyPapers.length === 0 && paperReady) {
    return <div className="grid gap-4"><EmptyStatePanel icon={FolderOutput} title="No saved papers yet" description="Build a paper from the Question Bank and save it to access it here."/><div className="text-center"><Button onClick={onBrowse}>Browse question bank</Button></div></div>;
  }

  async function handleOpen(paperId) {
    if (draft.questions.length && !window.confirm("Open this saved paper in place of the current workspace? Your existing paper items remain stored.")) return;
    if (await loadPaperIntoDraft(paperId)) onOpenPaper();
  }

  return (
    <div>
      {legacyPapers.length > 0 && !dismissed && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--color-amber)]/30 bg-[var(--color-amber-soft)] p-4">
          <div>
            <p className="text-sm font-medium text-[var(--color-ink)]">Found {legacyPapers.length} paper{legacyPapers.length === 1 ? "" : "s"} saved locally in this browser</p>
            <p className="text-xs text-[var(--color-ink-faint)]">Import them so they're available from any device, or dismiss if you don't need them.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={handleImportLocalPapers} disabled={disabled}>
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Upload size={13} /> Import local papers</>}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDismissed(true)} disabled={disabled}>Dismiss</Button>
          </div>
        </div>
      )}
      {importError && <p className="qb-alert" role="alert">{importError}</p>}
      {myPapers.length > 0 && <div className="qb-bank-top"><div className="qb-search max-w-md"><Search size={17}/><input type="search" aria-label="Search saved papers" placeholder="Search saved papers" value={search} onChange={(e)=>setSearch(e.target.value)}/>{search&&<button type="button" className="qb-icon-button" aria-label="Clear search" onClick={()=>setSearch("")}><X size={15}/></button>}</div></div>}
      {search && filtered.length===0 && <EmptyStatePanel icon={Search} title="No matching papers" description="Try another paper title."/>}
      <div className="qb-result-grid">
      {filtered.map((paper) => (
        <Card key={paper.id} className="qb-question-card">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><FileText size={20}/></span>
            <div className="min-w-0"><p className="text-base font-semibold text-[var(--color-ink)] break-words">{paper.title||"Untitled paper"}</p><p className="text-xs text-[var(--color-ink-soft)]">{formatDateStamp(paper.created_at)}</p></div>
          </div>
          <div className="flex flex-wrap gap-2"><Badge tone="indigo">{paper.questions.length} questions</Badge><Badge tone="teal">{calcTotalMarks(paper.questions)} marks</Badge></div>
          <div className="qb-card-actions">
            <Button size="sm" disabled={disabled} onClick={()=>handleOpen(paper.id)}><FolderOpen size={15}/> Open</Button>
            <Button size="sm" variant="secondary" disabled={disabled} onClick={()=>duplicateSavedPaper(paper.id)}><Copy size={15}/> Duplicate</Button>
            <button type="button" className="qb-icon-button qb-icon-button--danger ml-auto" disabled={disabled} aria-label={`Delete ${paper.title}`} onClick={()=>{if(window.confirm("Delete this saved paper and its paper items?"))deleteSavedPaper(paper.id);}}><Trash2 size={16}/></button>
          </div>
        </Card>
      ))}
      </div>
    </div>
  );
}
