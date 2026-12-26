import { useState } from "react";
import { numericRangeForReview, formatNumericBound } from "../../lib/numericRange.js";
import { readableAnswer,displayMarkscheme } from "../../lib/assessmentReview.js";
import MoleculeView from "./MoleculeView.jsx";
import { cleanMolecule } from "../../lib/molecule.js";
import { supabase } from "../../lib/supabaseClient.js";

const label = {auto:"Auto-marked",self:"Self-checked",teacher:"Teacher-confirmed"};
function AnswerValue({ answer, options }) {
  const mol=cleanMolecule(answer);
  if (mol?.atoms?.length) return <MoleculeView molecule={answer} maxHeight={170} className="rounded border border-[var(--color-line)] bg-white" label="Submitted structure" />;
  const option=options?.find(o=>o&&typeof o==="object"&&String(o.id)===String(answer));
  return <span className="whitespace-pre-wrap break-words">{option ? `${option.id}. ${option.text}` : readableAnswer(answer)}</span>;
}
function SelfPoints({detail,onSave}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const [checked,setChecked]=useState(detail.checked??[]);
  const points=detail.points??[];
  const estimate=Math.min(Number(detail.max),points.filter(p=>checked.includes(p.id)).reduce((s,p)=>s+Number(p.marks),0));
  if (!points.length) return <p className="text-xs text-[var(--color-amber)]">No structured marking points are available. Teacher review is required.</p>;
  return <div className="mt-3 space-y-2">
    <p className="text-xs font-semibold">Compare your answer with the markscheme. Tick the criteria you met.</p>
    {points.map(p=><label key={p.id} className="flex items-start gap-2 rounded-lg border border-[var(--color-line)] p-2 text-sm"><input type="checkbox" className="mt-1 accent-[var(--color-indigo)]" disabled={!onSave||busy} checked={checked.includes(p.id)} onChange={e=>setChecked(v=>e.target.checked?[...v,p.id]:v.filter(id=>id!==p.id))}/><span className="flex-1">{p.text}</span><span className="shrink-0 text-xs font-semibold">{p.marks} m</span></label>)}
    {onSave && <button type="button" disabled={busy} className="rounded-md bg-[var(--color-indigo)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60" onClick={async()=>{setBusy(true);setError("");try{await onSave(detail.id,checked);}catch(e){setError(e.message||"Unable to save");}finally{setBusy(false);}}}>{busy?"Saving…":`Save self-check · ${estimate}/${detail.max}`}</button>}
    {detail.marks!=null&&<p className="text-xs text-[var(--color-ink-faint)]">Saved: {detail.marks}/{detail.max}</p>}
    {error&&<p role="alert" className="text-xs text-[var(--color-coral)]">{error}</p>}
  </div>;
}
export default function AssessmentReview({question,row,onSave}) {
  const parts=Array.isArray(question?.parts)?question.parts:[];
  const key=question?.correctAnswerData??{};
  const scheme=question?.markscheme;
  const details=Array.isArray(row.marking_details)?row.marking_details:null;
  const entries=details?.length===1&&details[0].id===""?[{id:"",questionText:""}]:parts.length?parts:[{id:"",questionText:""}];
  return <div className="space-y-3 text-[var(--color-ink)]">
    {entries.map(part=>{
      const d=details?.find(x=>x.id===part.id);
      const answer=part.id?row.student_answer?.[part.id]:row.student_answer;
      const correct=part.id?key.parts?.find(k=>String(k.part).toLowerCase()===String(part.id).toLowerCase()):key;
      const range=d?.numeric_range??numericRangeForReview(correct,part.id?part:question);
      const points=correct?.markscheme?displayMarkscheme(correct.markscheme):displayMarkscheme(scheme,part.id||null);
      return <div key={part.id||"question"} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-3">
        {part.id&&<p className="mb-2 text-sm font-semibold">({part.id}) {part.questionText}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-semibold">{d?(d.marks==null?"Awaiting self-check":label[d.method]??"Marked"):row.marks_awarded==null?"Historical mark unavailable":"Recorded mark"}</span><span>{d? `${d.marks??"—"} / ${d.max} marks`:part.id?"":row.marks_awarded!=null?`${row.marks_awarded} / ${row.marks_possible} marks`:""}</span></div>
        <div className="mt-2 text-sm"><span className="text-[var(--color-ink-faint)]">Your answer: </span><AnswerValue answer={answer} options={question?.options}/></div>
        {correct?.value!=null&&d?.method!=="self"&&<p className="mt-1 text-sm"><span className="text-[var(--color-ink-faint)]">Accepted answer: </span>{range?<span>{formatNumericBound(range.expected)} {range.unit}</span>:<AnswerValue answer={correct.value} options={question?.options}/>}</p>}
        {range&&d?.method!=="self"&&<p className="mt-1 text-xs text-[var(--color-ink-soft)]" data-accepted-range>{range.lower===range.upper?"Exact answer required":`Accept ${formatNumericBound(range.lower)} to ${formatNumericBound(range.upper)}`} {range.unit}</p>}
        {d?.method==="self"?<SelfPoints key={`${d.id}:${(d.checked??[]).join(",")}`} detail={d} onSave={onSave}/>:points.length>0&&<ul className="mt-2 space-y-1 text-sm">{points.map(p=><li key={p.id} className="flex justify-between gap-3"><span>{p.text}</span><span className="shrink-0 text-xs">{p.marks} m</span></li>)}</ul>}
      </div>;
    })}
    {parts.length>0&&displayMarkscheme(scheme).some(p=>!/^\s*\([a-z]+\)/i.test(p.text))&&<div className="rounded-lg bg-[var(--color-paper)] p-3 text-sm"><b>Full markscheme</b>{displayMarkscheme(scheme).map(p=><p key={p.id}>{p.text} ({p.marks} m)</p>)}</div>}
    {question?.correctStructure&&<MoleculeView molecule={question.correctStructure} maxHeight={170} className="rounded border border-[var(--color-line)] bg-white" label="Model structure"/>}
    {typeof question?.explanation==="string"&&question.explanation&&<p className="text-sm text-[var(--color-ink-soft)]">{question.explanation}</p>}
  </div>;
}
export async function saveSelfCheck(rowId,part,checked,learn=false) {
  const {data,error}=await supabase.rpc(learn?"elab_save_learn_self_marks":"elab_save_self_marks",{[learn?"p_attempt_id":"p_row_id"]:rowId,p_part:part,p_checked:checked});
  if(error)throw error;
  return data;
}
