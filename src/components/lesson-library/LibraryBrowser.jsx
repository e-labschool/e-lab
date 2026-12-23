import "../../styles/teacher-workspace.css";
import LoadingState from "../ui/LoadingState.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Folder, Search, Play, Eye, Lock, Download, BookOpen, CalendarPlus, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSettings } from "../../context/SettingsContext.jsx";
import { sessionKey, useSessionState } from "../../lib/sessionState.js";
import { buildSessions, topicFolders, groupSessionFiles, ROLE_NAMES, CURRICULA, SUBJECTS, compareNatural } from "../../lib/lesson-library/model.js";
import { listLibraryFiles, downloadLibraryOriginal } from "../../lib/lesson-library/service.js";
const btn="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold";
const primary=btn+" !bg-[#2647C4] !border-[#2647C4] text-white";
const subtle="text-[var(--color-ink-faint)]";
function Tree({node,selected,onSelect,depth=0}){
  const [open,setOpen]=useState(depth===0||selected?.startsWith(node.key+"/")||node.key===selected);
  useEffect(()=>{if(selected?.startsWith(node.key+"/")||node.key===selected)setOpen(true);},[selected,node.key]);
  if(!node.key)return <>{node.children.map(c=><Tree key={c.key} node={c} selected={selected} onSelect={onSelect} depth={0}/>)}</>;
  return <div>
    <div className={"flex items-center rounded-lg "+(selected===node.key?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"hover:bg-[var(--color-paper)]")}>
      {node.children.length>0?<button aria-label={(open?"Collapse ":"Expand ")+node.name} aria-expanded={open} className="grid min-h-10 w-8 shrink-0 place-items-center" onClick={()=>setOpen(x=>!x)}>{open?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>:<span className="w-8 shrink-0"/>}
      <button className="flex min-h-10 min-w-0 flex-1 items-center gap-2 py-1.5 pr-2 text-left text-[13px]" onClick={()=>{onSelect(node.key);setOpen(true);}}><Folder size={17} className="shrink-0 text-[var(--color-amber)]"/><span className="break-words">{node.name}</span></button>
    </div>
    {open&&node.children.length>0&&<div className="ml-3 border-l border-[var(--color-line)] pl-1">{node.children.map(c=><Tree key={c.key} node={c} selected={selected} onSelect={onSelect} depth={depth+1}/>)}</div>}
  </div>;
}
const viewPath=f=>"/teacher/lesson-library/"+f.id+"/present";
function ResourceRow({g,onDownload,downloadsEnabled,scheduleMode=false}){
  const usable=g.preview.preview_count>0;
  return <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] px-3 py-2.5">
    <BookOpen size={19} className="shrink-0 text-[var(--color-indigo)]"/>
    <div className="min-w-[120px] flex-1"><p className="text-sm font-semibold">{g.role==="other"?g.name:ROLE_NAMES[g.role]}</p><p className={"break-words text-xs "+subtle}>{g.sources.map(x=>x.extension.toUpperCase()).join(" / ")}{g.teacherOnly?" · Teacher only":""}</p></div>
    {scheduleMode?null:usable?<Link className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[var(--color-indigo)]" to={viewPath(g.preview)}><Eye size={15}/> View</Link>:<span className={"text-xs "+subtle}>Preview unavailable</span>}
    {!scheduleMode&&g.sources.filter(x=>downloadsEnabled&&x.download_allowed).map(f=><button key={f.id} className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-[var(--color-indigo)]" aria-label={"Download "+f.filename} onClick={()=>onDownload(f)}><Download size={15}/>{f.extension.toUpperCase()}</button>)}
    {!scheduleMode&&!g.sources.some(x=>downloadsEnabled&&x.download_allowed)&&<Lock size={14} className={subtle} aria-label="Download not authorised"/>}
  </div>;
}
function SessionCard({session,onDownload,downloadsEnabled,initialOpen,onSchedule,browseKey}){
  const [open,setOpen]=useSessionState(browseKey,initialOpen,{validate:v=>typeof v==="boolean"});
  const groups=groupSessionFiles(session.files), slides=groups.filter(g=>g.role==="slides"), resources=groups.filter(g=>g.role!=="slides");
  const first=slides.find(g=>g.preview.preview_count>0);
  return <article className="tw-session elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 md:p-5">
    <div className="flex flex-wrap items-start gap-3">
      <button onClick={()=>setOpen(v=>!v)} className="flex min-w-[175px] flex-1 items-start gap-3 text-left" aria-expanded={open}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><Folder size={22}/></span>
        <span><span className="block text-base font-bold">{session.name}</span><span className={"mt-1 block text-xs "+subtle}>{session.files.length} source files{session.level?" · "+session.level:""}{session.code?" · "+session.code:""}</span></span>
      </button>
      {onSchedule&&<button type="button" className={primary} data-testid="schedule-session" onClick={()=>onSchedule(session)}><CalendarPlus size={16}/> Schedule session</button>}
      {!onSchedule&&first&&<Link className={primary} to={viewPath(first.preview)}><Play size={16}/> Start teaching</Link>}
      <button title={open?"Hide session files":"Show session files"} aria-label={open?"Collapse session":"Expand session"} aria-expanded={open} onClick={()=>setOpen(v=>!v)} className={btn+" !px-2"}>{open?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</button>
    </div>
    {open&&<div className="mt-4">
      {slides.map(g=><div key={g.id} className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-indigo-soft)] p-3">
        <div className="min-w-[160px] flex-1"><p className="font-semibold">Teaching presentation</p><p className="mt-1 break-words text-xs text-[var(--color-ink-soft)]">{g.name}</p></div>
        {onSchedule?<span className="text-sm text-[var(--color-ink-soft)]">{g.preview.preview_count} slides/pages</span>:g.preview.preview_count>0?<Link className={primary} to={viewPath(g.preview)}><Play size={16}/> Open presentation</Link>:<span className="text-sm">Preview unavailable</span>}
        {!onSchedule&&g.sources.filter(x=>downloadsEnabled&&x.download_allowed).map(f=><button className={btn} key={f.id} onClick={()=>onDownload(f)}><Download size={15}/>{f.extension.toUpperCase()}</button>)}
      </div>)}
      {resources.length>0&&<><h3 className="mb-2 text-sm font-semibold">Session resources</h3><div className="grid gap-2 md:grid-cols-2">{resources.map(g=><ResourceRow key={g.id} g={g} onDownload={onDownload} downloadsEnabled={downloadsEnabled} scheduleMode={!!onSchedule}/>)}</div></>}
      {!onSchedule&&<p className={"mt-3 flex items-center gap-2 text-xs "+subtle}><Lock size={14}/> Online view. Download options appear only for authorised files.</p>}
    </div>}
  </article>;
}
export default function LibraryBrowser({onSchedule,initialCurriculum="ib-dp"}){
  const {user}=useAuth(); const {settings}=useSettings();
  // Only instant teaching remembers its browse position, so finishing a
  // presentation returns to the same unit/session. Planner browsing is kept
  // independent and starts with the selected class's curriculum.
  const browseKey = (...parts) => !onSchedule && user?.id ? sessionKey("teacher",user.id,"teach-library",...parts) : null;
  const [curriculum,setCurriculum]=useSessionState(browseKey("curriculum"),CURRICULA.some(c=>c.id===initialCurriculum)?initialCurriculum:"ib-dp",{validate:v=>CURRICULA.some(c=>c.id===v)});
  const [subject,setSubject]=useSessionState(browseKey("subject"),"Chemistry",{validate:v=>SUBJECTS.includes(v)});
  const [query,setQuery]=useSessionState(browseKey("query"),"",{validate:v=>typeof v==="string"});
  const [selected,setSelected]=useSessionState(browseKey("folder"),null,{validate:v=>v===null||typeof v==="string"});
  const [mode,setMode]=useSessionState(browseKey("view"),"folder",{validate:v=>["folder","syllabus","topic"].includes(v)});
  function changeScope(set,value) { setSelected(null); setQuery(""); set(value); }

  const [retry,setRetry]=useState(0);
  const [files,setFiles]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
  useEffect(()=>{let alive=true;setLoading(true);setFiles([]);setError("");listLibraryFiles({curriculum,subject}).then(f=>{if(alive)setFiles(f);}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[curriculum,subject,user?.id,retry]);
  const sessions=useMemo(()=>buildSessions(files),[files]); const tree=useMemo(()=>topicFolders(sessions),[sessions]);
  useEffect(()=>{
    if(!loading&&!error&&selected&&!sessions.some(s=>s.key===selected||s.key.startsWith(selected+"/")))setSelected(null);
  },[loading,error,sessions,selected]);
  const q=query.trim().toLowerCase();
  const topics=useMemo(()=>[...new Map(sessions.map(s=>[s.topicPath||s.key,{key:s.topicPath||s.key,name:(s.topicPath||s.key).split("/").at(-1)||"General resources",code:s.code}])).values()].sort((a,b)=>mode==="syllabus"?compareNatural(a.code,b.code)||compareNatural(a.name,b.name):compareNatural(a.name,b.name)),[sessions,mode]);
  const shown=sessions.filter(s=>(q?([s.key,...s.files.map(f=>f.filename)].join(" ").toLowerCase().includes(q)):(!selected||s.key===selected||s.key.startsWith(selected+"/"))));
  async function download(f){setNotice("");try{await downloadLibraryOriginal(f);}catch(e){setNotice(e.message);}}
  return <section className="tw-library mt-5 grid gap-5 lg:grid-cols-[minmax(240px,275px)_minmax(0,1fr)]" data-testid="lesson-library">
    <aside className="tw-library-nav elab-ui-panel self-start rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
      <h2 className="mb-3 text-base font-semibold">Browse lesson folders</h2>
      <label className="mb-2 block text-xs font-semibold">Curriculum<select className="elab-ui-field elab-ui-filter mt-1 min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm" value={curriculum} onChange={e=>changeScope(setCurriculum,e.target.value)}>{CURRICULA.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
      <label className="mb-3 block text-xs font-semibold">Subject<select className="elab-ui-field elab-ui-filter mt-1 min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm" value={subject} onChange={e=>changeScope(setSubject,e.target.value)}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select></label>
      <div className="mb-3 flex rounded-lg border border-[var(--color-line)]" role="group" aria-label="Browse by">{[["folder","By folder"],["syllabus","By syllabus"],["topic","By topic"]].map(([k,l])=><button key={k} aria-pressed={mode===k} onClick={()=>setMode(k)} className={"min-h-10 flex-1 rounded-md px-1 text-[12px] font-semibold "+(mode===k?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"")}>{l}</button>)}</div>
      <button onClick={()=>{setSelected(null);setQuery("");}} className="mb-2 min-h-10 w-full rounded-md text-left text-sm font-semibold text-[var(--color-indigo)]">All sessions</button>
      {mode==="folder"?<Tree node={tree} selected={selected} onSelect={k=>{setQuery("");setSelected(k);}}/>:topics.map(t=><button key={t.key} onClick={()=>{setQuery("");setSelected(t.key);}} className={"block min-h-10 w-full rounded-lg px-2 text-left text-sm "+(selected===t.key?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"")}>{mode==="syllabus"&&t.code?t.code+" · ":""}{t.name}</button>)}
    </aside>
    <section className="min-w-0">
      <div className="tw-search mb-4"><Search size={18}/><input aria-label="Search topic or session" placeholder="Search topics, sessions or files" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Clear search"><X size={17}/></button>}</div>
      {notice&&<p role="alert" className="mb-2 text-sm text-[var(--color-coral)]">{notice}</p>}
      {loading?<LoadingState compact label="Loading lesson library" />:error?<div className="rounded-xl border border-[var(--color-line)] p-5"><p className="font-semibold">Lesson Library is unavailable right now.</p><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Please try again. Your editable teaching decks remain available.</p><button className="tw-secondary mt-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:<>
        <p className={"mb-2 text-xs break-words "+subtle}>{CURRICULA.find(c=>c.id===curriculum)?.label} › {subject}{selected?" › "+selected.replaceAll("/"," › "):""}</p>
        <h2 className="text-xl font-bold">{q?"Search results":selected?.split("/").at(-1)||"All sessions"}</h2>
        <p className={"mb-4 mt-1 text-sm "+subtle}>{shown.length} session{shown.length===1?"":"s"}</p>
        {shown.length===0?<p className="rounded-xl border border-dashed border-[var(--color-line)] p-6 text-sm text-[var(--color-ink-soft)]">{q?"No matching lesson sessions.":"No published lessons in this selection yet."}</p>:<div className="flex flex-col gap-3">{shown.map((s,i)=><SessionCard key={curriculum+":"+subject+":"+s.key} session={s} initialOpen={false} browseKey={browseKey("session",curriculum,subject,s.key)} onDownload={download} downloadsEnabled={settings?.allow_resource_downloads!==false} onSchedule={onSchedule?s=>onSchedule({curriculum,subject,session:s}):undefined}/>)}</div>}
      </>}
    </section>
  </section>;
}
