import AssessmentReviewQueue from "../../components/answer/AssessmentReviewQueue.jsx";
import {useEffect,useMemo,useState,useRef} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowRight,BookOpen,CalendarDays,CheckCircle2,ClipboardList,Copy,FileText,GraduationCap,LayoutDashboard,Plus,RefreshCw,Users} from "lucide-react";
import Container from "../../components/ui/Container.jsx";
import Legacy from "./LegacyTeacherClasses.jsx";
import {AnnotationList,Back,Badge,Button,ClassroomGate,ClassSelector,Empty,ErrorNotice,Field,FilePreview,Loading,Metric,Notice,Tabs,WorkspaceHeader,useClassroomReadiness} from "../../components/classroom/ClassroomUI.jsx";
import {listTeacherClasses,saveTeacherClass} from "../../lib/teacherClassService.js";
import {assignmentProgress,classRoster,listAssignments,removeStudent,setJoinOpen} from "../../lib/classroomService.js";
import {createClassroomTask,deleteClassroomTask,editClassroomTask,publishClassroomTask,listAssignableResources,readAttempts,reviewClassroomTask} from "../../lib/classroomWorkspaceService.js";
import {assignmentRows,markText,modeLabel,NATIVE_MODES,reviewProblem,annotationsProblem} from "../../lib/classroomWorkspaceRules.js";
import {dueLabel,linkFor} from "../../lib/classroomRules.js";
import {listPublishedLessonMeta} from "../../lib/learnContentService.js";
import {getLiveSimulations} from "../../data/simulationCatalogue.js";

const VIEWS=[["overview","Overview",LayoutDashboard],["tasks","Tasks",ClipboardList],["students","Students",Users],["marks","Marks & feedback",GraduationCap]];
const EMPTY_CLASS={name:"",section:"",curriculum_id:"ib-dp",level:""};
const KINDS=[["resource","Worksheet / e-Lab resource"],["lesson","Learn lesson"],["simulation","Simulation"],["practice","Practice questions"]];
const dateInput=value=>{if(!value)return "";const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
const dueDate=(date,time)=>date?new Date(date+"T"+(time||"23:59")+":00").toISOString():null;
const timeInput=value=>{if(!value)return "23:59"; const d=new Date(value);return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};
const nameOf=c=>[c.name,c.section].filter(Boolean).join(" · ");
const dateText=v=>v?new Date(v).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"No due date";
const initials=name=>String(name||"Student").trim().split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase();
export default function TeacherClasses(){const state=useClassroomReadiness();return <ClassroomGate state={state} Legacy={Legacy} teacher><TeacherWorkspace/></ClassroomGate>}

function TeacherWorkspace(){
 const [params,setParams]=useSearchParams();
 const [classes,setClasses]=useState([]),[classLoading,setClassLoading]=useState(true),[data,setData]=useState(null),[loadError,setLoadError]=useState(null),[rev,setRev]=useState(0);
 const op=useRef(false);const [classError,setClassError]=useState(null);
 const [message,setMessage]=useState(null),[error,setError]=useState(null),[saving,setSaving]=useState(false),[newClass,setNewClass]=useState(false);
 const classId=classes.find(c=>c.id===params.get("class"))?.id||classes[0]?.id||null;
 const cls=classes.find(c=>c.id===classId),view=VIEWS.some(([v])=>v===params.get("view"))?params.get("view"):"overview";
 const taskId=params.get("task"),creating=params.get("create")==="1";
 const refresh=()=>setRev(v=>v+1);
 const navigate=(next)=>{const p=new URLSearchParams();if(next.class!==null&&(next.class||classId))p.set("class",next.class||classId);if(next.view)p.set("view",next.view);if(next.task)p.set("task",next.task);if(next.create)p.set("create","1");if(next.filter)p.set("filter",next.filter);if(next.student)p.set("student",next.student);setParams(p);setError(null);setMessage(null);};
 useEffect(()=>{let live=true;setClassLoading(true);setClassError(null);listTeacherClasses().then(rows=>{if(live){setClasses(rows);setClassLoading(false);}}).catch(e=>{if(live){setClassError(e.message||"Could not load classes.");setClassLoading(false);}});return()=>{live=false};},[rev]);
 useEffect(()=>{let live=true;setData(prev=>prev?.classId===classId?prev:null);setLoadError(null);if(!classId)return()=>{live=false};(async()=>{try{const [roster,tasks]=await Promise.all([classRoster(classId),listAssignments(classId)]);const ids=tasks.map(t=>t.id);const [progress,attempts]=await Promise.all([assignmentProgress(ids),readAttempts(ids)]);if(live)setData({classId,roster,tasks,progress,attempts});}catch(e){if(live)setLoadError(e.message);}})();return()=>{live=false};},[classId,rev]);
 const activeData=data?.classId===classId?data:null;
 const summaries=useMemo(()=>activeData?assignmentRows(activeData.tasks,activeData.roster,activeData.progress,activeData.attempts):[],[activeData]);
 const published=summaries.filter(s=>s.task.published);
 const selected=summaries.find(s=>s.task.id===taskId);
 const run=async(fn,success)=>{if(op.current)return;op.current=true;setSaving(true);setError(null);setMessage(null);try{await fn();if(success)setMessage(success);refresh();}catch(e){setError(e.message);refresh();}finally{op.current=false;setSaving(false);}};
 async function addClass(fields){if(op.current)return;op.current=true;setSaving(true);setError(null);try{const c=await saveTeacherClass(fields);setNewClass(false);navigate({class:c.id,view:"overview"});setMessage("Class created. Share its join code with your students.");refresh();}catch(e){setError(e.message);}finally{op.current=false;setSaving(false);}}
 async function copyCode(){try{await navigator.clipboard.writeText(cls.join_code);setMessage("Class code copied.");}catch{setMessage("Class code: "+cls.join_code);}}
 return <Container className="cr">
  <WorkspaceHeader title="My classes" text="Manage your students, assign work and give meaningful feedback." action={<Button onClick={()=>setNewClass(v=>!v)}><Plus size={18}/> New class</Button>}/>
  <ErrorNotice message={error}/><Notice message={message}/>
  {newClass&&<NewClass onSave={addClass} onCancel={()=>setNewClass(false)} busy={saving}/>}
  {classError?<div className="cr-panel cr-stack"><ErrorNotice message={classError}/><div><Button variant="secondary" onClick={refresh}>Retry</Button></div></div>:classLoading&&!cls?<Loading/>:!cls?<div className="cr-panel"><Empty icon={Users} title="Create your first class" text="Use the same class in Class Planner and share its unique join code with students." action={<Button onClick={()=>setNewClass(true)}><Plus size={17}/>Create class</Button>}/></div>:
   <div className="cr-layout">
    <ClassSelector items={classes} value={classId} onSelect={id=>navigate({class:id,view:"overview"})}/>
    <main className="cr-stack">
     <div className="cr-panel cr-hero"><div><h2>{nameOf(cls)}</h2><p>{activeData?activeData.roster.length+" students · "+published.length+" published tasks":"Class workspace"}</p></div><div className="cr-row"><Button variant="secondary" title="Refresh classroom" aria-label="Refresh classroom" onClick={refresh} disabled={classLoading}><RefreshCw size={16}/></Button><Link className="cr-button cr-secondary" to={`/teacher/class-planner?view=classes&class=${encodeURIComponent(cls.name)}&section=${encodeURIComponent(cls.section||"")}`}><CalendarDays size={16}/> Class planner</Link><Button disabled={!activeData} onClick={()=>navigate({view:"tasks",create:true})}><Plus size={17}/> Assign task</Button></div></div>
     <Tabs options={VIEWS} value={view} onChange={v=>navigate({view:v})}/>
     {loadError?<><ErrorNotice message={loadError}/><Button variant="secondary" onClick={refresh}>Retry</Button></>:!activeData?<Loading/>:<>
      {view==="overview"&&<>
       <div className="cr-metrics"><Metric icon={Users} label="Students" value={activeData.roster.length}/><Metric icon={ClipboardList} label="Published tasks" value={published.length} tone="blue"/><button type="button" className="cr-metric-action" onClick={()=>navigate({view:"tasks",filter:"review"})} aria-label="Open tasks awaiting review"><Metric icon={FileText} label="Awaiting review" value={published.reduce((s,a)=>s+a.review,0)} tone="amber"/></button><Metric icon={CheckCircle2} label="Turned in / complete" value={published.reduce((s,a)=>s+a.completed,0)} tone="green"/></div>
       <div className="cr-panel"><div className="cr-panel-title"><h2>Invite students</h2><span className={"cr-badge "+(cls.join_open?"cr-success":"cr-neutral")}>{cls.join_open?"Joining open":"Joining closed"}</span></div><div className="cr-row"><span className="cr-code" data-join-code>{cls.join_code||"—"}</span><Button variant="secondary" disabled={!cls.join_code} onClick={copyCode}><Copy size={16}/> Copy code</Button><Button variant="secondary" disabled={saving||!cls.join_code} onClick={()=>run(()=>setJoinOpen(cls.id,!cls.join_open),cls.join_open?"Joining closed.":"Joining opened.")}>{cls.join_open?"Close joining":"Open joining"}</Button></div><p className="cr-muted" style={{marginTop:10}}>{cls.join_open?"Students enter this code in their Classes portal. Existing members keep access when you close joining.":"New students cannot join until you reopen joining."}</p></div>
       <div className="cr-panel"><div className="cr-panel-title"><h2>Recent tasks</h2><Button variant="secondary" onClick={()=>navigate({view:"tasks"})}>All tasks <ArrowRight size={15}/></Button></div>{summaries.length?<TaskList summaries={summaries.slice(0,4)} onOpen={id=>navigate({view:"tasks",task:id})}/>:<Empty title="Nothing assigned yet" text="Assign an e-Lab activity and collect a written response or completion." action={<Button onClick={()=>navigate({view:"tasks",create:true})}>Assign task</Button>}/>}</div>
      </>}
      {view==="tasks"&&(creating?<TaskComposer key={classId} cls={cls} onClose={()=>navigate({view:"tasks"})} onSave={async(f,file)=>{if(op.current)return;op.current=true;setSaving(true);setError(null);try{const result=await createClassroomTask(classId,f,file);navigate({view:"tasks",task:result.id});setMessage(f.publish?"Task published to your class.":"Draft saved.");refresh();}catch(e){setError(e.message);refresh();}finally{op.current=false;setSaving(false);}}} busy={saving}/>:selected?<TaskDetail key={selected.task.id} summary={selected} attempts={activeData.attempts} requestedStudent={params.get("student")} busy={saving} onBack={()=>navigate({view:"tasks"})} onPublish={()=>run(()=>publishClassroomTask(selected.task.id),"Task published.")} onEdit={fields=>run(()=>editClassroomTask(selected.task,fields),"Task updated.")} onDelete={()=>{if(window.confirm("Delete this task? It is allowed only if no student work exists."))run(async()=>{await deleteClassroomTask(selected.task);navigate({view:"tasks"});},"Task deleted.");}} onReview={(attempt,status,marks,feedback,notes)=>run(()=>reviewClassroomTask(selected.task,attempt,status,marks,feedback,notes),status==="returned"?"Revision requested.":"Feedback released to student.")}/>:<TasksView key={classId+"|"+(params.get("filter")||"all")} initialFilter={params.get("filter")} summaries={summaries} onOpen={id=>navigate({view:"tasks",task:id})} onCreate={()=>navigate({view:"tasks",create:true})}/>)}
      {view==="students"&&<Roster roster={activeData.roster} summaries={published} onRemove={student=>{if(window.confirm("Remove "+student.full_name+" from "+nameOf(cls)+"? Existing records are retained, but the student loses class access."))run(()=>removeStudent(cls.id,student.student_id),"Student removed.");}} busy={saving}/>}
      {view==="marks"&&<><Gradebook roster={activeData.roster} summaries={published} onOpen={(task,student)=>navigate({view:"tasks",task,student})}/><AssessmentReviewQueue classId={classId}/></>}
     </>}
    </main>
   </div>}
 </Container>
}

function NewClass({onSave,onCancel,busy}){
 const [f,setF]=useState(EMPTY_CLASS),set=(key,val)=>setF(v=>({...v,[key]:val}));
 return <form className="cr-panel cr-stack" onSubmit={e=>{e.preventDefault();onSave(f);}} style={{marginBottom:18}}><div className="cr-panel-title"><h2>New class</h2><Button variant="secondary" onClick={onCancel}>Cancel</Button></div><div className="cr-form">
  <Field label="Class name"><input required maxLength={40} placeholder="e.g. DP1 Chemistry" value={f.name} onChange={e=>set("name",e.target.value)}/></Field>
  <Field label="Section (optional)"><input maxLength={20} placeholder="e.g. A" value={f.section} onChange={e=>set("section",e.target.value)}/></Field>
  <Field label="Curriculum"><select value={f.curriculum_id} onChange={e=>setF(v=>({...v,curriculum_id:e.target.value,level:""}))}><option value="ib-dp">IB Diploma Programme</option><option value="cambridge-igcse">Cambridge IGCSE</option><option value="cambridge-as-a-level">Cambridge AS & A Level</option></select></Field>
  {f.curriculum_id==="cambridge-as-a-level"&&<Field label="Level"><select required value={f.level} onChange={e=>set("level",e.target.value)}><option value="">Choose level</option><option>AS</option><option>A</option><option>AS &amp; A</option></select></Field>}
 </div><div className="cr-row"><Button type="submit" disabled={busy||!f.name.trim()}>{busy?"Saving…":"Create class"}</Button></div></form>;
}

function TaskComposer({cls,onSave,onClose,busy}){
 const [f,setF]=useState({title:"",kind:"resource",ref:"",notes:"",due:"",time:"23:59",submission_mode:"text",max_marks:""});
 const [catalogue,setCatalogue]=useState([]),[catalogueError,setCatalogueError]=useState(null),[catalogueLoading,setCatalogueLoading]=useState(false),[search,setSearch]=useState(""),[catalogueRetry,setCatalogueRetry]=useState(0);
 const sims=useMemo(()=>getLiveSimulations(),[]);
 useEffect(()=>{
  if(!["lesson","resource"].includes(f.kind))return;
  let live=true;setCatalogue([]);setCatalogueLoading(true);setCatalogueError(null);
  const request=f.kind==="lesson"?listPublishedLessonMeta("HL"):listAssignableResources();
  request.then(v=>{if(live)setCatalogue(v);}).catch(e=>{if(live)setCatalogueError(e.message);}).finally(()=>{if(live)setCatalogueLoading(false);});
  return()=>{live=false};
 },[f.kind,catalogueRetry]);
 const options=f.kind==="lesson"?catalogue.map(l=>[l.id,[l.lesson_code,l.title,l.level].filter(Boolean).join(" · "),l.title]):
 f.kind==="resource"?catalogue.map(r=>[r.id,[r.title,r.resource_type,r.topic,r.level].filter(Boolean).join(" · "),r.title]):
 f.kind==="simulation"?sims.map(s=>[s.id,s.label,s.label]):null;
 const shown=options?.filter(([id,label])=>id===f.ref||label.toLowerCase().includes(search.toLowerCase()));
 const set=(key,val)=>setF(v=>({...v,[key]:val}));
 const invalid=!f.title.trim()||(f.kind!=="practice"&&(!f.ref||!options?.some(([id])=>id===f.ref)))||(["lesson","resource"].includes(f.kind)&&(catalogueLoading||!!catalogueError));
 const choose=id=>setF(v=>({...v,ref:id,title:options?.find(o=>o[0]===id)?.[2]?.slice(0,120)||v.title}));
 const send=publish=>{if(!invalid)onSave({...f,publish,link_path:linkFor(f.kind,f.kind==="practice"?"new":f.ref),due_at:dueDate(f.due,f.time)},null);};
 return <div className="cr-stack"><div><Back onClick={onClose}/></div><form className="cr-panel cr-stack" onSubmit={e=>{e.preventDefault();send(true);}}>
  <div><h2>Assign a task</h2><p className="cr-muted">Assigning to {nameOf(cls)}</p></div>
  <div className="cr-form">
   <Field label="Learning activity"><select value={f.kind} onChange={e=>{setF(v=>({...v,kind:e.target.value,ref:"",title:e.target.value==="practice"?"Chemistry practice":""}));setCatalogue([]);setCatalogueError(null);setSearch("");}}>{KINDS.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></Field>
   {options&&<Field label={f.kind==="lesson"?"Published Learn lesson":f.kind==="resource"?"Published student resource":"Simulation"} wide hint={f.kind==="resource"?"Published student resources with administrator-authorized file access or approved links. Access rules still apply; unavailable originals are excluded.":f.kind==="lesson"?"Student curriculum, SL/HL and access restrictions still apply.":undefined}><input placeholder="Search activities…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Select activity" required value={f.ref} onChange={e=>choose(e.target.value)}><option value="">{catalogueLoading?"Loading activities…":shown.length?"Choose an activity":"No matching activities"}</option>{shown.map(([id,l])=><option key={id} value={id}>{l}</option>)}</select>{["lesson","resource"].includes(f.kind)&&catalogueError&&<><ErrorNotice message={catalogueError}/><Button variant="secondary" onClick={()=>setCatalogueRetry(n=>n+1)}>Retry activities</Button></>}</Field>}
   {f.kind==="practice"&&<p className="cr-span cr-muted">Students open the existing Practice builder. Specify the topic, question count and level in your instructions; they choose them in Practice.</p>}
   <Field label="Task title" wide><input required maxLength={120} placeholder="e.g. Investigating the rate of reaction" value={f.title} onChange={e=>set("title",e.target.value)}/></Field>
   <Field label="Student response"><select value={f.submission_mode} onChange={e=>setF(v=>({...v,submission_mode:e.target.value,max_marks:e.target.value==="completion"?"":v.max_marks}))}>{NATIVE_MODES.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></Field>
   <Field label="Instructions" wide hint="Tell students what to do and what to submit."><textarea maxLength={1000} rows={4} value={f.notes} placeholder="Describe the task, requirements and expected evidence…" onChange={e=>set("notes",e.target.value)}/></Field>
   <Field label="Due date (optional)"><input type="date" value={f.due} onChange={e=>set("due",e.target.value)}/></Field>
   <Field label="Due time (local time)"><input type="time" disabled={!f.due} value={f.time} onChange={e=>set("time",e.target.value)}/></Field>
   {f.submission_mode!=="completion"&&<Field label="Maximum marks (optional)" hint="Leave blank for feedback-only assessment."><input type="number" min=".01" max="1000" step=".01" placeholder="e.g. 20" value={f.max_marks} onChange={e=>set("max_marks",e.target.value)}/></Field>}
   <p className="cr-span cr-muted">No classroom uploads are required. Students complete the activity online or submit a written response. Personal file uploads are reserved for a future release.</p>
  </div>
  <div className="cr-row"><Button type="submit" disabled={busy||invalid}>{busy?"Saving…":"Publish to class"}</Button><Button variant="secondary" disabled={busy||invalid} onClick={()=>send(false)}>Save draft</Button><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button></div>
 </form></div>;
}

function TaskList({summaries,onOpen}){return <div className="cr-task-list">{summaries.map(({task,completed,review,rows})=><article className="cr-task-card" key={task.id}><span className="cr-metric-icon cr-tone-indigo"><ClipboardList size={20}/></span><div><div className="cr-row"><h3>{task.title}</h3>{!task.published&&<Badge status="draft"/>}{review>0&&<span className="cr-badge cr-warning">{review} to review</span>}</div><p className="cr-muted">{modeLabel(task.submission_mode)} · {dueLabel(task.due_at).text}</p>{task.published&&<><p className="cr-muted">{completed} of {rows.length} turned in / completed</p><div className="cr-track"><div style={{width:rows.length?completed/rows.length*100+"%":"0%"}}/></div></>}</div><Button className="cr-task-action" variant="secondary" onClick={()=>onOpen(task.id)}>Open <ArrowRight size={15}/></Button></article>)}</div>}
function TasksView({summaries,onOpen,onCreate,initialFilter}){
 const [filter,setFilter]=useState(["all","draft","review","published"].includes(initialFilter)?initialFilter:"all"),[search,setSearch]=useState("");
 const shown=summaries.filter(s=>(filter==="all"||(filter==="draft"&&!s.task.published)||(filter==="review"&&s.review>0)||(filter==="published"&&s.task.published))&&s.task.title.toLowerCase().includes(search.toLowerCase()));
 return <section className="cr-stack"><div className="cr-panel cr-row cr-between"><div className="cr-filter">{[["all","All"],["published","Published"],["review","To review"],["draft","Drafts"]].map(([id,l])=><button key={id} className={filter===id?"is-selected":""} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{l}</button>)}</div><input className="cr-search" style={{maxWidth:200}} aria-label="Search tasks" placeholder="Search tasks…" value={search} onChange={e=>setSearch(e.target.value)}/></div>{shown.length?<TaskList summaries={shown} onOpen={onOpen}/>:<div className="cr-panel"><Empty title={summaries.length?"No matching tasks":"No tasks yet"} text={summaries.length?"Try a different filter.":"Create your first assignment."} action={!summaries.length&&<Button onClick={onCreate}>Assign task</Button>}/></div>}</section>
}

function TaskDetail({summary,attempts,requestedStudent,busy,onBack,onPublish,onEdit,onDelete,onReview}){
 const {task,rows,review}=summary;
 const [sel,setSel]=useState(requestedStudent),[editing,setEditing]=useState(false),[filter,setFilter]=useState("all"),[search,setSearch]=useState("");
 const reviewRef=useRef(null);
 const selected=rows.find(r=>r.student.student_id===sel),history=selected?attempts.filter(a=>a.assignment_id===task.id&&a.student_id===sel).sort((a,b)=>b.attempt_no-a.attempt_no):[];
 const shown=rows.filter(r=>(filter==="all"||r.status===filter)&&String(r.student.full_name||"").toLowerCase().includes(search.trim().toLowerCase()));
 useEffect(()=>{if(sel)reviewRef.current?.scrollIntoView?.({block:"start",behavior:"auto"});},[sel]);
 return <section className="cr-stack">
 <div><Back onClick={onBack}/></div>
 <div className="cr-panel cr-stack"><div className="cr-row cr-between"><div><h2>{task.title}</h2><p className="cr-muted">{modeLabel(task.submission_mode)} · {dateText(task.due_at)}{task.max_marks!=null?" · "+Number(task.max_marks)+" marks":""}</p></div><div className="cr-row">{!task.published&&<Button disabled={busy} onClick={onPublish}>Publish</Button>}<Button variant="secondary" onClick={()=>setEditing(v=>!v)}>{editing?"Cancel edit":"Edit"}</Button><Button variant="danger" disabled={busy||rows.some(r=>r.attempt||r.status==="done")} onClick={onDelete}>Delete</Button></div></div>
 {editing?<EditTask task={task} busy={busy} onSave={onEdit}/>:<>{task.notes&&<p className="cr-text-block">{task.notes}</p>}{task.attachment_path&&<FilePreview path={task.attachment_path} name={task.attachment_name} allowDownload/>}</>}
 {!task.published&&<p className="cr-alert cr-warning">This is a draft. Students cannot see it yet.</p>}
 </div>
 {task.published&&<div className="cr-panel cr-stack"><div className="cr-panel-title"><h2>Student submissions</h2><span className="cr-muted">{review} awaiting review</span></div>
  <div className="cr-filter">{[["all","All students"],["submitted","To review"],["returned","Revision"],["graded","Feedback released"],["overdue","Overdue"]].map(([id,l])=><button key={id} aria-pressed={filter===id} className={id===filter?"is-selected":""} onClick={()=>setFilter(id)}>{l}</button>)}</div><input className="cr-search" aria-label="Find submission by student" placeholder="Find a student…" value={search} onChange={e=>setSearch(e.target.value)}/>
  {!shown.length?<Empty title="No students match this view"/>:<div className="cr-table-wrap"><table className="cr-table"><thead><tr><th>Student</th><th>Status</th><th>Marks</th><th>Work</th></tr></thead><tbody>{shown.map(r=><tr key={r.student.student_id}><td><strong>{r.student.full_name}</strong>{r.attempt&&<p className="cr-muted">{dateText(r.attempt.submitted_at)}</p>}</td><td><Badge status={r.status}/></td><td>{markText(task,r.attempt)}</td><td>{r.attempt?<Button variant="secondary" onClick={()=>setSel(r.student.student_id)}>Review</Button>:<span className="cr-muted">—</span>}</td></tr>)}</tbody></table></div>}
 </div>}
 {selected?.attempt&&<div className="cr-review-jump" ref={reviewRef}><ReviewPanel key={selected.attempt.id+selected.attempt.status+selected.attempt.reviewed_at} task={task} row={selected} history={history} busy={busy} onReview={onReview} onClose={()=>setSel(null)}/></div>}
 </section>
}
function EditTask({task,busy,onSave}){const [title,setTitle]=useState(task.title),[notes,setNotes]=useState(task.notes||""),[date,setDate]=useState(dateInput(task.due_at)),[time,setTime]=useState(timeInput(task.due_at));return <form className="cr-form" onSubmit={e=>{e.preventDefault();onSave({title,notes,due_at:dueDate(date,time)});}}><Field label="Title" wide><input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></Field><Field label="Instructions" wide><textarea maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></Field><Field label="Due date"><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></Field><Field label="Due time"><input type="time" value={time} disabled={!date} onChange={e=>setTime(e.target.value)}/></Field><div className="cr-span"><Button type="submit" disabled={busy}>Save changes</Button></div></form>}
function ReviewPanel({task,row,history,busy,onReview,onClose}){
 const attempt=row.attempt,[marks,setMarks]=useState(attempt.marks??""),[feedback,setFeedback]=useState(attempt.feedback||""),[notes,setNotes]=useState(attempt.annotations||[]);
 const gradeProblem=reviewProblem(task,"graded",marks,feedback)||annotationsProblem(notes);
 const returnProblem=reviewProblem(task,"returned",null,feedback)||annotationsProblem(notes);
 return <div className="cr-panel cr-stack"><div className="cr-row cr-between"><div><h2>Review {row.student.full_name}</h2><p className="cr-muted">Attempt {attempt.attempt_no} · {dateText(attempt.submitted_at)}</p></div><Button variant="secondary" onClick={onClose}>Close review</Button></div><div className="cr-review-grid"><div className="cr-stack"><h3>Student work</h3>{attempt.response_text&&<div className="cr-text-block">{attempt.response_text}</div>}{attempt.file_path&&<FilePreview path={attempt.file_path} name={attempt.file_name} allowDownload inline/>}{history.length>1&&<details><summary>Previous attempts ({history.length-1})</summary>{history.slice(1).map(a=><div className="cr-panel cr-stack" key={a.id} style={{marginTop:8}}><strong>Attempt {a.attempt_no}</strong><Badge status={a.status}/>{a.response_text&&<div className="cr-text-block">{a.response_text}</div>}{a.file_path&&<FilePreview path={a.file_path} name={a.file_name} allowDownload/>}{a.feedback&&<p className="cr-text-block">{a.feedback}</p>}<AnnotationList notes={a.annotations}/></div>)}</details>}</div>
 <div className="cr-stack"><h3>Marks & feedback</h3><Badge status={attempt.status}/>{task.max_marks!=null&&<Field label={"Marks out of "+Number(task.max_marks)}><input type="number" min="0" max={task.max_marks} step=".01" value={marks} disabled={attempt.status==="returned"} onChange={e=>setMarks(e.target.value)}/></Field>}
 <Field label="Feedback" hint="Summarise strengths and next steps."><textarea rows={7} maxLength={10000} value={feedback} disabled={attempt.status==="returned"} placeholder="Strengths, improvements and next steps…" onChange={e=>setFeedback(e.target.value)}/></Field>
 {attempt.status==="returned"?<AnnotationList notes={notes}/>:<div className="cr-stack"><div className="cr-row cr-between"><h3>Page & question comments</h3><Button variant="secondary" disabled={notes.length>=20} onClick={()=>setNotes(n=>[...n,{ref:"",text:""}])}><Plus size={15}/> Add comment</Button></div>{notes.map((n,i)=><div className="cr-annotation cr-stack" key={i}><Field label="Page or question"><input maxLength={150} value={n.ref} placeholder="e.g. Page 2, Q3(b)" onChange={e=>setNotes(old=>old.map((x,j)=>i===j?{...x,ref:e.target.value}:x))}/></Field><Field label="Comment"><textarea rows={2} maxLength={2000} value={n.text} onChange={e=>setNotes(old=>old.map((x,j)=>i===j?{...x,text:e.target.value}:x))}/></Field><Button variant="secondary" onClick={()=>setNotes(old=>old.filter((_,j)=>j!==i))}>Remove comment</Button></div>)}</div>}
 {attempt.status!=="returned"&&<><p className="cr-muted" role="status">{gradeProblem||"Ready to release feedback to the student."}</p><div className="cr-row"><Button disabled={busy||!!gradeProblem} onClick={()=>onReview(attempt,"graded",marks,feedback,notes)}>Release feedback{task.max_marks!=null?" & marks":""}</Button><Button variant="secondary" disabled={busy||!!returnProblem} onClick={()=>onReview(attempt,"returned",null,feedback,notes)}>Return for revision</Button></div></>}{attempt.status==="returned"&&<p className="cr-muted">Waiting for the student's next attempt. Previous work and feedback are retained.</p>}</div>
 </div></div>
}
function Roster({roster,summaries,onRemove,busy}){
 const [q,setQ]=useState("");const shown=roster.filter(s=>s.full_name.toLowerCase().includes(q.toLowerCase()));return <section className="cr-panel cr-stack"><div className="cr-panel-title"><h2>Students ({roster.length})</h2><input className="cr-search" style={{maxWidth:220}} placeholder="Find a student…" aria-label="Find a student" value={q} onChange={e=>setQ(e.target.value)}/></div>{!shown.length?<Empty icon={Users} title={roster.length?"No matching student":"No students yet"} text="Share your class code from Overview."/>:<div className="cr-table-wrap"><table className="cr-table"><thead><tr><th>Name</th><th>Level</th><th>Joined</th><th>Class work</th><th>Membership</th></tr></thead><tbody>{shown.map(s=>{const states=summaries.map(a=>a.rows.find(r=>r.student.student_id===s.student_id)?.status);return <tr key={s.student_id}><td><div className="cr-row"><span className="cr-avatar">{initials(s.full_name)}</span><strong>{s.full_name}</strong></div></td><td>{s.level||"—"}</td><td>{s.joined_at?new Date(s.joined_at).toLocaleDateString():"—"}</td><td>{states.filter(st=>["done","submitted","graded"].includes(st)).length}/{states.length}</td><td><Button variant="secondary" disabled={busy} onClick={()=>onRemove(s)}>Remove</Button></td></tr>})}</tbody></table></div>}</section>
}
function Gradebook({roster,summaries,onOpen}){
 const [studentQuery,setStudentQuery]=useState(""),[taskQuery,setTaskQuery]=useState("");
 const graded=summaries.filter(s=>s.task.submission_mode!=="completion");
 const visibleTasks=graded.filter(s=>s.task.title.toLowerCase().includes(taskQuery.trim().toLowerCase()));
 const visibleStudents=roster.filter(r=>String(r.full_name||"").toLowerCase().includes(studentQuery.trim().toLowerCase()));
 return <section className="cr-panel cr-stack"><div><h2>Marks & feedback</h2><p className="cr-muted">Class assessments only. Independent learning progress is unchanged.</p></div>
 {!graded.length||!roster.length?<Empty icon={GraduationCap} title="No assessed work yet" text="Assign an e-Lab activity with a written response to start collecting marks and feedback."/>:<>
 <div className="cr-gradebook-search"><input className="cr-search" aria-label="Find gradebook student" placeholder="Find student…" value={studentQuery} onChange={e=>setStudentQuery(e.target.value)}/><input className="cr-search" aria-label="Find assessed task" placeholder="Find assessment…" value={taskQuery} onChange={e=>setTaskQuery(e.target.value)}/></div>
 <p className="cr-muted" role="status">{visibleStudents.length} student{visibleStudents.length===1?"":"s"} · {visibleTasks.length} assessment{visibleTasks.length===1?"":"s"}</p>
 {!visibleStudents.length||!visibleTasks.length?<Empty title="No matches" text="Change your filters to see the gradebook."/>:<div className="cr-table-wrap cr-gradebook"><table className="cr-table"><thead><tr><th scope="col">Student</th>{visibleTasks.map(({task})=><th scope="col" key={task.id}>{task.title}<p className="cr-muted">{task.max_marks!=null?"Out of "+Number(task.max_marks):"Feedback only"}</p></th>)}</tr></thead><tbody>{visibleStudents.map(s=><tr key={s.student_id}><td><strong>{s.full_name}</strong></td>{visibleTasks.map(({task,rows})=>{const r=rows.find(x=>x.student.student_id===s.student_id);return <td key={task.id}><button className="cr-grade-cell" onClick={()=>onOpen(task.id,s.student_id)} aria-label={s.full_name+" · "+task.title+" · "+markText(task,r?.attempt)}><strong>{markText(task,r?.attempt)}</strong><Badge status={r?.status}/></button></td>})}</tr>)}</tbody></table></div>}</>}
 </section>
}
