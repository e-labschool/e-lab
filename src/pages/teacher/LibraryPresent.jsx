import "../../styles/teacher-workspace.css";
import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, Maximize, Minimize, X, Loader2 } from "lucide-react";
import { getLibraryFile, listLibraryFiles } from "../../lib/lesson-library/service.js";
import { groupSessionFiles, teacherOnly } from "../../lib/lesson-library/model.js";
import { useAuth } from "../../context/AuthContext.jsx";
import ProtectedLibraryPage from "../../components/lesson-library/ProtectedLibraryPage.jsx";
import { usePresentationFullscreen } from "../../components/lesson-library/usePresentationFullscreen.js";
import { backToAdmin } from "../../lib/adminNavigation.jsx";
const btn="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/20 px-3 text-sm font-semibold text-white disabled:opacity-40";
export default function LibraryPresent({admin=false}){
  const {fileId}=useParams();const navigate=useNavigate();const location=useLocation();const [params]=useSearchParams();const planId=params.get("plan");const {user}=useAuth();
  const {stage,full,fullError,fullscreen}=usePresentationFullscreen();
  const [state,setState]=useState(null),[page,setPage]=useState(1);
  const key=[user?.id,fileId].join(":");const current=state?.key===key?state:null;
  const file=current?.file,source=current?.source,count=file?.preview_count||0;
  const exit=()=>admin?backToAdmin(navigate,location,"/admin/lesson-library"):navigate(planId?"/teacher/class-planner/"+encodeURIComponent(planId)+(params.get("return")==="ready"?"/ready":""):"/teacher/teach");
  useEffect(()=>{let live=true;setPage(1);
    (async()=>{const source=await getLibraryFile(fileId);if(!source)throw new Error("This resource is not available.");
      const file=source.preview_owner_id?await getLibraryFile(source.preview_owner_id):source;
      if(!file?.preview_count)throw new Error("A preview is not available.");
      if(live)setState({key,source,file,groups:[]});
      if(!admin&&!planId&&!teacherOnly(source.role)&&source.session_path){
        const rows=await listLibraryFiles({curriculum:source.curriculum,subject:source.subject,sessionPath:source.session_path});
        const groups=groupSessionFiles(rows.filter(r=>r.session_path===source.session_path)).filter(g=>!g.teacherOnly&&g.preview);
        if(live)setState({key,source,file,groups});
      }
    })().catch(e=>{if(live)setState(s=>s?.key===key&&s.file?s:{key,error:e.message});});
    return()=>{live=false;};},[fileId,user?.id,admin,planId,key]);
  const go=n=>{if(count)setPage(v=>Math.max(1,Math.min(count,typeof n==="function"?n(v):n)));};
  useEffect(()=>{const key=e=>{if(e.target.closest?.("input,textarea,select,[contenteditable]"))return;if(["ArrowRight","PageDown"].includes(e.key)||(e.key===" "&&!e.target.closest?.("button"))){e.preventDefault();go(v=>v+1);}else if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();go(v=>v-1);}else if(e.key==="Escape"&&!document.fullscreenElement)exit();};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[count,admin,planId,params]);
  const group=current?.groups?.find(g=>g.sources.some(s=>s.id===fileId)||g.preview?.id===file?.id);
  return <div ref={stage} className="tw-present flex h-[100dvh] flex-col bg-[#0B1220] text-white" data-testid="library-present">
    <header className="flex flex-wrap items-center gap-2 border-b border-white/15 px-3 py-2">
      <button onClick={exit} className={btn}><X size={16}/> Exit</button><span className="min-w-[110px] flex-1 truncate text-sm font-semibold" title={source?.filename}>{source?.filename||"Lesson Library"}{source&&teacherOnly(source.role)&&<span className="ml-2 text-amber-300"> · Teacher only</span>}</span>
      {current?.groups?.length>1&&<select aria-label="Switch classroom resource" value={group?.id||""} className="max-w-[220px] rounded-lg border border-white/20 bg-[#19273d] p-2 text-sm text-white" onChange={e=>{const next=current.groups.find(g=>g.id===e.target.value);if(next)navigate("/teacher/lesson-library/"+encodeURIComponent(next.preview.id)+"/present"+(params.size?"?"+params:""));}}>
        <option value="" disabled>Session resources</option>{current.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      {count>0&&<span className="text-sm tabular-nums text-white/75">{page} / {count}</span>}
      <button className={btn} aria-label={full?"Exit full screen":"Full screen"} onClick={fullscreen}>{full?<Minimize size={16}/>:<Maximize size={16}/>}<span className="hidden sm:inline">{full?"Exit full screen":"Full screen"}</span></button>
    </header>
    <main className="relative flex min-h-0 flex-1 overflow-hidden">
      {!current?<div role="status" className="m-auto flex items-center gap-2 text-white/80"><Loader2 size={20} className="animate-spin"/> Loading protected page…</div>:current.error?<div className="m-auto max-w-md rounded-xl border border-white/20 p-5 text-center"><p role="alert">{current.error}</p></div>:file&&<ProtectedLibraryPage fileId={file.id} page={page} pageCount={count} onPageChange={go}/>}
    </main>
    {fullError&&<p role="status" className="px-4 pb-2 text-sm text-white/75">{fullError}</p>}
    <footer className="flex items-center justify-between gap-2 border-t border-white/15 p-3">
      <button className={btn} disabled={page<=1} onClick={()=>go(v=>v-1)}><ChevronLeft size={18}/> Previous</button>
      <div className="flex items-center gap-2"><span className="hidden text-xs text-white/70 sm:inline">Page</span><input type="number" aria-label="Go to page" min={1} max={count||1} value={page} disabled={!count} onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=count)go(n);}} className="w-16 rounded-md border border-white/20 bg-[#19273d] px-2 py-2 text-center text-white"/><span className="text-sm text-white/75">/ {count}</span></div>
      <button className={btn+" bg-white !text-[#14233A]"} disabled={page>=count} onClick={()=>go(v=>v+1)}>Next <ChevronRight size={18}/></button>
    </footer>
  </div>;
}
