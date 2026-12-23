import { createContext, useContext, useEffect, useRef, useState } from "react";
import { getPublishedQuestionsForBuilder } from "../lib/supabaseQuestions.js";
import {
  resolveLatestVersionId, getDraftPaper, listSavedPapers, createPaper, updatePaperMeta,
  deletePaper, duplicatePaper, getPaperItems, addItem, removeItem, reorderItems, updateItemMarksOverride, updateCustomItem,
} from "../lib/paperService.js";
import { loadMyQuestions, saveMyQuestions, loadDraftDetails, saveDraftDetails } from "../lib/storage.js";
import { createPaperActionLock } from "../lib/workspaceUi.js";
import { calcTotalMarks, generateCustomId } from "../lib/paperUtils.js";

const QBuilderContext = createContext(null);

export function QBuilderProvider({ children }) {
  const [myQuestions, setMyQuestions] = useState(() => loadMyQuestions());
  const [myPapers, setMyPapers] = useState([]);
  // The paper metadata form (school/class/date/subject) has no matching
  // columns in question_papers (title/paper/level only) — rather than
  // invent new columns without approval, this piece stays localStorage-
  // backed exactly as before; only paper QUESTIONS/ITEMS move to Supabase,
  // which is what this change is actually about.
  const [draftDetails, setDraftDetails] = useState(() => loadDraftDetails());
  const [draftPaperId, setDraftPaperId] = useState(null);
  const [draftQuestions, setDraftQuestions] = useState([]);
  const [draftItems, setDraftItems] = useState([]); // raw rows, needed for position/removal
  const [supabaseQuestions, setSupabaseQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [loadingPaper, setLoadingPaper] = useState(true);
  const [paperError, setPaperError] = useState(null);
  const [questionError, setQuestionError] = useState(null);
  const [paperReady, setPaperReady] = useState(false);
  const [paperBusy, setPaperBusy] = useState(null);
  const actionLock = useRef(null);
  if (!actionLock.current) actionLock.current = createPaperActionLock();

  async function runPaperAction(kind, action) {
    if (loadingPaper || !paperReady || !actionLock.current.acquire()) return false;
    setPaperBusy(kind);
    setPaperError(null);
    try { return await action(); }
    catch {
      setPaperError("The requested paper change could not be confirmed. Please check your connection and try again.");
      return false;
    } finally { actionLock.current.release(); setPaperBusy(null); }
  }

  useEffect(() => saveMyQuestions(myQuestions), [myQuestions]);
  useEffect(() => saveDraftDetails(draftDetails), [draftDetails]);

  const [bankAttempt, setBankAttempt] = useState(0);
  const [paperAttempt, setPaperAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoadingQuestions(true);
    setQuestionError(null);
    getPublishedQuestionsForBuilder()
      .then((questions) => { if (alive) setSupabaseQuestions(questions); })
      .catch(() => { if (alive) { setSupabaseQuestions([]); setQuestionError("Could not load the question bank. Please try again."); } })
      .finally(() => { if (alive) setLoadingQuestions(false); });
    return () => { alive = false; };
  }, [bankAttempt]);

  useEffect(() => {
    let alive = true;
    setLoadingPaper(true);
    setPaperReady(false);
    setPaperError(null);
    async function init() {
      try {
        const [draft, saved] = await Promise.all([getDraftPaper(), listSavedPapers()]);
        const loaded = draft ? await getPaperItems(draft.id) : { questions: [], items: [] };
        if (!alive) return;
        setMyPapers(saved);
        setDraftPaperId(draft?.id ?? null);
        setDraftQuestions(loaded.questions);
        setDraftItems(loaded.items);
        setPaperReady(true);
      } catch {
        if (alive) setPaperError("Couldn't load your papers. Retry before editing the draft.");
      } finally {
        if (alive) setLoadingPaper(false);
      }
    }
    init();
    return () => { alive = false; };
  }, [paperAttempt]);

  // The central e-Lab Practice Questions bank has one canonical source:
  // published Supabase questions. Teacher-created questions remain a
  // separate personal bank and are never confused with canonical content.
  const sampleQuestions = supabaseQuestions;
  const allQuestions = [...sampleQuestions, ...myQuestions];

  function getQuestionById(id) {
    return allQuestions.find((q) => q.id === id) ?? draftQuestions.find((q) => q.id === id) ?? null;
  }

  // ---- My Questions (teacher's own bank — unrelated to paper persistence, untouched) ----

  function addMyQuestion(question) {
    setMyQuestions((prev) => [...prev, question]);
  }
  function updateMyQuestion(id, patch) {
    setMyQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }
  function deleteMyQuestion(id) {
    setMyQuestions((prev) => prev.filter((q) => q.id !== id));
  }
  function createEditableCopy(sourceQuestion) {
    return { ...sourceQuestion, id: generateCustomId(sourceQuestion.id), isCustom: true, isSupabaseQuestion: false, sourceId: sourceQuestion.id };
  }

  // ---- Draft paper — now Supabase-backed ----

  async function ensureDraftPaperExists() {
    if (draftPaperId) return draftPaperId;
    const paper = await createPaper({ title: draftDetails.assessmentTitle || "Untitled paper", status: "draft" });
    setDraftPaperId(paper.id);
    return paper.id;
  }

  function isInDraft(questionId) {
    return draftQuestions.some((q) => q.id === questionId);
  }

  async function addToDraft(question) {
    return runPaperAction("adding", async () => {
      if (isInDraft(question.id)) return true;
      const paperId = await ensureDraftPaperExists();
      // An existing paper can have position gaps after removals: append
      // after its highest position, not merely the current array length.
      const position = Math.max(-1, ...draftItems.map((item) => Number(item.position) || 0)) + 1;
      let item;
      if (question.isSupabaseQuestion && !question.isCustom) {
        const questionVersionId = await resolveLatestVersionId(question.id);
        if (!questionVersionId) throw new Error("This question has no available saved version.");
        item = await addItem(paperId, { position, questionVersionId, marksOverride: null });
      } else {
        const { paperItemId: _paperItemId, ...snapshot } = question;
        item = await addItem(paperId, { position, customQuestion: snapshot, marksOverride: null });
      }
      setDraftItems((prev) => [...prev, item]);
      setDraftQuestions((prev) => [...prev, { ...question, paperItemId: item.id }]);
      return true;
    });
  }

  async function removeFromDraft(questionId) {
    return runPaperAction("removing", async () => {
      const target = draftQuestions.find((q) => q.id === questionId);
      if (!target?.paperItemId) return false;
      await removeItem(target.paperItemId);
      setDraftQuestions((prev) => prev.filter((q) => q.id !== questionId));
      setDraftItems((prev) => prev.filter((i) => i.id !== target.paperItemId));
      return true;
    });
  }

  async function updateDraftQuestion(id, patch) {
    return runPaperAction("updating", async () => {
      const target = draftQuestions.find((q) => q.id === id);
      if (!target?.paperItemId) return false;
      const rawItem = draftItems.find((item) => item.id === target.paperItemId);
      if (!rawItem) return false;
      // Canonical items never change pinned content. Existing personal
      // snapshots can be edited using the same authorized paper-item row.
      if (!rawItem.question_version_id && rawItem.custom_question) {
        const { paperItemId: _paperItemId, ...snapshot } = { ...target, ...patch };
        await updateCustomItem(target.paperItemId, snapshot);
        setDraftItems((prev) => prev.map((i) => i.id === target.paperItemId ? { ...i, custom_question: snapshot, marks_override: null } : i));
        setDraftQuestions((prev) => prev.map((q) => q.id === id ? { ...snapshot, paperItemId: target.paperItemId } : q));
      } else if (patch.marks != null) {
        await updateItemMarksOverride(target.paperItemId, patch.marks);
        setDraftQuestions((prev) => prev.map((q) => q.id === id ? { ...q, marks: patch.marks } : q));
      }
      return true;
    });
  }

  async function reorderDraft(fromIndex, toIndex) {
    return runPaperAction("reordering", async () => {
      if (fromIndex === toIndex || !draftQuestions[fromIndex] || !draftQuestions[toIndex]) return false;
      const nextQuestions = [...draftQuestions];
      const [moved] = nextQuestions.splice(fromIndex, 1);
      nextQuestions.splice(toIndex, 0, moved);
      const orderedIds = nextQuestions.map((q) => q.paperItemId);
      if (orderedIds.some((id) => !id)) throw new Error("A paper item could not be identified.");
      try {
        await reorderItems(orderedIds);
      } catch (err) {
        // A multi-row update can partially succeed. Reload server order,
        // never present a failed reorder as saved.
        try {
          const result = await getPaperItems(draftPaperId);
          setDraftQuestions(result.questions); setDraftItems(result.items);
        } catch { setPaperReady(false); }
        throw err;
      }
      setDraftQuestions(nextQuestions);
      setDraftItems((prev) => orderedIds.map((id, position) => ({ ...prev.find((i) => i.id === id), position })));
      return true;
    });
  }

  async function clearDraft() {
    return runPaperAction("clearing", async () => {
      // Sequential removal keeps the visible list aligned with confirmed
      // server results even if a later deletion fails.
      for (const item of draftItems) {
        await removeItem(item.id);
        setDraftItems((prev) => prev.filter((i) => i.id !== item.id));
        setDraftQuestions((prev) => prev.filter((q) => q.paperItemId !== item.id));
      }
      return true;
    });
  }

  function updateDraftDetails(patch) {
    setDraftDetails((prev) => ({ ...prev, ...patch }));
  }

  // ---- My Papers ----

  async function saveCurrentPaper(title) {
    return runPaperAction("saving", async () => {
      if (!draftQuestions.length) return false;
      const paperId = await ensureDraftPaperExists();
      const nextTitle = title || draftDetails.assessmentTitle || "Untitled paper";
      await updatePaperMeta(paperId, { title: nextTitle, status: "saved" });
      // The save succeeded. Keep a truthful saved entry even if refreshing
      // the full list is temporarily unavailable.
      const savedItem = { id: paperId, title: nextTitle, questions: draftQuestions, created_at: myPapers.find((p) => p.id === paperId)?.created_at ?? new Date().toISOString() };
      setMyPapers((prev) => [savedItem, ...prev.filter((p) => p.id !== paperId)]);
      setDraftPaperId(null);
      setDraftQuestions([]);
      setDraftItems([]);
      try { setMyPapers(await listSavedPapers()); }
      catch { setPaperError("Paper saved, but the library could not refresh. Reopen Question Builder to refresh."); }
      return true;
    });
  }

  async function updateSavedPaper(id, patch) {
    return runPaperAction("updating", async () => {
      await updatePaperMeta(id, patch);
      setMyPapers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      return true;
    });
  }

  async function deleteSavedPaper(id) {
    return runPaperAction("deleting", async () => {
      await deletePaper(id);
      setMyPapers((prev) => prev.filter((p) => p.id !== id));
      if (draftPaperId === id) {
        setDraftPaperId(null); setDraftQuestions([]); setDraftItems([]);
      }
      return true;
    });
  }

  async function duplicateSavedPaper(id) {
    return runPaperAction("duplicating", async () => {
      const copy = await duplicatePaper(id);
      setMyPapers((prev) => [copy, ...prev]);
      return true;
    });
  }

  async function loadPaperIntoDraft(id) {
    return runPaperAction("opening", async () => {
      const { questions, items, paper } = await getPaperItems(id);
      if (!paper) throw new Error("This paper is unavailable.");
      setDraftPaperId(id);
      setDraftQuestions(questions);
      setDraftItems(items);
      setDraftDetails((prev) => ({ ...prev, assessmentTitle: paper.title ?? "" }));
      return true;
    });
  }

  const value = {
    sampleQuestions,
    loadingQuestions,
    questionError,
    retryQuestions: () => setBankAttempt((n) => n + 1),
    myQuestions,
    myPapers,
    draft: { questions: draftQuestions, details: draftDetails },
    loadingPaper,
    paperError,
    paperReady,
    paperBusy,
    retryPapers: () => setPaperAttempt((n) => n + 1),
    dismissPaperError: () => setPaperError(null),
    draftTotalMarks: calcTotalMarks(draftQuestions),
    allQuestions,
    getQuestionById,
    addMyQuestion,
    updateMyQuestion,
    deleteMyQuestion,
    createEditableCopy,
    isInDraft,
    addToDraft,
    removeFromDraft,
    updateDraftQuestion,
    reorderDraft,
    clearDraft,
    updateDraftDetails,
    saveCurrentPaper,
    updateSavedPaper,
    deleteSavedPaper,
    duplicateSavedPaper,
    loadPaperIntoDraft,
  };

  return <QBuilderContext.Provider value={value}>{children}</QBuilderContext.Provider>;
}

export function useQBuilder() {
  const ctx = useContext(QBuilderContext);
  if (!ctx) throw new Error("useQBuilder must be used within a QBuilderProvider");
  return ctx;
}
