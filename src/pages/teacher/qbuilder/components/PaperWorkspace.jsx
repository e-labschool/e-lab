import { useState } from "react";
import { ArrowLeft, ArrowRight, Save, ListChecks, Settings2, Eye, Loader2 } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import PaperBuilder from "./PaperBuilder.jsx";
import PaperDetailsForm from "./PaperDetailsForm.jsx";
import PaperPreview from "./PaperPreview.jsx";
import MarkschemePreview from "./MarkschemePreview.jsx";
import ExportControls from "./ExportControls.jsx";
import PaperStatus from "./PaperStatus.jsx";
import { PaperStats } from "./PaperDraftPanel.jsx";
import Container from "../../../../components/ui/Container.jsx";
import Button from "../../../../components/ui/Button.jsx";

const STAGES = [{id:"builder",label:"Build",icon:ListChecks},{id:"details",label:"Paper details",icon:Settings2},{id:"preview",label:"Preview",icon:Eye}];

export default function PaperWorkspace({ stage, onStageChange, onBack, backLabel, onBrowse, onEditQuestion, onSaved }) {
  const { draft, draftTotalMarks, saveCurrentPaper, paperReady, paperBusy } = useQBuilder();
  const [previewMode, setPreviewMode] = useState("paper");
  const disabled = !paperReady || !!paperBusy;
  async function handleSave() {
    if (await saveCurrentPaper(draft.details.assessmentTitle)) onSaved();
  }
  return (
    <Container className="qb-workspace py-6 md:py-8">
      <div className="qbuilder-chrome qb-paper-toolbar">
        <Button variant="ghost" size="sm" onClick={onBack} disabled={!!paperBusy}><ArrowLeft size={16}/> {backLabel}</Button>
        <div className="flex flex-wrap items-center gap-2"><Button variant="secondary" onClick={onBrowse} disabled={!!paperBusy}>Add questions</Button>
        <Button onClick={handleSave} disabled={disabled || !draft.questions.length}>{paperBusy === "saving" ? <Loader2 size={16} className="animate-spin"/> : <Save size={16}/>} {paperBusy === "saving" ? "Saving…" : "Save paper"}</Button></div>
      </div>
      <div className="qbuilder-chrome qb-heading">
        <div><h1 className="elab-ui-page-title">{draft.details.assessmentTitle || "Untitled paper"}</h1><p>{draft.questions.length} questions · {draftTotalMarks} marks</p></div>
        <nav className="qb-navigation" aria-label="Paper builder stages">
          {STAGES.map(({id,label,icon:Icon}) => <button key={id} type="button" aria-pressed={stage === id} onClick={() => onStageChange(id)}><Icon size={16}/>{label}</button>)}
        </nav>
      </div>
      <PaperStatus/>
      {stage !== "preview" ? <div className="qbuilder-chrome qb-paper-layout">
        {stage === "builder" ? <PaperBuilder onEditQuestion={onEditQuestion}/> : <PaperDetailsForm/>}
        <aside className="qb-panel">
          <h2 className="qb-section-title">Paper summary</h2>
          <PaperStats count={draft.questions.length} marks={draftTotalMarks}/>
          <div className="mt-4 flex flex-col gap-2">
            {stage === "details" && <Button variant="secondary" onClick={() => onStageChange("builder")}><ArrowLeft size={16}/> Question order</Button>}
            <Button onClick={() => onStageChange(stage === "builder" ? "details" : "preview")}>{stage === "builder" ? "Paper details" : "Preview paper"} <ArrowRight size={16}/></Button>
          </div>
        </aside>
      </div> : <>
        <div className="qbuilder-chrome qb-paper-toolbar">
          <div className="qb-navigation" aria-label="Preview type">
            <button type="button" aria-pressed={previewMode === "paper"} onClick={() => setPreviewMode("paper")}>Question paper</button>
            <button type="button" aria-pressed={previewMode === "markscheme"} onClick={() => setPreviewMode("markscheme")}>Markscheme</button>
          </div>
          <ExportControls draft={draft} totalMarks={draftTotalMarks} mode={previewMode} disabled={disabled || !draft.questions.length}/>
        </div>
        {draft.details.maxMarks !== "" && Number(draft.details.maxMarks) !== draftTotalMarks && <p className="qbuilder-chrome qb-alert" role="status">The entered maximum marks ({draft.details.maxMarks}) differs from the question total ({draftTotalMarks}). Check Paper details before exporting.</p>}
        <div className="qb-paper-preview">
          <div className="qbuilder-print-area light-surface">{previewMode === "paper" ? <PaperPreview draft={draft} totalMarks={draftTotalMarks}/> : <MarkschemePreview draft={draft} totalMarks={draftTotalMarks}/>}</div>
        </div>
      </>}
    </Container>
  );
}
