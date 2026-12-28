import {useEffect,useState,useRef} from "react";
import {Trash2,Undo2,FolderInput,MoreVertical,X} from "lucide-react";
import {getTrashPlan,trashFiles,listTrash,restoreTrash,purgeTrash,moveLibraryPaths,folderTrashPlan,trashLibraryFolder,moveLibraryFolder} from "../../lib/lesson-library/service.js";
import {checkPath} from "../../lib/lesson-library/model.js";
const btn="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 text-sm font-semibold disabled:opacity-50";
export function FileActions({label,folder=false,onAction,busy}){
 const [open,setOpen]=useState(false),ref=useRef(null);
 useEffect(()=>{if(!open)return;const outside=e=>{if(!ref.current?.contains(e.target))setOpen(false);};const escape=e=>{if(e.key==="Escape")setOpen(false);};document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};},[open]);
 return <div ref={ref} className="relative shrink-0"><button type="button" aria-label={"Actions for "+label} aria-expanded={open} disabled={busy} className={btn+" !px-2"} onClick={()=>setOpen(v=>!v)}><MoreVertical size={17}/></button>{open&&<div className="absolute right-0 top-full z-30 mt-1 min-w-36 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1 shadow-lg">{(folder?["Rename","Move","Delete"]:["Move","Delete"]).map(action=><button key={action} className={"block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--color-paper)] "+(action==="Delete"?"text-[var(--color-coral)]":"")} onClick={()=>{setOpen(false);onAction(action.toLowerCase());}}>{action}</button>)}</div>}</div>;
}
const prefix=(path,p)=>!p||path===p||path.startsWith(p+"/");
export default function LibraryTrashControls({request,onClose,rows,onRefresh,open,onOpen,onUndo,undo,clearUndo}){
 const [plan,setPlan]=useState(null),[trash,setTrash]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[destination,setDestination]=useState(""),[purge,setPurge]=useState(null);
 async function refresh(){setTrash(await listTrash());}
 useEffect(()=>{if(open)refresh().catch(e=>setError(e.message));},[open]);
 useEffect(()=>{let live=true;setPlan(null);setError("");if(request){setDestination(request.path||"");(request.path?folderTrashPlan(request.curriculum,request.subject,request.path):getTrashPlan(request.ids)).then(p=>{if(live)setPlan(p);}).catch(e=>{if(live)setError(e.message);});}return()=>{live=false;};},[request]);
 useEffect(()=>{if(!undo)return;const timer=setTimeout(clearUndo,10000);return()=>clearTimeout(timer);},[undo]);
 async function run(fn){setBusy(true);setError("");try{await fn();await onRefresh();if(open)await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function remove(){const id=await (request.path?trashLibraryFolder(request.curriculum,request.subject,request.path,plan.ids,plan.folder_ids,request.label):trashFiles(request.ids,plan.ids,request.label));onUndo(id);onClose();}
 async function move(){
  const dest=destination.trim();if(dest)checkPath(dest);
  const selected=rows.filter(f=>plan.ids.includes(f.id));if(selected.length!==plan.ids.length)throw new Error("Refresh the folder before moving.");
  if(request.path&&prefix(dest,request.path))throw new Error("Choose a new folder outside the original folder.");
  // Bulk move keeps paths below their common parent, avoiding flattened sessions.
  const common=(selected[0]?.folder_path||"").split("/").filter(Boolean);
  while(common.length&&!selected.every(f=>prefix(f.folder_path,common.join("/"))))common.pop();
  const commonPath=common.join("/");
  const moves=selected.map(f=>{
   const original=request.path;
   let new_path,session_path;
   if(original){const suffix=f.relative_path.slice(original.length+1);new_path=dest?dest+"/"+suffix:suffix;session_path=prefix(f.session_path,original)?[dest,f.session_path.slice(original.length).replace(/^\//,"")].filter(Boolean).join("/"):(new_path.split("/").slice(0,-1).join("/"));}
   else {const suffix=commonPath?f.relative_path.slice(commonPath.length+1):f.relative_path;new_path=[dest,suffix].filter(Boolean).join("/");session_path=commonPath&&prefix(f.session_path,commonPath)?[dest,f.session_path.slice(commonPath.length).replace(/^\//,"")].filter(Boolean).join("/"):new_path.split("/").slice(0,-1).join("/");}
   checkPath(new_path);return {id:f.id,old_path:f.relative_path,new_path,session_path};
  });
  if(request.path)await moveLibraryFolder(request.curriculum,request.subject,request.path,dest,moves,plan.folder_ids);else await moveLibraryPaths(moves);onClose();
 }
 return <>
  {undo&&<div role="status" className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3 shadow-xl"><span>Moved to Trash</span><button className={btn} disabled={busy} onClick={()=>run(async()=>{await restoreTrash(undo);clearUndo();})}><Undo2 size={16}/> Undo</button></div>}
  {request&&<div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"><section role="dialog" aria-modal="true" aria-label={request.action+" "+request.label} className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-xl"><h3 className="text-lg font-bold">{request.action==="delete"?"Move to Trash":request.action==="rename"?"Rename folder":"Move files"} · {request.label}</h3>
   {!plan&&!error&&<p className="mt-3 text-sm">Checking selected files and scheduled sessions…</p>}
   {plan&&<><p className="mt-3 text-sm">{plan.folders?plan.folders+" saved folders · ":""}{plan.sessions} sessions · {plan.files} files · {plan.preview_files} previews ({plan.previews} pages)</p>{plan.scheduled?.length>0&&<div className="mt-3 rounded-lg border border-amber-400/50 p-3 text-sm"><strong>Already scheduled:</strong>{plan.scheduled.map(s=><p key={s.id}>{s.planned_date} · {s.class_group}</p>)}<p className="mt-1">Scheduled plans are retained; trashed resources become unavailable until restored.</p></div>}{request.action==="delete"?<p className="mt-3 text-sm text-[var(--color-ink-soft)]">Originals and previews go to Trash together. You can restore them or permanently remove them later.</p>:<label className="mt-3 block text-sm font-semibold">New folder path (relative to this curriculum and subject)<input className="mt-2 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-2.5" value={destination} onChange={e=>setDestination(e.target.value)}/><span className="mt-1 block text-xs text-[var(--color-ink-soft)]">Syllabus mapping stays unchanged. Update it separately if moving to another topic.</span></label>}</>}
   {error&&<p role="alert" className="mt-3 text-sm text-[var(--color-coral)]">{error}</p>}
   <div className="mt-4 flex justify-end gap-2"><button disabled={busy} className={btn} onClick={onClose}>Cancel</button><button className={btn+" "+(request.action==="delete"?"text-[var(--color-coral)]":"text-[var(--color-indigo)]")} disabled={busy||!plan} onClick={()=>run(request.action==="delete"?remove:move)}>{request.action==="delete"?"Move to Trash":"Save path"}</button></div>
  </section></div>}
  {open&&<section className="mt-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4"><div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><Trash2 size={19}/> Trash</h3><button className={btn} onClick={onOpen}><X size={16}/> Close</button></div><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Restore original paths. Items older than 30 days are eligible for cleanup; storage is freed only on permanent deletion.</p>{error&&!request&&<p role="alert" className="mt-2 text-sm text-[var(--color-coral)]">{error}</p>}
   {trash.length===0?<p className="mt-3 text-sm">Trash is empty.</p>:<><button className={btn+" mt-3 text-[var(--color-coral)]"} disabled={busy} onClick={()=>setPurge(trash.map(t=>t.id))}>Empty Trash</button>{trash.some(t=>new Date(t.expires_at)<new Date())&&<button className={btn+" mt-3 ml-2"} disabled={busy} onClick={()=>setPurge(trash.filter(t=>new Date(t.expires_at)<new Date()).map(t=>t.id))}>Clean expired items</button>}{trash.map(t=><div key={t.id} className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] p-3"><div className="min-w-[160px] flex-1"><p className="font-semibold">{t.label}</p><p className="text-xs text-[var(--color-ink-soft)]">{t.files} files · {new Date(t.deleted_at).toLocaleDateString()} · {t.deleted_by_name||"Admin"}{t.state==="purging"?" · Cleanup pending":new Date(t.expires_at)<new Date()?" · Eligible for cleanup":""}</p><details><summary className="text-xs">Original paths</summary><ul className="max-h-32 overflow-auto text-xs">{t.paths?.map(p=><li key={p}>{p}</li>)}</ul></details></div><button disabled={busy||t.state!=="trashed"} className={btn} onClick={()=>run(()=>restoreTrash(t.id))}>Restore</button><button disabled={busy} className={btn+" text-[var(--color-coral)]"} onClick={()=>setPurge([t.id])}>{t.state==="purging"?"Retry cleanup":"Delete permanently"}</button></div>)}</>}
   {purge&&<div className="mt-3 rounded-lg border border-[var(--color-coral)] p-3"><p className="text-sm font-semibold">Permanently delete {purge.length} Trash entries? Originals and previews will be removed. This cannot be undone.</p><div className="mt-2 flex gap-2"><button className={btn} disabled={busy} onClick={()=>setPurge(null)}>Cancel</button><button className={btn+" text-[var(--color-coral)]"} disabled={busy} onClick={()=>run(async()=>{for(const id of purge)await purgeTrash(id);setPurge(null);})}>Delete permanently</button></div></div>}
  </section>}
 </>
}
