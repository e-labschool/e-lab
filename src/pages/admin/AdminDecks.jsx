import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Plus, Pencil, Eye, EyeOff, Trash2, Upload } from "lucide-react";
import { adminReturnState } from "../../lib/adminNavigation.jsx";
import { IMPORT_HELP } from "../../lib/decks/importHelp.js";
import { listAllMasters, newMaster, adoptBundled, publishMaster, removeMaster, listRemovedStarters, restoreStarters, usingDatabase } from "../../lib/decks/deckService.js";

export default function AdminDecks({embedded=false} = {}) {
  const nav = useNavigate(); const location=useLocation(); const origin=adminReturnState(location); const [decks, setDecks] = useState(null); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false); const fileRef = useRef(null); const [over, setOver] = useState(false);
  const [removed, setRemoved] = useState(0);
  const load = () => { listRemovedStarters().then((r) => setRemoved(r.length)); return listAllMasters().then(setDecks).catch((e) => setErr(String(e.message ?? e))); };
  useEffect(() => { load(); }, []);
  const importFile = async (f) => {
    if (!f) return; if (!/\.pptx$/i.test(f.name)) { setErr(`${f.name} is not a PowerPoint (.pptx) file. Save it as .pptx and try again.`); return; } setErr(null); setBusy(true);
    try {
      const { importPptx, prepareImageInBrowser } = await import("../../lib/decks/importPptx.js");
      const res = await importPptx(await f.arrayBuffer(), { parse: (x) => new DOMParser().parseFromString(x, "application/xml"), prepareImage: prepareImageInBrowser, fileName: f.name });
      const d = await newMaster({ title: res.title, slides: res.slides, status: "draft" }); nav(`/admin/decks/${d.id}`, { state: { ...origin, warnings: res.warnings, imported: res.slides.length } });
    } catch (ex) { setErr(`Could not import ${f.name}: ${ex.message ?? ex}`); } finally { setBusy(false); }
  };
  const onFile = (e) => { const f = e.target.files?.[0]; e.target.value = ""; importFile(f); };
  const onDrop = (e) => { e.preventDefault(); setOver(false); importFile(e.dataTransfer.files?.[0]); };
  const edit = async (d) => { const id = d.bundled ? (await adoptBundled(d.id))?.id : d.id; if (id) nav(`/admin/decks/${id}`, {state:origin}); };
  return (
    <div className="mx-auto max-w-5xl" data-testid="admin-decks" onDragOver={(e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop={onDrop}>
      <div className="flex flex-wrap items-center gap-3">
        {embedded ? <h2 className="text-lg font-semibold text-[var(--color-ink)]">Editable presentations</h2> : <h1 className="font-display text-2xl font-semibold text-[var(--color-ink)]">Teaching decks</h1>}<span className="flex-1" />
        <input ref={fileRef} type="file" accept=".pptx" className="hidden" onChange={onFile} data-testid="admin-deck-file" />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-line)] px-4 text-sm font-semibold" data-testid="admin-deck-import"><Upload size={16} /> {busy ? "Importing…" : "Import PowerPoint"}</button>
        <button type="button" onClick={async () => { const d = await newMaster(); nav(`/admin/decks/${d.id}`, {state:origin}); }} className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--color-accent,#1d5fd0)] px-4 text-sm font-semibold text-white" data-testid="admin-deck-new"><Plus size={16} /> New deck</button>
      </div>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Published decks appear for every teacher under the sub-topics you choose. Teachers can Customise their own copy; yours stays the default.</p>
      <div className={`mt-3 flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-4 text-center text-sm ${over ? "border-[var(--color-accent,#1d5fd0)] bg-blue-50 text-[var(--color-ink)]" : "border-[var(--color-line)] text-[var(--color-ink-soft)]"}`} data-testid="admin-deck-drop">
        <Upload size={20} aria-hidden="true" />{busy ? "Importing…" : over ? "Drop to import" : <>Drag a PowerPoint (.pptx) here, or <button type="button" className="font-semibold underline" onClick={() => fileRef.current?.click()}>choose a file</button></>}
      </div>
      <details className="mt-3 rounded-lg border border-[var(--color-line)] p-3 text-sm" data-testid="admin-deck-help">
        <summary className="cursor-pointer font-semibold text-[var(--color-ink)]">Making a deck in PowerPoint first? How it is imported</summary>
        <p className="mt-2 text-[var(--color-ink-soft)]">Each slide's title, bullet text, pictures and speaker notes are imported as an editable slide, saved as a <b>draft</b> you review before publishing. Layouts, fonts and animations are not carried over. To add what PowerPoint cannot express, type these on their own lines in the speaker notes:</p>
        <ul className="mt-2 space-y-1">{IMPORT_HELP.map(([code, what]) => <li key={code}><code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{code}</code> <span className="text-[var(--color-ink-soft)]">{what}</span></li>)}</ul>
        <p className="mt-2 text-[var(--color-ink-soft)]">Any other note text stays as the teacher-only note. After importing you can also add a simulation or change anything in the editor.</p>
      </details>
      {!usingDatabase() && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No database connection: decks are kept in this browser only.</p>}
      {err && <p className="mt-2 text-sm text-[var(--color-coral)]">{err}</p>}
      <div className="mt-4 divide-y divide-[var(--color-line)] rounded-xl border border-[var(--color-line)]" data-testid="admin-deck-list">
        {(decks ?? []).map((d) => (
          <div key={d.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1"><div className="truncate font-semibold text-[var(--color-ink)]">{d.title}</div>
              <div className="text-xs text-[var(--color-ink-soft)]">{(d.placements ?? []).map((p) => p.code).join(", ") || "Not placed yet"} · {d.slides.length} slides · v{d.version}{d.bundled ? " · starter deck" : ""}</div></div>
            <span className={`rounded-md px-2 py-0.5 text-xs ${d.status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>{d.status === "published" ? "Published" : "Draft"}</span>
            <button type="button" onClick={() => edit(d)} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-line)] px-3 text-sm" data-testid={`admin-deck-edit-${d.id}`}><Pencil size={15} /> Edit</button>
            {!d.bundled && <button type="button" onClick={async () => { await publishMaster(d, d.status !== "published"); load(); }} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-line)] px-3 text-sm">{d.status === "published" ? <><EyeOff size={15} /> Unpublish</> : <><Eye size={15} /> Publish</>}</button>}
            <button type="button" onClick={async () => { if (window.confirm(d.bundled ? `Remove the starter deck "${d.title}"? You can bring starter decks back later.` : `Delete "${d.title}"? Teachers' copies are kept.`)) { try { await removeMaster(d); setErr(null); } catch (e) { setErr(`Could not delete: ${e.message ?? e}${d.bundled ? " (run classes_and_removals_incremental.sql in Supabase first)" : ""}`); } load(); } }} className="grid min-h-[44px] min-w-[44px] place-items-center rounded-lg text-[var(--color-coral)]" aria-label={`Delete ${d.title}`} data-testid={`admin-deck-delete-${d.id}`}><Trash2 size={16} /></button>
          </div>))}
        {decks && decks.length === 0 && <div className="p-6 text-sm text-[var(--color-ink-soft)]">No decks yet.</div>}
        {removed > 0 && <div className="p-3 text-sm"><button type="button" className="underline" onClick={async () => { await restoreStarters(); load(); }} data-testid="restore-starters">Bring back {removed} removed starter deck{removed === 1 ? "" : "s"}</button></div>}
      </div>
    </div>
  );
}
