import LoadingState from "../ui/LoadingState.jsx";
import {useEffect,useRef,useState} from "react";
import {ArrowLeft,BookOpen,CheckCircle2,ChevronRight,ClipboardList,Download,FileText,GraduationCap,RefreshCw,Users,X} from "lucide-react";
import {STATUS,downloadName} from "../../lib/classroomWorkspaceRules.js";
import {readClassroomFile,classroomReady} from "../../lib/classroomWorkspaceService.js";
import Container from "../ui/Container.jsx";
import "./classroom.css";

export function useClassroomReadiness(){
 const [state,setState]=useState({loading:true,ready:false,error:null});
 const [retry,setRetry]=useState(0);
 useEffect(()=>{let alive=true;setState({loading:true,ready:false,error:null});classroomReady().then(ready=>{if(alive)setState({loading:false,ready,error:null});}).catch(e=>{if(alive)setState({loading:false,ready:false,error:e.message});});return()=>{alive=false;};},[retry]);
 return {...state,retry:()=>setRetry(v=>v+1)};
}
export function ClassroomGate({state,Legacy,children,teacher=false}){
 if(state.loading)return <Container className="cr"><Loading label="Loading classes…"/></Container>;
 if(state.error)return <Container className="cr"><ErrorNotice message={state.error}/><Button onClick={state.retry} variant="secondary"><RefreshCw size={16}/> Retry</Button></Container>;
 if(!state.ready)return <><Container className="cr cr-legacy"><div className="cr-alert cr-warning">{teacher?"The enhanced classroom features need the new classroom database migration. Existing classes and completion tasks remain available.":"Your classes are available. Written submissions, marking and feedback will be enabled when the classroom update is installed."}<Button variant="secondary" onClick={state.retry}>Check again</Button></div></Container><Legacy/></>;
 return children;
}
export function Button({children,variant="primary",className="",type="button",...props}){return <button {...props} type={type} className={"cr-button cr-"+variant+" "+className}>{children}</button>}
export function Loading({label="Loading…"}){return <LoadingState className="cr-loading" label={label.replace(/…$/, "")} />}
export function ErrorNotice({message}){return message?<p role="alert" className="cr-alert cr-danger">{message}</p>:null}
export function Notice({message}){return message?<p role="status" className="cr-alert cr-success">{message}</p>:null}
export function Empty({title,text,icon:Icon=ClipboardList,action}){return <div className="cr-empty"><span className="cr-empty-icon"><Icon size={25}/></span><h3>{title}</h3>{text&&<p>{text}</p>}{action}</div>}
export function Badge({status}){const [label,tone]=STATUS[status]||STATUS.open;return <span className={"cr-badge cr-"+tone}>{label}</span>}
export function Metric({label,value,icon:Icon=ClipboardList,tone="indigo"}){return <div className="cr-metric"><span className={"cr-metric-icon cr-tone-"+tone}><Icon size={21}/></span><div><strong>{value}</strong><span>{label}</span></div></div>}
export function WorkspaceHeader({title,text,action}){return <div className="cr-heading"><div><div className="cr-context"><GraduationCap size={16}/> Chemistry</div><h1>{title}</h1><p>{text}</p></div>{action}</div>}
export function ClassSelector({items,value,onSelect,all=false}){
 const [query,setQuery]=useState("");
 const getId=c=>c.id||c.class_id;
 const label=c=>[c.name,c.section].filter(Boolean).join(" · ");
 const choices=items.filter(c=>getId(c)===value||label(c).toLowerCase().includes(query.trim().toLowerCase()));
 return <nav className="cr-class-nav" aria-label="Select a class">
  <div className="cr-class-select-mobile"><label htmlFor="cr-class-select">Class</label><select id="cr-class-select" value={value||""} onChange={e=>onSelect(e.target.value||null)}>{all&&<option value="">All classes</option>}{items.map(c=><option key={getId(c)} value={getId(c)}>{label(c)}</option>)}</select></div>
  <div className="cr-class-select-desktop"><h2>Classes ({items.length})</h2>
  {items.length>5&&<input className="cr-search" aria-label="Find a class" placeholder="Find a class…" value={query} onChange={e=>setQuery(e.target.value)}/>}
  {all&&<button className={"cr-class-item "+(!value?"is-selected":"")} onClick={()=>onSelect(null)} aria-pressed={!value}><span className="cr-class-icon"><Users size={19}/></span><span><strong>All classes</strong><small>All assigned work</small></span><ChevronRight size={15}/></button>}
  {choices.map(c=>{const id=getId(c);return <button key={id} className={"cr-class-item "+(id===value?"is-selected":"")} onClick={()=>onSelect(id)} aria-pressed={id===value}><span className="cr-class-icon"><BookOpen size={18}/></span><span><strong>{label(c)}</strong><small>{c.teacher_name||({ "ib-dp":"IB Diploma Programme","cambridge-igcse":"Cambridge IGCSE","cambridge-as-a-level":"Cambridge AS & A Level"}[c.curriculum_id]||"Class")}</small></span><ChevronRight size={15}/></button>})}
  </div>
 </nav>
}
export function Tabs({options,value,onChange,label="Class views"}){return <nav className="cr-tabs" aria-label={label}>{options.map(([id,title,Icon])=><button key={id} aria-current={value===id?"page":undefined} onClick={()=>onChange(id)} className={value===id?"is-selected":""}>{Icon&&<Icon size={17}/>} {title}</button>)}</nav>}
export function Back({onClick,children="Back to tasks"}){return <Button variant="secondary" onClick={onClick}><ArrowLeft size={16}/>{children}</Button>}
export function Field({label,children,hint,wide=false}){return <label className={"cr-field "+(wide?"cr-span":"")}><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>}
export function FileInput({file,onChange,disabled=false}){return <div className="cr-file-input"><input type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" aria-label="Select PDF or image" disabled={disabled} onChange={e=>onChange(e.target.files?.[0]||null)}/>{file&&<small>{file.name} · {(file.size/1024/1024).toFixed(2)} MB</small>}<small>PDF, PNG or JPEG · maximum 15 MB</small></div>}
export function FilePreview({path,name,allowDownload=false,inline=false}){
 const [open,setOpen]=useState(false),[url,setUrl]=useState(null),[error,setError]=useState(null),[busy,setBusy]=useState(false);
 const dialog=useRef(null);const version=useRef(0);const urlRef=useRef(null);
 const revoke=()=>{if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=null;};
 useEffect(()=>()=>{version.current++;revoke();},[path]);
 async function show(){const v=++version.current;revoke();setUrl(null);setError(null);setOpen(true);setBusy(true);try{const blob=await readClassroomFile(path);if(v!==version.current)return;const u=URL.createObjectURL(blob);urlRef.current=u;setUrl(u);}catch(e){if(v===version.current)setError(e.message);}finally{if(v===version.current)setBusy(false);}}
 function close(){version.current++;setOpen(false);setUrl(null);setBusy(false);revoke();}
 useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal?.();else if(!open&&dialog.current?.open)dialog.current?.close?.();},[open]);
 const viewing=<>
 <header><div><h2>{name||"File preview"}</h2><p>Classroom document</p></div><Button variant="secondary" onClick={close} aria-label="Close file preview"><X size={20}/></Button></header>
 {busy?<Loading label="Opening protected file…"/>:error?<ErrorNotice message={error}/>:url&&<div className="cr-preview">{path.endsWith(".pdf")?<iframe src={url} title={name||"PDF preview"} referrerPolicy="no-referrer" loading="eager"/>:<img src={url} alt={name||"Submitted work"}/>}</div>}
 {allowDownload&&url&&<footer><a className="cr-button cr-secondary" href={url} download={downloadName(name)}><Download size={16}/> Download file</a></footer>}
 </>;
 return <>{!open&&<Button variant="secondary" onClick={show}><FileText size={17}/>{name||"View file"}</Button>}
 {open&&(inline?<div className="cr-inline-viewer">{viewing}</div>:<dialog ref={dialog} open={typeof HTMLDialogElement!=="undefined"&&typeof HTMLDialogElement.prototype.showModal!=="function"?true:undefined} onCancel={e=>{e.preventDefault();close();}} className="cr-dialog">{viewing}</dialog>)}</>

}

export function AnnotationList({notes}){return Array.isArray(notes)&&notes.length>0?<div className="cr-annotations"><h3>Page & question comments</h3>{notes.map((n,i)=><div className="cr-annotation" key={i}><strong>{n.ref}</strong><p>{n.text}</p></div>)}</div>:null}
