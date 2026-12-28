import { SessionTopicMapping, FileTeachingMetadata } from "../../components/lesson-library/TeachingMetadata.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FolderUp, FileArchive, Upload, Eye, Lock, Loader2, AlertTriangle, ChevronRight } from "lucide-react";
import { CURRICULA, SUBJECTS, ROLE_NAMES } from "../../lib/lesson-library/model.js";
import { readFolder, readZip } from "../../lib/lesson-library/import.js";
import { listImports, listLibraryFiles, importLibrary, publishImport, setDownload, setTier, saveLibraryTeachingMetadata, attachPdfPreview, discardDraft } from "../../lib/lesson-library/service.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSessionState, sessionKey } from "../../lib/sessionState.js";
import { adminReturnState } from "../../lib/adminNavigation.jsx";
const btn="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 text-sm font-semibold disabled:opacity-50";
const primary=btn+" !bg-[#2647C4] !border-[#2647C4] text-white";
const select="min-h-[44px] w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm";
const panel="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4";
export default function LessonLibraryAdmin({embedded=false}){
  const {user}=useAuth(),location=useLocation();
  const key=name=>user?.id?sessionKey("admin",user.id,"lesson-library",name):null;
  const [curriculum,setCurriculum]=useSessionState(key("curriculum"),"ib-dp"),[subject,setSubject]=useSessionState(key("subject"),"Chemistry"),[label,setLabel]=useState("");
  const [review,setReview]=useState(null),[batches,setBatches]=useState([]),[selected,setSelected]=useSessionState(key("selected"),null),[files,setFiles]=useState([]);
  const [busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState(""),[issues,setIssues]=useState([]);
  const [loading,setLoading]=useState(true);
  const folder=useRef(null),zip=useRef(null),single=useRef(null),pdf=useRef(null),pdfRow=useRef(null),restore=useRef(null);
  const batch=batches.find(x=>x.id===selected);
  async function refresh(id=selected){const all=await listImports();setBatches(all);const wanted=id&&all.some(x=>x.id===id)?id:all[0]?.id??null;setSelected(wanted);setFiles(wanted?await listLibraryFiles({importId:wanted}):[]);}
  useEffect(()=>{refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);
  async function run(fn){setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);setProgress("");}}
  function changeScope(fn,value){fn(value);setReview(null);}
  async function inspect(list,kind){
    if(!list?.length)return;
    await run(async()=>{setProgress("Checking folder names and file sizes…");const existing=(await listLibraryFiles({curriculum,subject})).map(f=>f.relative_path);
      const result=kind==="zip"?await readZip(list[0],existing):await readFolder(list,existing);
      setReview(result);setIssues([]);setLabel(kind==="zip"?list[0].name.replace(/\.zip$/i,""):(result.accepted[0]?.relative_path.split("/")[0]||"New teaching sessions"));});
  }
  async function upload(){
    if(!review||!label.trim())return;
    await run(async()=>{const result=await importLibrary({label:label.trim(),curriculum,subject,entries:review.accepted,onProgress:setProgress});
      setIssues(result.issues);setReview(null);await refresh(result.id);setNotice("Draft imported. Check all previews before publishing.");});
  }
  async function loadBatch(id){await run(async()=>{setSelected(id);setFiles(await listLibraryFiles({importId:id}));setIssues([]);});}
  const byId=new Map(files.map(f=>[f.id,f]));
  const ready=(f)=>f.source_ready&&(f.role==="index"||f.preview_count>0||byId.get(f.preview_owner_id)?.preview_count>0);
  const complete=!!batch&&files.length===batch.expected_files&&files.every(ready);
  function choosePdf(f){pdfRow.current=f;pdf.current?.click();}
  return <div className={embedded?"w-full":"mx-auto max-w-7xl p-5 md:p-8"} data-testid="admin-lesson-library">
    {!embedded&&<div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-[28px] font-bold">Lesson Library</h1><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Upload original folders and review protected previews before publishing to Teach.</p></div><Link to="/admin/teacher-resources" className={btn}>Existing teacher resources <ChevronRight size={15}/></Link></div>}
    <section className={panel+" mt-5"}>
      <h2 className="font-semibold">Import teaching sessions</h2><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Upload your complete topic and session folders. Original file and folder names are retained.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Curriculum<select disabled={busy} className={select+" mt-1"} value={curriculum} onChange={e=>changeScope(setCurriculum,e.target.value)}>{CURRICULA.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="text-sm font-medium">Subject<select disabled={busy} className={select+" mt-1"} value={subject} onChange={e=>changeScope(setSubject,e.target.value)}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select></label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={primary} disabled={busy||loading} onClick={()=>folder.current?.click()}><FolderUp size={17}/> Upload folder</button>
        <button className={btn} disabled={busy||loading} onClick={()=>zip.current?.click()}><FileArchive size={17}/> Upload ZIP</button>
        <button className={btn} disabled={busy||loading} onClick={()=>single.current?.click()}><Upload size={17}/> Upload files</button>
        <button className={btn} disabled={busy||loading} onClick={()=>restore.current?.click()}>Restore private library backup</button>
      </div>
      <input type="file" hidden accept=".zip" ref={restore} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)run(async()=>{const {restoreLibraryBackup}=await import("../../lib/lesson-library/backup.js");const id=await restoreLibraryBackup(f,setProgress);await refresh(id);setNotice("Backup restored as a draft. Review before publishing.");});}}/>
      <input type="file" hidden multiple webkitdirectory="" ref={folder} onChange={e=>{const list=Array.from(e.target.files);e.target.value="";inspect(list,"folder");}}/>
      <input type="file" hidden accept=".zip,application/zip" ref={zip} onChange={e=>{const list=Array.from(e.target.files);e.target.value="";inspect(list,"zip");}}/>
      <input type="file" hidden multiple accept=".pdf,.pptx,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.csv" ref={single} onChange={e=>{const list=Array.from(e.target.files);e.target.value="";inspect(list,"folder");}}/>
      <input type="file" hidden accept=".pdf,application/pdf" ref={pdf} onChange={e=>{const f=e.target.files?.[0],row=pdfRow.current;e.target.value="";if(f&&row)run(async()=>{await attachPdfPreview(row,f,setProgress);await refresh(selected);setNotice("Protected preview prepared. Review it before publishing.");});}}/>
      <p className="mt-3 text-xs text-[var(--color-ink-faint)]">Maximum 25 MB per source file, 150 MB per ZIP, 350 MB expanded. PDF and image previews are generated on import. Keep same-name PDF companions for Office files, or attach a PDF preview afterward.</p>
      {review&&<div className="mt-4 border-t border-[var(--color-line)] pt-4">
        <label className="block text-sm font-semibold">Import name<input value={label} disabled={busy} className={select+" mt-1"} onChange={e=>setLabel(e.target.value)} maxLength={200}/></label>
        <p className="mt-3 text-sm font-semibold">{review.accepted.length} files · {(review.bytes/1048576).toFixed(1)} MB · exact paths retained</p>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-[var(--color-line)]">{review.accepted.map(f=><div key={f.path_key} className="flex items-start justify-between gap-3 border-b border-[var(--color-line)] p-2.5 text-xs last:border-0"><span className="break-all">{f.relative_path}</span><span className="shrink-0 text-[var(--color-ink-faint)]">{ROLE_NAMES[f.role]}</span></div>)}</div>
        {review.skipped.length>0&&<details className="mt-2 text-sm text-amber-700"><summary>{review.skipped.length} unsupported/system files excluded — review</summary><ul>{review.skipped.map(s=><li key={s.path} className="break-all text-xs">{s.path} — {s.reason}</li>)}</ul></details>}
        <div className="mt-3 flex gap-2"><button className={primary} disabled={busy||!label.trim()||!review.accepted.length} onClick={upload}>Upload as draft</button><button className={btn} disabled={busy} onClick={()=>setReview(null)}>Cancel</button></div>
      </div>}
    </section>
    {(busy||loading)&&<p role="status" className="mt-3 flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin"/>{progress||"Working…"}</p>}
    {error&&<p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice&&<p role="status" className="mt-3 text-sm text-[var(--color-teal)]">{notice}</p>}
    {issues.length>0&&<div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><p className="font-semibold flex items-center gap-2"><AlertTriangle size={16}/> Import needs attention</p>{issues.map((i,n)=><p key={n} className="mt-1 break-all text-xs">{i.path}: {i.error}</p>)}<p className="mt-2 text-xs">Missing originals: discard the incomplete draft and re-import. Missing previews: attach a PDF below.</p></div>}
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className={panel}><h2 className="mb-3 font-semibold">Imports</h2>{batches.length===0&&!loading&&<p className="text-sm text-[var(--color-ink-faint)]">No imports yet.</p>}{batches.map(b=><button key={b.id} className={"mb-1 block w-full rounded-lg p-2.5 text-left text-sm "+(b.id===selected?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"hover:bg-[var(--color-paper)]")} disabled={busy} onClick={()=>loadBatch(b.id)}><span className="block break-words font-semibold">{b.label}</span><span className="text-xs">{b.subject} · {b.status}</span></button>)}</aside>
      {batch&&<section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold break-words">{batch.label}</h2><p className="mt-1 text-sm text-[var(--color-ink-soft)]">{files.filter(ready).length}/{batch.expected_files} ready · {batch.status}</p></div><div className="flex flex-wrap gap-2">
          <select aria-label="Access tier" disabled={busy} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm" value={batch.access_tier} onChange={e=>run(async()=>{await setTier(batch.id,e.target.value);await refresh(batch.id);})}><option value="free">Free registered teachers</option><option value="premium">Premium teachers</option></select>
          {batch.status==="published"?<button className={btn} disabled={busy} onClick={()=>run(async()=>{await publishImport(batch.id,false);await refresh(batch.id);})}>Unpublish</button>:<button className={primary} disabled={busy||!complete||batch.status==="discarding"} onClick={()=>run(async()=>{await publishImport(batch.id);await refresh(batch.id);setNotice("Published to Teach and Class Planner.");})}>Publish import</button>}
          <button className={btn} disabled={busy||files.length!==batch.expected_files||files.some(f=>!f.source_ready)} onClick={()=>run(async()=>{const {exportLibraryBackup}=await import("../../lib/lesson-library/backup.js");await exportLibraryBackup(batch.id,setProgress);setNotice("Private library backup prepared. Store it securely.");})}>Backup import</button>
          {["draft","discarding"].includes(batch.status)&&<button className={btn+" text-[var(--color-coral)]"} disabled={busy} onClick={()=>{if(window.confirm("Discard this draft and its uploaded originals and previews? This does not affect other imports."))run(async()=>{try{await discardDraft(batch.id);setNotice("Draft discarded.");}finally{await refresh(null);}});}}>Discard draft</button>}
        </div></div>
        {!complete&&<p className="mt-3 text-sm text-[var(--color-ink-soft)]">All originals and teaching previews must be ready before this import can be published. Administrative index files do not require previews.</p>}
        {batch.curriculum==="ib-dp"&&batch.subject==="Chemistry"&&<SessionTopicMapping files={files} busy={busy} onSave={(ids,patch)=>run(async()=>{await saveLibraryTeachingMetadata(ids,patch);await refresh(batch.id);setNotice("Session topic mapping saved.");})}/>}
        <div className="mt-3 divide-y divide-[var(--color-line)]">
          {files.map(f=><div key={f.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-[180px] flex-1"><p className="break-all text-sm font-semibold">{f.relative_path}</p><p className="mt-1 text-xs text-[var(--color-ink-faint)]">{ROLE_NAMES[f.role]} · {ready(f)?"Ready":f.source_ready?"Preview needed":"Original missing"}</p></div>
            {f.role!=="index"&&<><FileTeachingMetadata key={f.id+":"+f.presentation_order+":"+f.teacher_only} file={f} busy={busy} onSave={(ids,patch)=>run(async()=>{await saveLibraryTeachingMetadata(ids,patch);await refresh(batch.id);setNotice("Presentation settings saved.");})}/><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={f.download_allowed} disabled={busy} onChange={e=>run(async()=>{await setDownload(f.id,e.target.checked);await refresh(batch.id);})}/><Lock size={13}/> Allow download</label>
            {ready(f)&&<Link className={btn} to={"/admin/lesson-library/"+f.id+"/present"} state={adminReturnState(location)}><Eye size={15}/> Review</Link>}
            {batch.status==="draft"&&f.source_ready&&<button className={btn} disabled={busy} onClick={()=>choosePdf(f)}>{ready(f)?"Replace preview":"Attach PDF preview"}</button>}</>}
          </div>)}
        </div>
      </section>}
    </div>
  </div>;
}
