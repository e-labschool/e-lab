import { getLesson,listBlocks } from "../../../../lib/learnContentService.js";
import { useEffect,useState } from "react";
import { Headphones,Video,ArrowUp,ArrowDown,Plus,Copy,AlertTriangle } from "lucide-react";
import { loadLessonMedia,lessonRevision,saveLessonMedia } from "../../../../lib/lessonMedia.js";
import { supabase } from "../../../../lib/supabaseClient.js";

const field="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)]";
const btn="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] disabled:opacity-50";
const blank=(kind,position)=>({kind,title:"",description:"",position,audience:"both",published:false,transcript:"",youtube_id:"",chapters:[]});
function chaptersToText(chapters) {return (chapters||[]).map(c=>[c.seconds,c.page||"",c.title].join(" | ")).join("\n");}
function parseChapters(text) {
  const rows=text.split("\n").filter(l=>l.trim()).map(line=>{
    const [seconds,page,...title]=line.split("|").map(s=>s.trim());const n=Number(seconds),p=Number(page);
    if(!seconds||!Number.isInteger(n)||n<0||!title.join("|").trim()||(page&&(!Number.isInteger(p)||p<1)))throw new Error("Each chapter needs seconds | page (optional) | title.");
    return {seconds:n,page:page?p:null,title:title.join(" | ")};
  });
  return rows.sort((a,b)=>a.seconds-b.seconds);
}
const narrationTypes=new Set(["rich_text","definition","key_idea","common_mistake","real_life","worked_example","compare_contrast","reveal_think","practical","equation","image","simulation","molecule_3d","data_graph"]);
function narrationSource({title,code,blocks,level}) {
  // Do not export any check items, bank identifiers, keys, or attempt records.
  let page=1;
  const source=blocks.filter(b=>b.visible&&(level==="HL"||b.content?.audience!=="hl")).flatMap(b=>{
    if(b.block_type==="page_break"){page++;return [];}
    if(!narrationTypes.has(b.block_type))return [];
    const {layout,...content}=b.content||{};
    return [{page,type:b.block_type,content}];
  });
  return JSON.stringify({title,code,level,instruction:"Narrate these concepts in the existing order with a concrete story, clear chemistry and a brief recap. Do not invent extra syllabus content. Refer to figures in words. Keep a chapter timestamp for each page.",source},null,2);
}
export default function LessonMediaAdmin({pageId,status,initialOpen=false,initialKind}) {
  const [open,setOpen]=useState(initialOpen),[kind,setKind]=useState(initialKind==="video"?"video":"audio"),[rows,setRows]=useState([]),[revision,setRevision]=useState(null),[draft,setDraft]=useState(null),[file,setFile]=useState(null),[chapterText,setChapterText]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[sourceLevel,setSourceLevel]=useState("SL"),[copyText,setCopyText]=useState("");
  async function refresh(){const [data,rev]=await Promise.all([loadLessonMedia(pageId,{admin:true}),lessonRevision(pageId)]);setRows(data);setRevision(rev);}
  useEffect(()=>{if(!open)return;let live=true;setError("");setBusy(true);Promise.all([loadLessonMedia(pageId,{admin:true}),lessonRevision(pageId)]).then(([data,rev])=>{if(live){setRows(data);setRevision(rev);}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[pageId,open]);
  function edit(row){setDraft({...row});setFile(null);setChapterText(chaptersToText(row.chapters));setError("");setNotice("");}
  async function save(e){e.preventDefault();setBusy(true);setError("");setNotice("");try{
    const chapters=draft.kind==="audio"?parseChapters(chapterText):[];
    await saveLessonMedia(pageId,{...draft,chapters},file);await refresh();setDraft(null);setFile(null);setNotice("Media saved.");
  }catch(e){setError(e.message);}finally{setBusy(false);}}
  async function reorder(index,direction) {
    const list=rows.filter(r=>r.kind===kind);const other=index+direction;if(other<0||other>=list.length)return;
    [list[index],list[other]]=[list[other],list[index]];setBusy(true);setError("");
    try {
      for(let i=0;i<list.length;i++){const {error}=await supabase.from("learn_lesson_media").update({position:i}).eq("id",list[i].id);if(error)throw error;}
      await refresh();
    }catch(e){setError(e.message);await refresh().catch(()=>{});}finally{setBusy(false);}
  }
  async function unpublish(row){setBusy(true);setError("");try{const {error}=await supabase.from("learn_lesson_media").update({published:false}).eq("id",row.id);if(error)throw error;await refresh();setNotice("Media unpublished. The source is retained.");}catch(e){setError(e.message);}finally{setBusy(false);}}
  const list=rows.filter(r=>r.kind===kind);
  return <section className="mt-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3">
    <button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} className="flex min-h-10 w-full items-center gap-2 text-left text-sm font-semibold"><Headphones size={17}/> Audio Studio & Video Library <span className="ml-auto text-xs text-[var(--color-ink-faint)]">{open?"Collapse":"Manage media"}</span></button>
    {open&&<div className="mt-3 space-y-4">
      <div className="flex flex-wrap gap-2">{[["audio","Audio Studio",Headphones],["video","Video Library",Video]].map(([k,label,Icon])=><button type="button" key={k} disabled={busy} onClick={()=>{setKind(k);setDraft(null);setCopyText("");}} aria-pressed={kind===k} className={btn+(kind===k?" bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"")}><Icon size={16}/>{label}</button>)}</div>
      {kind==="audio"&&<div className="rounded-lg border border-[var(--color-line)] p-3"><p className="text-sm font-semibold">Narration source</p><p className="mt-1 text-xs text-[var(--color-ink-soft)]">Copy the current saved teaching content in page order. Check questions and answer keys are not included. Save lesson changes before preparing narration.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2"><select className={btn} value={sourceLevel} onChange={e=>setSourceLevel(e.target.value)} aria-label="Narration level"><option value="SL">SL</option><option value="HL">HL</option></select><button type="button" className={btn} disabled={status!=="published"} onClick={async()=>{setError("");try{const [page,savedBlocks]=await Promise.all([getLesson(pageId),listBlocks(pageId)]);if(page.status!=="published")throw new Error("Publish the lesson before preparing narration.");const text=narrationSource({title:page.title,code:page.lesson_code,blocks:savedBlocks,level:page.level==="HL"?"HL":sourceLevel});try{await navigator.clipboard.writeText(text);setNotice("Narration source copied.");}catch{setCopyText(text);}}catch(e){setError(e.message);}}}><Copy size={15}/> Copy published lesson source</button></div>{copyText&&<textarea readOnly className={field} rows={8} value={copyText} aria-label="Narration source"/>}
      </div>}
      <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{list.length} {kind==="audio"?"episodes":"videos"}</p><button type="button" disabled={busy} className={btn} onClick={()=>edit(blank(kind,list.length))}><Plus size={16}/> Add {kind==="audio"?"episode":"video"}</button></div>
      {list.map((row,i)=><div key={row.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] p-3"><div className="min-w-[140px] flex-1"><p className="text-sm font-semibold">{row.title}</p><p className="text-xs text-[var(--color-ink-soft)]">{row.published?"Published":"Draft"} · {row.audience==="hl"?"HL only":"SL + HL"}</p>{row.kind==="audio"&&row.source_revision!==revision&&<p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-coral)]"><AlertTriangle size={13}/> Review narration against changed lesson</p>}</div><button type="button" disabled={busy||i===0} className={btn} aria-label={"Move "+row.title+" up"} onClick={()=>reorder(i,-1)}><ArrowUp size={14}/></button><button type="button" disabled={busy||i===list.length-1} className={btn} aria-label={"Move "+row.title+" down"} onClick={()=>reorder(i,1)}><ArrowDown size={14}/></button><button type="button" className={btn} disabled={busy} onClick={()=>edit(row)}>Edit</button>{row.published&&<button type="button" className={btn} disabled={busy} onClick={()=>unpublish(row)}>Unpublish</button>}</div>)}
      {draft&&<form onSubmit={save} className="space-y-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] p-4"><h3 className="font-semibold">{draft.id?"Edit":"New"} {kind==="audio"?"episode":"video"}</h3>
        <label className="block text-xs font-semibold">Title<input required maxLength={180} className={field} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <label className="block text-xs font-semibold">Description<textarea className={field} rows={3} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
        <label className="block text-xs font-semibold">Audience<select className={field} value={draft.audience} onChange={e=>setDraft({...draft,audience:e.target.value})}><option value="both">SL + HL</option><option value="hl">HL only</option></select></label>
        {kind==="video"?<label className="block text-xs font-semibold">YouTube URL or video ID (thumbnail generated automatically)<input required className={field} value={draft.youtube_id||""} onChange={e=>setDraft({...draft,youtube_id:e.target.value})}/></label>:<>
          <label className="block text-xs font-semibold">{draft.audio_path?"Replace audio (optional)":"Audio file (max 25 MB)"}<input className={field} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,audio/x-wav,audio/webm" required={!draft.audio_path} onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
          <label className="block text-xs font-semibold">Transcript<textarea className={field} rows={6} value={draft.transcript} onChange={e=>setDraft({...draft,transcript:e.target.value})}/></label>
          <label className="block text-xs font-semibold">Chapters (seconds | page | title; one per line)<textarea className={field} rows={4} placeholder={"0 | 1 | Introduction\n90 | 2 | Particle model"} value={chapterText} onChange={e=>setChapterText(e.target.value)}/></label>
          {draft.id&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!draft.confirmRevision} onChange={e=>setDraft({...draft,confirmRevision:e.target.checked})}/> I have reviewed this episode against the current lesson.</label>}
        </>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.published} onChange={e=>setDraft({...draft,published:e.target.checked})}/> Publish (visible to eligible learners once lesson is published)</label>
        <div className="flex flex-wrap gap-2"><button className={btn+" bg-[var(--color-action-indigo)] !text-white"} disabled={busy} type="submit">{busy?"Saving…":"Save media"}</button><button className={btn} type="button" disabled={busy} onClick={()=>setDraft(null)}>Cancel</button></div>
      </form>}
      {error&&<p role="alert" className="text-sm text-[var(--color-coral)]">{error}</p>}{notice&&<p role="status" className="text-sm text-[var(--color-ink-soft)]">{notice}</p>}
    </div>}
  </section>;
}
