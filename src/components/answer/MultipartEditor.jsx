import NumericMarkingSettings from "./NumericMarkingSettings.jsx";
import { numericRangeProblem } from "../../lib/numericRange.js";
import { displayMarkscheme } from "../../lib/assessmentReview.js";
const input="w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-2 text-sm text-[var(--color-ink)]";
export function parseEditorJson(value,fallback=null){if(typeof value!=="string")return value??fallback;try{return value.trim()?JSON.parse(value):fallback;}catch{return fallback;}}
export function multipartWarnings(parts,key,total,stem) {
  const notes=[];
  if(!Array.isArray(parts)||!parts.length){if(/(^|\s)(\(a\)|a[.)])/i.test(stem)&&/(^|\s)(\(b\)|b[.)])/i.test(stem))notes.push("The question contains lettered parts but no separate answer boxes.");return notes;}
  if(parts.reduce((s,p)=>s+Number(p.marks||0),0)!==Number(total))notes.push("The part marks do not add up to the question total.");
  if(parts.some(p=>!p.id||!p.questionText?.trim()||Number(p.marks)<1)||new Set(parts.map(p=>p.id.toLowerCase())).size!==parts.length)notes.push("Every part needs a unique letter, question text and a positive mark value.");
  const ids=parts.map(p=>p.id.toLowerCase()).sort().join(","), keys=(key?.parts??[]).map(p=>String(p.part).toLowerCase()).sort().join(",");
  if(ids!==keys)notes.push("Part letters and private answer-key entries do not match.");
  return notes;
}
export function numericPartProblems(parts,key){return (Array.isArray(parts)?parts:[]).flatMap(p=>{const k=key?.parts?.find(x=>String(x.part).toLowerCase()===String(p.id).toLowerCase());if(!k||(!k.numericRange&&p.answerType!=="numeric"&&k.type!=="numeric"))return [];const issue=numericRangeProblem({...k,type:k.type??p.answerType});return issue?[`Part (${p.id}): ${issue}`]:[];});}
export default function MultipartEditor({parts=[],answerKey={},markscheme,onChange}) {
 const list=Array.isArray(parts)?parts:[],key=answerKey??{},keys=Array.isArray(key.parts)?key.parts:[];
 const getKey=p=>keys.find(k=>k.part===p.id)??{part:p.id,type:p.answerType==="numeric"?"numeric":"text"};
 function update(patchParts,patchKeys){onChange(patchParts,{...key,type:"multipart",parts:patchKeys});}
 function changePart(i,patch){const next=list.map((p,j)=>j===i?{...p,...patch}:p);update(next,keys.map(k=>k.part===list[i].id&&patch.id?{...k,part:patch.id}:k));}
 function changeKey(p,patch){update(list,[...keys.filter(k=>k.part!==p.id),{...getKey(p),...patch,part:p.id}]);}
 function replaceKey(p,next){update(list,[...keys.filter(k=>k.part!==p.id),{...next,part:p.id}]);}
 function changeUnit(i,p,k,unit){update(list.map((x,j)=>j===i?{...x,answerUnit:unit}:x),[...keys.filter(x=>x.part!==p.id),{...k,part:p.id,unit}]);}
 function add(){const id="abcdefghijklmnopqrstuvwxyz".split("").find(l=>!list.some(p=>p.id===l));if(!id)return;
  if(list.length===0&&key.value!=null&&!window.confirm("Switch to separate part answer keys? Your original scalar key is retained in the advanced JSON, but must be assigned to a part manually."))return;
  update([...list,{id,questionText:"",marks:1,answerType:"text"}],[...keys,{part:id,type:"text",markingMethod:"auto",value:""}]);}
 function remove(i){if(!window.confirm("Remove this part and its private marking settings? Changes are not saved until you save the question."))return;update(list.filter((_,j)=>i!==j),keys.filter(k=>k.part!==list[i].id));}
 function move(i,delta){const copy=[...list];[copy[i],copy[i+delta]]=[copy[i+delta],copy[i]];update(copy,keys);}
 return <div className="space-y-3">
  {list.map((p,i)=>{const k=getKey(p);const ownPoints=k.markscheme?displayMarkscheme(k.markscheme):displayMarkscheme(markscheme,p.id);return <div key={i} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3 space-y-2">
   <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Part ({p.id})</span><div className="flex gap-2 text-xs"><button type="button" disabled={!i} onClick={()=>move(i,-1)} aria-label="Move part up">↑</button><button type="button" disabled={i===list.length-1} onClick={()=>move(i,1)} aria-label="Move part down">↓</button><button type="button" className="text-[var(--color-coral)]" onClick={()=>remove(i)}>Remove</button></div></div>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><label className="text-xs">Letter<input className={input} value={p.id} onChange={e=>changePart(i,{id:e.target.value})}/></label><label className="text-xs">Marks<input type="number" min="1" className={input} value={p.marks} onChange={e=>changePart(i,{marks:Number(e.target.value)})}/></label><label className="text-xs">Answer type<select className={input} value={p.answerType??"text"} onChange={e=>{const type=e.target.value;update(list.map((x,j)=>j===i?{...x,answerType:type,...(type==="graph"&&!x.graph?{graph:{xLabel:"x",yLabel:"y",xMin:0,xMax:10,yMin:0,yMax:10,xStep:1,yStep:1}}:{})}:x),[...keys.filter(x=>x.part!==p.id),{...k,part:p.id,type,...(type==="numeric"&&p.answerType!=="numeric"&&k.type!=="numeric"?{numericRange:{mode:"percent",value:1}}:{})}]);}}>{["text","numeric","graph","draw"].map(t=><option key={t}>{t}</option>)}</select></label><label className="text-xs">Marking method<select className={input} value={k.markingMethod??""} onChange={e=>changeKey(p,{markingMethod:e.target.value})}><option value="">Default</option><option value="auto">Automatic</option><option value="self">Self-check</option></select></label></div>
   <label className="block text-xs">Question text<textarea rows="2" className={input} value={p.questionText??""} onChange={e=>changePart(i,{questionText:e.target.value})}/></label>
   {(p.answerType==="numeric"||k.type==="numeric")&&<NumericMarkingSettings answerKey={k} unit={p.answerUnit??""} onChange={next=>replaceKey(p,next)} onUnitChange={unit=>changeUnit(i,p,k,unit)}/>}
   {p.answerType==="graph"&&p.graph&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{["xLabel","yLabel","xMin","xMax","yMin","yMax","xStep","yStep"].map(field=><label key={field} className="text-xs">{field}<input className={input} type={field.endsWith("Label")?"text":"number"} value={p.graph[field]} onChange={e=>changePart(i,{graph:{...p.graph,[field]:field.endsWith("Label")?e.target.value:Number(e.target.value)}})}/></label>)}</div>}
   <label className="block text-xs">Accepted answer <span className="text-[var(--color-ink-faint)]">(private)</span><input className={input} value={k.value??""} onChange={e=>changeKey(p,{value:e.target.value})}/></label>
   <label className="block text-xs">Alternative accepted answers (semicolon separated)<input className={input} value={(k.alternatives??k.acceptedAnswers??[]).join("; ")} onChange={e=>changeKey(p,{alternatives:e.target.value.split(";").map(v=>v.trim()).filter(Boolean)})}/></label>
   <div className="space-y-1"><p className="text-xs font-semibold">Markscheme points (private)</p>{ownPoints.map((point,j)=><div className="flex gap-2" key={j}><input className={input} aria-label="Criterion" value={point.text} onChange={e=>changeKey(p,{markscheme:{points:ownPoints.map((x,n)=>({criterion:n===j?e.target.value:x.text,marks:x.marks}))}})}/><input className="w-16 rounded border border-[var(--color-line)] bg-[var(--color-paper)] px-2" type="number" min="1" aria-label="Criterion marks" value={point.marks} onChange={e=>changeKey(p,{markscheme:{points:ownPoints.map((x,n)=>({criterion:x.text,marks:n===j?Number(e.target.value):x.marks}))}})}/><button type="button" aria-label="Remove marking point" onClick={()=>changeKey(p,{markscheme:{points:ownPoints.filter((_,n)=>n!==j).map(x=>({criterion:x.text,marks:x.marks}))}})}>×</button></div>)}<button type="button" className="text-xs font-semibold text-[var(--color-indigo)]" onClick={()=>changeKey(p,{markscheme:{points:[...ownPoints.map(x=>({criterion:x.text,marks:x.marks})),{criterion:"New criterion",marks:1}]}})}>+ Add marking point</button></div>
  </div>;})}
  <button type="button" onClick={add} className="rounded-md border border-[var(--color-indigo)] px-3 py-2 text-sm font-semibold text-[var(--color-indigo)]">+ Add part</button>
 </div>;
}
