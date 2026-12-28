import "../../styles/teacher-workspace.css";
import LoadingState from "../ui/LoadingState.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Folder, Search, Play, Eye, Lock, Download, BookOpen, CalendarPlus, X, FileText, Presentation, PanelLeftOpen } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSettings } from "../../context/SettingsContext.jsx";
import { sessionKey, useSessionState } from "../../lib/sessionState.js";
import { buildSessions, topicFolders, groupSessionFiles, ROLE_NAMES, CURRICULA, SUBJECTS, compareNatural } from "../../lib/lesson-library/model.js";
import { SYLLABUS } from "../../lib/planner/syllabus.js";
import { TEACH_TOPICS, syllabusTopic, sessionTopicTags } from "../../lib/lesson-library/topicMap.js";
import { listLibraryFiles, downloadLibraryOriginal } from "../../lib/lesson-library/service.js";
const btn="tw-secondary tw-compact-action";
const primary="tw-primary tw-compact-action";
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
  const Icon=g.role==="slides"?Presentation:FileText;
  return <div className="tw-resource-row" data-testid="deck-resource-row">
    <span className="tw-file-icon" data-file-type={g.sources[0]?.extension}><Icon size={18}/></span>
    <div className="tw-resource-label"><p className="text-sm font-semibold" title={g.name}>{g.role==="other"?g.name:ROLE_NAMES[g.role]}</p><p className="tw-resource-filename" title={g.name}>{g.name}</p></div>
    <div className="tw-resource-meta"><span>{g.sources.map(x=>x.extension.toUpperCase()).join(" / ")}</span>{g.teacherOnly&&<span className="tw-private-label"><Lock size={11}/> Teacher only</span>}{g.preview?.topic_locked&&<span className="tw-private-label"><Lock size={11}/> 2-page preview</span>}{g.preview?.preview_origin==="office-browser"&&<span>Generated preview</span>}</div>
    <div className="tw-resource-actions">
      {scheduleMode?(usable?<span>{g.preview.preview_count} pages</span>:<span>Preview pending</span>):usable?<Link className="tw-row-action" to={viewPath(g.preview)+"?deck=single"} aria-label={(g.role==="slides"?"PPT only: ":"View ")+g.name}>{g.role==="slides"?<Play size={15}/>:<Eye size={15}/>} {g.role==="slides"?"PPT only":"View"}</Link>:<span>Preview pending</span>}
      {!scheduleMode&&g.sources.filter(x=>downloadsEnabled&&x.download_allowed).map(f=><button key={f.id} className="tw-row-action" aria-label={"Download "+f.filename} onClick={()=>onDownload(f)}><Download size={15}/>{f.extension.toUpperCase()}</button>)}
      {!scheduleMode&&!g.sources.some(x=>downloadsEnabled&&x.download_allowed)&&<span className="tw-no-download" title="Original download not authorised"><Lock size={13}/><span>No download</span></span>}
    </div>
  </div>;
}
function SessionCard({session,onDownload,downloadsEnabled,initialOpen,onSchedule,browseKey}){
  const [open,setOpen]=useSessionState(browseKey,initialOpen,{validate:v=>typeof v==="boolean"});
  const groups=groupSessionFiles(session.files), slides=groups.filter(g=>g.role==="slides");
  const first=groups.find(g=>!g.teacherOnly&&g.preview?.preview_count>0);
  const ppt=slides.find(g=>!g.teacherOnly&&g.preview?.preview_count>0);
  return <article className="tw-session tw-session-compact">
    <div className="tw-session-header">
      <button onClick={()=>setOpen(v=>!v)} className="tw-session-toggle" aria-expanded={open}>
        {open?<ChevronDown size={16}/>:<ChevronRight size={16}/>}<Folder size={20} className="tw-folder-icon"/>
        <span className="min-w-0"><span className="block font-semibold break-words">{session.name}</span><span className="tw-session-meta">{session.files.length} source files{session.level?" · "+session.level:""}{session.code?" · "+session.code:""}{session.files.some(f=>f.topic_locked)?" · Locked":""}</span></span>
      </button>
      <div className="tw-session-actions">
      {onSchedule&&<button type="button" className={primary} data-testid="schedule-session" onClick={()=>onSchedule(session)}><CalendarPlus size={16}/> Schedule session</button>}
      {!onSchedule&&first&&<Link className={primary} to={viewPath(first.preview)+"?deck=all"}><Play size={16}/> {first.preview.topic_locked?"Preview deck":"Teach now"}</Link>}
      {!onSchedule&&ppt&&!open&&<Link className="tw-row-action" to={viewPath(ppt.preview)+"?deck=single"}><Presentation size={16}/> PPT only</Link>}
      {!onSchedule&&<Link className={btn} to={"/teacher/class-planner/library?"+new URLSearchParams({session:session.key,curriculum:session.files[0].curriculum,subject:session.files[0].subject})}><CalendarPlus size={16}/> Schedule</Link>}
      </div>
    </div>
    {open&&<div className="tw-session-files"><div className="tw-file-list">{groups.map(g=><ResourceRow key={g.id} g={g} onDownload={onDownload} downloadsEnabled={downloadsEnabled} scheduleMode={!!onSchedule}/>)}</div></div>}
  </article>;
}
function TopicFolder({path,items,browseKey,initialOpen,children}){
  const [open,setOpen]=useSessionState(browseKey,initialOpen,{validate:v=>typeof v==="boolean"});
  return <article className="tw-topic-folder">
    <button type="button" className="tw-topic-trigger" aria-expanded={open} data-testid="topic-folder" onClick={()=>setOpen(v=>!v)}>
      <Folder size={18} className="tw-folder-icon"/>
      <span className="min-w-0 flex-1 text-left break-words font-semibold">{path.split("/").at(-1)||"General resources"}</span>
      <span className="text-xs text-[var(--color-ink-faint)]">{items.length} session{items.length===1?"":"s"}</span>
      {open?<ChevronDown size={16}/>:<ChevronRight size={16}/>}
    </button>
    {open&&<div className="tw-topic-content tw-topic-sessions">{children}</div>}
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
  const [mobileNav,setMobileNav]=useState(false);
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
  const grouped=[...shown.reduce((map,session)=>{const path=session.topicPath||session.key;if(!map.has(path))map.set(path,[]);map.get(path).push(session);return map;},new Map()).entries()];
  const [topicFilter,setTopicFilter]=useSessionState(browseKey("topic-filter",curriculum,subject,mode,selected||activeUnit?.code),null,{validate:v=>v===null||typeof v==="string"});
  const visibleGroups=ib&&mode==="syllabus"&&selected&&!q&&topicFilter&&grouped.some(([path])=>path===topicFilter)?grouped.filter(([path])=>path===topicFilter):grouped;
  const selectedLabel=ib&&mode==="syllabus"?(activeUnit?.subtopics.find(t=>t.code===selected)?.title||activeUnit?.title):ib&&mode==="topic"?(TEACH_TOPICS.find(t=>t.id===selected)?.label||"All topics"):selected?.split("/").at(-1)||"All sessions";
  function selectItem(v){setSelected(v);setQuery("");setMobileNav(false);}
  async function download(f){setNotice("");try{await downloadLibraryOriginal(f);}catch(e){setNotice(e.message);}}
  return <section className="tw-library tw-library-premium" data-testid="lesson-library">
    <div className="tw-library-toolbar">
      <div className="tw-library-scope">
        <select aria-label="Curriculum" className="tw-scope-select" value={curriculum} onChange={e=>changeScope(setCurriculum,e.target.value)}>{CURRICULA.map(c=><option key={c.id} value={c.id}>{c.id==="ib-dp"?"IB Diploma Programme":c.label}</option>)}</select>
        <span aria-hidden="true" className="tw-scope-dot">·</span>
        <select aria-label="Subject" className="tw-scope-select" value={subject} onChange={e=>changeScope(setSubject,e.target.value)}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select>
      </div>
      {ib&&<div className="tw-browse-modes" role="group" aria-label="Browse by">{[["syllabus","Syllabus-wise"],["topic","Topic-wise"],["folder","Folders"]].map(([k,l])=><button key={k} aria-pressed={mode===k} onClick={()=>switchMode(k)}>{l}</button>)}</div>}
      <div className="tw-search tw-library-search"><Search size={17}/><input aria-label="Search topic or session" placeholder="Search topics, sessions or files" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Clear search"><X size={17}/></button>}</div>
    </div>
    <button className="tw-secondary tw-mobile-nav" type="button" aria-controls="deck-navigator" aria-expanded={mobileNav} onClick={()=>setMobileNav(v=>!v)}><PanelLeftOpen size={16}/> {ib&&mode==="syllabus"?"Browse syllabus":mode==="topic"?"Browse topics":"Browse folders"} <ChevronDown size={16}/></button>
    <div className="tw-library-layout">
      <aside id="deck-navigator" className="tw-library-sidebar" data-mobile-open={mobileNav} aria-label="Teaching Decks navigator">
        {ib&&mode==="syllabus"&&<nav aria-label="Syllabus groups" className="tw-syllabus-nav">
          {units.map(u=><div key={u.code} className="tw-syllabus-group">
            <button type="button" className="tw-unit" aria-expanded={activeUnit?.code===u.code} onClick={()=>{setUnit(u.code);setSelected(null);setQuery("");}}><span>{u.code.startsWith("S")?"Structure ":"Reactivity "}{u.code.slice(1)}</span>{activeUnit?.code===u.code?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</button>
            {activeUnit?.code===u.code&&<div className="tw-subtopics">{u.subtopics.map(t=><button type="button" key={t.code} aria-pressed={selected===t.code} onClick={()=>selectItem(selected===t.code?null:t.code)}><span className="tw-subtopic-code">{t.code}</span><span>{t.title}</span></button>)}</div>}
          </div>)}
          {sessions.some(s=>!syllabusTopic(s.code,s.key))&&<button type="button" className="tw-row-action w-full" onClick={()=>switchMode("folder")}>Unmapped sessions · Browse folders</button>}
        </nav>}
        {ib&&mode==="topic"&&<nav aria-label="Chemistry topics" className="tw-subtopics tw-topic-nav"><button type="button" aria-pressed={!selected} onClick={()=>selectItem(null)}>All topics</button>{TEACH_TOPICS.map(t=><button type="button" key={t.id} aria-pressed={selected===t.id} onClick={()=>selectItem(selected===t.id?null:t.id)}>{t.label}</button>)}</nav>}
        {(!ib||mode==="folder")&&<nav aria-label="Original folders"><button type="button" className="tw-unit" onClick={()=>selectItem(null)}>All sessions</button><Tree node={tree} selected={selected} onSelect={selectItem}/></nav>}
      </aside>
      <section className="tw-library-main min-w-0">
        {notice&&<p role="alert" className="mb-2 text-sm text-[var(--color-coral)]">{notice}</p>}
        {loading?<LoadingState compact label="Loading lesson library" />:error?<div className="tw-library-empty"><p className="font-semibold">Lesson Library is unavailable right now.</p><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Please try again. Your editable teaching decks remain available.</p><button className="tw-secondary mt-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:<>
          <div className="tw-library-heading"><h2>{q?"Search results":ib&&mode==="syllabus"&&selected?selected+" · "+selectedLabel:selectedLabel}</h2><span>{shown.length} session{shown.length===1?"":"s"}</span></div>
          {!q&&selected&&ib&&mode==="syllabus"&&grouped.length>1&&<div className="tw-topic-strip" aria-label="Topic folders"><button onClick={()=>setTopicFilter(null)} aria-pressed={!topicFilter||!grouped.some(([path])=>path===topicFilter)}>All folders</button>{grouped.map(([path])=><button key={path} onClick={()=>setTopicFilter(path)} aria-pressed={topicFilter===path}><Folder size={15}/>{path.split("/").at(-1)||"General resources"}</button>)}</div>}
          {shown.length===0?<p className="tw-library-empty">{q?"No matching lesson sessions.":"No published lessons in this selection yet."}</p>:<div className="tw-topic-list">{visibleGroups.map(([path,items])=><TopicFolder key={curriculum+":"+subject+":"+path+":"+mode+":"+selected+":"+!!q} path={path} items={items} initialOpen={!!q||!!selected&&visibleGroups.length===1} browseKey={q?null:browseKey("topic-folder",curriculum,subject,mode,selected||unit,path)}>{items.map((s,i)=><SessionCard key={curriculum+":"+subject+":"+s.key} session={s} initialOpen={!!selected&&i===0} browseKey={browseKey("session",curriculum,subject,s.key)} onDownload={download} downloadsEnabled={settings?.allow_resource_downloads!==false} onSchedule={onSchedule?s=>onSchedule({curriculum,subject,session:s}):undefined}/>)}</TopicFolder>)}</div>}
        </>}
      </section>
    </div>
  </section>;
}
