import {FileActions} from "./LibraryTrashControls.jsx";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ChevronRight, CloudUpload, File, FileArchive, Folder, FolderOpen, FolderPlus, FolderUp, Upload } from "lucide-react";
import { isOfficeExtension } from "../../lib/lesson-library/model.js";
import { createChildFolderPath } from "../../lib/lesson-library/adminFolders.js";

const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold disabled:opacity-50";
const isFiles=e=>Array.from(e.dataTransfer?.types||[]).includes("Files")||!!e.dataTransfer?.files?.length||Array.from(e.dataTransfer?.items||[]).some(i=>i.kind==="file");
export default function AdminFolderBrowser({location,scopeName,busy,loading,error,onRetry,onOpen,onCreate,code,onDrop,onPickFolder,onPickZip,onPickFiles,onManage,imports,onAction,rows=[],selectMode=false,selectedIds=[],onSelect}){
  const {roots,root,path,node}=location;
  const [over,setOver]=useState(false),[creating,setCreating]=useState(false),[name,setName]=useState(""),[problem,setProblem]=useState("");
  const dragDepth=useRef(0);
  useEffect(()=>{setOver(false);dragDepth.current=0;setCreating(false);setName("");setProblem("");},[path,busy]);
  const disabled=busy||loading||!!error||path===null;
  function drop(e){
    e.preventDefault();e.stopPropagation();dragDepth.current=0;setOver(false);
    if(!disabled&&isFiles(e))onDrop(e.dataTransfer,path);
  }
  async function create(e){
    e.preventDefault();setProblem("");
    try {const next=createChildFolderPath(path,name.trim(),code);await onCreate(next);setCreating(false);}
    catch(err){setProblem(err.message);}
  }
  const parent=path!==null&&path!==root?(location.roots.some(r=>r!==root&&(path===r))?root:path.split("/").slice(0,-1).join("/")):null;
  const crumbs=path===null?[]:path?path.split("/").map((name,i)=>({name,path:path.split("/").slice(0,i+1).join("/")})).filter(c=>!root||location.roots.some(r=>c.path===r||c.path.startsWith(r+"/"))):[];
  const idsFor=path=>rows.filter(f=>!path||f.folder_path===path||f.folder_path.startsWith(path+"/")).map(f=>f.id);
  const selectable=(ids,label)=>selectMode&&onSelect&&<input aria-label={label} type="checkbox" checked={ids.length>0&&ids.every(id=>selectedIds.includes(id))} onChange={e=>onSelect(ids,e.target.checked)} className="h-4 w-4 shrink-0"/>;
  const batchById=new Map(imports.map(b=>[b.id,b]));
  return <section data-testid="admin-folder-browser" className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
    <div className="border-b border-[var(--color-line)] bg-[var(--color-paper)] px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {path!==null&&(parent!==null||roots.length>1)&&<button type="button" className={button+" !px-2"} disabled={busy} aria-label="Up one folder" onClick={()=>onOpen(parent)}><ArrowLeft size={17}/></button>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-ink-soft)]"><button type="button" disabled={busy} className="font-semibold hover:underline disabled:opacity-50" onClick={()=>onOpen(null)}>{scopeName}</button>{crumbs.map(c=><span className="inline-flex max-w-full items-center gap-1.5" key={c.path}><ChevronRight size={13} className="shrink-0"/><button type="button" className={"break-all text-left hover:underline "+(c.path===path?"font-bold text-[var(--color-ink)]":"")} disabled={busy} onClick={()=>onOpen(c.path)}>{c.name}</button></span>)}</div>
          <h3 className="mt-1 break-words text-lg font-bold" data-testid="admin-open-folder">{node?.name||"Choose a folder"}</h3>
        </div>
        {path!==null&&selectable(idsFor(path),"Select all in this folder")}{path&&path!==location.topicRoot&&onAction&&<FileActions label={node.name} folder busy={busy} onAction={action=>onAction({action,ids:idsFor(path),label:node.name,path})}/>}{path!==null&&<button type="button" className={button} disabled={disabled} onClick={()=>setCreating(v=>!v)}><FolderPlus size={17}/> {path===location.topicRoot?"New topic folder":"New subfolder"}</button>}
      </div>
      {creating&&<form onSubmit={create} className="mt-3 flex flex-wrap items-center gap-2"><input autoFocus value={name} onChange={e=>setName(e.target.value)} aria-label="New folder name" placeholder={path===location.topicRoot?"e.g. S1.1 - Matter, Classification":"e.g. Session 3"} className="min-h-10 min-w-0 flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm" maxLength={200}/><button className={button} disabled={!name.trim()||disabled}>Create folder</button><button type="button" className={button} onClick={()=>setCreating(false)}>Cancel</button>{problem&&<p role="alert" className="w-full text-sm text-[var(--color-coral)]">{problem}</p>}<p className="w-full text-xs text-[var(--color-ink-soft)]">Folders are saved immediately, even before uploading files.</p></form>}
    </div>
    <div className="p-4">
      {loading?<p role="status" className="text-sm text-[var(--color-ink-soft)]">Loading folders…</p>:error?<div role="alert" className="text-sm"><p>Could not load folders. {error}</p><button type="button" className={button+" mt-2"} onClick={onRetry}>Retry</button></div>:path===null?<div className="grid gap-2 sm:grid-cols-2"><p className="sm:col-span-2 text-sm text-[var(--color-ink-soft)]">This subtopic has more than one original folder. Open the one you want to use.</p>{roots.map(r=><button type="button" key={r} disabled={busy} onClick={()=>onOpen(r)} className={button+" !justify-start !text-left"}><Folder size={19}/><span className="break-all">{r}</span></button>)}</div>:<>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="admin-folder-children">{node.children.map(child=><div key={child.path} className="flex min-w-0 items-center gap-1 rounded-lg border border-[var(--color-line)] p-1">{selectable(idsFor(child.path),"Select "+child.name)}<button type="button" key={child.path} data-testid="admin-folder-child" disabled={busy} onClick={()=>onOpen(child.path)} className="group flex flex-1 min-h-[76px] min-w-0 items-center gap-3 rounded-lg p-2 text-left hover:border-[var(--color-action-indigo)] hover:bg-[var(--color-paper)] disabled:opacity-50"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><Folder size={21}/></span><span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold">{child.name}</span><span className="mt-1 block text-xs text-[var(--color-ink-soft)]">{child.count} file{child.count===1?"":"s"}</span></span><ChevronRight size={16} className="shrink-0 text-[var(--color-ink-soft)]"/></button>{onAction&&<FileActions label={child.name} folder busy={busy} onAction={action=>onAction({action,ids:idsFor(child.path),label:child.name,path:child.path})}/>}</div>)}</div>
        {node.files.length>0&&<div className="mt-3 rounded-lg border border-[var(--color-line)]" data-testid="admin-folder-files">{node.files.map(f=><div key={f.id} className="flex flex-wrap items-center gap-2 border-b border-[var(--color-line)] p-3 last:border-0">{selectable([f.id],"Select "+f.filename)}<File size={17} className="shrink-0 text-[var(--color-ink-soft)]"/><div className="min-w-0 flex-1"><p className="break-all text-sm font-semibold">{f.filename}</p><p className="text-xs text-[var(--color-ink-soft)]">{batchById.get(f.import_id)?.status||"Imported"}{!f.source_ready?" · Original missing":f.role!=="index"&&isOfficeExtension(f.extension)&&!f.preview_count&&!f.preview_owner_id?" · Preview pending":""}</p></div><button type="button" className={button+" !text-xs"} disabled={busy} onClick={()=>onManage(f.import_id)}>Manage import</button>{onAction&&<FileActions label={f.filename} busy={busy} onAction={action=>onAction({action,ids:[f.id],label:f.filename})}/>}</div>)}</div>}
        <div data-testid="admin-folder-drop" aria-disabled={disabled} className={"mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors "+(over&&!disabled?"border-[var(--color-action-indigo)] bg-[var(--color-indigo-soft)]":"border-[var(--color-line)] bg-[var(--color-paper)]")+(disabled?" opacity-60":"")}
          onDragEnter={e=>{if(isFiles(e)){e.preventDefault();e.stopPropagation();if(!disabled){dragDepth.current++;setOver(true);}}}}
          onDragOver={e=>{if(isFiles(e)){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect=disabled?"none":"copy";if(!disabled)setOver(true);}}}
          onDragLeave={e=>{e.preventDefault();e.stopPropagation();dragDepth.current=Math.max(0,dragDepth.current-1);if(!dragDepth.current)setOver(false);}}
          onDrop={drop}>
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]">{over?<FolderOpen size={25}/>:<CloudUpload size={25}/>}</span>
          <p className="font-bold">{over?"Drop to review here":"Drag & drop folders or files here"}</p>
          <p className="mt-1 max-w-lg break-words text-sm text-[var(--color-ink-soft)]">Upload into <strong>{node.name}</strong>. Nested folders and session names stay intact.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2"><button type="button" className={button+" !bg-[var(--color-action-indigo)] !border-[var(--color-action-indigo)] !text-white"} disabled={disabled} onClick={onPickFolder}><FolderUp size={17}/> Upload folder</button><button type="button" className={button} disabled={disabled} onClick={onPickZip}><FileArchive size={17}/> Upload ZIP</button><button type="button" className={button} disabled={disabled} onClick={onPickFiles}><Upload size={17}/> Upload files</button></div>
        </div>
      </>}
    </div>
  </section>;
}
