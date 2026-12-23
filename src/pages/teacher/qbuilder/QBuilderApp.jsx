import { useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import { QBuilderProvider, useQBuilder } from "./context/QBuilderContext.jsx";
import { DEFAULT_FILTERS } from "./lib/filterQuestions.js";
import TopTabs from "./components/TopTabs.jsx";
import QuestionBankView from "./components/QuestionBankView.jsx";
import MyQuestionsView from "./components/MyQuestionsView.jsx";
import MyPapersView from "./components/MyPapersView.jsx";
import QuestionEditor from "./components/QuestionEditor.jsx";
import PaperWorkspace from "./components/PaperWorkspace.jsx";
import PaperStatus from "./components/PaperStatus.jsx";
import Container from "../../../components/ui/Container.jsx";
import "./qbuilder.css";

function QBuilderWorkspace() {
  const { subject } = useOutletContext();
  const { addMyQuestion, updateMyQuestion, addToDraft, createEditableCopy, updateDraftQuestion, isInDraft, myQuestions, paperReady, paperBusy } = useQBuilder();
  const [tab, setTab] = useState("bank");
  const [view, setView] = useState("list");
  const [editorSource, setEditorSource] = useState(null);
  const [editingExistingId, setEditingExistingId] = useState(null);
  const [editorReturn, setEditorReturn] = useState("list");
  const [paperStage, setPaperStage] = useState("builder");
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [bankPage, setBankPage] = useState(1);
  const [editorBusy, setEditorBusy] = useState(false);
  const editorLock = useRef(false);

  function changeFilters(next) { setFilters(next); setBankPage(1); }
  function openCreateEditor() {
    setEditorSource(null); setEditingExistingId(null); setEditorReturn("list"); setView("editor");
  }
  function openEditCopy(question) {
    setEditorSource(createEditableCopy(question)); setEditingExistingId(null); setEditorReturn("list"); setView("editor");
  }
  function openEditExisting(question) {
    setEditorSource(question); setEditingExistingId(question.id); setEditorReturn(view); setView("editor");
  }
  function openPaper(stage = "builder") { setPaperStage(stage); setView("paper"); }

  async function handleSave(question, addToPaper = false) {
    if (editorLock.current) return;
    editorLock.current = true;
    setEditorBusy(true);
    try {
      const inDraft = editingExistingId && isInDraft(editingExistingId);
      if (inDraft && !(await updateDraftQuestion(editingExistingId, question))) return;
      if (addToPaper && !inDraft && !(await addToDraft(question))) return;
      if (editingExistingId) {
        // Imported paper snapshots may not have a personal-bank entry yet.
        if (myQuestions.some((q) => q.id === editingExistingId)) updateMyQuestion(editingExistingId, question);
        else addMyQuestion(question);
      } else addMyQuestion(question);
      if (editorReturn === "paper") setView("paper");
      else { setView("list"); setTab("my-questions"); }
    } finally { editorLock.current = false; setEditorBusy(false); }
  }

  if (view === "editor") return (
    <QuestionEditor sourceQuestion={editorSource} editorBusy={editorBusy}
      paperDisabled={!paperReady || !!paperBusy} returnLabel={editorReturn === "paper" ? "Paper builder" : "Questions"}
      onBack={() => setView(editorReturn)} onSave={(q) => handleSave(q)} onSaveAndAddToPaper={(q) => handleSave(q, true)} />
  );
  if (view === "paper") return (
    <PaperWorkspace stage={paperStage} onStageChange={setPaperStage}
      backLabel={tab === "my-papers" ? "My Papers" : tab === "my-questions" ? "My Questions" : "Question Bank"}
      onBack={() => setView("list")} onBrowse={() => { setTab("bank"); setView("list"); }} onEditQuestion={openEditExisting}
      onSaved={() => { setView("list"); setTab("my-papers"); }} />
  );

  return (
    <Container className="qb-workspace py-6 md:py-8">
      <div className="qb-heading">
        <div><h1 className="elab-ui-page-title">Question Builder</h1><p>Build a {subject?.label ?? "Chemistry"} question paper from e-Lab practice questions.</p></div>
      </div>
      <TopTabs activeTab={tab} onChangeTab={setTab} onCreateQuestion={openCreateEditor} onViewDraft={() => openPaper()} />
      <PaperStatus />
      {tab === "bank" && <QuestionBankView filters={filters} onChangeFilters={changeFilters} requestedPage={bankPage} onPageChange={setBankPage} onEditCopy={openEditCopy} onViewPaper={() => openPaper()} />}
      {tab === "my-questions" && <MyQuestionsView onEdit={openEditExisting} onCreate={openCreateEditor} />}
      {tab === "my-papers" && <MyPapersView onOpenPaper={() => openPaper()} onBrowse={() => setTab("bank")} />}
      <p className="qb-disclaimer">e-Lab Practice Questions are original practice material aligned with the IB Diploma Chemistry curriculum. e-Lab is not affiliated with or endorsed by the International Baccalaureate Organization.</p>
    </Container>
  );
}
export default function QBuilderApp() { return <QBuilderProvider><QBuilderWorkspace /></QBuilderProvider>; }
