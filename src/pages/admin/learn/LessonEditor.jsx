import { canStudentAccessQuestionLevel, filterSyllabusCodesForStudent } from "../../../lib/learnLevelAccess.js";
import { useAccessConfig } from "../../../lib/access/AccessConfigContext.jsx";
import LessonMediaAdmin from "./editor/LessonMediaAdmin.jsx";
import { LessonModeNav, LessonMediaContent, useLessonMedia, lessonModeIds, relatedSimulations } from "../../../components/learn/LessonMediaModes.jsx";
import NumericMarkingSettings from "../../../components/answer/NumericMarkingSettings.jsx";
import { numericRangeProblem } from "../../../lib/numericRange.js";
import MultipartEditor,{multipartWarnings,numericPartProblems} from "../../../components/answer/MultipartEditor.jsx";
import { ProtectedImage } from "../../../components/image-viewer/ProtectedMedia.jsx";
import { useState, useEffect, useRef, Fragment } from "react";
import { useParams, useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
  ChevronLeft, Plus, Loader2, Copy, Eye, Trash2, Search, X, ArrowUp, ArrowDown, Pencil, Undo2, Redo2, SlidersHorizontal, ChevronsUpDown, ChevronsDownUp, Users, UserX,
} from "lucide-react";
import { getFlatParentTopics } from "../../../data/learnCmsCurriculum.js";
import {
  getLesson, createLesson, updateLesson, publishLesson, saveLessonAsDraft,
  listBlocks, createBlock, updateBlock, deleteBlock, reorderBlocks,
  listCheckQuestions, addCheckQuestion, addManualCheckQuestion, updateManualCheckQuestion,
  removeCheckQuestion, reorderCheckQuestions, getAdminManualCheckSecret,
} from "../../../lib/learnContentService.js";
import { listQuestions } from "../../../lib/questionBankService.js";
import { resolveLatestVersionIds } from "../../../lib/canonicalQuestions.js";
import { BLOCK_TYPES, BlockEditor, getLearnBlockDisplayLabel, SIMULATION_REGISTRY } from "../../../data/learnBlockRegistry.jsx";
import LearnBlockRenderer from "../../../components/learn/LearnBlockRenderer.jsx";
import CheckYourUnderstanding from "../../../components/learn/CheckYourUnderstanding.jsx";
import { learnCheckStimulus } from "../../../lib/learnCheckQuestion.js";
import { adminReturnState, useAdminBack, useRegisterAdminBack } from "../../../lib/adminNavigation.jsx";
import DeleteLearnLessonDialog from "../../../components/admin/DeleteLearnLessonDialog.jsx";
import Button from "../../../components/ui/Button.jsx";
import LearnMediaInput from "../../../components/admin/LearnMediaInput.jsx";
import EquationFriendlyField, { pasteEquationFriendly } from "../../../components/admin/EquationFriendlyField.jsx";
import { splitLearnBlocksIntoPages, splitLearnReadingPages } from "../../../lib/learnPagination.js";
import { useAuth } from "../../../context/AuthContext.jsx";
import { saveLearnDraft, loadLearnDraft, clearLearnDraft } from "../../../lib/learnAdminDraft.js";
import { useSessionState, sessionKey } from "../../../lib/sessionState.js";
import { hashString } from "../../../lib/draftStore.js";
import { loadLearnAuthorDefaults, saveLearnAuthorDefaults } from "../../../lib/learnAuthorDefaults.js";
import { filterBlocksForStudent } from "../../../lib/learnLevelAccess.js";
import LearnBlocksLayout from "../../../components/learn/LearnBlocksLayout.jsx";
import BlockWorkspace from "./editor/BlockWorkspace.jsx";
import BlockTagsReview from "./BlockTagsReview.jsx";
import { rowSummary, BLOCK_TONES } from "./editor/editorUtils.js";
import { CompactList, CompactRow } from "../../../components/admin/CompactRow.jsx";
import LessonDetails from "./editor/LessonDetails.jsx";
import AddBlockMenu from "./editor/AddBlockMenu.jsx";
import BlockInlinePreview from "./editor/BlockInlinePreview.jsx";
import * as BL from "../../../lib/blockLayout.js";
import * as BC from "../../../lib/blockCanvas.js";
import { runLayoutOp, applyDrop, blockLabel, snapshotLayouts, applySnapshot, diffForPersist, makePersisted, keepLayout, stripLayout, layoutKey, describeBlock } from "../../../lib/blockLayoutOps.js";
import { extractMetaRow, getBlockMeta, setBlockMeta, normalizeMeta } from "../../../lib/learnMeta.js";
import { makeTemplate, loadLibrary, saveLibrary } from "../../../lib/learnReuse.js";
import { saveLessonMeta } from "../../../lib/learnReuseService.js";

const inputCls = "w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-indigo)] focus:outline-none";
const labelCls = "mb-1 block text-xs font-medium text-[var(--color-ink-soft)]";

export default function LessonEditor() {
  const { pageId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const isNew = !pageId;
  const parentTopics = [{ id: "__welcome__", label: "Welcome Page", sectionLabel: "Learn" }, ...getFlatParentTopics()];

  const [form, setForm] = useState({
    parentTopic: searchParams.get("parentTopic") || parentTopics[0]?.id || "",
    lessonCode: "", syllabusCodes: [], title: "", level: "SL/HL", displayOrder: null, displayOrderSl: null, displayOrderHl: null,
  });
  const [status, setStatus] = useState("draft");
  const [blocks, setBlocks] = useState([]);
  const [checkQuestions, setCheckQuestions] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [loadError,setLoadError]=useState("");
  const [loadRetry,setLoadRetry]=useState(0);
  const [formHydrated, setFormHydrated] = useState(isNew);
  const [saving, setSaving] = useState(false);
  const saveLock=useRef(false);
  const createdPageRef=useRef(null);
  const [error, setError] = useState(null);
  const [addMenu, setAddMenu] = useState(null); // null | "header" | "end" | { afterId }
  // Panel/preview state persists in sessionStorage per lesson, so a reload (or
  // navigating away and back) reopens the same preview/panels. Live tab
  // switches never reset any of this in the first place (nothing remounts).
  const uiKey = (name) => user?.id ? sessionKey("admin-learn", user.id, pageId || "new", name) : null;
  const [previewing, setPreviewing] = useSessionState(uiKey("previewing"), false,{validate:v=>typeof v==="boolean"});
  const [previewMode,setPreviewMode]=useState("read");
  const [previewPage, setPreviewPage] = useSessionState(uiKey("previewPage"), 0,{validate:v=>Number.isInteger(v)&&v>=0});
  const [previewLevel, setPreviewLevel] = useSessionState(uiKey("previewLevel"), "SL",{validate:v=>["SL","HL"].includes(v)});
  // compact list: which rows show their inline preview (eye), the snapshot "Expand all" came from (a second click restores it), details strip
  const [previewIds, setPreviewIds] = useState(() => new Set());
  const expandSnapshot = useRef(null);
  const [detailsOpen, setDetailsOpen] = useSessionState(uiKey("details"), isNew);
  const [expandedBlockId, setExpandedBlockId] = useState(null);
  const [currentPageId, setCurrentPageId] = useState(pageId ?? null);
  const [showDesignDefaults, setShowDesignDefaults] = useSessionState(uiKey("designDefaults"), false);
  const [authorDefaults, setAuthorDefaults] = useState(() => loadLearnAuthorDefaults(user?.id));
  const serverFormRef = useRef(null);
  const [serverFormBase, setServerFormBase] = useState(null);
  const [formDraftNotice, setFormDraftNotice] = useState(null); // "restored" | "skipped" | null
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const [, setHistoryTick] = useState(0);
  const suppressHistory = useRef(false);
  // Flexible layout (content.layout, see src/lib/blockLayout.js). blocksRef always holds the latest block
  // list so keyboard repeats and debounced saves never read a stale render; persistedRef is what the
  // database is known to contain, so only real layout/order changes are written.
  const blocksRef = useRef([]);
  useEffect(() => { blocksRef.current = blocks; }, [blocks]);
  const groupSeq = useRef(0);
  const flushLayoutRef = useRef(null);
  const persistedRef = useRef(makePersisted([]));
  const flushTimer = useRef(null);
  const layoutPending = useRef(false);
  const [live, setLive] = useState({ text: "", n: 0 });
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  // The simple vertical list of blocks is THE editor. The tile / canvas workspace (./editor/*) is kept on disk but is not
  // linked from anywhere in the UI; it can only be opened by adding ?editor=layout to the URL (see docs/FLEXIBLE_EDITOR.md).
  const showWorkspace = searchParams.get("editor") === "layout";
  const useClassic = !showWorkspace;
  const focusBlockId = searchParams.get("block");
  const [viewPref, setViewPref] = useState(() => { try { return localStorage.getItem("elab:learn-editor-view") === "canvas" ? "canvas" : "classic"; } catch { return "classic"; } });
  const [editSection, setEditSection] = useState(null);
  const [lessonMeta, setLessonMeta] = useState(() => normalizeMeta({}));
  const metaRowRef = useRef(null);
  const metaTimer = useRef(null);
  const [library, setLibrary] = useState(() => loadLibrary());
  const canvasMode = blocks.length > 0 ? BC.isCanvas(blocks) : viewPref === "canvas";
  // arrangement-aware helpers (canvas lessons use blockCanvas, classic lessons use blockLayout)
  // The plain list only ever changes ORDER: it never rewrites another block's content.layout / content.ui. The workspace
  // (?editor=layout) keeps using the layout-aware helpers.
  const insertAfterAny = (list, row, afterId) => {
    if (!showWorkspace) {
      const base = { ...row, content: row.content && typeof row.content === "object" ? stripLayout(row.content) : {} };
      const next = [...list]; const at = afterId ? next.findIndex((b) => b.id === afterId) : -1;
      next.splice(at < 0 ? next.length : at + 1, 0, base);
      return next;
    }
    return BC.isCanvas(list) ? BC.insertAfter(list, row, afterId) : BL.insertAfter(list, row, afterId);
  };
  const removeAny = (list, id) => (!showWorkspace ? list.filter((b) => b.id !== id) : BC.isCanvas(list) ? BC.removeBlock(list, id) : BL.removeBlock(list, id));
  const announce = (text) => setLive((p) => ({ text, n: p.n + 1 }));

  useEffect(() => { setAuthorDefaults(loadLearnAuthorDefaults(user?.id)); }, [user?.id]);
  function updateAuthorDefaults(patch) {
    const next = { ...authorDefaults, ...patch };
    setAuthorDefaults(next);
    saveLearnAuthorDefaults(user?.id, next);
  }
  function pushHistory(entry) {
    if (suppressHistory.current) return;
    undoStack.current = [...undoStack.current.slice(-99), entry];
    redoStack.current = [];
    setHistoryTick((n) => n + 1);
  }

  useEffect(() => {
    if (isNew) return;
    if(createdPageRef.current===pageId){createdPageRef.current=null;return;}
    let live=true;
    setLoading(true);setLoadError("");setFormHydrated(false);
    Promise.all([getLesson(pageId), listBlocks(pageId), listCheckQuestions(pageId)])
      .then(([lesson, blockRows, checkRows]) => {
        if(!live)return;
        if(!lesson||lesson.id!==pageId)throw new Error("Lesson unavailable.");
        setCurrentPageId(pageId);setExpandedBlockId(null);setFormDraftNotice(null);
        const serverForm = { parentTopic: lesson.parent_topic, lessonCode: lesson.lesson_code, syllabusCodes: lesson.syllabus_codes ?? [], title: lesson.title, level: lesson.level, displayOrder: lesson.display_order, displayOrderSl: lesson.display_order_sl, displayOrderHl: lesson.display_order_hl };
        // Resume any unsaved settings-form edits and the expanded block
        // from before a temporary trip to another Admin tab — only if
        // the remembered draft is genuinely for THIS lesson; a draft for
        // a different lesson (or a stale one from a prior session) is
        // never applied here.
        const draft = user?.id ? loadLearnDraft(user.id) : null;
        serverFormRef.current = serverForm;
        setServerFormBase(serverForm);
        if (draft && draft.pageId === pageId && draft.formDraft) {
          if (draft.expandedBlockId) setExpandedBlockId(draft.expandedBlockId);
          // Only apply the remembered settings edits if the SAVED lesson is
          // still the one they were based on -- never resurrect an old form
          // over settings that were saved since (e.g. from another device).
          const baseUnchanged = !draft.baseHash || draft.baseHash === hashString(JSON.stringify(serverForm));
          const hasEdits = JSON.stringify({ ...serverForm, ...draft.formDraft }) !== JSON.stringify(serverForm);
          if (baseUnchanged) {
            setForm({ ...serverForm, ...draft.formDraft });
            if (hasEdits) setFormDraftNotice("restored");
          } else {
            setForm(serverForm);
            if (hasEdits) setFormDraftNotice("skipped");
          }
        } else {
          setForm(serverForm);
        }
        setStatus(lesson.status);
        const split = extractMetaRow(blockRows);
        metaRowRef.current = split.metaRow;
        setLessonMeta(split.meta);
        setBlocks(split.blocks);
        blocksRef.current = split.blocks;
        persistedRef.current = makePersisted(split.blocks);
        setCheckQuestions(checkRows);
        setFormHydrated(true);
      })
      .catch((err) => {if(live)setLoadError(err.message || "Couldn't load this lesson.");})
      .finally(() => {if(live)setLoading(false);});
    return()=>{live=false;};
  }, [pageId, isNew, user?.id, loadRetry]);

  // Persists the current lesson id, expanded block, and settings-form
  // draft to sessionStorage on every change — cheap client-side writes
  // only, never Supabase. This is what lets a temporary trip to another
  // Admin tab and back restore exactly where the admin left off.
  useEffect(() => {
    if (!user?.id || !currentPageId || !formHydrated || (!isNew&&currentPageId!==pageId)) return;
    saveLearnDraft(user.id, { pageId: currentPageId, expandedBlockId, formDraft: form, baseHash: serverFormRef.current ? hashString(JSON.stringify(serverFormRef.current)) : null });
  }, [user?.id, currentPageId, pageId, isNew, expandedBlockId, form, formHydrated]);

  // Scrolls the restored block into view once the lesson has finished
  // loading — "practical" best-effort focus restoration, not required to
  // be pixel-perfect.
  useEffect(() => {
    if (loading || !expandedBlockId) return;
    const el = document.getElementById("block-content-editor") || document.getElementById(`learn-block-${expandedBlockId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [loading, expandedBlockId]);

  const formDirty = Boolean(serverFormBase) && JSON.stringify(form) !== JSON.stringify(serverFormBase);
  const returnToList = useAdminBack(`/admin/learn-content?topic=${encodeURIComponent(serverFormBase?.parentTopic || form.parentTopic || "")}&flow=${(serverFormBase?.level || form.level) === "HL" ? "HL" : "SL"}`);
  async function leaveEditor() {
    if(loadError||(!isNew&&!formHydrated)){returnToList();return;}
    if (saving || deleting) return;
    if (previewing) { setPreviewing(false); return; }
    if (!currentPageId && form.title.trim() && !window.confirm("Leave this new lesson without saving it?")) return;
    if (formDirty && !window.confirm("Return without saving lesson details? Your current settings draft can be resumed if you reopen this lesson.")) return;
    await flushLayoutRef.current?.();
    if (layoutPending.current) return;
    try { if (currentPageId) await flushLessonMeta(currentPageId); }
    catch (err) { setError(err.message || "Could not save lesson tags."); return; }
    if (!formDirty && user?.id) clearLearnDraft(user.id);
    returnToList();
  }
  useRegisterAdminBack(leaveEditor);
  async function openOverview() {
    await flushLayoutRef.current?.();
    if (layoutPending.current) return;
    if (currentPageId) { try { await flushLessonMeta(currentPageId); } catch (err) { setError(err.message || "Could not save lesson tags."); return; } }
    if (!formDirty && user?.id) clearLearnDraft(user.id);
    navigate("/admin/learn-content/overview", { state: adminReturnState(location) });
  }

  useEffect(() => {
    if (!formDirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [formDirty]);

  useEffect(() => {
    const warn = (e) => { if (!layoutPending.current) return; e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); if (layoutPending.current) flushLayoutRef.current?.(); };
  }, []);

  // ---- layout persistence (debounced; flushed before Save/Publish and on leaving the page) ----
  async function flushLayout() {
    clearTimeout(flushTimer.current);
    const list = blocksRef.current;
    const { orderChanged, changed, ids } = diffForPersist(persistedRef.current, list);
    if (!orderChanged && changed.length === 0) { layoutPending.current = false; return; }
    try {
      await Promise.all(changed.map((b) => updateBlock(b.id, { content: b.content })));
      if (orderChanged) await reorderBlocks(ids);
      persistedRef.current = makePersisted(list);
      if (blocksRef.current === list) layoutPending.current = false;
    } catch (err) {
      setError(err.message || "Couldn't save the layout change. It will be retried on the next change.");
    }
  }
  useEffect(() => { flushLayoutRef.current = flushLayout; });
  function scheduleFlush() {
    layoutPending.current = true;
    clearTimeout(flushTimer.current);
    flushTimer.current = setTimeout(() => flushLayoutRef.current?.(), 400);
  }
  function commitBlocks(next) {
    blocksRef.current = next;
    setBlocks(next);
    scheduleFlush();
  }
  const persistedAdd = (b) => { const p = persistedRef.current; p.order = [...p.order.filter((x) => x !== b.id), b.id]; p.layouts.set(b.id, layoutKey(b)); };
  const persistedRemove = (id) => { const p = persistedRef.current; p.order = p.order.filter((x) => x !== id); p.layouts.delete(id); };

  async function ensurePageExists() {
    if (currentPageId) {
      const row = await updateLesson(currentPageId, form);
      return { id: currentPageId, savedForm: { ...form, displayOrder: row.display_order, displayOrderSl: row.display_order_sl, displayOrderHl: row.display_order_hl } };
    }
    const created = await createLesson(form);
    createdPageRef.current=created.id;setCurrentPageId(created.id);
    setForm((prev) => ({ ...prev, displayOrder: created.display_order, displayOrderSl: created.display_order_sl, displayOrderHl: created.display_order_hl }));
    navigate(`/admin/learn-content/${created.id}`, { replace: true, state: location.state });
    return { id: created.id, savedForm: { ...form, displayOrder: created.display_order, displayOrderSl: created.display_order_sl, displayOrderHl: created.display_order_hl } };
  }

  async function flushLessonMeta(id) {
    if (!metaTimer.current) return;
    clearTimeout(metaTimer.current); metaTimer.current = null;
    metaRowRef.current = await saveLessonMeta(id, lessonMeta, metaRowRef.current?.id ?? null);
  }
  async function handleSaveDraft() {
    if(saveLock.current)return;
    saveLock.current=true;setSaving(true);
    setError(null);
    try {
      await flushLayout();
      if(layoutPending.current)throw new Error("The lesson layout has unsaved changes. Retry saving before continuing.");
      const { id, savedForm } = await ensurePageExists();
      await flushLessonMeta(id);
      await saveLessonAsDraft(id);
      serverFormRef.current = savedForm;
      setServerFormBase(savedForm);
      setStatus("draft");
      if (user?.id) clearLearnDraft(user.id); // now safely persisted — no unsaved draft to protect
    } catch (err) {
      setError(err.message || "Couldn't save this lesson.");
    } finally {
      saveLock.current=false;setSaving(false);
    }
  }

  async function handlePublish() {
    if(saveLock.current)return;
    saveLock.current=true;setSaving(true);
    setError(null);
    try {
      await flushLayout();
      if(layoutPending.current)throw new Error("The lesson layout has unsaved changes. Retry saving before continuing.");
      const { id, savedForm } = await ensurePageExists();
      await flushLessonMeta(id);
      const published = await publishLesson(id);
      serverFormRef.current = savedForm;
      setServerFormBase(savedForm);
      setStatus(published.status);
      if (user?.id) clearLearnDraft(user.id);
    } catch (err) {
      setError(err.message || "Couldn't publish this lesson.");
    } finally {
      saveLock.current=false;setSaving(false);
    }
  }

  function initialContentFor(blockType) {
    let initialContent = { ...BLOCK_TYPES[blockType].defaultContent, audience: "both" };
    if (blockType === "image") initialContent = { ...initialContent, width: authorDefaults.imageWidth, alignment: authorDefaults.imageAlignment };
    if (blockType === "video") initialContent = { ...initialContent, width: authorDefaults.videoWidth, alignment: authorDefaults.videoAlignment };
    return initialContent;
  }

  // Creates the blocks on the server (appended at the end, like always), then arranges them locally:
  // after `afterId`'s row, or at a drop `target` ({ id, zone }); layout + order are persisted by the debounced flush.
  async function createAndPlace(types, { afterId = null, target = null, spans = null, contents = null } = {}) {
    if (!currentPageId) { setError("Save this lesson as a draft first, then add blocks."); return null; }
    if (types.includes("check_understanding") && blocksRef.current.some((b) => b.block_type === "check_understanding")) {
      setError("This lesson already has a Check Your Understanding block. Move the existing block to the position you want.");
      return null;
    }
    setError(null);
    try {
      const created = [];
      const group = `g${groupSeq.current += 1}`;
      for (const type of types) {
        const row = await createBlock(currentPageId, { blockType: type, content: contents?.[created.length] ?? initialContentFor(type), position: blocksRef.current.length + created.length });
        created.push(row);
        persistedAdd(row);
        pushHistory({ type: "add", block: row, group: types.length > 1 ? group : undefined });
      }
      const before = blocksRef.current;
      let next = before; let anchor = afterId;
      for (const row of created) { next = insertAfterAny(next, row, anchor); anchor = row.id; }
      if (target && created.length) {
        const zone = target.zone === "left" || target.zone === "right" ? (spans ? "after" : target.zone) : target.zone;
        next = target.zone === "end" || !target.id ? next : applyDrop(next, created[0].id, target.id, zone);
      }
      if (spans && created.length > 1) {
        if (BC.isCanvas(next)) {
          const ids = created.map((r) => r.id);
          const gr0 = BC.placements(next).find((p) => p.id === ids[0]).gr;
          ids.forEach((id, i) => { next = BC.resizeTo(next, id, { span: spans[i] }); });
          let col = 1;
          ids.forEach((id, i) => { next = BC.moveTo(next, id, col, gr0, { collision: "push" }); col += spans[i]; });
        } else next = BL.applyPresetRow(next, created.map((r) => r.id), spans);
      }
      commitBlocks(next);
      if (!contents) setExpandedBlockId(created[0]?.id ?? null);
      announce(`${created.length > 1 ? "Blocks" : blockLabel(created[0])} added. ${describeBlock(next, created[0]?.id)}.`);
      return created;
    } catch (err) {
      setError(err.message || "Couldn't add the block.");
      return null;
    }
  }
  const handleAddBlock = (blockType, afterId = null, target = null) => { setAddMenu(null); return createAndPlace([blockType], { afterId, target }); };
  const handleAddPreset = (key, afterId = null, target = null) => {
    const preset = BL.LAYOUT_PRESETS[key];
    return preset ? createAndPlace(preset.types, { afterId, target, spans: preset.spans }) : null;
  };

  async function handleUpdateBlockContent(blockId, incoming, opts = {}) {
    const before = blocks.find((b) => b.id === blockId)?.content;
    // the block editors know nothing about arrangement: keep layout / preview height (and metadata unless the caller changed it)
    const content = { ...incoming };
    for (const key of opts.metaEdit ? ["layout", "ui"] : ["layout", "ui", "meta"]) if (!(key in incoming) && before?.[key] !== undefined) content[key] = before[key];
    if (before && JSON.stringify(before) !== JSON.stringify(content)) pushHistory({ type: "content", blockId, before, after: content });
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, content } : b)));
    persistedRef.current.layouts.set(blockId, layoutKey(content));
    await updateBlock(blockId, { content });
  }

  async function handleToggleVisible(block) {
    if (!block) return;
    const visible = !block.visible;
    pushHistory({ type: "visibility", blockId: block.id, before: block.visible, after: visible });
    setBlocks((prev) => prev.map((b) => (b.id === block.id ? { ...b, visible } : b)));
    await updateBlock(block.id, { visible });
    announce(`${blockLabel(block)} ${visible ? "shown" : "hidden from students"}.`);
  }

  async function handleDuplicate(block) {
    if (!block) return;
    if (block.block_type === "check_understanding") {
      setError("A lesson can contain one Check Your Understanding block. Move the existing block instead of duplicating it.");
      return;
    }
    try {
      const created = await createBlock(currentPageId, { blockType: block.block_type, content: showWorkspace ? block.content : stripLayout(block.content), position: blocksRef.current.length });
      persistedAdd(created);
      pushHistory({ type: "add", block: created });
      commitBlocks(insertAfterAny(blocksRef.current, created, block.id));
      announce(`${blockLabel(block)} duplicated.`);
    } catch (err) {
      setError(err.message || "Couldn't duplicate the block.");
    }
  }

  // ---- review / reuse metadata ----
  function handleBlockMeta(blockId, patch) {
    const block = blocksRef.current.find((b) => b.id === blockId);
    if (!block) return;
    const next = setBlockMeta(block, patch);
    return handleUpdateBlockContent(blockId, next.content, { metaEdit: true });
  }
  function updateLessonMeta(patch) {
    const next = normalizeMeta({ ...lessonMeta, ...patch });
    setLessonMeta(next);
    if (!currentPageId) return;
    clearTimeout(metaTimer.current);
    metaTimer.current = setTimeout(async () => {
      metaTimer.current = null;
      try { const row = await saveLessonMeta(currentPageId, next, metaRowRef.current?.id ?? null); metaRowRef.current = row; } catch (err) { setError(err.message || "Couldn't save the lesson tags."); }
    }, 500);
  }

  // ---- arrangement view (Classic <-> Canvas): converts the whole lesson, content untouched, one undo step ----
  function handleView(view) {
    try { localStorage.setItem("elab:learn-editor-view", view); } catch { /* ignore */ }
    setViewPref(view);
    const cur = blocksRef.current;
    if (!cur.length || (view === "canvas") === BC.isCanvas(cur)) return;
    const next = view === "canvas" ? BC.toCanvas(cur) : BC.toClassic(cur);
    pushHistory({ type: "layout", before: snapshotLayouts(cur), after: snapshotLayouts(next) });
    commitBlocks(next);
    announce(`${view === "canvas" ? "Canvas" : "Classic"} view. ${cur.length} blocks kept.`);
  }

  // ---- block library (templates kept in this browser; export/import moves them) ----
  function saveTemplate(name, ids) {
    try {
      const list = ids.map((id) => blocksRef.current.find((b) => b.id === id)).filter(Boolean);
      const ordered = BC.isCanvas(blocksRef.current) ? BC.readingOrder(list) : blocksRef.current.filter((b) => ids.includes(b.id));
      const tpl = makeTemplate(name, ordered);
      const next = [tpl, ...library]; setLibrary(next); saveLibrary(next);
      announce(`Saved "${tpl.name}" to the block library.`);
    } catch (err) { setError(err.message); }
  }
  const importTemplates = (tpls) => { const ids = new Set(library.map((t) => t.id)); const next = [...tpls.filter((t) => !ids.has(t.id)), ...library]; setLibrary(next); saveLibrary(next); };
  const deleteTemplate = (id) => { const next = library.filter((t) => t.id !== id); setLibrary(next); saveLibrary(next); };
  function insertTemplate(tpl, afterId) {
    return createAndPlace(tpl.blocks.map((b) => b.block_type), { afterId, contents: tpl.blocks.map((b) => ({ ...JSON.parse(JSON.stringify(b.content)), audience: b.content.audience ?? "both" })) });
  }

  async function handleDelete(blockId) {
    const index = blocksRef.current.findIndex((b) => b.id === blockId);
    const deleted = blocksRef.current[index];
    if (deleted) pushHistory({ type: "delete", block: { ...deleted, content: stripLayout(deleted.content) }, index });
    commitBlocks(removeAny(blocksRef.current, blockId));
    persistedRemove(blockId);
    if (expandedBlockId === blockId) setExpandedBlockId(null);
    await deleteBlock(blockId);
    if (deleted) announce(`${blockLabel(deleted)} deleted. Undo is available.`);
  }

  // Plain list: swap with the neighbour. Only the order changes (content.layout / content.ui of every block stay as saved).
  function handleMove(blockId, dir) {
    const cur = blocksRef.current;
    const i = cur.findIndex((b) => b.id === blockId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cur.length) return;
    const next = [...cur]; [next[i], next[j]] = [next[j], next[i]];
    pushHistory({ type: "reorder", beforeIds: cur.map((b) => b.id), afterIds: next.map((b) => b.id) });
    commitBlocks(next);
    announce(`${blockLabel(cur[i])} moved ${dir < 0 ? "up" : "down"}.`);
  }

  // ---- layout intents from the workspace ----
  function handleLayoutOp(name, id, arg) {
    const cur = blocksRef.current;
    const r = runLayoutOp(cur, name, id, arg);
    if (r.changed) {
      pushHistory({ type: "layout", before: snapshotLayouts(cur), after: snapshotLayouts(r.blocks) });
      commitBlocks(r.blocks);
    }
    if (r.message) announce(r.message);
  }
  function handleDrop(payload, target) {
    if (payload.kind === "move") {
      const cur = blocksRef.current;
      const next = applyDrop(cur, payload.id, target.id, target.zone);
      const moved = cur.find((b) => b.id === payload.id);
      if (next !== cur) {
        pushHistory({ type: "layout", before: snapshotLayouts(cur), after: snapshotLayouts(next) });
        commitBlocks(next);
        announce(`${blockLabel(moved)} moved: ${describeBlock(next, payload.id)}.`);
      } else announce(`${blockLabel(moved)} could not be placed there.`);
    } else if (payload.kind === "new") handleAddBlock(payload.type, null, target);
    else if (payload.kind === "preset") handleAddPreset(payload.key, null, target);
  }

  // Drag & drop reorder (CompactList: HTML5 drag for the mouse, pointer events for touch / pen). from / to are indexes; `to` is the final index.
  function handleReorder(from, to) {
    const cur = blocksRef.current;
    if (from === to || from < 0 || to < 0 || from >= cur.length || to >= cur.length) return;
    const next = [...cur];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    pushHistory({ type: "reorder", beforeIds: cur.map((b) => b.id), afterIds: next.map((b) => b.id) });
    commitBlocks(next);
    announce(`${blockLabel(moved)} moved to position ${to + 1}.`);
  }
  // "Expand all" remembers what was open; clicking it again (now "Collapse all") puts everything back exactly as it was.
  function toggleAllPreviews() {
    const cur = blocksRef.current;
    if (cur.length && cur.every((b) => previewIds.has(b.id))) { setPreviewIds(expandSnapshot.current ?? new Set()); expandSnapshot.current = null; }
    else { expandSnapshot.current = new Set(previewIds); setPreviewIds(new Set(cur.map((b) => b.id))); }
  }

  async function applyHistory(entry, direction) {
    suppressHistory.current = true;
    try {
      if (entry.type === "layout") {
        commitBlocks(applySnapshot(blocksRef.current, direction === "undo" ? entry.before : entry.after));
      } else if (entry.type === "content") {
        const content = keepLayout(direction === "undo" ? entry.before : entry.after, blocksRef.current.find((b) => b.id === entry.blockId));
        setBlocks((prev) => prev.map((b) => b.id === entry.blockId ? { ...b, content } : b));
        await updateBlock(entry.blockId, { content });
      } else if (entry.type === "visibility") {
        const visible = direction === "undo" ? entry.before : entry.after;
        setBlocks((prev) => prev.map((b) => b.id === entry.blockId ? { ...b, visible } : b));
        await updateBlock(entry.blockId, { visible });
      } else if (entry.type === "reorder") {
        const ids = direction === "undo" ? entry.beforeIds : entry.afterIds;
        commitBlocks(ids.map((id) => blocksRef.current.find((b) => b.id === id)).filter(Boolean));
      } else if (entry.type === "add") {
        if (direction === "undo") {
          await deleteBlock(entry.block.id);
          persistedRemove(entry.block.id);
          commitBlocks(removeAny(blocksRef.current, entry.block.id));
        } else {
          const recreated = await createBlock(currentPageId, { blockType: entry.block.block_type, content: entry.block.content, position: entry.block.position ?? blocks.length });
          entry.block = recreated;
          persistedAdd(recreated);
          setBlocks((prev) => [...prev, recreated]);
        }
      } else if (entry.type === "delete") {
        if (direction === "undo") {
          const recreated = await createBlock(currentPageId, { blockType: entry.block.block_type, content: entry.block.content, position: entry.index });
          entry.block = recreated;
          persistedAdd(recreated);
          const next = [...blocksRef.current]; next.splice(Math.min(entry.index, next.length), 0, recreated);
          commitBlocks(next);
        } else {
          await deleteBlock(entry.block.id);
          persistedRemove(entry.block.id);
          commitBlocks(removeAny(blocksRef.current, entry.block.id));
        }
      }
    } finally { suppressHistory.current = false; setHistoryTick((n) => n + 1); }
  }
  // Entries created by one user action (e.g. a layout preset adds several blocks) share a `group` and undo/redo together.
  async function handleUndo() {
    const entry = undoStack.current.pop(); if (!entry) return;
    await applyHistory(entry, "undo"); redoStack.current.push(entry);
    while (entry.group && undoStack.current.at(-1)?.group === entry.group) { const e2 = undoStack.current.pop(); await applyHistory(e2, "undo"); redoStack.current.push(e2); }
    setHistoryTick((n) => n + 1);
    announce("Undone.");
  }
  async function handleRedo() {
    const entry = redoStack.current.pop(); if (!entry) return;
    await applyHistory(entry, "redo"); undoStack.current.push(entry);
    while (entry.group && redoStack.current.at(-1)?.group === entry.group) { const e2 = redoStack.current.pop(); await applyHistory(e2, "redo"); undoStack.current.push(e2); }
    setHistoryTick((n) => n + 1);
    announce("Redone.");
  }

  useEffect(() => {
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || (k !== "z" && k !== "y")) return;
      // Inside a text field / the Rich Text editor Ctrl+Z belongs to THAT
      // field's own history, not to block-level undo.
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) handleRedo(); else handleUndo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function handleAddCheckQuestion(question) {
    setError(null);
    const versionMap = await resolveLatestVersionIds([question.id]);
    const questionVersionId = versionMap[question.id];
    if (!questionVersionId) {
      // Never insert an unpinned assignment — matches the database's own
      // NOT NULL constraint on learn_check_questions.question_version_id,
      // enforced here too so the admin gets a clear, immediate reason
      // rather than a raw constraint-violation error from the insert.
      setError("Could not pin this question version. Please save/publish the canonical question first.");
      return;
    }
    const created = await addCheckQuestion(currentPageId, { questionId: question.id, questionVersionId, position: checkQuestions.length });
    setCheckQuestions((prev) => [...prev, created]);
  }

  async function handleRemoveCheckQuestion(item) {
    setCheckQuestions((prev) => prev.filter((q) => q.id !== item.id));
    await removeCheckQuestion(item);
  }

  async function handleAddManualQuestion(question) {
    setError(null);
    try {
      const created = await addManualCheckQuestion(currentPageId, question, checkQuestions.length);
      setCheckQuestions((prev) => [...prev, created]);
    } catch (err) {
      setError(err.message || "Could not add the manual question.");
      throw err;
    }
  }

  async function handleUpdateManualQuestion(item, question) {
    setError(null);
    try {
      const updated = await updateManualCheckQuestion(item.id, currentPageId, question);
      setCheckQuestions((prev) => prev.map((q) => q.id === item.id ? { ...q, ...updated } : q));
    } catch (err) {
      setError(err.message || "Could not update the manual question.");
      throw err;
    }
  }

  async function handleMoveCheckQuestion(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= checkQuestions.length) return;
    const next = [...checkQuestions];
    [next[index], next[target]] = [next[target], next[index]];
    next.forEach((item, i) => { item.position = i; });
    setCheckQuestions(next);
    try {
      await reorderCheckQuestions(next);
    } catch (err) {
      setError(err.message || "Could not reorder questions.");
    }
  }

  function renderBlockContentEditor(block) {
    return (
      <>
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2">
          <div>
            <p className="text-xs font-semibold text-[var(--color-ink)]">Block access</p>
            <p className="text-[11px] text-[var(--color-ink-faint)]">HL students always see SL content too.</p>
          </div>
          <select className="ml-auto rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-2 py-1.5 text-xs text-[var(--color-ink)]" value={block.content?.audience || "both"} onChange={(e) => handleUpdateBlockContent(block.id, { ...(block.content || {}), audience: e.target.value })}>
            <option value="both">SL + HL</option>
            <option value="hl">HL only</option>
          </select>
        </div>
        {block.block_type === "check_understanding" ? (
          <div className="rounded-md border border-[var(--color-indigo)]/25 bg-[var(--color-indigo-soft)] p-4">
            <div className="mb-3">
              <p className="text-sm font-bold text-[var(--color-ink)]">💡 Check Your Understanding</p>
              <p className="mt-0.5 text-xs text-[var(--color-ink-faint)]">Questions in this block appear under the student’s Practise tab. Add questions from the bank or create manual questions with an optional uploaded image. Existing positions and attempts are retained.</p>
            </div>
            <CheckQuestionPicker
              selected={checkQuestions}
              pageId={currentPageId}
              onAdd={handleAddCheckQuestion}
              onAddManual={handleAddManualQuestion}
              onUpdateManual={handleUpdateManualQuestion}
              onRemove={handleRemoveCheckQuestion}
              onMove={handleMoveCheckQuestion}
            />
          </div>
        ) : (
          <BlockEditor blockType={block.block_type} content={block.content} pageId={currentPageId} blockId={block.id} onChange={(content) => handleUpdateBlockContent(block.id, content)} />
        )}
      </>
    );
  }

  const { catalogue } = useAccessConfig();
  const previewMedia = useLessonMedia(currentPageId,previewLevel,user?.id,{enabled:!!currentPageId});
  if (loading) return <div role="status" className="flex min-h-[50vh] items-center justify-center gap-2 text-[var(--color-ink-soft)]"><Loader2 className="h-5 w-5 motion-safe:animate-spin" /> Loading lesson…</div>;
  if(loadError) return <div className="mx-auto max-w-xl px-5 py-10"><div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5"><h1 className="text-lg font-semibold">Could not load this lesson</h1><p role="alert" className="mt-2 text-sm text-[var(--color-coral)]">{loadError}</p><p className="mt-2 text-sm text-[var(--color-ink-soft)]">Nothing has been changed. Retry before editing.</p><div className="mt-4 flex flex-wrap gap-2"><Button onClick={()=>setLoadRetry(n=>n+1)}>Retry</Button><Button variant="secondary" onClick={returnToList}>Back to Learn Content</Button></div></div></div>;
  if(!isNew&&currentPageId!==pageId)return <div role="status" className="p-8 text-center text-sm text-[var(--color-ink-soft)]">Loading lesson…</div>;

  // The student-facing rendering of the lesson (levels, pages, layout) -- used by the full-page preview and the
  // workspace's Preview mode, so both go through exactly the code students get.
  function renderLessonPreview({ withChrome }) {
    const previewBlocks=filterBlocksForStudent(blocks.filter(b=>b.visible),previewLevel);
    const previewSimulations=relatedSimulations(catalogue,filterSyllabusCodesForStudent(form.syllabusCodes?.length?form.syllabusCodes:[form.lessonCode],previewLevel),previewBlocks);
    const actualMode=lessonModeIds.includes(previewMode)?previewMode:"read";
    const previewPages = splitLearnReadingPages(previewBlocks);
    const safePreviewPage = Math.min(previewPage, previewPages.length - 1);
    const activePreviewPage = previewPages[safePreviewPage];
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-amber)]">Preview as Student</p><div className="inline-flex rounded-md border border-[var(--color-line)] p-1">{["SL","HL"].map((level)=><button key={level} type="button" onClick={()=>{setPreviewLevel(level);setPreviewPage(0);}} className={`rounded px-2.5 py-1 text-xs font-semibold ${previewLevel===level?"bg-[var(--color-action-indigo)] text-white":"text-[var(--color-ink-soft)]"}`}>{level}</button>)}</div></div>
        {withChrome && <><p className="font-mono text-xs text-[var(--color-indigo)]">{form.lessonCode}</p>
        <h1 className="mt-1 font-content text-[2rem] leading-tight font-bold text-[var(--color-lesson-title)]">{form.title}</h1></>}
        <LessonModeNav mode={actualMode} onChange={setPreviewMode}/>
        {actualMode==="practise" && (previewBlocks.some(b=>b.block_type==="check_understanding")?<CheckYourUnderstanding key={"preview-"+currentPageId} pageId={currentPageId} checkQuestions={checkQuestions.filter(q=>canStudentAccessQuestionLevel(previewLevel,q?.question?.level||q?.level||"SL/HL"))} preview/>:<p className="mt-4 text-sm">No lesson check in this chapter.</p>)}
        {actualMode!=="practise"&&actualMode!=="read"&&<LessonMediaContent mode={actualMode} items={previewMedia.items} blocks={previewBlocks} simulations={previewSimulations} loading={previewMedia.loading} error={previewMedia.error} onRetry={previewMedia.retry} preview/>}
        {actualMode==="read"&&<>
        {previewPages.length > 1 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-[var(--color-line)] py-3">
            <div>
              <p className="text-xs font-semibold text-[var(--color-ink-soft)]">Page {safePreviewPage + 1} of {previewPages.length}</p>
              {activePreviewPage.label && <p className="mt-0.5 text-sm font-medium text-[var(--color-ink)]">{activePreviewPage.label}</p>}
            </div>
            <div className="flex items-center gap-1.5">
              {previewPages.map((_, index) => (
                <button key={index} type="button" onClick={() => setPreviewPage(index)} className={`h-8 min-w-8 rounded-md px-2 text-xs font-semibold ${safePreviewPage === index ? "bg-[var(--color-action-indigo)] text-white" : "border border-[var(--color-line)] bg-[var(--color-paper-raised)] text-[var(--color-ink-soft)]"}`}>{index + 1}</button>
              ))}
            </div>
          </div>
        )}
        <LearnBlocksLayout
          className="mt-6 elab-content"
          blocks={activePreviewPage.blocks}
          renderBlock={(block, { inCell }) =>
            block.block_type === "check_understanding" ? (
              <CheckYourUnderstanding key={block.id} pageId={currentPageId} checkQuestions={checkQuestions} />
            ) : (
              <LearnBlockRenderer key={block.id} block={block} inCell={inCell} />
            )
          }
        />
        {previewPages.length > 1 && (
          <div className="mt-6 flex justify-between border-t border-[var(--color-line)] pt-4">
            <Button size="sm" variant="secondary" disabled={safePreviewPage === 0} onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}>Previous Page</Button>
            <Button size="sm" disabled={safePreviewPage === previewPages.length - 1} onClick={() => setPreviewPage((p) => Math.min(previewPages.length - 1, p + 1))}>Next Page</Button>
          </div>
        )}
        </>}
      </div>
    );
  }

  if (previewing) {
    return (
      <div className="mx-auto max-w-[980px] px-6 py-10">
        <button type="button" onClick={() => setPreviewing(false)} className="mb-4 inline-flex items-center gap-1 text-sm text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]">
          <ChevronLeft size={15} /> Back to editor
        </button>
        {renderLessonPreview({ withChrome: true })}
      </div>
    );
  }

  const detailsNotice = formDraftNotice ? (
    <div role="status" data-testid="lesson-draft-notice" className="mx-2.5 mb-1.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--color-amber)]/40 bg-[var(--color-amber)]/10 px-3 py-1 text-xs text-[var(--color-ink)]">
      <span>{formDraftNotice === "restored" ? "Unsaved settings draft restored." : "Unsaved settings from an earlier session were not applied because this lesson was saved since."}</span>
      <button type="button" onClick={() => { if (formDraftNotice === "restored" && serverFormRef.current) setForm(serverFormRef.current); if (user?.id) clearLearnDraft(user.id); setFormDraftNotice(null); }} className="font-semibold text-[var(--color-coral)]">{formDraftNotice === "restored" ? "Discard" : "Dismiss"}</button>
    </div>
  ) : null;
  const iconTool = "inline-flex h-8 items-center gap-1 rounded-md border border-[var(--color-line)] px-2 text-xs text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/30 disabled:opacity-35";
  const allOpen = blocks.length > 0 && blocks.every((b) => previewIds.has(b.id));

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-2 sm:px-6">
      {deleting && <DeleteLearnLessonDialog lesson={{ id: currentPageId, title: serverFormBase?.title || form.title, status }} onClose={() => setDeleting(false)} beforeDelete={async () => { await flushLayoutRef.current?.(); if (layoutPending.current) throw new Error("Please save layout changes before deleting."); await flushLessonMeta(currentPageId); }} onDeleted={() => { clearTimeout(flushTimer.current); clearTimeout(metaTimer.current); layoutPending.current = false; returnToList(); }} />}
      {/* Lesson details: one compact strip, fields on demand */}
      <LessonDetails
        form={form} setForm={setForm} parentTopics={parentTopics} status={status} isNew={isNew} currentPageId={currentPageId}
        lessonMeta={lessonMeta} updateLessonMeta={updateLessonMeta} open={detailsOpen} onToggle={() => setDetailsOpen((v) => !v)}
        blockCount={blocks.length} notice={detailsNotice}
        leading={<button type="button" onClick={leaveEditor} title="Back to Learn Content" aria-label="Back to Learn Content" className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-md pr-1.5 text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"><ChevronLeft size={15} /> <span className="hidden sm:inline">Learn Content</span></button>}
      />

      {currentPageId&&<LessonMediaAdmin key={currentPageId} pageId={currentPageId} status={status} initialOpen={searchParams.get("media")==="1"} initialKind={searchParams.get("kind")}/>}
      {/* Block list */}
      {currentPageId && (
        <div className="mt-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Lesson Blocks <span className="font-normal text-[var(--color-ink-faint)]" data-testid="block-count">({blocks.length})</span></h2>
            {useClassic && <div className="flex flex-wrap items-center gap-1">
              {blocks.length > 0 && <button type="button" onClick={toggleAllPreviews} aria-pressed={allOpen} data-testid="expand-all" title={allOpen ? "Collapse all previews" : "Expand all previews"} className={iconTool}>{allOpen ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />} {allOpen ? "Collapse all" : "Expand all"}</button>}
              <button type="button" onClick={handleUndo} disabled={!undoStack.current.length} title="Undo (Ctrl/Cmd+Z)" className={iconTool}><Undo2 size={13}/> Undo</button>
              <button type="button" onClick={handleRedo} disabled={!redoStack.current.length} title="Redo (Ctrl/Cmd+Shift+Z)" className={iconTool}><Redo2 size={13}/> Redo</button>
              <button type="button" onClick={() => setShowDesignDefaults((v) => !v)} aria-pressed={showDesignDefaults} className={`${iconTool} ${showDesignDefaults ? "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]" : ""}`}><SlidersHorizontal size={13}/> Defaults for new blocks</button>
              <button type="button" onClick={openOverview} className={iconTool}>Content overview</button>
              <div className="relative">
                <button type="button" data-testid="add-block" data-add-trigger aria-haspopup="menu" aria-expanded={addMenu === "header"} onClick={() => setAddMenu((m) => (m === "header" ? null : "header"))} className="inline-flex h-8 items-center gap-1 rounded-md bg-[#2647C4] px-2.5 text-xs font-semibold text-white hover:bg-[#3654D6]"><Plus size={13} /> Add block</button>
                {addMenu === "header" && <AddBlockMenu onPick={(type) => { setAddMenu(null); handleAddBlock(type); }} onClose={() => setAddMenu(null)} />}
              </div>
            </div>}
          </div>
          {showDesignDefaults && <div className="mb-2 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-2.5">
            <p className="mb-1.5 text-xs font-semibold text-[var(--color-ink)]">Defaults for new Learn blocks</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className={labelCls}>Image size<select className={inputCls} value={authorDefaults.imageWidth} onChange={(e)=>updateAuthorDefaults({imageWidth:e.target.value})}><option value="small">50%</option><option value="medium">70%</option><option value="large">85%</option><option value="full">100%</option></select></label>
              <label className={labelCls}>Image alignment<select className={inputCls} value={authorDefaults.imageAlignment} onChange={(e)=>updateAuthorDefaults({imageAlignment:e.target.value})}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
              <label className={labelCls}>Video size<select className={inputCls} value={authorDefaults.videoWidth} onChange={(e)=>updateAuthorDefaults({videoWidth:e.target.value})}><option value="small">50%</option><option value="medium">70%</option><option value="large">85%</option><option value="full">100%</option></select></label>
              <label className={labelCls}>Video alignment<select className={inputCls} value={authorDefaults.videoAlignment} onChange={(e)=>updateAuthorDefaults({videoAlignment:e.target.value})}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--color-ink-faint)]">Saved for this Admin profile. New media blocks use these values; individual blocks can override them.</p>
          </div>}
          {!useClassic ? (
            <BlockWorkspace
              blocks={blocks}
              view={canvasMode ? "canvas" : "classic"}
              onView={handleView}
              editingId={expandedBlockId}
              editSection={editSection}
              onEdit={(id, section) => { setEditSection(typeof section === "string" ? section : null); setExpandedBlockId(id); }}
              onCloseEdit={() => setExpandedBlockId(null)}
              onOp={handleLayoutOp}
              onDrop={handleDrop}
              onAdd={handleAddBlock}
              onPreset={handleAddPreset}
              onDuplicate={(id) => handleDuplicate(blocks.find((b) => b.id === id))}
              onDelete={handleDelete}
              onToggleVisible={(id) => handleToggleVisible(blocks.find((b) => b.id === id))}
              onMeta={handleBlockMeta}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={undoStack.current.length > 0}
              canRedo={redoStack.current.length > 0}
              live={`${live.text}${live.n % 2 ? "​" : ""}`}
              renderPreview={() => renderLessonPreview({ withChrome: false })}
              renderEditor={renderBlockContentEditor}
              checkCount={checkQuestions.length}
              collapsedIds={collapsedIds}
              onCollapsedChange={setCollapsedIds}
              focusBlockId={focusBlockId}
              library={{ templates: library, onSave: saveTemplate, onInsert: insertTemplate, onDelete: deleteTemplate, onImport: importTemplates }}
              extraMenu={[
                { label: "Design defaults for new blocks", onClick: () => setShowDesignDefaults((v) => !v) },
                { label: "Open the plain list editor", onClick: () => { const q = new URLSearchParams(searchParams); q.set("editor", "list"); setSearchParams(q, { replace: true, state: location.state }); } },
                { label: "Content overview (all lessons)", onClick: openOverview },
              ]}
            />
          ) : (<>
          {blocks.some((b) => b.content?.layout) && <p data-testid="layout-kept-note" className="mb-1.5 truncate rounded-md bg-[var(--color-paper-raised)] px-2.5 py-1 text-[11px] text-[var(--color-ink-faint)]" title="This lesson has a saved column layout. Students still see it exactly as saved. Moving blocks here changes their order only.">This lesson has a saved column layout. Students still see it exactly as saved. Moving blocks here changes their order only.</p>}
          {blocks.length === 0 && <p className="rounded-md border border-dashed border-[var(--color-line)] px-4 py-4 text-center text-sm text-[var(--color-ink-faint)]">No blocks yet. Use Add block to start.</p>}
          <CompactList onReorder={handleReorder} ariaLabel="Lesson blocks" testId="plain-block-list">
            {blocks.map((block, i) => {
              const label = getLearnBlockDisplayLabel(block);
              const open = expandedBlockId === block.id;
              const sum = rowSummary(block, { checkCount: checkQuestions.length, simulationTitle: SIMULATION_REGISTRY[block.content?.simulationId]?.label });
              const meta = getBlockMeta(block);
              const badges = [
                !block.visible && { label: "Hidden", tone: "neutral" },
                block.content?.audience === "hl" && { label: "HL only", tone: "violet" },
                meta.needsReview && { label: "Needs review", tone: "amber" },
              ].filter(Boolean);
              const previewOpen = previewIds.has(block.id);
              return (
                <Fragment key={block.id}>
                  <CompactRow
                    id={block.id}
                    index={i}
                    rowProps={{ id: `learn-block-${block.id}`, "data-plain-block": block.id }}
                    chip={{ label: label.typeLabel, tone: BLOCK_TONES[block.block_type] ?? "indigo", icon: BLOCK_TYPES[block.block_type]?.icon }}
                    thumb={sum.thumb}
                    title={sum.title}
                    summary={sum.summary}
                    badges={badges}
                    muted={!block.visible}
                    editing={open}
                    editor={<>{renderBlockContentEditor(block)}<BlockTagsReview block={block} onMeta={handleBlockMeta} /></>}
                    preview={<BlockInlinePreview block={block} checkQuestions={checkQuestions} />}
                    previewOpen={previewOpen}
                    onTogglePreview={() => setPreviewIds((prev) => { const n = new Set(prev); if (n.has(block.id)) n.delete(block.id); else n.add(block.id); return n; })}
                    actions={[
                      { key: "edit", label: open ? "Close" : "Edit", icon: open ? X : Pencil, onClick: () => setExpandedBlockId(open ? null : block.id), tone: "primary", expanded: open },
                      { key: "up", label: "Move up", icon: ArrowUp, disabled: i === 0, onClick: () => handleMove(block.id, -1) },
                      { key: "down", label: "Move down", icon: ArrowDown, disabled: i === blocks.length - 1, onClick: () => handleMove(block.id, 1) },
                      { key: "dup", label: "Duplicate", icon: Copy, onClick: () => handleDuplicate(block) },
                      { key: "vis", label: block.visible ? "Hide from students" : "Show to students", icon: block.visible ? Users : UserX, onClick: () => handleToggleVisible(block) },
                      { key: "__preview" },
                      { key: "del", label: "Delete", icon: Trash2, tone: "danger", onClick: () => handleDelete(block.id) },
                    ]}
                  />
                  {i < blocks.length - 1 && (
                    <li className="group relative z-10 h-0 list-none" data-insert-slot={block.id}>
                      <div className="absolute inset-x-8 -top-[5px] h-[10px]" />
                      <button type="button" data-add-trigger aria-label={`Insert block after ${label.typeLabel}`} title="Insert a block here" onClick={() => setAddMenu((m) => (m?.afterId === block.id ? null : { afterId: block.id }))} className="absolute left-1/2 top-0 z-20 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--color-action-indigo)] text-white opacity-0 shadow transition-opacity focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-0"><Plus size={10} /></button>
                      {addMenu?.afterId === block.id && <div className="absolute left-1/2 top-2 -translate-x-1/2"><div className="relative"><AddBlockMenu align="left" label="Insert block here" onPick={(type) => { setAddMenu(null); handleAddBlock(type, block.id); }} onClose={() => setAddMenu(null)} /></div></div>}
                    </li>
                  )}
                </Fragment>
              );
            })}
          </CompactList>

          <div className="relative mt-1.5">
            <button type="button" data-testid="add-block-end" data-add-trigger aria-haspopup="menu" aria-expanded={addMenu === "end"} onClick={() => setAddMenu((m) => (m === "end" ? null : "end"))} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink-soft)] hover:border-[var(--color-indigo)] hover:text-[var(--color-indigo)]"><Plus size={13} /> Add block at the end</button>
            {addMenu === "end" && <AddBlockMenu align="left" label="Add block at the end" onPick={(type) => { setAddMenu(null); handleAddBlock(type); }} onClose={() => setAddMenu(null)} />}
          </div>
          </>)}

        </div>
      )}

      {/* Sticky action bar */}
      <div data-testid="action-bar" className="sticky bottom-0 z-30 -mx-3 mt-2 border-t border-[var(--color-line)] bg-[var(--color-paper)]/95 px-3 py-1.5 backdrop-blur sm:-mx-6 sm:px-6">
        {error && <p role="alert" className="mb-2 text-xs text-[var(--color-coral)]">{error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={handleSaveDraft} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Draft"}</Button>
          <Button size="sm" variant="secondary" onClick={() => { setPreviewPage(0); setPreviewing(true); }} disabled={!currentPageId} aria-label="Preview as Student"><Eye size={14} /> <span>Preview<span className="hidden sm:inline"> as Student</span></span></Button>
          <Button size="sm" onClick={handlePublish} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Publish"}</Button>
          {currentPageId && !loading && <button type="button" disabled={saving} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--color-coral)] hover:bg-[var(--color-coral-soft)] disabled:opacity-40" onClick={() => setDeleting(true)}><Trash2 size={14}/> Delete lesson</button>}
        </div>
      </div>
    </div>
  );
}

function CheckQuestionPicker({ selected, pageId, onAdd, onAddManual, onUpdateManual, onRemove, onMove }) {
  const [mode, setMode] = useState("bank");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [editingManual, setEditingManual] = useState(null);

  async function handleSearch() {
    setSearching(true);
    try {
      const { rows } = await listQuestions({ filters: { search: query, status: "published" }, pageSize: 10 });
      setResults(rows);
    } finally {
      setSearching(false);
    }
  }

  async function editManual(item) {
    try {
      const secret = await getAdminManualCheckSecret(item.id);
      setEditingManual({
        item,
        initial: {
          questionType: item.parts?.length ? "multipart" : secret?.correctAnswerData?.type==="numeric"?"numeric":item.question_type,
          parts: item.parts??[], marks:item.marks??1, markscheme:secret?.markscheme??null,
          questionText: item.question_text,
          options: Array.isArray(item.options) ? item.options : [],
          correctAnswerData: secret?.correctAnswerData ?? (item.question_type === "mcq" ? { type: "mcq", value: "" } : { type: "text", value: "", alternatives: [] }),
          explanation: secret?.explanation ?? "",
          stimulus: learnCheckStimulus(item.stimulus) ?? {},
        },
      });
      setMode("manual");
    } catch (err) {
      // The page-level error handler is reserved for persistence errors;
      // a missing secret is rare and the form can still be recreated safely.
      setEditingManual({ item, initial: null });
      setMode("manual");
    }
  }

  return (
    <div className="mt-3">
      {selected.length > 0 && (
        <CompactList ariaLabel="Check Your Understanding questions" className="mb-3" testId="check-question-list">
          {selected.map((q, index) => (
            <CompactRow
              key={`${q.source_type}-${q.id}`}
              id={`${q.source_type}-${q.id}`}
              index={index}
              noGrip
              chip={{ label: q.source_type === "manual" ? "Manual" : "Question Bank", tone: q.source_type === "manual" ? "violet" : "indigo" }}
              summary={q.source_type === "manual" ? q.question_text : q.question_id}
              actions={[
                { key: "up", label: "Move up", icon: ArrowUp, disabled: index === 0, onClick: () => onMove(index, -1) },
                { key: "down", label: "Move down", icon: ArrowDown, disabled: index === selected.length - 1, onClick: () => onMove(index, 1) },
                { key: "edit", label: "Edit manual question", icon: Pencil, tone: "primary", hidden: q.source_type !== "manual", onClick: () => editManual(q) },
                { key: "rm", label: "Remove", icon: X, tone: "danger", onClick: () => onRemove(q) },
              ]}
            />
          ))}
        </CompactList>
      )}

      <div className="mb-3 flex gap-2">
        <button type="button" onClick={() => { setMode("bank"); setEditingManual(null); }} className={`rounded-md px-3 py-2 text-xs font-semibold ${mode === "bank" ? "bg-[#3654D6] text-white" : "border border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>From Question Bank</button>
        <button type="button" onClick={() => { setMode("manual"); setEditingManual(null); }} className={`rounded-md px-3 py-2 text-xs font-semibold ${mode === "manual" ? "bg-[#3654D6] text-white" : "border border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>+ Add Manual Question</button>
      </div>

      {mode === "bank" ? (
        <>
          <div className="flex gap-2">
            <input className={inputCls} placeholder="Search question bank by ID or text" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} />
            <Button size="sm" variant="secondary" onClick={handleSearch} disabled={searching}>{searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search size={14} />}</Button>
          </div>
          {results.length > 0 && (
            <div className="light-surface mt-2 divide-y divide-[#DCE1F0] rounded-md border border-[#DCE1F0] bg-white text-[#12161C]">
              {results.map((q) => (
                <button key={q.id} type="button" onClick={() => onAdd(q)} className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#12161C] hover:bg-[#EAEDFB]">
                  <span><span className="font-mono">{q.id}</span> — {q.question_content?.slice(0, 80)}</span>
                  <Plus size={13} className="text-[#3654D6]" />
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <ManualQuestionForm
          key={editingManual?.item?.id || "new"}
          initial={editingManual?.initial}
          editing={Boolean(editingManual?.item)}
          pageId={pageId}
          mediaKey={editingManual?.item?.id || "draft"}
          onCancel={() => { setEditingManual(null); setMode("bank"); }}
          onSave={async (question) => {
            if (editingManual?.item && !editingManual.initial) throw new Error("The existing answer key could not be loaded. Reopen the question before editing.");
            if (editingManual?.item) await onUpdateManual(editingManual.item, question);
            else await onAddManual(question);
            setEditingManual(null);
            setMode("bank");
          }}
        />
      )}
    </div>
  );
}

function ManualQuestionForm({ initial, editing, pageId, mediaKey, onSave, onCancel }) {
  const defaultOptions = ["A", "B", "C", "D"].map((id) => ({ id, text: "" }));
  const [questionType, setQuestionType] = useState(initial?.questionType || "mcq");
  const [parts,setParts]=useState(initial?.parts??[]);
  const [partKey,setPartKey]=useState(initial?.correctAnswerData??{});
  const [scalarKey,setScalarKey]=useState(initial?.correctAnswerData??{});
  const [marks,setMarks]=useState(initial?.marks??1);
  const [markingMethod,setMarkingMethod]=useState(initial?.correctAnswerData?.markingMethod??"");
  const [scheme,setScheme]=useState(initial?.markscheme??null);
  const [questionText, setQuestionText] = useState(initial?.questionText || "");
  const [options, setOptions] = useState(initial?.options?.length ? initial.options : defaultOptions);
  const [correct, setCorrect] = useState(String(initial?.correctAnswerData?.value ?? ""));
  const [alternatives, setAlternatives] = useState((initial?.correctAnswerData?.alternatives || []).join("; "));
  const [explanation, setExplanation] = useState(initial?.explanation || "");
  const [stimulus, setStimulus] = useState(() => {
    const saved = learnCheckStimulus(initial?.stimulus);
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  });
  const [saving, setSaving] = useState(false);
  const saveLock=useRef(false);
  const createdPageRef=useRef(null);
  const [localError, setLocalError] = useState("");

  function updateOption(index, text) {
    setOptions((prev) => prev.map((opt, i) => i === index ? { ...opt, text } : opt));
  }

  async function submit() {
    if (!questionText.trim()) { setLocalError("Enter the question text."); return; }
    if (stimulus?.src && !String(stimulus.alt || "").trim()) { setLocalError("Add alt text for the question image."); return; }
    if (questionType === "mcq") {
      const validOptions = options.filter((o) => o.text.trim());
      if (validOptions.length < 2) { setLocalError("Add at least two options."); return; }
      if (!correct || !validOptions.some((o) => o.id === correct)) { setLocalError("Select the correct option."); return; }
    } else if (questionType==="multipart") {const problems=[...multipartWarnings(parts,partKey,marks,questionText),...numericPartProblems(parts,partKey)];if(!parts.length||problems.length){setLocalError(problems.join(" ")||"Add at least one part.");return;}} else if (markingMethod!=="self"&&!correct.trim()) { setLocalError("Enter the accepted answer."); return; }

    if(questionType==="numeric"){const issue=numericRangeProblem({...scalarKey,type:"numeric",value:correct});if(issue){setLocalError(issue);return;}}
    setSaving(true); setLocalError("");
    try {
      await onSave({
        questionType: ["multipart","numeric"].includes(questionType)?"short_answer":questionType,
        parts:questionType==="multipart"?parts:[],marks,markscheme:scheme,
        questionText,
        options: questionType === "mcq" ? options.filter((o) => o.text.trim()) : [],
        correctAnswerData: questionType==="multipart"?partKey:questionType === "mcq"
          ? { type: "mcq", value: correct }
          : { ...(scalarKey.type===questionType||questionType==="numeric"?scalarKey:{}), type: questionType==="numeric"?"numeric":"text", markingMethod, value: correct.trim(), alternatives: alternatives.split(";").map((v) => v.trim()).filter(Boolean) },
        explanation,
        stimulus: stimulus?.src ? { type: "image", src: stimulus.src, alt: stimulus.alt || "", caption: stimulus.caption || "" } : {},
      });
    } catch (err) {
      setLocalError(err.message || "Could not save this question.");
    } finally { setSaving(false); }
  }

  return (
    <div className="rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Question Type</label>
          <select className={inputCls} value={questionType} onChange={(e) => { if(e.target.value==="numeric"&&scalarKey.type!=="numeric")setScalarKey(prev=>({...prev,type:"numeric",numericRange:{mode:"percent",value:1}})); setQuestionType(e.target.value); setCorrect(""); }}>
            <option value="mcq">Multiple Choice</option>
            <option value="short_answer">Short Answer</option>
            <option value="numeric">Numeric calculation</option>
            <option value="multipart">Multipart (a, b, c)</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Question</label>
          <EquationFriendlyField className={inputCls} rows={3} value={questionText} onChange={setQuestionText} placeholder="Type or paste the quick-check question — subscripts/superscripts from Word are preserved where possible" />
        </div>

        <div className="sm:col-span-2 rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-3">
          <p className="mb-2 text-xs font-semibold text-[var(--color-ink)]">Question Image <span className="font-normal text-[var(--color-ink-faint)]">(optional)</span></p>
          <LearnMediaInput
            kind="image"
            pageId={pageId}
            blockId={`check-${mediaKey}`}
            url={stimulus?.src || ""}
            onUrlChange={(src) => setStimulus((prev) => src ? { ...prev, type: "image", src } : {})}
            label="Add by link or upload"
          />
          {stimulus?.src && (
            <div className="mt-3 space-y-2">
              <ProtectedImage src={stimulus.src} alt={stimulus.alt || "Question preview"} className="max-h-52 rounded-md border border-[var(--color-line)] bg-white object-contain" />
              <div><label className={labelCls}>Alt Text</label><input className={inputCls} value={stimulus.alt || ""} onChange={(e) => setStimulus((prev) => ({ ...prev, alt: e.target.value }))} placeholder="Describe the image for accessibility" /></div>
              <div><label className={labelCls}>Caption <span className="text-[var(--color-ink-faint)]">(optional)</span></label><input className={inputCls} value={stimulus.caption || ""} onChange={(e) => setStimulus((prev) => ({ ...prev, caption: e.target.value }))} onPaste={(e) => pasteEquationFriendly(e, stimulus.caption || "", (value) => setStimulus((prev) => ({ ...prev, caption: value })))} /></div>
            </div>
          )}
        </div>

        <div><label className={labelCls}>Maximum marks</label><input className={inputCls} type="number" min="1" value={marks} onChange={e=>setMarks(Number(e.target.value))}/></div>
        {questionType==="multipart"?<div className="sm:col-span-2"><MultipartEditor parts={parts} answerKey={partKey} markscheme={scheme} onChange={(p,k)=>{setParts(p);setPartKey(k);setMarks(p.reduce((n,x)=>n+Number(x.marks||0),0));}}/></div>:questionType === "mcq" ? (
          <div className="space-y-2 sm:col-span-2">
            <label className={labelCls}>Options</label>
            {options.map((opt, i) => (
              <div key={opt.id} className="flex items-center gap-2">
                <label className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] text-xs font-semibold text-[var(--color-ink)]">
                  <input type="radio" className="sr-only" name="manual-correct" checked={correct === opt.id} onChange={() => setCorrect(opt.id)} />
                  {opt.id}{correct === opt.id ? " ✓" : ""}
                </label>
                <input className={inputCls} value={opt.text} onChange={(e) => updateOption(i, e.target.value)} onPaste={(e) => pasteEquationFriendly(e, opt.text, (value) => updateOption(i, value))} placeholder={`Option ${opt.id}`} />
              </div>
            ))}
            <p className="text-[11px] text-[var(--color-ink-faint)]">Click A/B/C/D to mark the correct answer.</p>
          </div>
        ) : (
          <>
            <div className="sm:col-span-2"><label className={labelCls}>Marking method</label><select className={inputCls} value={markingMethod} onChange={e=>setMarkingMethod(e.target.value)}><option value="">Default</option><option value="auto">Automatic</option><option value="self">Self-check</option></select></div>
            {markingMethod==="self"&&<div className="sm:col-span-2"><label className={labelCls}>Markscheme (one criterion per line, 1 mark each)</label><textarea className={inputCls} value={typeof scheme==="string"?scheme:(scheme?.points??[]).map(p=>p.criterion??p.text).join("\n")} onChange={e=>setScheme(e.target.value)}/></div>}
            <div className="sm:col-span-2"><label className={labelCls}>Accepted Answer</label><input className={inputCls} value={correct} onChange={(e) => setCorrect(e.target.value)} onPaste={(e) => pasteEquationFriendly(e, correct, setCorrect)} /></div>
            {questionType==="numeric"&&<div className="sm:col-span-2"><NumericMarkingSettings answerKey={{...scalarKey,type:"numeric",value:correct}} onChange={setScalarKey}/></div>}
            <div className="sm:col-span-2"><label className={labelCls}>Alternative Accepted Answers <span className="text-[var(--color-ink-faint)]">(optional, separate with ;)</span></label><input className={inputCls} value={alternatives} onChange={(e) => setAlternatives(e.target.value)} onPaste={(e) => pasteEquationFriendly(e, alternatives, setAlternatives)} placeholder="e.g. solid; solid state" /></div>
          </>
        )}

        <div className="sm:col-span-2"><label className={labelCls}>Explanation / Feedback <span className="text-[var(--color-ink-faint)]">(optional)</span></label><EquationFriendlyField className={inputCls} rows={2} value={explanation} onChange={setExplanation} /></div>
      </div>
      {localError && <p className="mt-2 text-xs text-[var(--color-coral)]">{localError}</p>}
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={submit} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? "Update Manual Question" : "Add Manual Question"}</Button>
        <Button size="sm" variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
