import { useState } from "react";
import { TEACH_TOPICS, sessionTopicTags, syllabusTopic } from "../../lib/lesson-library/topicMap.js";
import { fileTeacherOnly, buildSessions } from "../../lib/lesson-library/model.js";
import { SYLLABUS } from "../../lib/planner/syllabus.js";
const button="min-h-10 rounded-lg border border-[var(--color-line)] px-3 text-sm font-semibold disabled:opacity-50";
function SessionMapping({session,onSave,busy}){
  const [tags,setTags]=useState(()=>sessionTopicTags(session));
  const [code,setCode]=useState(()=>syllabusTopic(session.code,session.key));
  return <details className="rounded-lg border border-[var(--color-line)] p-3"><summary className="cursor-pointer text-sm font-semibold">{session.key||"General resources"}</summary><label className="mt-3 block text-xs font-semibold">Syllabus subtopic<select value={code} onChange={e=>setCode(e.target.value)} className="mt-1 block w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-2 text-sm"><option value="">Not assigned</option>{SYLLABUS.sections.flatMap(s=>s.units.flatMap(u=>u.subtopics.map(t=><option key={t.code} value={t.code}>{t.code} · {t.title}</option>)))}</select></label><button type="button" className={button+" mt-2"} disabled={busy} onClick={()=>onSave(session.files.map(f=>f.id),{syllabus_code:code})}>Save syllabus mapping</button><div className="mt-3 grid gap-2 sm:grid-cols-2">{TEACH_TOPICS.map(t=><label key={t.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tags.includes(t.id)} onChange={e=>setTags(v=>e.target.checked?[...v,t.id]:v.filter(x=>x!==t.id))}/>{t.label}</label>)}</div><button type="button" className={button+" mt-3"} disabled={busy} onClick={()=>onSave(session.files.map(f=>f.id),{teaching_topics:tags})}>Save topic mapping</button><button type="button" className={button+" ml-2 mt-3"} disabled={busy} onClick={()=>onSave(session.files.map(f=>f.id),{teaching_topics:null})}>Use automatic mapping</button></details>;
}
export function SessionTopicMapping({files,busy,onSave}) {
  return <details className="mt-4 rounded-xl border border-[var(--color-line)] p-3"><summary className="cursor-pointer font-semibold">Topic-wise mapping</summary><p className="my-2 text-xs text-[var(--color-ink-soft)]">Map each session to one or more legacy chemistry topics. This does not move, copy or rename its files.</p><div className="space-y-2">{buildSessions(files).map(s=><SessionMapping key={s.key+JSON.stringify(s.files.map(f=>[f.teaching_topics,f.syllabus_code]))} session={s} onSave={onSave} busy={busy}/>)}</div></details>;
}
export function FileTeachingMetadata({file,busy,onSave}) {
 const [order,setOrder]=useState(file.presentation_order??"");
 const [privacy,setPrivacy]=useState(file.teacher_only==null?"default":file.teacher_only?"private":"class");
 const mandatory=["teacher-guide","answers","prep","index"].includes(file.role);
 return <div className="flex flex-wrap items-end gap-2">
 <label className="text-xs font-semibold">Deck order<input className="mt-1 block w-20 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-2 text-sm" type="number" min="0" max="99999" placeholder="Auto" value={order} onChange={e=>setOrder(e.target.value)}/></label>
 <label className="text-xs font-semibold">Presentation<select className="mt-1 block max-w-[175px] rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-2 text-sm" disabled={mandatory} value={mandatory?"private":privacy} onChange={e=>setPrivacy(e.target.value)}><option value="default">Default ({fileTeacherOnly({...file,teacher_only:null})?"teacher-only":"classroom"})</option><option value="private">Teacher only</option><option value="class">Classroom</option></select></label>
 <button type="button" className={button} disabled={busy} onClick={()=>onSave([file.id],{presentation_order:order===""?null:Math.max(0,Math.min(99999,Math.trunc(Number(order)))),teacher_only:mandatory?true:privacy==="default"?null:privacy==="private"})}>Save</button></div>;
}
