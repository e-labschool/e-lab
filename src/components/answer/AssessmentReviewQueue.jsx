import { useEffect,useState } from "react";
import { supabase } from "../../lib/supabaseClient.js";
import { readableAnswer } from "../../lib/assessmentReview.js";
function ReviewRow({row,onRefresh}) {
  const [error,setError]=useState(""),[busy,setBusy]=useState(false),[values,setValues]=useState({});
  return <article className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-4 space-y-3">
    <div className="flex flex-wrap justify-between gap-2"><b>{row.student_name??"Student"}</b><span className="text-xs text-[var(--color-ink-faint)]">{row.question_id}</span></div>
    <p className="text-sm whitespace-pre-wrap">{row.question_text}</p>
    {row.marking_details.filter(d=>["self","teacher"].includes(d.method)).map(d=><div key={d.id} className="rounded-md border border-[var(--color-line)] p-3 space-y-2">
      {d.id&&<p className="text-sm font-semibold">({d.id}) {row.parts?.find(p=>p.id===d.id)?.questionText}</p>}
      <p className="text-sm">Answer: {readableAnswer(d.id?row.student_answer?.[d.id]:row.student_answer)}</p>
      {(d.points??[]).map(p=><p className="text-xs" key={p.id}>{p.text} ({p.marks} m)</p>)}
      <div className="flex flex-wrap items-center gap-2"><label className="text-xs">{d.method==="teacher"?"Teacher-confirmed":d.marks==null?"Awaiting review":"Self-checked"} · max {d.max}</label><input aria-label="Confirmed marks" type="number" min="0" max={d.max} step="1" className="w-20 rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2 text-sm" value={values[d.id]??d.marks??""} onChange={e=>setValues(v=>({...v,[d.id]:e.target.value}))}/><button type="button" disabled={busy||(values[d.id]??d.marks??"")===""} className="rounded-md bg-[var(--color-indigo)] px-3 py-2 text-xs text-white disabled:opacity-50" onClick={async()=>{setBusy(true);setError("");try{const {error}=await supabase.rpc(row.source==="learn"?"elab_review_learn_mark":"elab_review_assessment_mark",{p_row_id:row.id,p_part:d.id,p_marks:Number(values[d.id]??d.marks)});if(error)throw error;onRefresh();}catch(e){setError(e.message);}finally{setBusy(false);}}}>Confirm mark</button></div>
    </div>)}
    {error&&<p role="alert" className="text-xs text-[var(--color-coral)]">{error}</p>}
  </article>;
}
export default function AssessmentReviewQueue({classId=null}) {
  const [open,setOpen]=useState(false),[rows,setRows]=useState([]),[err,setErr]=useState(""),[loading,setLoading]=useState(false),[rev,setRev]=useState(0),[page,setPage]=useState(0),[source,setSource]=useState("challenge");
  useEffect(()=>{setPage(0);},[classId]);
  useEffect(()=>{if(!open)return;let live=true;setLoading(true);setErr("");supabase.rpc(source==="learn"?"elab_learn_review_queue":"elab_assessment_review_queue",{p_class_id:classId,p_offset:page*50}).then(({data,error})=>{if(!live)return;if(error)setErr(error.message);else setRows(data??[]);setLoading(false);});return()=>{live=false;};},[classId,open,rev,page,source]);
  return <section className="mt-5 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 text-[var(--color-ink)]"><button type="button" className="text-sm font-semibold" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>Assessment moderation {open?"−":"+"}</button>{open&&<div className="mt-3 space-y-3"><div className="flex flex-wrap gap-2">{[["challenge","Challenges"],["learn","Lesson checks"]].map(([v,label])=><button type="button" key={v} aria-pressed={source===v} onClick={()=>{setSource(v);setPage(0);}} className="rounded-md border border-[var(--color-line)] px-3 py-2 text-xs">{label}</button>)}</div>{loading?<p>Loading submitted work…</p>:err?<p role="alert" className="text-xs text-[var(--color-coral)]">{err}</p>:rows.length?rows.map(r=><ReviewRow key={r.id} row={r} onRefresh={()=>setRev(v=>v+1)}/>):<p className="text-sm text-[var(--color-ink-faint)]">No self-check responses to review.</p>}<div className="flex gap-3 text-xs"><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page+1}</span><button disabled={rows.length<50} onClick={()=>setPage(p=>p+1)}>Next</button></div></div>}</section>;
}
