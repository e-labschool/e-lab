import "../../styles/teacher-workspace.css";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, Maximize, Minimize, X, Loader2, ListOrdered, ArrowUp, ArrowDown } from "lucide-react";
import { getLibraryFile, listLibraryFiles } from "../../lib/lesson-library/service.js";
import { groupSessionFiles, fileTeacherOnly } from "../../lib/lesson-library/model.js";
import { useAuth } from "../../context/AuthContext.jsx";
import ProtectedLibraryPage from "../../components/lesson-library/ProtectedLibraryPage.jsx";
import { usePresentationFullscreen } from "../../components/lesson-library/usePresentationFullscreen.js";
import { backToAdmin } from "../../lib/adminNavigation.jsx";
const btn="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/20 px-3 text-sm font-semibold text-white disabled:opacity-40";
export default function LibraryPresent({admin=false}){
  const {fileId}=useParams();const navigate=useNavigate();const location=useLocation();const [params]=useSearchParams();const planId=params.get("plan");const allDeck=params.get("deck")==="all";const {user}=useAuth();
  const {stage,full,fullError,fullscreen}=usePresentationFullscreen();
  const [state,setState]=useState(null),[page,setPage]=useState(1);
  const [queue,setQueue]=useState({scope:"",ids:[],excluded:[]}),[sequenceOpen,setSequenceOpen]=useState(false);
  const lastPage=useRef(false),sequenceButton=useRef(null),sequencePanel=useRef(null);
  useEffect(()=>{if(!sequenceOpen)return;const outside=e=>{if(!sequenceButton.current?.contains(e.target)&&!sequencePanel.current?.contains(e.target))setSequenceOpen(false);};document.addEventListener("pointerdown",outside);return()=>document.removeEventListener("pointerdown",outside);},[sequenceOpen]);
  const key=[user?.id,fileId].join(":");const current=state?.key===key?state:null;
  const file=current?.file,source=current?.source,count=file?.preview_count||0;
  const exit=()=>admin?backToAdmin(navigate,location,"/admin/lesson-library"):navigate(planId?"/teacher/class-planner/"+encodeURIComponent(planId)+(params.get("return")==="ready"?"/ready":""):params.get("return")==="resources"?"/teacher/resources?view=teaching":"/teacher/teach");
  useEffect(()=>{let live=true;setPage(1);
    (async()=>{const source=await getLibraryFile(fileId);if(!source)throw new Error("This resource is not available.");
      const file=source.preview_owner_id?await getLibraryFile(source.preview_owner_id):source;
      if(!file?.preview_count)throw new Error("Preview pending — your administrator can generate it from the saved original.");
      if(live){setState({key,source,file,groups:[]});if(lastPage.current){setPage(file.preview_count);lastPage.current=false;}}
      if(!admin&&!planId&&!fileTeacherOnly(source)&&allDeck){
        const sessionPath=source.session_path||source.folder_path||"";
        const rows=await listLibraryFiles({curriculum:source.curriculum,subject:source.subject,sessionPath:source.session_path||undefined});
        const groups=groupSessionFiles(rows.filter(r=>(r.session_path||r.folder_path||"")===sessionPath)).filter(g=>!g.teacherOnly&&g.preview?.preview_count>0);
        if(live){setState({key,source,file,groups});
          const scope=[user?.id,source.curriculum,source.subject,sessionPath].join("|");
          const ids=groups.map(g=>g.preview.id);
          setQueue(prev=>prev.scope===scope?{...prev,ids:[...prev.ids.filter(id=>ids.includes(id)),...ids.filter(id=>!prev.ids.includes(id))],excluded:prev.excluded.filter(id=>ids.includes(id))}:{scope,ids,excluded:[]});
        }
      }
    })().catch(e=>{if(live)setState(s=>s?.key===key&&s.file?s:{key,error:e.message});});
    return()=>{live=false;};},[fileId,user?.id,admin,planId,key,allDeck]);
  const activeIds=allDeck?queue.ids.filter(id=>!queue.excluded.includes(id)&&current?.groups?.some(g=>g.preview.id===id)):[];
  const queueIndex=activeIds.indexOf(file?.id);
  const goFile=(id,back=false)=>{lastPage.current=back;navigate("/teacher/lesson-library/"+encodeURIComponent(id)+"/present"+(params.size?"?"+params:""));};
  function step(direction){
    if(!count)return;
    if(direction>0&&page<count||direction<0&&page>1){go(v=>v+direction);return;}
    const id=activeIds[queueIndex+direction];if(queueIndex>=0&&id)goFile(id,direction<0);
  }
  const canPrev=page>1||(queueIndex>0);
  const canNext=page<count||(queueIndex>=0&&queueIndex<activeIds.length-1);
  const go=n=>{if(count)setPage(v=>Math.max(1,Math.min(count,typeof n==="function"?n(v):n)));};
  useEffect(()=>{const key=e=>{if(e.target.closest?.("input,textarea,select,[contenteditable]"))return;if(["ArrowRight","PageDown"].includes(e.key)||(e.key===" "&&!e.target.closest?.("button"))){e.preventDefault();step(1);}else if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();step(-1);}else if(e.key==="Escape"&&!document.fullscreenElement){if(sequenceOpen)setSequenceOpen(false);else exit();}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[count,page,admin,planId,params,activeIds.join("|"),queueIndex,sequenceOpen]);
  const group=current?.groups?.find(g=>g.sources.some(s=>s.id===fileId)||g.preview?.id===file?.id);
  return <div ref={stage} className="tw-present flex h-[100dvh] flex-col bg-[#0B1220] text-white" data-testid="library-present">
    <header className="flex flex-wrap items-center gap-2 border-b border-white/15 px-3 py-2">
      <button onClick={exit} className={btn}><X size={16}/> Exit</button><span className="min-w-[110px] flex-1 truncate text-sm font-semibold" title={source?.filename}>{source?.filename||"Lesson Library"}{file?.preview_origin==="office-browser"&&<span className="ml-2 text-sky-200"> · Generated Office preview</span>}{source&&fileTeacherOnly(source)&&<span className="ml-2 text-amber-300"> · Teacher only</span>}</span>
      {allDeck&&current?.groups?.length>0&&<button ref={sequenceButton} className={btn} aria-expanded={sequenceOpen} onClick={()=>setSequenceOpen(v=>!v)}><ListOrdered size={17}/> Deck sequence</button>}
      {allDeck&&current?.groups?.length>1&&<select aria-label="Switch classroom resource" value={group?.id||""} className="max-w-[220px] rounded-lg border border-white/20 bg-[#19273d] p-2 text-sm text-white" onChange={e=>{const next=current.groups.find(g=>g.id===e.target.value);if(next)goFile(next.preview.id);}}>
        <option value="" disabled>Session resources</option>{current.groups.filter(g=>activeIds.includes(g.preview.id)).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      {count>0&&<span className="text-sm tabular-nums text-white/75">{page} / {count}</span>}
      <button className={btn} aria-label={full?"Exit full screen":"Full screen"} onClick={fullscreen}>{full?<Minimize size={16}/>:<Maximize size={16}/>}<span className="hidden sm:inline">{full?"Exit full screen":"Full screen"}</span></button>
    </header>
    {allDeck&&sequenceOpen&&<aside ref={sequencePanel} className="max-h-[40dvh] overflow-y-auto border-b border-white/20 bg-[#19273d] p-3"><p className="mb-2 text-xs text-white/75">Temporary selection and order for this presentation. Teacher-only files are excluded.</p>{queue.ids.map((id,i)=>{const g=current?.groups?.find(g=>g.preview.id===id);if(!g)return null;return <div key={id} className="flex items-center gap-2 border-b border-white/10 py-1"><label className="flex min-w-0 flex-1 items-center gap-2 text-sm"><input type="checkbox" checked={!queue.excluded.includes(id)} disabled={id===file?.id} onChange={e=>setQueue(q=>({...q,excluded:e.target.checked?q.excluded.filter(x=>x!==id):[...q.excluded,id]}))}/><span className="truncate">{g.name}</span></label>{[-1,1].map(d=><button key={d} className={btn} disabled={i+d<0||i+d>=queue.ids.length} aria-label={(d<0?"Move up ":"Move down ")+g.name} onClick={()=>setQueue(q=>{const ids=[...q.ids];[ids[i],ids[i+d]]=[ids[i+d],ids[i]];return {...q,ids};})}>{d<0?<ArrowUp size={14}/>:<ArrowDown size={14}/>}</button>)}</div>;})}<button className={btn+" mt-2"} onClick={()=>setQueue(q=>({...q,ids:current.groups.map(g=>g.preview.id),excluded:[]}))}>Reset default order</button></aside>}
    <main className="relative flex min-h-0 flex-1 overflow-hidden">
      {!current?<div role="status" className="m-auto flex items-center gap-2 text-white/80"><Loader2 size={20} className="animate-spin"/> Loading protected page…</div>:current.error?<div className="m-auto max-w-md rounded-xl border border-white/20 p-5 text-center"><p role="alert">{current.error}</p></div>:file&&<ProtectedLibraryPage fileId={file.id} page={page} pageCount={count} onPageChange={go}/>}
    </main>
    {file?.topic_locked&&page===count&&<div className="border-t border-amber-400/30 bg-[#283044] px-4 py-3 text-center text-sm text-amber-100">🔒 Preview ends here — {Math.max(0,(file.total_preview_count||count)-count)} more pages. This topic is locked.</div>}
    {fullError&&<p role="status" className="px-4 pb-2 text-sm text-white/75">{fullError}</p>}
    <footer className="flex items-center justify-between gap-2 border-t border-white/15 p-3">
      <button className={btn} disabled={!canPrev} onClick={()=>step(-1)}><ChevronLeft size={18}/> Previous</button>
      <div className="flex items-center gap-2"><span className="hidden text-xs text-white/70 sm:inline">Page</span><input type="number" aria-label="Go to page" min={1} max={count||1} value={page} disabled={!count} onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=count)go(n);}} className="w-16 rounded-md border border-white/20 bg-[#19273d] px-2 py-2 text-center text-white"/><span className="text-sm text-white/75">/ {count}</span></div>
      <button className={btn+" bg-white !text-[#14233A]"} disabled={!canNext} onClick={()=>step(1)}>Next <ChevronRight size={18}/></button>
    </footer>
  </div>;
}
