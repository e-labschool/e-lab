import { isLive } from "../../data/simulationCatalogue.js";
import { supabase } from "../../lib/supabaseClient.js";
import { useEffect,useState,useRef } from "react";
import { BookOpen,Headphones,PlayCircle,FlaskConical,ClipboardCheck,ExternalLink,ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { loadLessonMedia,fetchLessonAudio,mediaPermitted } from "../../lib/lessonMedia.js";
import LearnBlockRenderer from "./LearnBlockRenderer.jsx";
import { saveUserScopedValue,loadUserScopedValue } from "../../lib/userScopedStorage.js";
import { useAuth } from "../../context/AuthContext.jsx";

export const lessonModeDefs=[
  {id:"read",label:"Read",Icon:BookOpen},
  {id:"listen",label:"Listen",Icon:Headphones},
  {id:"watch",label:"Watch",Icon:PlayCircle},
  {id:"explore",label:"Explore",Icon:FlaskConical},
  {id:"practise",label:"Practise",Icon:ClipboardCheck},
];
export const lessonModeIds=lessonModeDefs.map(m=>m.id);
export function LessonModeNav({mode,onChange}) {
  return <nav aria-label="Learning modes" className="mt-5 grid grid-cols-5 gap-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1.5 sm:gap-1.5">
    {lessonModeDefs.map(({id,label,Icon})=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>onChange(id)}
      className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-2 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-indigo)] sm:min-h-11 sm:flex-row sm:gap-2 sm:px-2 sm:text-sm ${mode===id?"bg-[var(--color-action-indigo)] text-white shadow-sm":"text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)] hover:text-[var(--color-ink)]"}`}><Icon size={17} className="shrink-0" aria-hidden="true"/><span>{label}</span></button>)}
  </nav>;
}
export function useLessonMedia(pageId,level,userId,{enabled=true}={}) {
  const [state,setState]=useState({key:null,items:[],loading:true,error:""});
  const [retry,setRetry]=useState(0); const key=[pageId,level,userId].join(":");
  useEffect(()=>{
    if(!pageId||!enabled)return;
    let live=true;setState({key,items:[],loading:true,error:""});
    loadLessonMedia(pageId).then(items=>{if(live)setState({key,items:items.filter(m=>mediaPermitted(m,level)),loading:false,error:""});})
      .catch(e=>{if(live)setState({key,items:[],loading:false,error:e.message||"Could not load media."});});
    return()=>{live=false;};
  },[key,enabled,retry]);
  return {...(state.key===key?state:{items:[],loading:enabled,error:""}),retry:()=>setRetry(n=>n+1)};
}
const surface="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 sm:p-5";
function AudioEpisode({item,preview=false}) {
  const {user}=useAuth(); const audio=useRef(null);const last=useRef(0);
  const [state,setState]=useState({url:"",loading:false,error:""});const [rate,setRate]=useState(1);
  const progressKey="lesson-audio:"+item.id;
  const request=useRef(null), objectUrl=useRef(null);
  useEffect(()=>()=>{request.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[item.audio_path,user?.id]);
  async function play() {
    setState({url:"",loading:true,error:""});
    request.current?.abort();
    if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=null;}
    const controller=new AbortController();request.current=controller;
    try {const blob=await fetchLessonAudio(item.audio_path,{signal:controller.signal});if(controller.signal.aborted)return;objectUrl.current=URL.createObjectURL(blob);setState({url:objectUrl.current,loading:false,error:""});}
    catch(e){if(!controller.signal.aborted)setState({url:"",loading:false,error:e.message||"Audio not available."});}
  }
  function persist(e,force=false) {
    if(!user?.id||preview)return; const t=e.currentTarget.currentTime;
    if(force||Math.abs(t-last.current)>=5){last.current=t;saveUserScopedValue(user.id,progressKey,t);}
  }
  return <article className={surface}>
    <div className="flex items-start gap-3"><div className="rounded-xl bg-[var(--color-indigo-soft)] p-3 text-[var(--color-indigo)]"><Headphones size={25}/></div><div className="min-w-0 flex-1"><h2 className="text-lg font-bold text-[var(--color-ink)]">{item.title}</h2>{item.description&&<p className="mt-1 text-sm text-[var(--color-ink-soft)]">{item.description}</p>}</div></div>
    {!state.url?<button type="button" className="sw-control mt-4" disabled={state.loading} onClick={play}>{state.loading?"Loading audio…":"Listen to episode"}</button>:<>
      <audio ref={audio} className="mt-4 w-full" controls controlsList="nodownload" preload="metadata" src={state.url} onLoadedMetadata={e=>{const element=e.currentTarget;element.playbackRate=rate;const pos=!preview&&user?.id?Number(loadUserScopedValue(user.id,progressKey,0)):0;if(pos>0&&pos<element.duration-2)element.currentTime=pos;}} onTimeUpdate={persist} onPause={e=>persist(e,true)} onError={()=>setState({url:"",loading:false,error:"Audio expired or is unavailable. Try opening it again."})}/>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><label htmlFor={"speed-"+item.id}>Playback speed</label><select id={"speed-"+item.id} className="sw-control" value={rate} onChange={e=>{const r=Number(e.target.value);setRate(r);if(audio.current)audio.current.playbackRate=r;}}>{[0.75,1,1.25,1.5,2].map(r=><option key={r} value={r}>{r}×</option>)}</select></div>
      {!!item.chapters?.length&&<div className="mt-3 flex flex-wrap gap-2">{item.chapters.map((c,i)=><button className="sw-control" key={i} onClick={()=>{if(audio.current)audio.current.currentTime=Math.min(audio.current.duration||c.seconds,c.seconds);}}>{Math.floor(c.seconds/60)}:{String(c.seconds%60).padStart(2,"0")} · {c.title}{c.page?" · Page "+c.page:""}</button>)}</div>}
    </>}
    {state.error&&<p role="alert" className="mt-2 text-sm text-[var(--color-coral)]">{state.error}</p>}
    {item.transcript&&<details className="mt-4 border-t border-[var(--color-line)] pt-3"><summary className="cursor-pointer text-sm font-semibold text-[var(--color-indigo)]">Read transcript</summary><p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-ink)]">{item.transcript}</p></details>}
  </article>;
}
export function relatedSimulations(catalogue,codes,blocks) {
 const subtopics=(codes||[]).map(c=>String(c).replace(/\s/g,"").toUpperCase()).filter(c=>/^[SR]\d+\.\d+/.test(c));
 const embedded=new Set(blocks.filter(b=>b.block_type==="simulation").flatMap(b=>[b.content?.simulationId,b.content?.simulation_id,b.content?.id]));
 return (catalogue||[]).filter(e=>isLive(e)&&!embedded.has(e.id)&&(e.syllabus||[]).some(c=>subtopics.some(k=>k===c||k.startsWith(c+".")||c.startsWith(k+"."))));
}
const noMediaCopy={
  listen:"Audio narration has not been published for this lesson yet.",
  watch:"Videos have not been published for this lesson yet.",
  explore:"No simulations or interactive visuals are available for this lesson yet.",
};
function MediaEmptyState({mode,loading,error,onRetry}) {
  const Icon=lessonModeDefs.find(m=>m.id===mode)?.Icon||BookOpen;
  return <section className={surface+" mt-5 flex flex-col items-center gap-2 py-10 text-center"} role="status">
    <div className="mb-1 rounded-xl bg-[var(--color-indigo-soft)] p-3 text-[var(--color-indigo)]"><Icon size={26} aria-hidden="true"/></div>
    <h2 className="text-base font-bold text-[var(--color-ink)]">{loading?"Loading resources…":error?"Resources unavailable":"Coming soon"}</h2>
    <p className="max-w-sm text-sm leading-relaxed text-[var(--color-ink-soft)]">{loading?"Checking available lesson resources.":error?"The media catalogue could not be loaded. Please try again.":noMediaCopy[mode]}</p>
    {error&&onRetry&&<button type="button" className="sw-control mt-2" onClick={onRetry}>Retry</button>}
  </section>;
}
export function LessonMediaContent({mode,items=[],blocks=[],preview=false,simulations=[],loading=false,error="",onRetry}) {
  const hasContent=mode==="listen"?items.some(m=>m.kind==="audio"):mode==="watch"?items.some(m=>m.kind==="video")||blocks.some(b=>b.block_type==="video"):mode==="explore"?simulations.length>0||blocks.some(b=>["simulation","molecule_3d","data_graph"].includes(b.block_type)):false;
  if(["listen","watch","explore"].includes(mode)&&!hasContent)
    return <MediaEmptyState mode={mode} loading={mode!=="explore"&&loading} error={mode!=="explore"&&error} onRetry={onRetry}/>;

  if(mode==="listen")return <div className="mt-5 space-y-4">{items.filter(m=>m.kind==="audio").map(m=><AudioEpisode key={m.id} item={m} preview={preview}/>)}</div>;
  if(mode==="watch")return <div className="mt-5 space-y-4">{items.filter(m=>m.kind==="video").map(m=><article key={m.id} className={surface+" flex flex-col gap-3 sm:flex-row"}><img className="aspect-video w-full rounded-lg object-cover sm:w-52" loading="lazy" src={"https://i.ytimg.com/vi/"+m.youtube_id+"/hqdefault.jpg"} alt={m.title+" video thumbnail"} referrerPolicy="no-referrer"/><div className="min-w-0 flex-1"><h2 className="font-bold text-[var(--color-ink)]">{m.title}</h2><p className="mt-1 whitespace-pre-wrap text-sm text-[var(--color-ink-soft)]">{m.description}</p><a className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-indigo)]" href={"https://www.youtube.com/watch?v="+m.youtube_id} target="_blank" rel="noopener noreferrer">Watch on YouTube <ExternalLink size={14}/></a></div></article>)}{blocks.filter(b=>b.block_type==="video").map(b=><LearnBlockRenderer key={b.id} block={b}/>)}</div>;
  if(mode==="explore")return <div className="mt-5 space-y-5">{blocks.filter(b=>["simulation","molecule_3d","data_graph"].includes(b.block_type)).map(b=><LearnBlockRenderer key={b.id} block={b}/>)}{simulations.length>0&&<div className="grid gap-3 sm:grid-cols-2">{simulations.map(s=><Link key={s.id} className={surface+" flex flex-col gap-2"} to={"/student/simulations/"+s.id}><FlaskConical className="text-[var(--color-indigo)]" size={23}/><h3 className="font-semibold">{s.label}</h3><p className="flex-1 text-sm text-[var(--color-ink-soft)]">{s.description}</p><span className="flex items-center gap-1 text-sm font-semibold text-[var(--color-indigo)]">Open simulation <ChevronRight size={14}/></span></Link>)}</div>}</div>;
  return null;
}
export function RelatedPractise({lesson,allLessons,active}) {
  const [state,setState]=useState({key:"",counts:null,error:""});
  const [retry,setRetry]=useState(0);
  const key=lesson.parent_topic;
  useEffect(()=>{
    if(!active||!supabase)return;
    let live=true;
    setState({key,counts:null,error:""});
    supabase.rpc("elab_practise_catalogue",{p_parent_topic:key}).then(({data,error})=>{
      if(live)setState({key,counts:error?{}:Object.fromEntries((data||[]).map(r=>[r.page_id,Number(r.check_count)])),error:error?.message||""});
    }).catch(e=>{if(live)setState({key,counts:{},error:e.message});});
    return()=>{live=false;};
  },[key,active,retry]);
  const counts=state.key===key?state.counts:null;
  const related=allLessons.filter(l=>l.parent_topic===key&&l.id!==lesson.id&&(counts?.[l.id]>0||!!state.error));
  if(!active)return null;
  return <section className={surface+" mt-6"}><h2 className="font-bold">Practise this subtopic</h2>
    {!counts?<p role="status" className="mt-3 text-sm text-[var(--color-ink-soft)]">Loading lesson checks…</p>:<>
      {state.error&&<p className="mt-2 text-xs text-[var(--color-ink-soft)]">Check counts unavailable. <button className="underline" onClick={()=>setRetry(n=>n+1)}>Retry</button></p>}
      {!related.length?<p className="mt-3 text-sm text-[var(--color-ink-soft)]">No other published checks in this subtopic yet.</p>:<div className="mt-2 divide-y divide-[var(--color-line)]">{related.map(l=><Link key={l.id} to={"/student/learn/"+l.id+"?mode=practise"} className="flex min-h-12 items-center gap-2 py-2 text-sm text-[var(--color-ink)] hover:text-[var(--color-indigo)]"><span className="font-mono text-xs text-[var(--color-ink-faint)]">{l.lesson_code}</span><span className="flex-1">{l.title}</span>{counts[l.id]>0&&<span className="text-xs text-[var(--color-ink-soft)]">{counts[l.id]} {counts[l.id]===1?"question":"questions"}</span>}<ChevronRight size={15}/></Link>)}</div>}
    </>}
  </section>;
}
