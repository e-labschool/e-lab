import {useEffect,useMemo,useState,useRef} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowRight,BookOpen,CheckCircle2,ClipboardList,Clock3,FileText,GraduationCap,MessageSquare,Plus,RefreshCw,Users} from "lucide-react";
import Container from "../../components/ui/Container.jsx";
import Legacy from "./LegacyStudentClasses.jsx";
import {AnnotationList,Back,Badge,Button,ClassroomGate,ClassSelector,Empty,ErrorNotice,Field,FilePreview,Loading,Metric,Notice,Tabs,WorkspaceHeader,useClassroomReadiness} from "../../components/classroom/ClassroomUI.jsx";
import {joinClass,leaveClass,myAssignments,myClasses,setAssignmentDone} from "../../lib/classroomService.js";
import {readAttempts,submitClassroomTask} from "../../lib/classroomWorkspaceService.js";
import {assignmentLinkProblem,dueLabel,normaliseJoinCode} from "../../lib/classroomRules.js";
import {orderedStudentTasks} from "../../lib/workspacePresentation.js";
import {canWriteResponse,isAwaitingStudent,latestAttempts,markText,modeLabel,taskState} from "../../lib/classroomWorkspaceRules.js";

const VIEWS=[["tasks","Tasks",ClipboardList],["feedback","Feedback",MessageSquare],["marks","My marks",GraduationCap]];
const nameOf=c=>[c?.name,c?.section].filter(Boolean).join(" · ");
const dateText=v=>v?new Date(v).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"No due date";
export default function StudentClasses(){const state=useClassroomReadiness();return <ClassroomGate state={state} Legacy={Legacy}><StudentWorkspace/></ClassroomGate>}

function StudentWorkspace(){
 const [params,setParams]=useSearchParams();
 const [data,setData]=useState(null),[rev,setRev]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(null),[message,setMessage]=useState(null),[busy,setBusy]=useState(false),[joinOpen,setJoinOpen]=useState(false),[code,setCode]=useState("");
 const classes=data?.classes||[],classId=classes.some(c=>c.class_id===params.get("class"))?params.get("class"):null,cls=classes.find(c=>c.class_id===classId);
 const view=VIEWS.some(([v])=>v===params.get("view"))?params.get("view"):"tasks",taskId=params.get("task");
 const taskOp=useRef(false);
 const refresh=()=>setRev(v=>v+1);
 function navigate(next){const p=new URLSearchParams();const id=Object.hasOwn(next,"class")?next.class:classId;if(id)p.set("class",id);if(next.view)p.set("view",next.view);if(next.task)p.set("task",next.task);setParams(p);setError(null);setMessage(null);}
 useEffect(()=>{let active=true;setLoading(true);(async()=>{try{const [classes,tasks]=await Promise.all([myClasses(),myAssignments()]);const published=tasks.filter(t=>t.published!==false&&classes.some(c=>c.class_id===t.class_id));const attempts=await readAttempts(published.map(t=>t.id));if(active)setData({classes,tasks:published,attempts});}catch(e){if(active)setError(e.message);}finally{if(active)setLoading(false);}})();return()=>{active=false};},[rev]);
 const allRows=useMemo(()=>{
  if(!data)return [];
  const latest=latestAttempts(data.attempts);
  const byTask=new Map();for(const a of latest.values())byTask.set(a.assignment_id,a); // RLS returns only this student's attempts
  return data.tasks.map(task=>{const attempt=byTask.get(task.id);return {task,attempt,status:taskState(task,attempt,task.done),className:nameOf(data.classes.find(c=>c.class_id===task.class_id)),history:data.attempts.filter(s=>s.assignment_id===task.id).sort((a,b)=>b.attempt_no-a.attempt_no)};});
 },[data]);
 const rows=allRows.filter(r=>!classId||r.task.class_id===classId),selected=rows.find(r=>r.task.id===taskId);
 const run=async(fn,success)=>{if(taskOp.current)return;taskOp.current=true;setBusy(true);setError(null);setMessage(null);try{await fn();if(success)setMessage(success);refresh();}catch(e){setError(e.message);}finally{taskOp.current=false;setBusy(false);}};
 async function join(e){e.preventDefault();await run(async()=>{const c=await joinClass(code);setCode("");setJoinOpen(false);navigate({class:c.class_id,view:"tasks"});},"You joined the class.");}
 return <Container className="cr">
  <WorkspaceHeader title="My classes" text="Your assigned work, submissions and teacher feedback." action={<Button onClick={()=>setJoinOpen(v=>!v)}><Plus size={17}/> Join a class</Button>}/>
  <ErrorNotice message={error}/><Notice message={message}/>
  {(joinOpen||(!loading&&!classes.length))&&<form className="cr-panel cr-stack" style={{marginBottom:18}} onSubmit={join}><h2>Join your teacher's class</h2><p className="cr-muted">Enter the six-character code provided by your teacher.</p><div className="cr-row"><div style={{width:"min(240px,100%)"}}><Field label="Class code"><input required value={code} maxLength={12} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="K7M2QX" autoComplete="off" spellCheck={false} style={{letterSpacing:".12em",fontWeight:750}}/></Field></div><Button type="submit" disabled={busy||!normaliseJoinCode(code)}>{busy?"Joining…":"Join class"}</Button>{classes.length>0&&<Button variant="secondary" onClick={()=>setJoinOpen(false)}>Cancel</Button>}</div></form>}
  {loading&&!data?<Loading/>:!classes.length?<div className="cr-panel"><Empty icon={Users} title="You're not in a class yet" text="Once you join, assignments from your teacher will appear here." action={error&&<Button variant="secondary" onClick={refresh}>Retry</Button>}/></div>:
   <div className="cr-layout">
    <ClassSelector items={classes} value={classId} all onSelect={id=>navigate({class:id,view:"tasks"})}/>
    <main className="cr-stack">
     <div className="cr-panel cr-hero"><div><h2>{cls?nameOf(cls):"Your classwork"}</h2><p>{cls?cls.teacher_name:classes.length+" joined class"+(classes.length===1?"":"es")}</p></div><div className="cr-row"><Button variant="secondary" aria-label="Refresh tasks" title="Refresh tasks" disabled={loading} onClick={refresh}><RefreshCw size={16}/></Button>{cls&&<Button variant="secondary" disabled={busy} onClick={()=>{if(window.confirm("Leave "+nameOf(cls)+"? You will lose access to its tasks until you join again."))run(async()=>{await leaveClass(cls.class_id);navigate({class:null,view:"tasks"});},"You left the class.");}}>Leave class</Button>}</div></div>
     <Tabs options={VIEWS} value={view} onChange={v=>navigate({view:v})}/>
     {view==="tasks"&&(selected?<StudentTask key={selected.task.id+"|"+(selected.attempt?.id||"new")+"|"+(selected.attempt?.status||"")} row={selected} busy={busy} onBack={()=>navigate({view:"tasks"})} onComplete={()=>run(()=>setAssignmentDone(selected.task.id,!selected.task.done),selected.task.done?"Task reopened.":"Task completed.")} onSubmit={(text,file)=>run(()=>submitClassroomTask(selected.task,text,file),"Submitted to your teacher.")}/>:<>
      <div className="cr-metrics"><Metric icon={ClipboardList} value={rows.filter(r=>isAwaitingStudent(r.status)).length} label="To do" tone="indigo"/><Metric icon={Clock3} value={rows.filter(r=>r.status==="overdue").length} label="Overdue" tone="amber"/><Metric icon={FileText} value={rows.filter(r=>r.status==="submitted").length} label="Awaiting feedback" tone="blue"/><Metric icon={CheckCircle2} value={rows.filter(r=>["done","graded"].includes(r.status)).length} label="Completed / reviewed" tone="green"/></div>
      <StudentTaskList key={classId||"all"} rows={rows} onOpen={id=>navigate({view:"tasks",task:id})}/>
     </>)}
     {view==="feedback"&&<FeedbackView rows={rows} onOpen={id=>navigate({view:"tasks",task:id})}/>}
     {view==="marks"&&<MarksView rows={rows} onOpen={id=>navigate({view:"tasks",task:id})}/>}
    </main>
   </div>}
 </Container>
}
function StudentTaskList({rows,onOpen}){
 const [filter,setFilter]=useState("todo"),[q,setQ]=useState(""),[sort,setSort]=useState("priority");
 const filters=[["todo","To do",r=>isAwaitingStudent(r.status)],["submitted","Submitted",r=>r.status==="submitted"],["completed","Completed",r=>["done","graded"].includes(r.status)],["all","All",()=>true]];
 const chosen=filters.find(([v])=>v===filter)||filters[0];
 const shown=orderedStudentTasks(rows.filter(r=>chosen[2](r)&&[r.task.title,r.className,modeLabel(r.task.submission_mode)].join(" ").toLowerCase().includes(q.trim().toLowerCase())),sort);
 return <section className="cr-stack">
  <div className="cr-panel cr-stack"><div className="cr-row cr-between"><div className="cr-filter">{filters.map(([v,l,predicate])=><button key={v} className={v===filter?"is-selected":""} aria-pressed={v===filter} onClick={()=>setFilter(v)}>{l} <span className="cr-filter-count">{rows.filter(predicate).length}</span></button>)}</div><label className="cr-sort">Sort <select value={sort} onChange={e=>setSort(e.target.value)}><option value="priority">Needs attention</option><option value="due">Due date</option><option value="title">Name</option></select></label></div><input className="cr-search" value={q} onChange={e=>setQ(e.target.value)} aria-label="Search tasks" placeholder="Search tasks or classes…"/></div>
  {!shown.length?<div className="cr-panel"><Empty title={!q&&filter==="todo"?"You're all caught up":"No matching tasks"} icon={filter==="todo"?CheckCircle2:ClipboardList} text="Try another filter to see your work."/></div>:<div className="cr-task-list">{shown.map(r=><article className={"cr-task-card cr-task-"+r.status} key={r.task.id}><span className="cr-metric-icon cr-tone-indigo"><ClipboardList size={20}/></span><div><div className="cr-row"><h3>{r.task.title}</h3><Badge status={r.status}/></div><p className="cr-muted">{r.className} · {modeLabel(r.task.submission_mode)}{r.task.max_marks!=null?" · "+Number(r.task.max_marks)+" marks":""}</p><p className="cr-muted">{isAwaitingStudent(r.status)?dueLabel(r.task.due_at).text:r.attempt?.submitted_at?"Submitted "+new Date(r.attempt.submitted_at).toLocaleDateString():"Completed"}</p>{r.status==="returned"&&<p className="cr-revision-note">Your teacher has asked you to revise your work.</p>}</div><Button variant={isAwaitingStudent(r.status)?"primary":"secondary"} className="cr-task-action" onClick={()=>onOpen(r.task.id)}>{r.status==="returned"?"Revise":r.status==="graded"?"View feedback":"Open task"} <ArrowRight size={15}/></Button></article>)}</div>}
 </section>
}
function StudentTask({row,busy,onBack,onComplete,onSubmit}){
 const {task,attempt,status,history,className}=row;
 const [text,setText]=useState("");
 const canSubmit=isAwaitingStudent(status)&&canWriteResponse(task.submission_mode);
 const canLink=task.kind!=="task"&&!assignmentLinkProblem(task.link_path);
 return <section className="cr-stack"><div><Back onClick={()=>{if(!canSubmit||!text.trim()||window.confirm("Leave this response? Unsaved writing will be lost."))onBack();}}/></div>
 <div className="cr-panel cr-stack"><div className="cr-row cr-between"><div><h2>{task.title}</h2><p className="cr-muted">{className} · {dateText(task.due_at)} {task.max_marks!=null?" · "+Number(task.max_marks)+" marks":""}</p></div><Badge status={status}/></div>
 <div><h3>Instructions</h3><p className="cr-text-block" style={{marginTop:9}}>{task.notes||"Follow the assigned activity and complete the requested response."}</p></div>
 <div className="cr-row">{canLink&&<Link to={task.link_path} target="_blank" rel="noopener noreferrer" className="cr-button cr-primary" title="Opens in a new tab; keep this task open"><BookOpen size={17}/> {task.kind==="resource"?"Open assigned resource":"Open learning activity"} <ArrowRight size={15}/></Link>}{task.attachment_path&&<FilePreview path={task.attachment_path} name={task.attachment_name} allowDownload/>}</div>
 {canLink&&<p className="cr-muted">The activity opens in a new tab. Return here to complete your task.</p>}
 {task.submission_mode==="completion"&&<div className="cr-row"><Button disabled={busy} onClick={onComplete} variant={task.done?"secondary":"primary"}><CheckCircle2 size={17}/>{task.done?"Mark as not complete":"Mark as complete"}</Button><p className="cr-muted">This records completion only, not a mark.</p></div>}
 </div>
 {attempt&&(attempt.status==="graded"||attempt.status==="returned")&&<div className="cr-panel cr-stack"><div className="cr-row cr-between"><h2>Teacher feedback</h2><Badge status={attempt.status}/></div><div className="cr-feedback">{attempt.status==="graded"&&task.max_marks!=null&&<h2>{markText(task,attempt)}</h2>}{attempt.feedback?<p>{attempt.feedback}</p>:<p>Your teacher has released your mark.</p>}<p className="cr-muted">{attempt.reviewed_at?dateText(attempt.reviewed_at):""}</p></div><AnnotationList notes={attempt.annotations}/>{status==="returned"&&<p>Please revise your work using the feedback and submit a new attempt below.</p>}</div>}
 {isAwaitingStudent(status)&&task.submission_mode==="file"&&<div className="cr-panel"><p>File uploads are not currently enabled. Please ask your teacher to assign an updated activity. Previous submissions remain available.</p></div>}
 {canSubmit&&<form className="cr-panel cr-stack" onSubmit={e=>{e.preventDefault();if(window.confirm("Submit this work to your teacher? You can submit another attempt if your teacher requests revision."))onSubmit(text,null);}}>
 <div><h2>{status==="returned"?"Submit revised work":"Your response"}</h2><p className="cr-muted">Written response. Your teacher will review it privately. Responses are saved only when you submit.</p></div>
 <Field label="Written response" hint={text.length.toLocaleString()+" / 20,000 characters"}><textarea rows={7} maxLength={20000} value={text} onChange={e=>setText(e.target.value)} placeholder="Write your answer here…"/></Field>
 <div className="cr-row"><Button type="submit" disabled={busy||!text.trim()}>{busy?"Submitting…":"Submit to teacher"}</Button></div></form>}
 {attempt&&<div className="cr-panel cr-stack"><h2>{history.length>1?"Submission history":"Your submission"}</h2>{history.map(a=><article className="cr-panel cr-stack" key={a.id}><div className="cr-row cr-between"><strong>Attempt {a.attempt_no}</strong><Badge status={a.status}/></div><p className="cr-muted">{dateText(a.submitted_at)}{task.due_at&&new Date(a.submitted_at)>new Date(task.due_at)?" · submitted after due date":""}</p>{a.response_text&&<div className="cr-text-block">{a.response_text}</div>}{a.file_path&&<FilePreview path={a.file_path} name={a.file_name} allowDownload/>}{a.id!==attempt.id&&a.feedback&&<div className="cr-feedback"><strong>Teacher feedback</strong><p>{a.feedback}</p><AnnotationList notes={a.annotations}/></div>}</article>)}</div>}
 </section>
}
function FeedbackView({rows,onOpen}){
 const feedback=rows.filter(r=>r.history.some(a=>a.status==="graded"||a.status==="returned")).sort((a,b)=>String(b.history.find(x=>x.reviewed_at)?.reviewed_at||"").localeCompare(String(a.history.find(x=>x.reviewed_at)?.reviewed_at||"")));
 return <div className="cr-stack">{!feedback.length?<div className="cr-panel"><Empty icon={MessageSquare} title="No teacher feedback yet" text="When your teacher reviews your work, their comments and revision requests will appear here."/></div>:feedback.map(r=>{const a=r.history.find(x=>x.status==="graded"||x.status==="returned");return <article className="cr-panel cr-stack" key={r.task.id}><div className="cr-row cr-between"><div><h3>{r.task.title}</h3><p className="cr-muted">{r.className} · {dateText(a.reviewed_at)}</p></div><Badge status={a.status}/></div><div className="cr-feedback">{a.status==="graded"&&r.task.max_marks!=null&&<strong>{markText(r.task,a)}</strong>}<p>{a.feedback||"Your teacher released your mark."}</p></div><AnnotationList notes={a.annotations}/><div><Button variant="secondary" onClick={()=>onOpen(r.task.id)}>View task <ArrowRight size={15}/></Button></div></article>})}</div>
}
function MarksView({rows,onOpen}){
 const assessed=rows.filter(r=>r.task.submission_mode!=="completion");
 return <section className="cr-panel cr-stack"><div><h2>My marks</h2><p className="cr-muted">Marks from your teachers' class assignments. Your independent Learn and Practice progress is separate.</p></div>{!assessed.length?<Empty icon={GraduationCap} title="No assessed tasks yet"/>:<div className="cr-table-wrap"><table className="cr-table"><thead><tr><th>Task</th><th>Class</th><th>Marks</th><th>Status</th></tr></thead><tbody>{assessed.map(r=><tr key={r.task.id}><td><button className="cr-button cr-secondary" onClick={()=>onOpen(r.task.id)}>{r.task.title}</button></td><td>{r.className}</td><td><strong>{markText(r.task,r.attempt)}</strong>{r.task.max_marks==null&&<p className="cr-muted">Feedback only</p>}</td><td><Badge status={r.status}/></td></tr>)}</tbody></table></div>}</section>
}
