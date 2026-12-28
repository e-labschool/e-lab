import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ClipboardCheck, Download, Eye, FileText, FlaskConical, Folder, Layers, Lock, Presentation, Search, Ticket, LibraryBig, MessageCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSettings } from "../../context/SettingsContext.jsx";
import { sessionKey,useSessionState } from "../../lib/sessionState.js";
import { CURRICULA, SUBJECTS, compareNatural } from "../../lib/lesson-library/model.js";
import { TEACH_TOPICS } from "../../lib/lesson-library/topicMap.js";
import { SYLLABUS, allSubtopics } from "../../lib/planner/syllabus.js";
import { listLibraryFiles,downloadLibraryOriginal,libraryDownloadsEnabled } from "../../lib/lesson-library/service.js";
import { LINKED_CATEGORIES,buildLinkedResources,filterLinkedResources,authorizedLinkedDownloads,linkedPreviewPath } from "../../lib/lesson-library/linkedResources.js";

const icons={all:Layers,worksheets:FileText,"exit-tickets":Ticket,presentations:Presentation,notes:BookOpen,practicals:FlaskConical,assessments:ClipboardCheck,tok:MessageCircle,other:Folder};
const panel="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]";
const control="min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-2 text-sm text-[var(--color-ink)]";
const action="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-paper)] focus-visible:outline-2 focus-visible:outline-[var(--color-indigo)]";
const topicNames=new Map(allSubtopics(SYLLABUS).map(t=>[t.code,t.title]));
const PAGE_SIZE=24;
export default function LinkedTeachingResources({defaultSubject="Chemistry"}) {
  const {user}=useAuth();
  const {settings}=useSettings();
  const scope=sessionKey("teacher",user?.id,"linked-resources");
  const [curriculum,setCurriculum]=useSessionState(scope+":curriculum","ib-dp",{validate:v=>CURRICULA.some(c=>c.id===v)});
  const [subject,setSubject]=useSessionState(scope+":subject",SUBJECTS.includes(defaultSubject)?defaultSubject:"Chemistry",{validate:v=>SUBJECTS.includes(v)});
  const [category,setCategory]=useSessionState(scope+":category","all",{validate:v=>LINKED_CATEGORIES.some(c=>c.id===v)});
  const [topicMode,setTopicMode]=useSessionState(scope+":mode","syllabus",{validate:v=>["syllabus","topic"].includes(v)});
  const [topic,setTopic]=useSessionState(scope+":topic","",{validate:v=>typeof v==="string"});
  const [level,setLevel]=useSessionState(scope+":level","",{validate:v=>["","SL","HL"].includes(v)});
  const [query,setQuery]=useSessionState(scope+":query","",{validate:v=>typeof v==="string"});
  const [state,setState]=useState(null),[retry,setRetry]=useState(0),[notice,setNotice]=useState(""),[busy,setBusy]=useState(null);
  const key=JSON.stringify([user?.id,curriculum,subject,retry]);
  const current=state?.key===key?state:null;
  useEffect(()=>{
    let live=true;
    if(user?.id) Promise.all([listLibraryFiles({curriculum,subject}),libraryDownloadsEnabled()]).then(([rows,downloadAllowed])=>{if(live)setState({key,rows,downloadAllowed});}).catch(e=>{if(live)setState({key,error:e.message});});
    return ()=>{live=false;};
  },[key,user?.id,curriculum,subject]);
  const groups=useMemo(()=>buildLinkedResources(current?.rows||[]),[current]);
  const mode=curriculum==="ib-dp"?topicMode:"syllabus";
  const topicOptions=useMemo(()=>mode==="topic"?TEACH_TOPICS.filter(t=>groups.some(g=>g.topicTags.includes(t.id))).map(t=>({id:t.id,label:t.label})):
    [...new Set(groups.map(g=>g.topic).filter(Boolean))].sort(compareNatural).map(id=>({id,label:id+(curriculum==="ib-dp"&&topicNames.has(id)?" · "+topicNames.get(id):"")})),[groups,mode,curriculum]);
  const activeTopic=topicOptions.some(t=>t.id===topic)?topic:"";
  const filtered=useMemo(()=>filterLinkedResources(groups,{topic:activeTopic,topicMode:mode,level:curriculum==="ib-dp"?level:"",query}),[groups,activeTopic,mode,level,query,curriculum]);
  const counts=useMemo(()=>{const c={all:filtered.length};for(const g of filtered)c[g.category]=(c[g.category]||0)+1;return c;},[filtered]);
  const shown=category==="all"?filtered:filtered.filter(g=>g.category===category);
  const pageKey=JSON.stringify([key,category,activeTopic,mode,level,query]);
  const [pagination,setPagination]=useState({key:"",limit:PAGE_SIZE});
  const limit=pagination.key===pageKey?pagination.limit:PAGE_SIZE;
  const downloadsEnabled=current?.downloadAllowed===true&&settings.allow_resource_downloads!==false;
  async function download(file) {
    setNotice("");setBusy(file.id);
    try{await downloadLibraryOriginal(file);}catch(e){setNotice(e.message||"Download unavailable.");}finally{setBusy(null);}
  }
  const reset=()=>{setCategory("all");setTopic("");setLevel("");setQuery("");};
  return <section className="space-y-5" data-testid="linked-teaching-resources">
    <div className={panel+" flex flex-wrap items-center gap-3 p-4 sm:p-5"}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><LibraryBig size={22}/></span>
      <div className="min-w-[200px] flex-1"><h2 className="font-semibold text-[var(--color-ink)]">Teaching materials</h2><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Find individual files from published teaching sessions. The same resource, without opening a whole deck.</p></div>
      <Link to="/teacher/teach" className={action}>Teaching Decks <ArrowRight size={16}/></Link>
    </div>
    <div className={panel+" space-y-4 p-4 sm:p-5"}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs font-semibold text-[var(--color-ink-soft)]">Curriculum<select className={control} value={curriculum} onChange={e=>{setCurriculum(e.target.value);setTopic("");setLevel("");}}>{CURRICULA.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="space-y-1 text-xs font-semibold text-[var(--color-ink-soft)]">Subject<select className={control} value={subject} onChange={e=>{setSubject(e.target.value);setTopic("");}}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select></label>
        <label className="space-y-1 text-xs font-semibold text-[var(--color-ink-soft)]">{mode==="topic"?"Topic":"Syllabus topic"}<select className={control} value={activeTopic} onChange={e=>setTopic(e.target.value)}><option value="">All topics</option>{topicOptions.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        {curriculum==="ib-dp"&&<label className="space-y-1 text-xs font-semibold text-[var(--color-ink-soft)]">Level<select className={control} value={level} onChange={e=>setLevel(e.target.value)}><option value="">All levels</option><option value="SL">SL (including SL & HL)</option><option value="HL">HL (including SL & HL)</option></select></label>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {curriculum==="ib-dp"&&<div className="flex rounded-lg border border-[var(--color-line)] p-1" aria-label="Browse by">{[["syllabus","Syllabus-wise"],["topic","Topic-wise"]].map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>{setTopicMode(id);setTopic("");}} className={"min-h-9 rounded-md px-3 text-xs font-semibold "+(mode===id?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"text-[var(--color-ink-soft)]")}>{label}</button>)}</div>}
        <div className="relative min-w-[190px] flex-1"><Search size={17} className="pointer-events-none absolute left-3 top-3.5 text-[var(--color-ink-faint)]"/><input className={control+" pl-9"} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search files or session titles…" aria-label="Search teaching materials"/></div>
        <button className={action} onClick={reset}>Clear filters</button>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5" aria-label="Teaching material categories">
      {LINKED_CATEGORIES.map(c=>{const Icon=icons[c.id];return <button key={c.id} type="button" aria-pressed={category===c.id} onClick={()=>setCategory(c.id)} className={"flex min-h-[74px] items-center gap-2.5 rounded-xl border p-3 text-left transition-colors "+(category===c.id?"border-[var(--color-indigo)] bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"border-[var(--color-line)] bg-[var(--color-paper-raised)] text-[var(--color-ink)] hover:bg-[var(--color-paper)]")}><Icon className="shrink-0" size={19}/><span className="min-w-0 flex-1"><span className="block text-xs font-semibold sm:text-sm">{c.label}</span><span className="mt-1 block text-xs text-[var(--color-ink-soft)]">{current&&!current.error?counts[c.id]||0:"—"}</span></span></button>;})}
    </div>
    {notice&&<p role="alert" className={panel+" p-3 text-sm text-[var(--color-ink)]"}>{notice}</p>}
    {!current?<p role="status" className={panel+" p-8 text-center text-sm text-[var(--color-ink-soft)]"}>Loading teaching materials…</p>:current.error?<div role="alert" className={panel+" p-5"}><p className="text-sm">Could not load teaching materials. {current.error}</p><button className={action+" mt-3"} onClick={()=>setRetry(n=>n+1)}>Try again</button></div>:<>
      <div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold">{LINKED_CATEGORIES.find(c=>c.id===category)?.label}</h2><span className="text-sm text-[var(--color-ink-soft)]">{shown.length} {shown.length===1?"material":"materials"}</span></div>
      {!shown.length?<div className={panel+" p-8 text-center"}><Folder size={30} className="mx-auto mb-3 text-[var(--color-ink-faint)]"/><h3 className="font-semibold">No matching materials</h3><p className="mt-2 text-sm text-[var(--color-ink-soft)]">Published files available to your account appear here automatically. Try another topic or category.</p><button className={action+" mt-4"} onClick={reset}>Clear filters</button></div>:<div className={panel+" divide-y divide-[var(--color-line)]"}>
        {shown.slice(0,limit).map(g=>{const Icon=icons[g.category];const url=linkedPreviewPath(g);const downloads=authorizedLinkedDownloads(g,downloadsEnabled);return <article key={g.id} data-testid="linked-material-row" className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]"><Icon size={20}/></span>
          <div className="min-w-[150px] flex-1 break-words"><h3 className="text-sm font-semibold text-[var(--color-ink)]">{g.title}</h3><p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-soft)]">{g.sessionPath||"General teaching files"}</p><div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-ink-soft)]"><span>{[g.topic,g.level,g.sources.map(f=>f.extension.toUpperCase()).join(" / ")].filter(Boolean).join(" · ")}</span>{g.preview?.topic_locked&&<span className="inline-flex items-center gap-1"><Lock size={12}/> Locked · preview</span>}{g.teacherOnly&&<span className="inline-flex items-center gap-1"><Lock size={12}/> Teacher only</span>}</div></div>
          <div className="flex flex-wrap items-center gap-2">{url?<Link className={action+" !border-[var(--color-indigo)] text-[var(--color-indigo)]"} to={url}><Eye size={16}/> View</Link>:<span className="text-xs text-[var(--color-ink-faint)]">Preview pending</span>}
            {downloads.map(f=><button key={f.id} className={action} aria-label={"Download "+f.filename} disabled={busy!==null} onClick={()=>download(f)}><Download size={15}/>{f.extension.toUpperCase()}</button>)}
            {!downloads.length&&<span className="inline-flex items-center gap-1 text-xs text-[var(--color-ink-faint)]"><Lock size={13}/> No download</span>}
          </div>
        </article>;})}
      </div>}
      {shown.length>limit&&<button className={action+" mx-auto flex"} onClick={()=>setPagination({key:pageKey,limit:limit+PAGE_SIZE})}>Show more ({shown.length-limit} remaining)</button>}
    </>}
    <p className="flex items-start gap-2 text-xs text-[var(--color-ink-soft)]"><Lock className="mt-0.5 shrink-0" size={14}/> Publication, free/premium access and download permissions are inherited from Teaching Decks.</p>
  </section>;
}
