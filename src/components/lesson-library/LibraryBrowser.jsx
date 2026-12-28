import "../../styles/teacher-workspace.css";
import LoadingState from "../ui/LoadingState.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Folder, Search, Play, Eye, Lock, Download, BookOpen, CalendarPlus, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSettings } from "../../context/SettingsContext.jsx";
import { sessionKey, useSessionState } from "../../lib/sessionState.js";
import { buildSessions, topicFolders, groupSessionFiles, ROLE_NAMES, CURRICULA, SUBJECTS, compareNatural } from "../../lib/lesson-library/model.js";
import { SYLLABUS } from "../../lib/planner/syllabus.js";
import { TEACH_TOPICS, syllabusTopic, sessionTopicTags } from "../../lib/lesson-library/topicMap.js";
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
  const usable=g.preview?.preview_count>0;
  return <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] px-3 py-2.5">
    <BookOpen size={19} className="shrink-0 text-[var(--color-indigo)]"/>
    <div className="min-w-[120px] flex-1"><p className="text-sm font-semibold">{g.role==="other"?g.name:ROLE_NAMES[g.role]}</p><p className={"break-words text-xs "+subtle}>{g.sources.map(x=>x.extension.toUpperCase()).join(" / ")}{g.teacherOnly?" · Teacher only":""}{g.preview?.topic_locked?" · Locked · 2-page preview":""}{g.preview?.preview_origin==="office-browser"?" · Generated preview":""}</p></div>
    {scheduleMode?null:usable?<Link className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[var(--color-indigo)]" to={viewPath(g.preview)+"?deck=single"}><Eye size={15}/> View</Link>:<span className={"text-xs "+subtle}>Preview pending</span>}
    {!scheduleMode&&g.sources.filter(x=>downloadsEnabled&&x.download_allowed).map(f=><button key={f.id} className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-[var(--color-indigo)]" aria-label={"Download "+f.filename} onClick={()=>onDownload(f)}><Download size={15}/>{f.extension.toUpperCase()}</button>)}
    {!scheduleMode&&!g.sources.some(x=>downloadsEnabled&&x.download_allowed)&&<span className={"inline-flex items-center gap-1 text-xs "+subtle}><Lock size={13}/> No download</span>}
  </div>;
}
function SessionCard({session,onDownload,downloadsEnabled,initialOpen,onSchedule,browseKey}){
  const [open,setOpen]=useSessionState(browseKey,initialOpen,{validate:v=>typeof v==="boolean"});
  const groups=groupSessionFiles(session.files), slides=groups.filter(g=>g.role==="slides"), resources=groups.filter(g=>g.role!=="slides");
  const first=groups.find(g=>!g.teacherOnly&&g.preview?.preview_count>0);
  const ppt=slides.find(g=>!g.teacherOnly&&g.preview?.preview_count>0);
  return <article className="tw-session elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 md:p-5">
    <div className="flex flex-wrap items-start gap-3">
      <button onClick={()=>setOpen(v=>!v)} className="flex min-w-[175px] flex-1 items-start gap-3 text-left" aria-expanded={open}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><Folder size={22}/></span>
        <span><span className="block text-base font-bold">{session.name}</span><span className={"mt-1 block text-xs "+subtle}>{session.files.length} source files{session.level?" · "+session.level:""}{session.code?" · "+session.code:""}{session.files.some(f=>f.topic_locked)?" · 🔒 Locked":""}</span></span>
      </button>
      {onSchedule&&<button type="button" className={primary} data-testid="schedule-session" onClick={()=>onSchedule(session)}><CalendarPlus size={16}/> Schedule session</button>}
      {!onSchedule&&first&&<Link className={primary} to={viewPath(first.preview)+"?deck=all"}><Play size={16}/> {first.preview.topic_locked?"Preview deck":"Teach now"}</Link>}
      {!onSchedule&&ppt&&<Link className={btn} to={viewPath(ppt.preview)+"?deck=single"}><BookOpen size={16}/> PPT only</Link>}
      {!onSchedule&&<Link className={btn} to={"/teacher/class-planner/library?"+new URLSearchParams({session:session.key,curriculum:session.files[0].curriculum,subject:session.files[0].subject})}><CalendarPlus size={16}/> Schedule</Link>}
      <button title={open?"Hide session files":"Show session files"} aria-label={open?"Collapse session":"Expand session"} aria-expanded={open} onClick={()=>setOpen(v=>!v)} className={btn+" !px-2"}>{open?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</button>
    </div>
    {open&&<div className="mt-4">
      {slides.map(g=><div key={g.id} className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-indigo-soft)] p-3">
        <div className="min-w-[160px] flex-1"><p className="font-semibold">Teaching presentation</p><p className="mt-1 break-words text-xs text-[var(--color-ink-soft)]">{g.name}</p></div>
        {onSchedule?<span className="text-sm text-[var(--color-ink-soft)]">{g.preview.preview_count} slides/pages</span>:g.preview.preview_count>0?<Link className={primary} to={viewPath(g.preview)+"?deck=single"}><Play size={16}/> PPT only</Link>:<span className="text-sm">Preview pending</span>}
        {!onSchedule&&g.sources.filter(x=>downloadsEnabled&&x.download_allowed).map(f=><button className={btn} key={f.id} onClick={()=>onDownload(f)}><Download size={15}/>{f.extension.toUpperCase()}</button>)}
      </div>)}
      {resources.length>0&&<><h3 className="mb-2 text-sm font-semibold">Session resources</h3><div className="grid gap-2 md:grid-cols-2">{resources.map(g=><ResourceRow key={g.id} g={g} onDownload={onDownload} downloadsEnabled={downloadsEnabled} scheduleMode={!!onSchedule}/>)}</div></>}
      {!onSchedule&&<p className={"mt-3 flex items-center gap-2 text-xs "+subtle}><Lock size={14}/> Online view. Download options appear only for authorised files.</p>}
    </div>}
  </article>;
}
function TopicFolder({path,items,browseKey,initialOpen,children}){
  const [open,setOpen]=useSessionState(browseKey,initialOpen,{validate:v=>typeof v==="boolean"});
  return <article className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
    <button type="button" className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--color-paper)]" aria-expanded={open} data-testid="topic-folder" onClick={()=>setOpen(v=>!v)}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><Folder size={21}/></span>
      <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold">{path.split("/").at(-1)||"General resources"}</span><span className={"mt-1 block text-xs "+subtle}>{items.length} session{items.length===1?"":"s"}</span></span>
      {open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}
    </button>
    {open&&<div className="tw-topic-content grid gap-3 border-t border-[var(--color-line)] bg-[var(--color-paper)] p-3 md:p-4">{children}</div>}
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
  const [mode,setMode]=useSessionState(browseKey("view"),"syllabus",{validate:v=>["folder","syllabus","topic"].includes(v)});
  function changeScope(set,value) { setSelected(null); setQuery(""); set(value); }

  const [retry,setRetry]=useState(0);
  const [files,setFiles]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
  useEffect(()=>{let alive=true;setLoading(true);setFiles([]);setError("");listLibraryFiles({curriculum,subject}).then(f=>{if(alive)setFiles(f);}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[curriculum,subject,user?.id,retry]);
  const sessions=useMemo(()=>buildSessions(files),[files]); const tree=useMemo(()=>topicFolders(sessions),[sessions]);
  const [unit,setUnit]=useSessionState(browseKey("unit"),"S1",{validate:v=>typeof v==="string"});
  const q=query.trim().toLowerCase();
  const ib=curriculum==="ib-dp"&&subject==="Chemistry";
  const units=ib?SYLLABUS.sections.flatMap(s=>s.units):[];
  const activeUnit=units.find(u=>u.code===unit)||units[0];
  function switchMode(next){setMode(next);setSelected(null);setQuery("");}
  const shown=sessions.filter(s=>{
    if(q)return [s.key,...s.files.map(f=>f.filename)].join(" ").toLowerCase().includes(q);
    if(ib&&mode==="syllabus")return selected?syllabusTopic(s.code,s.key)===selected:syllabusTopic(s.code,s.key).startsWith((activeUnit?.code||"")+".");
    if(ib&&mode==="topic")return !selected||sessionTopicTags(s).includes(selected);
    return !selected||s.key===selected||s.key.startsWith(selected+"/");
  });
  const grouped=[...new Map(shown.map(s=>[s.topicPath||s.key,[]])).entries()];
  for(const [path,items] of grouped)items.push(...shown.filter(s=>(s.topicPath||s.key)===path));
  const selectedLabel=ib&&mode==="syllabus"?(activeUnit?.subtopics.find(t=>t.code===selected)?.title||activeUnit?.title):ib&&mode==="topic"?(TEACH_TOPICS.find(t=>t.id===selected)?.label||"All topics"):selected?.split("/").at(-1)||"All sessions";
  async function download(f){setNotice("");try{await downloadLibraryOriginal(f);}catch(e){setNotice(e.message);}}
  return <section className="tw-library mt-5 space-y-5" data-testid="lesson-library">
    <div className="elab-ui-panel rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[150px] flex-1 text-xs font-semibold">Curriculum<select className="elab-ui-field elab-ui-filter mt-1 min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm" value={curriculum} onChange={e=>changeScope(setCurriculum,e.target.value)}>{CURRICULA.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="min-w-[120px] flex-1 text-xs font-semibold">Subject<select className="elab-ui-field elab-ui-filter mt-1 min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm" value={subject} onChange={e=>changeScope(setSubject,e.target.value)}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select></label>
        {ib&&<div className="flex flex-wrap gap-1 rounded-lg border border-[var(--color-line)] p-1" role="group" aria-label="Browse by">{[["syllabus","Syllabus-wise"],["topic","Topic-wise"],["folder","Folders"]].map(([k,l])=><button key={k} aria-pressed={mode===k} onClick={()=>switchMode(k)} className={"min-h-10 rounded-md px-3 text-xs font-semibold "+(mode===k?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"")}>{l}</button>)}</div>}
      </div>
      {ib&&mode==="syllabus"&&<><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{units.map(u=><button key={u.code} type="button" aria-pressed={activeUnit?.code===u.code} onClick={()=>{setUnit(u.code);setSelected(null);setQuery("");}} className={"min-h-11 rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold "+(activeUnit?.code===u.code?"bg-[var(--color-action-indigo)] text-white":"text-[var(--color-ink)] bg-[var(--color-paper)]")}>{u.code.startsWith("S")?"Structure ":"Reactivity "}{u.code.slice(1)}</button>)}</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{activeUnit?.subtopics.map(t=><button type="button" key={t.code} aria-pressed={selected===t.code} onClick={()=>{setSelected(selected===t.code?null:t.code);setQuery("");}} className={"flex min-h-12 items-center gap-2 rounded-lg border border-[var(--color-line)] p-3 text-left text-sm "+(selected===t.code?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"bg-[var(--color-paper)]")}><span className="shrink-0 font-bold">{t.code}</span><span className="flex-1">{t.title}</span><ChevronDown size={15}/></button>)}</div></>}
      {ib&&mode==="syllabus"&&sessions.some(s=>!syllabusTopic(s.code,s.key))&&<p className="mt-2 text-xs text-[var(--color-ink-soft)]">Some sessions are not mapped to the syllabus. <button type="button" className="underline" onClick={()=>switchMode("folder")}>Browse all original folders</button>.</p>}
      {ib&&mode==="topic"&&<div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{TEACH_TOPICS.map(t=><button type="button" key={t.id} aria-pressed={selected===t.id} onClick={()=>{setSelected(selected===t.id?null:t.id);setQuery("");}} className={"min-h-12 rounded-lg border border-[var(--color-line)] px-3 py-2 text-left text-sm font-semibold "+(selected===t.id?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"bg-[var(--color-paper)]")}>{t.label}</button>)}</div>}
      {(!ib||mode==="folder")&&<div className="mt-4"><button type="button" onClick={()=>{setSelected(null);setQuery("");}} className="mb-2 text-sm font-semibold text-[var(--color-indigo)]">All sessions</button><Tree node={tree} selected={selected} onSelect={k=>{setQuery("");setSelected(k);}}/></div>}
    </div>
    <section className="min-w-0">
      <div className="tw-search mb-4"><Search size={18}/><input aria-label="Search topic or session" placeholder="Search topics, sessions or files" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Clear search"><X size={17}/></button>}</div>
      {notice&&<p role="alert" className="mb-2 text-sm text-[var(--color-coral)]">{notice}</p>}
      {loading?<LoadingState compact label="Loading lesson library" />:error?<div className="rounded-xl border border-[var(--color-line)] p-5"><p className="font-semibold">Lesson Library is unavailable right now.</p><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Please try again. Your editable teaching decks remain available.</p><button className="tw-secondary mt-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:<>
        <p className={"mb-2 text-xs break-words "+subtle}>{CURRICULA.find(c=>c.id===curriculum)?.label} › {subject}</p>
        <h2 className="text-xl font-bold">{q?"Search results":selectedLabel}</h2>
        <p className={"mb-4 mt-1 text-sm "+subtle}>{shown.length} session{shown.length===1?"":"s"}</p>
        {shown.length===0?<p className="rounded-xl border border-dashed border-[var(--color-line)] p-6 text-sm text-[var(--color-ink-soft)]">{q?"No matching lesson sessions.":"No published lessons in this selection yet."}</p>:<div className="flex flex-col gap-3">{grouped.map(([path,items])=><TopicFolder key={curriculum+":"+subject+":"+path+":"+mode+":"+selected+":"+!!q} path={path} items={items} initialOpen={!!q||!!selected&&grouped.length===1} browseKey={q?null:browseKey("topic-folder",curriculum,subject,mode,selected||unit,path)}>{items.map(s=><SessionCard key={curriculum+":"+subject+":"+s.key} session={s} initialOpen={false} browseKey={browseKey("session",curriculum,subject,s.key)} onDownload={download} downloadsEnabled={settings?.allow_resource_downloads!==false} onSchedule={onSchedule?s=>onSchedule({curriculum,subject,session:s}):undefined}/>)}</TopicFolder>)}</div>}
      </>}
    </section>
  </section>;
}
