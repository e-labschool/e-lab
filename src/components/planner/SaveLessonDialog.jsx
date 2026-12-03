import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { listLessonFolders, createLessonFolder, folderPath, folderProblem } from "../../lib/lessonFolderService.js";

// Save = give the lesson a name, a class, a day (or no day yet) and a folder of the teacher's own. Optional: also put a copy on another class's day.
export default function SaveLessonDialog({ plan, onClose, onSave }) {
  const [name, setName] = useState(plan.title ?? ""); const [cls, setCls] = useState(plan.class_group ?? ""); const [noDate, setNoDate] = useState(!plan.planned_date); const [date, setDate] = useState(plan.planned_date ?? "");
  const [folders, setFolders] = useState([]); const [folderId, setFolderId] = useState(plan.folder_id ?? ""); const [newName, setNewName] = useState(null);
  const [copy, setCopy] = useState(false); const [copyCls, setCopyCls] = useState(""); const [copyDate, setCopyDate] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { listLessonFolders().then(setFolders); }, []);
  const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm"; const lab = "mb-1 block text-xs font-semibold text-[var(--color-ink-soft)]";
  const ordered = folders.map((f) => ({ ...f, path: folderPath(folders, f.id) })).sort((a, b) => a.path.localeCompare(b.path));
  async function addFolder() {
    const problem = folderProblem(folders, { name: newName, parentId: null }); if (problem) return setErr(problem);
    try { const f = await createLessonFolder({ name: newName }); setFolders((x) => [...x, f]); setFolderId(f.id); setNewName(null); setErr(""); } catch (e) { setErr(e.message); }
  }
  async function go(present) {
    if (!name.trim()) return setErr("Give the lesson a name."); if (!noDate && !date) return setErr("Pick a date, or tick “No date yet”."); if (copy && (!copyCls.trim() || !copyDate)) return setErr("Fill in the class and date for the copy, or untick it.");
    setBusy(true); setErr("");
    try { await onSave({ title: name.trim(), class_group: cls.trim() || null, planned_date: noDate ? null : date, folder_id: folderId || null }, copy ? { cls: copyCls.trim(), date: copyDate } : null, present); }
    catch (e) { setErr(e.message || "Could not save."); setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-label="Save lesson" data-testid="save-dialog" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
        <p className="text-base font-bold text-[var(--color-ink)]">Save lesson</p>
        <div className="mt-4 flex flex-col gap-3">
          <div><label className={lab} htmlFor="sv-name">Lesson name</label><input id="sv-name" className={inp} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lab} htmlFor="sv-class">Class</label><input id="sv-class" className={inp} value={cls} onChange={(e) => setCls(e.target.value)} placeholder="e.g. DP1" /></div>
            <div><label className={lab} htmlFor="sv-date">Date</label><input id="sv-date" type="date" className={inp} value={noDate ? "" : date} disabled={noDate} onChange={(e) => setDate(e.target.value)} /></div>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={noDate} onChange={(e) => setNoDate(e.target.checked)} data-testid="sv-nodate" /> No date yet (it stays in My lessons)</label>
          <div>
            <label className={lab} htmlFor="sv-folder">Folder</label>
            <select id="sv-folder" className={inp} value={folderId} onChange={(e) => (e.target.value === "__new" ? setNewName("") : setFolderId(e.target.value))} data-testid="sv-folder">
              <option value="">No folder</option>{ordered.map((f) => <option key={f.id} value={f.id}>{f.path}</option>)}<option value="__new">＋ New folder…</option>
            </select>
            {newName !== null && <div className="mt-2 flex gap-2"><input className={inp} autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Folder name, e.g. December" aria-label="New folder name" data-testid="sv-newfolder" /><button type="button" onClick={addFolder} className="min-h-[44px] rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold" data-testid="sv-addfolder">Add</button></div>}
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={copy} onChange={(e) => setCopy(e.target.checked)} data-testid="sv-copy" /> Also put a copy on another class's day</label>
          {copy && <div className="grid grid-cols-2 gap-3"><input className={inp} value={copyCls} onChange={(e) => setCopyCls(e.target.value)} placeholder="Class, e.g. DP2" aria-label="Copy to class" /><input type="date" className={inp} value={copyDate} onChange={(e) => setCopyDate(e.target.value)} aria-label="Copy to date" /></div>}
        </div>
        {err && <p className="mt-3 text-sm text-[var(--color-coral)]" role="alert">{err}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => go(false)} data-testid="sv-save" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white disabled:opacity-40">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</button>
          <button type="button" disabled={busy} onClick={() => go(true)} data-testid="sv-save-present" className="min-h-[44px] rounded-lg border border-[#2647C4] px-4 text-sm font-semibold text-[#2647C4] disabled:opacity-40">Save and present</button>
          <button type="button" onClick={onClose} className="min-h-[44px] px-3 text-sm">Cancel</button>
        </div>
      </div>
    </div>
  );
}
