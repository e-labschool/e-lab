import { SessionTopicMapping, FileTeachingMetadata } from "../../components/lesson-library/TeachingMetadata.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, Lock, Loader2, AlertTriangle, ChevronRight, ChevronDown } from "lucide-react";
import { CURRICULA, SUBJECTS, ROLE_NAMES, isOfficeExtension, stemOf } from "../../lib/lesson-library/model.js";
import { teachingUnits, unitLabel } from "../../lib/lesson-library/uploadScope.js";
import { adminFolderIndex, adminTopicFolderLocation, adminSyllabusRoots, mapTopicUploadPath } from "../../lib/lesson-library/adminFolders.js";
import { collectDroppedFiles, reviewDroppedFiles } from "../../lib/lesson-library/drop.js";
import LibraryTrashControls from "../../components/lesson-library/LibraryTrashControls.jsx";
import {Trash2} from "lucide-react";
import AdminFolderBrowser from "../../components/lesson-library/AdminFolderBrowser.jsx";
import { readFolder, readZip } from "../../lib/lesson-library/import.js";
import { listImports, listLibraryFiles, importLibrary, publishImport, setDownload, setTier, saveLibraryTeachingMetadata, attachPdfPreview, listLibraryFolders, createLibraryFolder, generateSavedOfficePreview } from "../../lib/lesson-library/service.js";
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
  const [uploadUnit,setUploadUnit]=useSessionState(key("unit"),"S1",{validate:v=>v===""||teachingUnits.some(u=>u.code===v)}),[uploadCode,setUploadCode]=useSessionState(key("subtopic"),"S1.1",{validate:v=>typeof v==="string"}),[chosenFolder,setChosenFolder]=useSessionState(key("folder"),null,{validate:v=>v===null||typeof v==="string"});
  const [trashOpen,setTrashOpen]=useState(false),[actionRequest,setActionRequest]=useState(null),[undo,setUndo]=useState(null),[selectMode,setSelectMode]=useState(false),[selectedIds,setSelectedIds]=useState([]);
  function selectFiles(ids,yes){setSelectedIds(old=>yes?[...new Set([...old,...ids])]:old.filter(id=>!ids.includes(id)));}
  function requestAction(request){if(request.ids.length||request.path)setActionRequest({...request,curriculum,subject});}
  const [manageOpen,setManageOpen]=useState(false);
  const manageRef=useRef(null);
  useEffect(()=>{if(manageOpen)manageRef.current?.scrollIntoView?.({block:"start",behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?"instant":"smooth"});},[manageOpen]);
  const [revision,setRevision]=useState(0),[scopeData,setScopeData]=useState({key:"",rows:[],loading:true,error:""});
  const ib=curriculum==="ib-dp"&&subject==="Chemistry";
  const scopeUnit=teachingUnits.find(u=>u.code===uploadUnit);
  const subtopic=scopeUnit?.subtopics.find(t=>t.code===uploadCode);
  const scopeKey=[user?.id,curriculum,subject,revision].join("|");
  useEffect(()=>{
    let live=true;
    setScopeData({key:scopeKey,rows:[],loading:true,error:""});
    Promise.all([listLibraryFiles({curriculum,subject}),listLibraryFolders(curriculum,subject)]).then(([rows,folders])=>{if(live)setScopeData({key:scopeKey,rows,folders,loading:false,error:""});})
      .catch(e=>{if(live)setScopeData({key:scopeKey,rows:[],loading:false,error:e.message||"Could not load folders."});});
    return()=>{live=false;};
  },[scopeKey,curriculum,subject]);
  const scopeLoading=scopeData.key!==scopeKey||scopeData.loading;
  useEffect(()=>{setSelectedIds([]);setSelectMode(false);},[curriculum,subject]);
  const scopeError=scopeData.key===scopeKey?scopeData.error:"";
  const index=useMemo(()=>adminFolderIndex(scopeData.key===scopeKey?scopeData.rows:[],scopeData.key===scopeKey?scopeData.folders:[]),[scopeData,scopeKey]);
  const code=ib&&subtopic?subtopic.code:"";
  const needsSubtopic=ib&&!!scopeUnit&&!subtopic;
  const folderLocation=adminTopicFolderLocation(index,code,chosenFolder);
  const folder=useRef(null),zip=useRef(null),single=useRef(null),pdf=useRef(null),pdfRow=useRef(null),restore=useRef(null),runLock=useRef(false);
  const batch=batches.find(x=>x.id===selected);
  async function refresh(id=selected){const all=await listImports();setBatches(all);const wanted=id&&all.some(x=>x.id===id)?id:all[0]?.id??null;setSelected(wanted);setFiles(wanted?await listLibraryFiles({importId:wanted}):[]);setRevision(v=>v+1);}
  useEffect(()=>{refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);
  async function run(fn){if(runLock.current)return;runLock.current=true;setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(e.message||"Could not complete this action.");}finally{runLock.current=false;setBusy(false);setProgress("");}}
  function clearReview(){setReview(null);setError("");}
  function changeScope(fn,value){fn(value);clearReview();setUploadUnit("S1");setUploadCode("S1.1");setChosenFolder(null);}
  function chooseUnit(value){setUploadUnit(value);setUploadCode("");setChosenFolder(null);clearReview();}
  function chooseSubtopic(value){setUploadCode(value);setChosenFolder(null);clearReview();}
  function openFolder(path){setChosenFolder(path);clearReview();}
  async function inspect(list,kind,destination=folderLocation.path){
    if(runLock.current||scopeLoading||scopeError||needsSubtopic||destination===null||(!list?.length&&kind!=="drop"))return;
    setReview(null);
    await run(async()=>{
      setProgress(kind==="drop"?"Reading dropped folders…":"Checking folder names and file sizes…");
      // DataTransfer entries must be collected during the actual drop event.
      const dropped=kind==="drop"?await collectDroppedFiles(list):null;
      setProgress("Checking destination paths and file sizes…");
      const existing=(await listLibraryFiles({curriculum,subject})).map(f=>f.relative_path);
      const mapPath=path=>mapTopicUploadPath(path,destination,code,folderLocation.topicRoot,adminSyllabusRoots(index,code));
      const result=kind==="drop"?await reviewDroppedFiles(dropped,existing,mapPath):kind==="zip"?await readZip(list[0],existing,mapPath):await readFolder(list,existing,mapPath);
      setReview({...result,destination});setIssues([]);
      const inputName=kind==="drop"?dropped[0]?.path:kind==="zip"?list[0].name:list[0]?.webkitRelativePath||list[0]?.name;
      setLabel((inputName?.includes("/")?inputName.split("/")[0]:/\.zip$/i.test(inputName||"")?inputName.replace(/\.zip$/i,""):destination.split("/").at(-1)||"New teaching sessions").slice(0,200));
    });
  }
  async function upload(){
    if(!review||!label.trim())return;
    await run(async()=>{const result=await importLibrary({label:label.trim(),curriculum,subject,entries:review.accepted,onProgress:setProgress});
      setIssues([...result.issues,...(result.previewWarnings||[])]);setReview(null);await refresh(result.id);setManageOpen(true);const pending=result.pendingPreviews.length;
      setNotice(result.issues.length ? `Draft saved: ${result.uploaded}/${review.accepted.length} originals uploaded. Review the issues below.` : pending ? `Draft imported. ${pending} Office file${pending===1?"":"s"} saved with preview pending. Retry from saved originals below; no re-upload needed.` : "Draft imported. Check all previews before teaching.");});
  }
  async function loadBatch(id){setManageOpen(true);await run(async()=>{setSelected(id);setFiles(await listLibraryFiles({importId:id}));setIssues([]);});}
  const byId=new Map(files.map(f=>[f.id,f]));
  const ready=(f)=>f.source_ready&&(f.role==="index"||f.preview_count>0||byId.get(f.preview_owner_id)?.preview_count>0);
  const originalsSaved=files.filter(f=>f.source_ready).length;
  const pendingCount=files.filter(f=>f.source_ready&&!ready(f)).length;
  const hasTeachingFiles=files.some(f=>f.role!=="index");
  const complete=!!batch&&files.length===batch.expected_files&&files.every(f=>ready(f)||(f.source_ready&&isOfficeExtension(f.extension)&&!f.preview_owner_id&&!f.preview_count))&&hasTeachingFiles;
  const reviewPdfStems=new Set((review?.accepted||[]).filter(f=>f.extension==="pdf").map(f=>stemOf(f.relative_path)));
  function choosePdf(f){pdfRow.current=f;pdf.current?.click();}
  return <div className={embedded?"w-full":"mx-auto max-w-7xl p-5 md:p-8"} data-testid="admin-lesson-library">
    {!embedded&&<div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-[28px] font-bold">Lesson Library</h1><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Upload original folders and review protected previews before publishing to Teach.</p></div><Link to="/admin/teacher-resources" className={btn}>Existing teacher resources <ChevronRight size={15}/></Link></div>}
    <section className={panel+" mt-5"} onDragOver={e=>{if(Array.from(e.dataTransfer?.types||[]).includes("Files"))e.preventDefault();}} onDrop={e=>{if(Array.from(e.dataTransfer?.types||[]).includes("Files"))e.preventDefault();}}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Session folders</h2><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Open a topic or session folder, then drag your teaching materials into it.</p></div></div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Curriculum<select disabled={busy} className={select+" mt-1"} value={curriculum} onChange={e=>changeScope(setCurriculum,e.target.value)}>{CURRICULA.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="text-sm font-medium">Subject<select disabled={busy} className={select+" mt-1"} value={subject} onChange={e=>changeScope(setSubject,e.target.value)}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select></label>
      </div>
      {ib&&<div className="admin-deck-syllabus">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Syllabus</h3><button type="button" disabled={busy} aria-pressed={!uploadUnit} className={btn+(!uploadUnit?" !border-[var(--color-indigo)] text-[var(--color-indigo)]":"")} onClick={()=>chooseUnit("")}>Keep original hierarchy</button></div>
        <div className="admin-deck-groups">{teachingUnits.map(u=><button type="button" key={u.code} disabled={busy} aria-pressed={uploadUnit===u.code} className={btn+" !px-2 "+(uploadUnit===u.code?"!bg-[var(--color-action-indigo)] !border-[var(--color-action-indigo)] !text-white":"")} onClick={()=>chooseUnit(u.code)}>{unitLabel(u.code)}</button>)}</div>
        {scopeUnit&&<div className="admin-deck-subtopics">{scopeUnit.subtopics.map(t=><button type="button" key={t.code} disabled={busy} aria-pressed={uploadCode===t.code} className={btn+" !justify-start !px-3 text-left "+(uploadCode===t.code?"!bg-[var(--color-indigo-soft)] !border-[var(--color-indigo)] text-[var(--color-indigo)]":"")} onClick={()=>chooseSubtopic(t.code)}><span className="flex-1">{t.code} · {t.title}</span><ChevronDown size={15} className="shrink-0"/></button>)}</div>}
      </div>}
      <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" className={btn} onClick={()=>{setSelectMode(v=>!v);setSelectedIds([]);}}>{selectMode?"Cancel selection":"Select"}</button><button type="button" className={btn} onClick={()=>setTrashOpen(v=>!v)}><Trash2 size={16}/> Trash</button>{selectMode&&scopeUnit&&<button className={btn} onClick={()=>selectFiles(scopeData.rows.filter(f=>code?f.syllabus_code===code:scopeUnit.subtopics.some(t=>t.code===f.syllabus_code)).map(f=>f.id),true)}>Select {code||scopeUnit.code}</button>}</div>
      <div className="mt-4">
        {needsSubtopic?<p className="rounded-xl border border-dashed border-[var(--color-line)] p-5 text-sm text-[var(--color-ink-soft)]">Select a syllabus subtopic to open its folders.</p>:<AdminFolderBrowser location={folderLocation} scopeName={ib&&subtopic?subtopic.code:"All folders"} busy={busy} loading={scopeLoading||loading} error={scopeError} onRetry={()=>setRevision(v=>v+1)} onOpen={openFolder} code={code} onCreate={async path=>{await createLibraryFolder(curriculum,subject,path);setRevision(v=>v+1);openFolder(path);}} onDrop={(transfer,path)=>inspect(transfer,"drop",path)} onPickFolder={()=>folder.current?.click()} onPickZip={()=>zip.current?.click()} onPickFiles={()=>single.current?.click()} onManage={loadBatch} imports={batches} onAction={requestAction} rows={scopeData.rows} selectMode={selectMode} selectedIds={selectedIds} onSelect={selectFiles}/>}
      </div>
      {selectMode&&selectedIds.length>0&&<div className="sticky bottom-2 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3 shadow-lg"><span className="mr-auto text-sm font-semibold">{selectedIds.length} selected</span><button className={btn+" text-[var(--color-coral)]"} onClick={()=>requestAction({action:"delete",ids:selectedIds,label:"Selected files"})}>Delete selected ({selectedIds.length})</button><button className={btn} onClick={()=>requestAction({action:"move",ids:selectedIds,label:"Selected files"})}>Move selected</button><button className={btn} disabled={busy} onClick={()=>run(async()=>{await saveLibraryTeachingMetadata(selectedIds,{download_allowed:false});await refresh();setNotice("Downloads blocked for selected files.");})}>Block downloads</button><button className={btn} disabled={busy} onClick={()=>run(async()=>{await saveLibraryTeachingMetadata(selectedIds,{download_allowed:true});await refresh();setNotice("File download permissions enabled; master access rules still apply.");})}>Allow downloads</button><button className={btn} onClick={()=>{setSelectMode(false);setSelectedIds([]);}}>Cancel</button></div>}
      <LibraryTrashControls request={actionRequest} onClose={()=>setActionRequest(null)} rows={scopeData.rows} onRefresh={async()=>{setSelectedIds([]);await refresh();}} open={trashOpen} onOpen={()=>setTrashOpen(false)} undo={undo} onUndo={setUndo} clearUndo={()=>setUndo(null)}/>
      <input type="file" hidden accept=".zip" ref={restore} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)run(async()=>{const {restoreLibraryBackup}=await import("../../lib/lesson-library/backup.js");const id=await restoreLibraryBackup(f,setProgress);await refresh(id);setManageOpen(true);setNotice("Backup restored as a draft. Review before teaching.");});}}/>
      <input type="file" hidden multiple webkitdirectory="" ref={folder} onChange={e=>{const list=Array.from(e.target.files);e.target.value="";inspect(list,"folder");}}/>
      <input type="file" hidden accept=".zip,application/zip" ref={zip} onChange={e=>{const list=Array.from(e.target.files);e.target.value="";inspect(list,"zip");}}/>
      <input type="file" hidden multiple accept=".pdf,.pptx,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.csv" ref={single} onChange={e=>{const list=Array.from(e.target.files);e.target.value="";inspect(list,"folder");}}/>
      <input type="file" hidden accept=".pdf,application/pdf" ref={pdf} onChange={e=>{const f=e.target.files?.[0],row=pdfRow.current;e.target.value="";if(f&&row)run(async()=>{await attachPdfPreview(row,f,setProgress);await refresh(selected);setNotice("Protected preview prepared. Review it before teaching.");});}}/>
      <p className="mt-3 text-xs text-[var(--color-ink-faint)]">25 MB per source file · 150 MB per ZIP · 350 MB expanded. Office previews are attempted automatically from saved originals. PDF companions preserve exact layout. INDEX text files need no preview.</p>
      {review&&<div data-testid="admin-upload-review" className="mt-4 border-t border-[var(--color-line)] pt-4">
        <h3 className="mb-2 font-bold">Review upload</h3><p className="mb-3 break-all text-sm text-[var(--color-ink-soft)]">Destination: {review.destination||"Original hierarchy"}</p>
        <label className="block text-sm font-semibold">Import name<input value={label} disabled={busy} className={select+" mt-1"} onChange={e=>setLabel(e.target.value)} maxLength={200}/></label>
        <p className="mt-3 text-sm font-semibold">{review.accepted.length} files · {(review.bytes/1048576).toFixed(1)} MB · review destination paths</p>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-[var(--color-line)]">{review.accepted.map(f=><div key={f.path_key} className="flex items-start justify-between gap-3 border-b border-[var(--color-line)] p-2.5 text-xs last:border-0"><span className="break-all">{f.relative_path}</span><span className="max-w-[42%] text-right text-[var(--color-ink-faint)]">{ROLE_NAMES[f.role]}{f.role!=="index"&&isOfficeExtension(f.extension)&&<span className="mt-1 block text-[var(--color-amber)]">{reviewPdfStems.has(stemOf(f.relative_path))?"PDF companion included":"Automatic preview attempted"}</span>}</span></div>)}</div>
        {review.skipped.length>0&&<details className="mt-2 text-sm text-amber-700"><summary>{review.skipped.length} unsupported/system files excluded — review</summary><ul>{review.skipped.map(s=><li key={s.path} className="break-all text-xs">{s.path} — {s.reason}</li>)}</ul></details>}
        <div className="mt-3 flex gap-2"><button className={primary} disabled={busy||!label.trim()||!review.accepted.length} onClick={upload}>Upload as draft</button><button className={btn} disabled={busy} onClick={()=>setReview(null)}>Cancel</button></div>
      </div>}
    </section>
    {(busy||loading)&&<p role="status" className="mt-3 flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin"/>{progress||"Working…"}</p>}
    {error&&<p role="alert" className="mt-3 rounded-lg border border-[var(--color-coral)] bg-[var(--color-coral-soft)] p-3 text-sm text-[var(--color-ink)]">{error}</p>}
    {notice&&<p role="status" className="mt-3 text-sm text-[var(--color-teal)]">{notice}</p>}
    {issues.length>0&&<div className="mt-3 rounded-lg border border-[var(--color-amber)] bg-[var(--color-amber-soft)] p-3 text-sm text-[var(--color-ink)]"><p className="font-semibold flex items-center gap-2"><AlertTriangle size={16}/> Import needs attention</p>{issues.some(i=>/permission denied for table lesson_library_files/i.test(i.error))&&<p className="mt-2 text-sm">Install migration 20261228_15_admin_permission_repair.sql, then retry the saved originals in Manage imports → Generate missing previews.</p>}<details className="mt-2"><summary className="cursor-pointer font-medium">{issues.length} file issues · Show details</summary>{issues.map((i,n)=><p key={n} className="mt-1 break-all text-xs">{i.path}: {i.error}</p>)}</details><p className="mt-2 text-xs">If originals are missing, review the incomplete draft before discarding it and re-importing. Saved originals can be retried without uploading again. Complex documents may need a PDF companion.</p></div>}
    <div ref={manageRef} className="mt-5 scroll-mt-24 flex flex-wrap items-center justify-between gap-2">
      <button type="button" aria-expanded={manageOpen} className={btn} onClick={()=>setManageOpen(v=>!v)}>{manageOpen?<ChevronDown size={16}/>:<ChevronRight size={16}/>} Manage imports ({batches.length})</button>
      <button type="button" className={btn} disabled={busy||loading} onClick={()=>restore.current?.click()}>Restore private library backup</button>
    </div>
    <div hidden={!manageOpen} className={"mt-3 items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)] "+(manageOpen?"grid":"hidden")}>
      <aside className={panel}><h2 className="mb-3 font-semibold">Imports</h2>{batches.length===0&&!loading&&<p className="text-sm text-[var(--color-ink-faint)]">No imports yet.</p>}{batches.map(b=><button key={b.id} className={"mb-1 block w-full rounded-lg p-2.5 text-left text-sm "+(b.id===selected?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"hover:bg-[var(--color-paper)]")} disabled={busy} onClick={()=>loadBatch(b.id)}><span className="block break-words font-semibold">{b.label}</span><span className="text-xs">{b.subject} · {b.status}</span></button>)}</aside>
      {batch&&<section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold break-words">{batch.label}</h2><p className="mt-1 text-sm text-[var(--color-ink-soft)]">{files.filter(ready).length}/{batch.expected_files} ready · {batch.status}</p><p data-testid="library-import-status" className="mt-1 text-xs text-[var(--color-ink-soft)]">{originalsSaved}/{batch.expected_files} originals saved{pendingCount>0?` · ${pendingCount} preview${pendingCount===1?"":"s"} pending`:""}</p></div><div className="flex flex-wrap gap-2">
          <select aria-label="Access tier" disabled={busy} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm" value={batch.access_tier} onChange={e=>run(async()=>{await setTier(batch.id,e.target.value);await refresh(batch.id);})}><option value="free">Free registered teachers</option><option value="premium">Premium teachers</option></select>
          {batch.status==="published"?<button className={btn} disabled={busy} onClick={()=>run(async()=>{await publishImport(batch.id,false);await refresh(batch.id);})}>Unpublish</button>:<button className={primary} disabled={busy||!complete||batch.status==="discarding"} onClick={()=>run(async()=>{await publishImport(batch.id);await refresh(batch.id);setNotice("Published to Teach and Class Planner.");})}>Publish import</button>}
          <button className={btn} disabled={busy||files.length!==batch.expected_files||files.some(f=>!f.source_ready)} onClick={()=>run(async()=>{const {exportLibraryBackup}=await import("../../lib/lesson-library/backup.js");await exportLibraryBackup(batch.id,setProgress);setNotice("Private library backup prepared. Store it securely.");})}>Backup import</button>
          <button className={btn} disabled={busy||!pendingCount} onClick={()=>run(async()=>{const failures=[];for(const row of files.filter(f=>f.source_ready&&!ready(f)&&isOfficeExtension(f.extension))){try{await generateSavedOfficePreview(row,setProgress);}catch(e){failures.push({path:row.relative_path,error:e.message});}}setIssues(failures);await refresh(batch.id);setNotice(failures.length?"Some documents require a PDF companion. Originals remain saved.":"Previews generated from saved files. Review layout before teaching.");})}>Generate missing previews</button>
          <button className={btn+" text-[var(--color-coral)]"} disabled={busy||!files.length} onClick={()=>requestAction({action:"delete",ids:files.map(f=>f.id),label:batch.label})}>Move import to Trash</button>
        </div></div>
        {!complete&&<p className="mt-3 text-sm text-[var(--color-ink-soft)]">All originals must be saved before publication. Standalone Office files may be published with preview pending. Files marked Preview pending have already been saved; use Generate preview from saved file or attach a PDF if needed. Administrative index files do not require previews.{!hasTeachingFiles&&" Add a teaching file to publish."}</p>}
        {batch.curriculum==="ib-dp"&&batch.subject==="Chemistry"&&<SessionTopicMapping files={files} busy={busy} onSave={(ids,patch)=>run(async()=>{await saveLibraryTeachingMetadata(ids,patch);await refresh(batch.id);setNotice("Session topic mapping saved.");})}/>}
        <div className="mt-3 divide-y divide-[var(--color-line)]">
          {files.map(f=><div key={f.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-[180px] flex-1"><p className="break-all text-sm font-semibold">{f.relative_path}</p><p className="mt-1 text-xs text-[var(--color-ink-faint)]">{ROLE_NAMES[f.role]} · {ready(f)?(f.preview_origin==="office-browser"?"Generated Office preview · review layout":"Ready"):f.source_ready?"Preview pending":"Original missing"}</p></div>
            <button className={btn+" !px-2 text-[var(--color-coral)]"} disabled={busy} aria-label={"Delete "+f.filename} onClick={()=>requestAction({action:"delete",ids:[f.id],label:f.filename})}><Trash2 size={16}/></button>
            {f.role!=="index"&&<><FileTeachingMetadata key={f.id+":"+f.presentation_order+":"+f.teacher_only} file={f} busy={busy} onSave={(ids,patch)=>run(async()=>{await saveLibraryTeachingMetadata(ids,patch);await refresh(batch.id);setNotice("Presentation settings saved.");})}/><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={f.download_allowed} disabled={busy} onChange={e=>run(async()=>{await setDownload(f.id,e.target.checked);await refresh(batch.id);})}/><Lock size={13}/> Allow download</label>
            {ready(f)&&<Link className={btn} to={"/admin/lesson-library/"+f.id+"/present"} state={adminReturnState(location)}><Eye size={15}/> Review</Link>}
            {f.source_ready&&!ready(f)&&isOfficeExtension(f.extension)&&<button className={btn} disabled={busy} onClick={()=>run(async()=>{await generateSavedOfficePreview(f,setProgress);await refresh(batch.id);setNotice("Preview generated. Review the layout before teaching.");})}>Generate preview</button>}
            {(batch.status==="draft"||(batch.status==="published"&&!ready(f)&&isOfficeExtension(f.extension)))&&f.source_ready&&<button className={btn} disabled={busy} onClick={()=>choosePdf(f)}>{ready(f)?"Replace preview":"Attach PDF preview"}</button>}</>}
          </div>)}
        </div>
      </section>}
    </div>
  </div>;
}
