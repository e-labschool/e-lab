import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Upload, Plus, Folder, Loader2, X, Link2, Check, AlertTriangle } from "lucide-react";
import { useResourceFolders } from "../../lib/useResourceFolders.js";
import { createFolder } from "../../lib/folderService.js";
import { legacyCategoryForFolder, isSyntheticFolderId } from "../../lib/resourceFolders.js";
import { listAllResourcesForAdmin, uploadResourceFile, createResource, updateResource, deleteResource, validateResourceFile, LEVEL_OPTIONS } from "../../lib/resourceService.js";
import { detectResourceMeta } from "../../lib/resources/detectResourceMeta.js";
import { TEACHER_FOLDERS, FILE_ROLES, rowFromDetection, rowProblem, payloadForRow, legacyTopic, codesOfRow, coverage, untagged, sortZipEntries, bundleTitleFromZip, bundleRows, withRole, bundleFields, mimeForName } from "../../lib/resources/teacherLibrary.js";
import { codesFromName as codesFromBundleName } from "../../lib/resources/teacherLibrary.js";
import { codeLabel } from "../../lib/planner/lessonLibrary.js";
import { saveMaster } from "../../lib/decks/deckService.js";
import { newId } from "../../lib/decks/deckModel.js";
import { syllabusIdOfCodes } from "../../lib/planner/syllabus.js";
import RelatedSims from "./RelatedSims.jsx";
import CurriculumSwitch, { useCurriculumPref } from "../../components/planner/CurriculumSwitch.jsx";
import TopicPicker from "../../components/planner/TopicPicker.jsx";

// Admin > Teacher resources: one page to drop files into folders by type, tag them with syllabus topics, and see where the gaps are.
const btn = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink)]/50";
const btnP = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--color-ink)] px-4 text-sm font-semibold text-white disabled:opacity-40";
const inp = "min-h-[44px] w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm";

export default function TeacherResources() {
  const { folders, tree, source, reason: folderReason, error: folderError, loading: foldersLoading, refetch } = useResourceFolders("admin", { strict: true });
  const [rows, setRows] = useState([]); const [files, setFiles] = useState([]); const [tab, setTab] = useState("files"); const [sel, setSel] = useState("all"); const [needsTopic, setNeedsTopic] = useState(false);
  const [over, setOver] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [picker, setPicker] = useState(null); const [link, setLink] = useState(null);
  const fileRef = useRef(null); const prefill = useRef(null); const [bundles, setBundles] = useState({}); // bundleId -> { title, skipped }
  const load = () => listAllResourcesForAdmin().then((r) => setRows(r.filter((x) => x.audience === "teacher" || x.audience === "both"))).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const teacherTop = useMemo(() => folders.filter((f) => !f.parent_id && (f.audience === "teacher" || f.audience === "both")), [folders]);
  const bySlug = useMemo(() => Object.fromEntries(teacherTop.map((f) => [f.slug, f])), [teacherTop]);
  const missing = TEACHER_FOLDERS.filter((f) => !bySlug[f.slug]);
  const allRows = useMemo(() => rows.map((r) => ({ ...r, id: r.id })), [rows]);
  const countIn = (id) => allRows.filter((r) => r.folder_id === id).length;
  const noTopic = useMemo(() => untagged(allRows), [allRows]);
  const shown = allRows.filter((r) => (sel === "all" || r.folder_id === sel) && (!needsTopic || !codesOfRow(r).length));
  const [covCur, setCovCur] = useCurriculumPref({ id: "ib-dp", level: "AS & A" });
  const cov = useMemo(() => coverage(allRows, teacherTop, covCur.id), [allRows, teacherTop, covCur.id]);

  async function addFiles(list) {
    const fresh = []; setErr("");
    for (const f of list) {
      if (/\.zip$/i.test(f.name)) { try { fresh.push(...(await unzipBundle(f))); } catch (e) { setErr(`${f.name}: ${e.message || "could not be opened as a zip."}`); } continue; }
      const bad = validateResourceFile?.(f); if (bad && typeof bad === "string") { setErr(`${f.name}: ${bad}`); continue; }
      const d = await detectResourceMeta(f); const row = rowFromDetection(f, d);
      const pf = prefill.current; if (pf) { row.folderSlug = pf.slug; if (pf.code) row.codes = [pf.code]; }
      else if (sel !== "all") { const fo = teacherTop.find((x) => x.id === sel); if (fo && TEACHER_FOLDERS.some((x) => x.slug === fo.slug)) row.folderSlug = fo.slug; }
      fresh.push({ ...row, status: "ready" });
    }
    prefill.current = null; setFiles((cur) => [...cur, ...fresh.filter((r) => !cur.some((c) => c.id === r.id))]); setTab("files");
  }
  // One zip = one bundle: every file inside becomes a row that shares the bundle's title and topics. Folders inside the zip are ignored.
  async function unzipBundle(zipFile) {
    const JSZip = (await import("jszip")).default; const zip = await JSZip.loadAsync(await zipFile.arrayBuffer());
    const { keep, skipped } = sortZipEntries(Object.keys(zip.files).filter((n) => !zip.files[n].dir));
    if (!keep.length) throw new Error("No supported files inside. Use PDF, Word, PowerPoint, Excel, PNG, JPEG, text or CSV.");
    const bundleId = newId(); const title = bundleTitleFromZip(zipFile.name); const files = [];
    for (const n of keep) { const base = n.replace(/^.*\//, ""); const blob = await zip.files[n].async("blob"); files.push(new File([blob], base, { type: mimeForName(base) ?? "", lastModified: zip.files[n].date?.getTime?.() ?? 0 })); }
    const tooBig = files.filter((f) => validateResourceFile?.(f)); const okFiles = files.filter((f) => !validateResourceFile?.(f));
    const codes = codesFromBundleName(title);
    setBundles((b) => ({ ...b, [bundleId]: { title, codes, skipped: [...skipped.map((x) => `${x} (type not supported)`), ...tooBig.map((f) => `${f.name} (${validateResourceFile(f)})`)] } }));
    return bundleRows(bundleId, title, okFiles, codes).map((r) => ({ ...r, status: "ready" }));
  }
  const setBundle = (id, p) => { setBundles((b) => ({ ...b, [id]: { ...b[id], ...p } })); setFiles((cur) => cur.map((r) => (r.bundleId === id ? { ...r, ...(p.title !== undefined ? { bundleTitle: p.title } : {}), ...(p.codes ? { codes: p.codes } : {}) } : r))); };
  const patch = (id, p) => setFiles((cur) => cur.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const ready = files.filter((r) => r.status !== "done" && !rowProblem(r));

  async function publish(asDraft) {
    if (source !== "database") { setErr("Resource folders could not be verified. Retry after permissions are repaired."); return; }
    setBusy(true); setErr(""); setMsg(""); let done = 0;
    for (const r of files.filter((x) => x.status !== "done" && (asDraft || !rowProblem(x)))) {
      const folder = bySlug[r.folderSlug]; if (!folder) { patch(r.id, { status: "error", error: "That folder does not exist yet." }); continue; }
      patch(r.id, { status: "working", error: null });
      try {
        const category = legacyCategoryForFolder(tree, folder.id, "teacher"); const status = asDraft ? "draft" : "published";
        const common = { ...payloadForRow(r, { folderId: source === "database" && !isSyntheticFolderId(folder.id) ? folder.id : null, category, status }) };
        let warnings = []; let deckId = null;
        if (r.presentable && r.file && /\.pptx$/i.test(r.file.name)) {
          const { importPptx, prepareImageInBrowser } = await import("../../lib/decks/importPptx.js");
          const res = await importPptx(await r.file.arrayBuffer(), { parse: (x) => new DOMParser().parseFromString(x, "application/xml"), prepareImage: prepareImageInBrowser, fileName: r.file.name });
          deckId = newId();
          await saveMaster({ id: deckId, title: r.title.trim() || res.title, summary: "", topicKey: null, placements: r.codes.map((code) => ({ syllabus: syllabusIdOfCodes([code]), code })), status, version: 1, slides: res.slides, seedKey: null });
          warnings = res.warnings; patch(r.id, { slides: res.slides.length });
        }
        let payload;
        if (r.link) payload = { ...common, external_url: r.link };
        else { const up = await uploadResourceFile(r.file, { audience: "teacher", category }); payload = { ...common, external_url: null, file_path: up.filePath, original_file_name: up.originalFileName, mime_type: up.mimeType, file_size: up.fileSize }; }
        await createResource({ ...payload, ...bundleFields(r, deckId) });
        patch(r.id, { status: "done", warnings }); done++;
      } catch (e) { patch(r.id, { status: "error", error: e.message || "Could not save this file." }); }
    }
    setBusy(false); setMsg(done ? `${done} file${done === 1 ? "" : "s"} ${asDraft ? "saved as drafts" : "published for teachers"}.` : ""); await load();
  }

  return (
    <div className="mx-auto max-w-6xl" data-testid="admin-teacher-resources"
      onDragOver={(e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); }}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold text-[var(--color-ink)]">Teacher resources</h1><span className="flex-1" />
        <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="tablist">
          {[["files", "Files"], ["coverage", "Coverage map"], ["related", "Related simulations"]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} data-testid={`tab-${k}`} onClick={() => setTab(k)} className={`min-h-[44px] px-4 text-sm font-semibold ${tab === k ? "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]" : ""}`}>{l}</button>)}
        </div>
      </div>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Keep subject guides, data booklets, reports and other standalone reference documents here. Existing teacher files remain available.</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3"><p className="text-sm"><strong>Teaching materials are linked automatically.</strong> Upload presentations, worksheets, exit tickets and other session files in Teaching Decks. Published files also appear in the teacher’s Resources → Teaching materials, with the same permissions. No second upload is needed.</p><Link to="/admin/decks" className={btnP}>Open Teaching Decks</Link></div>

      {!foldersLoading && source !== "database" && (
        <div role="alert" className="admin-inline-notice mt-3" data-testid="folders-unavailable"><AlertTriangle size={16} className="shrink-0"/> <div className="min-w-0 flex-1"><strong>Could not verify resource folders.</strong><p>{folderReason === "not-migrated" ? "Install the resource-folders schema first." : "Check the database connection and folder permissions (migration 15). Existing resources are unchanged."}</p>{folderError && <details className="mt-1"><summary>Technical details</summary><p className="break-words">{folderError}</p></details>}</div><button type="button" className={btn} onClick={refetch}>Retry</button></div>)}
      {!foldersLoading && source === "database" && missing.length > 0 && (
        <div className="admin-inline-notice mt-3" data-testid="folders-missing"><AlertTriangle size={16} className="shrink-0"/> <div><strong>{missing.length} reference categories are not configured.</strong><details className="mt-1"><summary>View missing categories</summary><p>{missing.map(m=>m.name).join(", ")}. Migration 15 adds genuinely missing standard folders without moving existing files.</p></details></div></div>)}
      {err && <p className="mt-3 text-sm text-[var(--color-coral)]" role="alert" data-testid="tr-error">{err}</p>}
      {msg && <p className="mt-3 text-sm font-semibold text-[#085041]" role="status" data-testid="tr-msg">{msg}</p>}

      <input ref={fileRef} type="file" multiple className="hidden" data-testid="tr-file" onChange={(e) => { const l = [...e.target.files]; e.target.value = ""; addFiles(l); }} />
      <div className="mt-4 grid gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2" aria-label="Folders" data-testid="tr-folders">
          <button type="button" onClick={() => setSel("all")} aria-current={sel === "all"} className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${sel === "all" ? "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)] font-bold" : "hover:bg-[var(--color-paper)]"}`}>All teacher files<span className="ml-auto text-xs text-[var(--color-ink-faint)]">{allRows.length}</span></button>
          {teacherTop.map((f) => <button key={f.id} type="button" onClick={() => setSel(f.id)} aria-current={sel === f.id} data-testid="tr-folder" className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${sel === f.id ? "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)] font-bold" : "hover:bg-[var(--color-paper)]"}`}><Folder size={15} /><span className="truncate">{f.name}</span><span className="ml-auto text-xs text-[var(--color-ink-faint)]">{countIn(f.id)}</span></button>)}
          <button type="button" onClick={async () => { const name = window.prompt("Folder name"); if (!name?.trim()) return; try { await createFolder({ name: name.trim(), audience: "teacher" }); refetch(); } catch (e) { setErr(e.message); } }} className={`${btn} mt-2 w-full`} data-testid="tr-new-folder"><Plus size={15} /> New folder</button>
          <button type="button" onClick={() => { setNeedsTopic((v) => !v); setTab("files"); }} aria-pressed={needsTopic} data-testid="tr-needs-topic" className={`mt-1 flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${needsTopic ? "bg-amber-100 font-bold" : "hover:bg-[var(--color-paper)]"}`}><AlertTriangle size={15} className="text-amber-600" /> Needs a topic<span className="ml-auto text-xs">{noTopic.length}</span></button>
        </aside>

        <section className="min-w-0">
          {tab === "files" && <>
            <div className={`rounded-xl border-2 border-dashed p-6 text-center ${over ? "border-[var(--color-indigo)] bg-[var(--color-indigo-soft)]" : "border-[var(--color-line)]"}`} data-testid="tr-drop">
              <Upload className="mx-auto text-[var(--color-ink-faint)]" size={22} /><p className="mt-1 text-sm font-semibold text-[var(--color-ink)]">Drop standalone reference files or a .zip here</p>
              <p className="text-xs text-[var(--color-ink-faint)]">Kind, title, folder and topic are inferred from the filename. Review the standalone reference files before publishing. Complete session folders belong in Teaching Decks.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2"><button type="button" className={btn} onClick={() => fileRef.current?.click()}>Choose files</button><button type="button" className={btn} onClick={() => setLink({ title: "", url: "" })} data-testid="tr-add-link"><Link2 size={15} /> Add a video or link</button></div>
            </div>

            {link && (
              <form className="mt-3 grid gap-2 rounded-xl border border-[var(--color-line)] p-3 sm:grid-cols-[1fr_1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); try { new URL(link.url); } catch { return setErr("That link does not look right. Start it with https://"); }
                setFiles((c) => [...c, { id: `link:${link.url}`, link: link.url, title: link.title.trim() || link.url, kind: "Other", folderSlug: "videos-links", codes: [], level: "", presentable: false, notes: [], status: "ready" }]); setLink(null); }}>
                <input className={inp} placeholder="Title" value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} aria-label="Link title" /><input className={inp} placeholder="https://…" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} aria-label="Link address" required /><button className={btnP} type="submit">Add</button><button type="button" className={btn} onClick={() => setLink(null)}>Cancel</button>
              </form>)}

            {Object.entries(bundles).filter(([id]) => files.some((f) => f.bundleId === id)).map(([id, b]) => { const mine = files.filter((f) => f.bundleId === id); return (
              <div key={id} className="mt-4 rounded-xl border border-[#bcd0fb] bg-[#eef3ff] p-3" data-testid="tr-bundle" data-bundle={id}>
                <div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-[#2647C4] px-2 py-1 text-xs font-bold text-white">BUNDLE</span><span className="text-sm font-semibold text-[var(--color-ink)]">{mine.length} file{mine.length === 1 ? "" : "s"}</span>
                  <input className={`${inp} max-w-sm`} value={b.title} onChange={(e) => setBundle(id, { title: e.target.value })} aria-label="Bundle title" data-testid="tr-bundle-title" />
                  <button type="button" className={btn} onClick={() => setPicker({ type: "bundle", id, value: b.codes ?? [] })} data-testid="tr-bundle-topics">{b.codes?.length ? `Topics: ${b.codes.slice(0, 3).map(codeLabel).join(", ")}${b.codes.length > 3 ? ` +${b.codes.length - 3}` : ""}` : "＋ Pick topics for the whole bundle"}</button></div>
                <p className="mt-2 text-xs text-[var(--color-ink-soft)]">Everything in this bundle shares the title and topics above. Only teachers can see bundle files. Change a file’s type if the guess is wrong.</p>
                {b.skipped?.length > 0 && <p className="mt-1 text-xs text-amber-800" data-testid="tr-bundle-skipped">Skipped: {b.skipped.join("; ")}</p>}
              </div>); })}

            {files.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--color-line)]" data-testid="tr-review">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-[var(--color-ink-faint)]"><tr><th className="p-2">File</th><th className="p-2">Title</th><th className="p-2">Type / folder</th><th className="p-2">Topics</th><th className="p-2">Level</th><th className="p-2" /></tr></thead>
                  <tbody>{files.map((r) => { const problem = rowProblem(r); return (
                    <tr key={r.id} className={`border-t border-[var(--color-line)] align-top ${r.status === "done" ? "bg-[#eaf6f1]" : problem ? "bg-amber-50" : ""}`} data-testid="tr-row" data-problem={problem ?? ""} data-status={r.status}>
                      <td className="max-w-[170px] p-2"><p className="truncate text-xs text-[var(--color-ink-faint)]" title={r.file?.name ?? r.link}>{r.file?.name ?? r.link}</p>
                        {r.file && /\.pptx$/i.test(r.file.name) && <label className="mt-1 flex min-h-[44px] items-center gap-1 text-xs"><input type="checkbox" className="h-4 w-4" checked={r.presentable} onChange={(e) => patch(r.id, { presentable: e.target.checked })} data-testid="tr-presentable" /> Present inside e-Lab (original file kept)</label>}</td>
                      <td className="p-2"><input className={inp} value={r.title} onChange={(e) => patch(r.id, { title: e.target.value })} aria-label="Title" data-testid="tr-title" /></td>
                      <td className="p-2">{r.bundleId && <select className={`${inp} mb-1`} value={r.role} onChange={(e) => patch(r.id, withRole(r, e.target.value))} aria-label="Type" data-testid="tr-role">{FILE_ROLES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>}<select className={inp} value={r.folderSlug} onChange={(e) => patch(r.id, { folderSlug: e.target.value })} aria-label="Folder" data-testid="tr-folder-select">{TEACHER_FOLDERS.map((f) => <option key={f.slug} value={f.slug}>{f.name}</option>)}</select></td>
                      <td className="p-2"><button type="button" onClick={() => setPicker({ type: "row", id: r.id, value: r.codes })} data-testid="tr-topics" className={`min-h-[44px] w-full rounded-md border px-2 text-left text-xs ${problem === "Needs a topic" ? "border-amber-400 font-semibold text-amber-900" : "border-[var(--color-line)]"}`}>{r.codes.length ? r.codes.slice(0, 3).map(codeLabel).join(", ") + (r.codes.length > 3 ? ` +${r.codes.length - 3}` : "") : "＋ Pick topics (needed)"}</button></td>
                      <td className="p-2"><select className={inp} value={r.level} onChange={(e) => patch(r.id, { level: e.target.value })} aria-label="Level"><option value="">SL and HL</option>{LEVEL_OPTIONS.map((l) => <option key={l} value={l}>{l}</option>)}</select></td>
                      <td className="p-2 text-right">
                        {r.status === "working" ? <Loader2 className="inline h-4 w-4 animate-spin" /> : r.status === "done" ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#085041]"><Check size={14} /> Added{r.slides ? ` · ${r.slides} slides` : ""}</span>
                          : <button type="button" onClick={() => setFiles((c) => c.filter((x) => x.id !== r.id))} aria-label="Remove from list" className="flex h-11 w-11 items-center justify-center text-[var(--color-ink-faint)]"><X size={16} /></button>}
                        {r.status === "error" && <p className="text-xs text-[var(--color-coral)]">{r.error}</p>}{r.warnings?.length > 0 && <p className="text-left text-xs text-amber-800">{r.warnings.length} note{r.warnings.length === 1 ? "" : "s"} on the slides: {r.warnings[0]}</p>}
                      </td>
                    </tr>); })}</tbody>
                </table>
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-line)] p-3">
                  <button type="button" className={btnP} disabled={busy || source !== "database" || ready.length === 0 || missing.length > 0} onClick={() => publish(false)} data-testid="tr-publish">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Publish the ${ready.length} ready file${ready.length === 1 ? "" : "s"}`}</button>
                  <button type="button" className={btn} disabled={busy || source !== "database" || files.every((f) => f.status === "done") || missing.length > 0} onClick={() => publish(true)} data-testid="tr-draft">Save all as drafts</button>
                  <span className="text-xs text-[var(--color-ink-faint)]">{files.filter((r) => rowProblem(r) && r.status !== "done").length} need attention (highlighted)</span>
                </div>
              </div>)}

            <div className="mt-5" data-testid="tr-list">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">{needsTopic ? "Files that need a topic" : sel === "all" ? "All teacher files" : teacherTop.find((f) => f.id === sel)?.name}</h2>
              {shown.length === 0 ? <p className="mt-2 rounded-lg border border-dashed border-[var(--color-line)] p-6 text-center text-sm text-[var(--color-ink-faint)]">{needsTopic ? "Every file has a topic." : "Nothing here yet. Drop files above."}</p> : (
                <ul className="mt-2 flex flex-col gap-1.5">{shown.map((r) => { const c = codesOfRow(r); return (
                  <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2 pl-3" data-testid="tr-file-row">
                    <div className="min-w-[200px] flex-1"><p className="text-sm font-semibold text-[var(--color-ink)]">{r.title}</p><p className="text-xs text-[var(--color-ink-faint)]">{r.resource_type}{r.level ? ` · ${r.level}` : ""} · {r.status}</p></div>
                    <p className={`max-w-[260px] truncate text-xs ${c.length ? "text-[#0c447c]" : "font-semibold text-amber-700"}`}>{c.length ? c.slice(0, 3).map(codeLabel).join(", ") + (c.length > 3 ? ` +${c.length - 3}` : "") : "No topic"}</p>
                    <button type="button" className={btn} onClick={() => setPicker({ type: "saved", id: r.id, value: c })} data-testid="tr-set-topics">{c.length ? "Change topics" : "Set topics"}</button>
                    <button type="button" aria-label={`Delete ${r.title}`} data-testid="tr-delete" onClick={async () => { if (!window.confirm(`Delete "${r.title}"? Teachers will no longer see it. This cannot be undone.`)) return; try { await deleteResource(r); setMsg("Deleted."); await load(); } catch (e) { setErr(`Could not delete: ${e.message}`); } }} className="grid min-h-[44px] min-w-[44px] place-items-center rounded-lg text-[var(--color-coral)]"><Trash2 size={16} /></button>
                  </li>); })}</ul>)}
            </div>
          </>}

          {tab === "related" && <RelatedSims rows={allRows} />}

          {tab === "coverage" && (<>
            <CurriculumSwitch className="mb-3" value={covCur} onChange={(c) => setCovCur({ ...c })} />
            <div className="overflow-x-auto rounded-xl border border-[var(--color-line)]" data-testid="tr-coverage">
              <table className="w-full min-w-[760px] text-sm"><thead className="bg-black/[0.03] text-xs uppercase tracking-wide text-[var(--color-ink-faint)]"><tr><th className="p-2 text-left">Topic</th>{TEACHER_FOLDERS.map((f) => <th key={f.slug} className="p-2 text-center">{f.name.replace(" (presentable)", "").replace(" and mark schemes", "")}</th>)}</tr></thead>
                <tbody>{cov.map((row) => (
                  <tr key={row.code} className="border-t border-[var(--color-line)]"><td className="p-2"><span className="mr-2 font-mono text-xs text-[var(--color-ink-faint)]">{row.code}</span>{row.title}</td>
                    {TEACHER_FOLDERS.map((f) => <td key={f.slug} className="p-1 text-center">{row.cells[f.slug] > 0 ? <span className="font-bold text-[#085041]" data-testid="cov-count">{row.cells[f.slug]}</span>
                      : <button type="button" aria-label={`Add ${f.name} for ${row.code}`} data-testid="cov-gap" onClick={() => { prefill.current = { slug: f.slug, code: row.code }; fileRef.current?.click(); }} className="mx-auto flex h-9 w-9 items-center justify-center rounded-md text-lg font-bold text-orange-500 hover:bg-orange-50">＋</button>}</td>)}</tr>))}</tbody></table>
            </div></>)}
        </section>
      </div>

      {picker && <TopicDialog value={picker.value} onClose={() => setPicker(null)} onDone={async (codes) => {
        if (picker.type === "row") patch(picker.id, { codes });
        else if (picker.type === "bundle") setBundle(picker.id, { codes });
        else { try { await updateResource(picker.id, { topic_codes: codes, ...legacyTopic(codes[0] ?? "") }); await load(); } catch (e) { setErr(e.message); } }
        setPicker(null); }} />}
    </div>
  );
}

function TopicDialog({ value, onClose, onDone }) {
  const [v, setV] = useState(value); const [cur, setCur] = useCurriculumPref({ id: syllabusIdOfCodes(value), level: "AS & A" });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-label="Topics for this file" data-testid="tr-topic-dialog" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] p-5">
        <p className="mb-1 text-base font-bold text-[var(--color-ink)]">Which topics is this for?</p><p className="mb-3 text-xs text-[var(--color-ink-faint)]">Tick a whole topic, or just the statements it covers.</p>
        <CurriculumSwitch className="mb-3" value={cur} onChange={setCur} />
        <TopicPicker key={`${cur.id}:${cur.level}`} value={v} onChange={setV} syllabusId={cur.id} level={cur.level} />
        <div className="mt-4 flex gap-2"><button type="button" className={btnP} onClick={() => onDone(v)} data-testid="tr-topics-done">Use these topics</button><button type="button" className={btn} onClick={onClose}>Cancel</button></div>
      </div>
    </div>
  );
}
