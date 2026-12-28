import { useEffect,useState } from "react";
import { Link,useLocation,useSearchParams } from "react-router-dom";
import { Headphones,Video,Search,ChevronRight } from "lucide-react";
import { supabase } from "../../../lib/supabaseClient.js";
import { getLearnCmsCurriculumTree } from "../../../data/learnCmsCurriculum.js";
import { adminReturnState } from "../../../lib/adminNavigation.jsx";
import ELabLoader from "../../../components/ui/ELabLoader.jsx";
async function fetchAll(table,columns){
 const rows=[];for(let i=0;;i+=500){
  const {data,error}=await supabase.from(table).select(columns).order("id").range(i,i+499);
  if(error)throw error;
  rows.push(...(data||[]));if(!data||data.length<500)return rows;
 }
}
export default function MediaCatalogue(){
 const location=useLocation();const [params,setParams]=useSearchParams();
 const kind=params.get("kind")==="video"?"video":"audio",query=params.get("q")||"",filter=params.get("status")||"all",unit=params.get("unit")||"all";
 const [state,setState]=useState({loading:true,pages:[],media:[],error:""}),[retry,setRetry]=useState(0);
 const tree=getLearnCmsCurriculumTree();const topics=tree.flatMap(section=>section.topics.flatMap(t=>t.subtopics.map(s=>({...s,unit:t.id,unitLabel:t.label}))));
 const units=tree.flatMap(s=>s.topics);
 function change(k,value){setParams(old=>{const p=new URLSearchParams(old);if(value)p.set(k,value);else p.delete(k);return p;},{replace:true});}
 useEffect(()=>{let live=true;setState({loading:true,pages:[],media:[],error:""});Promise.all([fetchAll("learn_pages","id,parent_topic,title,lesson_code,status,level,display_order"),fetchAll("learn_lesson_media","id,page_id,kind,title,published,audience,position")]).then(([pages,media])=>{if(live)setState({loading:false,pages,media,error:""});}).catch(e=>{if(live)setState({loading:false,pages:[],media:[],error:e.message});});return()=>{live=false;};},[retry]);
 const media=state.media.filter(m=>m.kind===kind); const byPage=new Map();for(const m of media){if(!byPage.has(m.page_id))byPage.set(m.page_id,[]);byPage.get(m.page_id).push(m);}
 const eligible=state.pages.filter(p=>p.parent_topic!=="__welcome__").filter(p=>unit==="all"||topics.find(t=>t.id===p.parent_topic)?.unit===unit).map(p=>({...p,items:(byPage.get(p.id)||[]).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id))}))
  .filter(p=>!query||[p.title,p.lesson_code,...p.items.map(i=>i.title)].join(" ").toLowerCase().includes(query.toLowerCase()))
  .filter(p=>filter==="all"||filter==="missing"&&!p.items.length||filter==="published"&&p.items.some(m=>m.published)||filter==="draft"&&p.items.some(m=>!m.published))
  .sort((a,b)=>topics.findIndex(t=>t.id===a.parent_topic)-topics.findIndex(t=>t.id===b.parent_topic)||a.display_order-b.display_order||a.id.localeCompare(b.id));
 const field="min-h-11 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]";
 return <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
  <Link to="/admin/learn-content" className="text-sm font-semibold text-[var(--color-indigo)]">‹ Learn Content</Link>
  <h1 className="mt-3 text-2xl font-bold">Lesson media</h1>
  <div className="mt-4 flex flex-wrap gap-2">{[["audio","Audio Studio",Headphones],["video","Video Library",Video]].map(([k,label,Icon])=><button key={k} aria-pressed={kind===k} onClick={()=>change("kind",k)} className={field+" inline-flex items-center gap-2 font-semibold "+(kind===k?"!bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"")}><Icon size={18}/>{label}</button>)}</div>
  <div className="mt-5 grid gap-2 sm:grid-cols-[2fr_1fr_1fr]"><label className="relative"><Search size={16} className="absolute left-3 top-3.5 text-[var(--color-ink-faint)]"/><input aria-label="Search lesson or media" className={field+" w-full pl-9"} value={query} onChange={e=>change("q",e.target.value)} placeholder="Search lesson or media"/></label><select aria-label="Syllabus unit" className={field} value={unit} onChange={e=>change("unit",e.target.value)}><option value="all">All units</option>{units.map(u=><option key={u.id} value={u.id}>{u.label}</option>)}</select><select aria-label="Media status" className={field} value={filter} onChange={e=>change("status",e.target.value)}><option value="all">All lessons</option><option value="missing">Media not added</option><option value="published">Published media</option><option value="draft">Draft media</option></select></div>
  {state.loading?<div className="p-10 text-center"><ELabLoader/></div>:state.error?<div role="alert" className="mt-4 rounded-xl border border-[var(--color-line)] p-4 text-sm text-[var(--color-coral)]">{state.error}<button className="ml-3 underline" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:<>
   <p className="my-3 text-xs text-[var(--color-ink-soft)]">{eligible.length} lessons · {media.filter(m=>m.published).length} published {kind==="audio"?"episodes":"videos"}</p>
   <div className="divide-y divide-[var(--color-line)] rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">{eligible.map(p=><Link key={p.id} state={adminReturnState(location)} to={"/admin/learn-content/"+p.id+"?media=1&kind="+kind} className="flex items-center gap-3 p-4 hover:bg-[var(--color-paper)]"><div className="min-w-0 flex-1"><p className="text-xs font-mono text-[var(--color-indigo)]">{p.lesson_code} · {p.level}</p><h2 className="font-semibold">{p.title}</h2><p className="mt-1 text-xs text-[var(--color-ink-soft)]">{p.items.length?p.items.map(m=>m.title+(m.published?"":" (draft)")).join(" · "):"Not added yet"}</p></div><span className="shrink-0 text-xs text-[var(--color-ink-soft)]">{p.items.filter(m=>m.published).length} published</span><ChevronRight size={17}/></Link>)}{!eligible.length&&<p className="p-5 text-sm text-[var(--color-ink-soft)]">No matching lessons.</p>}</div>
  </>}
 </div>;
}
