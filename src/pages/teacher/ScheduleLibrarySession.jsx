import { listLibraryFiles } from "../../lib/lesson-library/service.js";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarCheck, CalendarPlus, CheckCircle2, ChevronLeft, Loader2, Plus, X } from "lucide-react";
import LibraryBrowser from "../../components/lesson-library/LibraryBrowser.jsx";
import Container from "../../components/ui/Container.jsx";
import { listTeacherClasses, saveTeacherClass } from "../../lib/teacherClassService.js";
import { classLabel } from "../../lib/classRules.js";
import { groupSessionFiles, buildSessions, CURRICULA } from "../../lib/lesson-library/model.js";
import { libraryCurriculum, classCurriculum, eligibleClasses, initialDate, initialClass, scheduleLibrarySession, validDate } from "../../lib/lesson-library/schedule.js";
import { prettyDate } from "../../lib/planner/lessonModel.js";
import { plainBtn, blueBtn } from "../../components/planner/LessonLine.jsx";

const input="min-h-11 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]";
export default function ScheduleLibrarySession(){
  const [params]=useSearchParams(),navigate=useNavigate();
  const [classes,setClasses]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[choice,setChoice]=useState(null);
  const [last,setLast]=useState(null);
  async function reload(){setError("");try{const data=await listTeacherClasses();setClasses(data);return data;}catch(e){setError(e.message||"Could not load your classes.");return null;}finally{setLoading(false);}}
  useEffect(()=>{reload();},[]);
  const fromClass=params.get("class")||"";
  const directPath=params.get("session"),directCurriculum=params.get("curriculum"),directSubject=params.get("subject");
  useEffect(()=>{
    if(directPath===null||!directCurriculum||!directSubject||loading)return;
    let live=true;
    listLibraryFiles({curriculum:directCurriculum,subject:directSubject,sessionPath:directPath}).then(async rows=>{
      let session=buildSessions(rows).find(s=>s.key===directPath);
      if(!session)session=buildSessions(await listLibraryFiles({curriculum:directCurriculum,subject:directSubject})).find(s=>s.key===directPath);
      if(live){if(session)setChoice({curriculum:directCurriculum,subject:directSubject,session});else setError("This session is no longer available.");}
    }).catch(e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[directPath,directCurriculum,directSubject,loading]);
  const initial=libraryCurriculum((classes.find(c=>classLabel(c)===fromClass)||classes.find(c=>c.name===fromClass))?.curriculum_id||"ib-dp");
  return <Container className="py-6 md:py-8">
    <Link to="/teacher/class-planner" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--color-ink-soft)]"><ChevronLeft size={16}/> Class Planner</Link>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="elab-ui-page-title font-display text-[30px] font-bold" data-testid="schedule-library-title">Schedule a session</h1><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Choose a session from Teaching Decks, then select its class and date.</p></div>
      <Link to="/teacher/class-planner/new?by=topic" className={plainBtn}>Build a custom lesson</Link>
    </div>
    {error&&<div className="mt-3 flex flex-wrap items-center gap-2 text-sm" role="alert">{error}<button type="button" className={plainBtn} onClick={()=>{setLoading(true);reload();}}>Retry</button></div>}
    {loading?<p className="mt-6 flex items-center gap-2 text-sm"><Loader2 size={18} className="animate-spin"/> Loading your classes…</p>:<LibraryBrowser initialCurriculum={directCurriculum||initial} onSchedule={setChoice}/>}
    {choice&&<ScheduleDialog choice={choice} classes={classes} reloadClasses={reload} defaultClass={last?.classId||""} defaultLabel={fromClass} defaultDate={last?.date||params.get("date")} onClose={()=>setChoice(null)} onSuccess={s=>setLast(s)} onOpenPlan={id=>navigate("/teacher/class-planner/"+id)} onPlanner={()=>navigate("/teacher/class-planner")}/>}
  </Container>;
}

function ScheduleDialog({choice,classes,reloadClasses,defaultClass,defaultLabel,defaultDate,onClose,onSuccess,onOpenPlan,onPlanner}){
  const {curriculum,subject,session}=choice,grouped=groupSessionFiles(session.files);
  const matched=eligibleClasses(classes,curriculum);
  const [cls,setCls]=useState(()=>matched.some(c=>c.id===defaultClass)?defaultClass:initialClass(matched,defaultLabel));
  const [date,setDate]=useState(initialDate(defaultDate)),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState(null);
  const [adding,setAdding]=useState(matched.length===0),[newName,setNewName]=useState(""),[newSection,setNewSection]=useState(""),[newLevel,setNewLevel]=useState("AS & A");
  const op=useRef(false),dialog=useRef(null),lastFocus=useRef(document.activeElement);
  useEffect(()=>{
    (dialog.current?.querySelector("#schedule-class:not(:disabled)")||dialog.current)?.focus();
    return()=>{lastFocus.current?.focus?.();};
  },[]);
  useEffect(()=>{const onKey=e=>{if(e.key==="Escape"&&!op.current)onClose();if(e.key==="Tab"){const nodes=Array.from(dialog.current?.querySelectorAll("button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]")||[]);if(!nodes.length)return;if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus();}}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);},[onClose]);
  async function createClass(){
    if(op.current||!newName.trim())return;if(/[;·]/.test(newName+newSection)){setError("Use a class name and section without semicolons or middle dots.");return;}op.current=true;setBusy(true);setError("");
    try{
      const made=await saveTeacherClass({name:newName,section:newSection,curriculum_id:classCurriculum(curriculum),level:curriculum==="cambridge-9701"?newLevel:null});
      const list=await reloadClasses();if(!list)throw new Error("Class saved, but could not reload classes. Close this dialog and try again.");
      const selected=list.find(c=>c.id===made?.id)||list.find(c=>classLabel(c)===classLabel({name:newName,section:newSection})&&libraryCurriculum(c.curriculum_id)===curriculum);
      if(!selected)throw new Error("Could not verify the new class.");
      setCls(selected.id);setAdding(false);setNewName("");setNewSection("");
    }catch(e){setError(e.message||"Could not add the class.");}finally{op.current=false;setBusy(false);}
  }
  async function submit(e){
    e.preventDefault();if(op.current||adding||!cls||!validDate(date)||!matched.some(c=>c.id===cls))return;
    op.current=true;setBusy(true);setError("");
    try{const r=await scheduleLibrarySession({curriculum,subject,sessionPath:session.key,classId:cls,date});setResult(r);onSuccess({classId:cls,date});}
    catch(ex){setError(ex.message||"Could not schedule the session.");}
    finally{op.current=false;setBusy(false);}
  }
  const selected=matched.find(c=>c.id===cls);
  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 p-3" onClick={()=>{if(!op.current)onClose();}}>
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="schedule-title" className="tw-schedule-dialog elab-ui-dialog max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-xl outline-none sm:p-6" onClick={e=>e.stopPropagation()} data-testid="schedule-dialog">
      <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]">{result?<CheckCircle2 size={22}/>:<CalendarPlus size={22}/>}</span><div className="min-w-0 flex-1"><h2 id="schedule-title" className="text-xl font-bold">{result?(result.existing?"Already scheduled":"Session scheduled"):"Schedule this session"}</h2><p className="mt-0.5 text-xs text-[var(--color-ink-faint)]">{CURRICULA.find(c=>c.id===curriculum)?.label||curriculum} · {subject}</p></div><button type="button" aria-label="Close schedule" disabled={busy} onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-[var(--color-line)]"><X size={18}/></button></div>
      <div className="my-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] p-3.5">
        <p className="break-words text-sm font-bold">{session.name}</p><p className="mt-1 break-words text-xs text-[var(--color-ink-soft)]">{session.topicPath||"Lesson Library"}</p><p className="mt-2 text-xs text-[var(--color-ink-faint)]">{grouped.length} linked teaching resource{grouped.length===1?"":"s"} · 40-minute planned lesson</p>
      </div>
      {result?<div data-testid="schedule-success">
        <p className="flex items-center gap-2 text-sm font-semibold"><CalendarCheck size={18} className="text-emerald-600"/>{selected?classLabel(selected):"Selected class"} · {prettyDate(date)}</p>
        <p className="mt-2 text-sm text-[var(--color-ink-soft)]">{result.existing?"The existing plan was kept; no duplicate was created.":"The teaching presentation and supporting resources are linked in your Class Planner."}</p>
        <div className="mt-5 flex flex-wrap gap-2"><button type="button" className={blueBtn} onClick={()=>onOpenPlan(result.id)}>Open lesson</button><button type="button" className={plainBtn} onClick={onClose}>Schedule another</button><button type="button" className={plainBtn} onClick={onPlanner}>Class Planner</button></div>
      </div>:<form onSubmit={submit}>
        <label htmlFor="schedule-class" className="mb-1 block text-sm font-semibold">Class</label>
        <div className="flex items-center gap-2"><select required id="schedule-class" data-testid="schedule-class" value={cls} onChange={e=>{setCls(e.target.value);setAdding(false);}} className={input} disabled={busy||matched.length===0}><option value="">{matched.length?"Select class":"No matching classes yet"}</option>{matched.map(c=><option key={c.id} value={c.id}>{classLabel(c)}</option>)}</select><button type="button" className={plainBtn+" shrink-0"} onClick={()=>setAdding(v=>!v)} disabled={busy} aria-label="Add a class"><Plus size={16}/> Class</button></div>
        {adding&&<div className="mt-3 rounded-lg border border-[var(--color-line)] p-3"><p className="mb-2 text-sm font-semibold">Add a class for {CURRICULA.find(c=>c.id===curriculum)?.label}</p><div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold">Class name<input value={newName} onChange={e=>setNewName(e.target.value)} maxLength={40} placeholder="e.g. DP1" className={input+" mt-1"} disabled={busy}/></label><label className="text-xs font-semibold">Section (optional)<input value={newSection} onChange={e=>setNewSection(e.target.value)} maxLength={20} placeholder="e.g. A" className={input+" mt-1"} disabled={busy}/></label></div>{curriculum==="cambridge-9701"&&<label className="mt-2 block text-xs font-semibold">Level<select className={input+" mt-1"} value={newLevel} onChange={e=>setNewLevel(e.target.value)}><option>AS &amp; A</option><option>AS</option><option>A</option></select></label>}<button type="button" disabled={busy||!newName.trim()} onClick={createClass} className={blueBtn+" mt-3 disabled:opacity-40"}>Save class</button></div>}
        <label htmlFor="schedule-date" className="mb-1 mt-4 block text-sm font-semibold">Lesson date</label><input required type="date" id="schedule-date" data-testid="schedule-date" className={input} value={date} onChange={e=>setDate(e.target.value)} min="1900-01-01" max="2199-12-31" disabled={busy}/>
        {selected&&validDate(date)&&!adding&&<p className="mt-4 rounded-lg border border-[var(--color-line)] bg-[var(--color-indigo-soft)] p-3 text-sm"><span className="font-semibold text-[var(--color-indigo)]">Will be scheduled for</span> <span className="text-[var(--color-ink)]">{classLabel(selected)} · {prettyDate(date)}</span></p>}
        {error&&<p className="mt-3 text-sm text-[var(--color-coral)]" role="alert">{error}</p>}
        <div className="mt-5 flex gap-2"><button type="submit" data-testid="schedule-submit" className={blueBtn+" flex-1 justify-center disabled:opacity-40"} disabled={busy||adding||!cls||!validDate(date)}>{busy?<><Loader2 size={16} className="animate-spin"/> Saving…</>:<><CalendarPlus size={16}/> Assign session</>}</button><button type="button" className={plainBtn} disabled={busy} onClick={onClose}>Cancel</button></div>
      </form>}
    </div>
  </div>;
}
