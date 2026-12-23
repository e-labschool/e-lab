import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteLesson } from "../../lib/learnContentService.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { loadLearnDraft, clearLearnDraft } from "../../lib/learnAdminDraft.js";

// One shared confirmation for list, overview and editor. No data changes
// until the administrator explicitly confirms the named lesson.
export default function DeleteLearnLessonDialog({ lesson, onClose, onDeleted, beforeDelete }) {
  const { user } = useAuth();
  const dialog = useRef(null);
  const removing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, []);
  async function remove() {
    if(removing.current)return;
    removing.current=true;setBusy(true); setError("");
    try {
      await beforeDelete?.();
      await deleteLesson(lesson.id);
      if (user?.id && loadLearnDraft(user.id)?.pageId === lesson.id) clearLearnDraft(user.id);
      onDeleted(lesson.id);
    } catch (e) {
      setError(e.message || "Could not delete the lesson.");
      removing.current=false;setBusy(false);
    }
  }
  return <dialog ref={dialog} aria-labelledby="delete-lesson-heading" onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-6 text-[var(--color-ink)] shadow-xl backdrop:bg-black/45">
    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-coral-soft)] text-[var(--color-coral)]"><Trash2 size={22}/></div>
    <h2 id="delete-lesson-heading" className="text-lg font-semibold">Delete lesson?</h2>
    <p className="mt-2 text-sm font-semibold break-words">{lesson.title || "Untitled lesson"}</p>
    <p className="mt-2 text-sm text-[var(--color-ink-soft)]">This permanently removes this lesson, its blocks and its Check Your Understanding links. {lesson.status === "published" ? "Students will no longer see it. " : ""}Other lessons, shared media and Question Bank questions are not removed.</p>
    <p className="mt-2 text-xs text-[var(--color-ink-faint)]">This cannot be undone without a backup.</p>
    {error && <p role="alert" className="mt-3 text-sm text-[var(--color-coral)]">{error}</p>}
    <div className="mt-5 flex justify-end gap-2">
      <button autoFocus type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm font-semibold">Cancel</button>
      <button type="button" disabled={busy} onClick={remove} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">{busy ? "Deleting…" : "Delete lesson"}</button>
    </div>
  </dialog>;
}
