import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, ZoomIn, ZoomOut, Pen, Highlighter, MousePointer2, Undo2, Trash2, LayoutGrid, ChevronLeft, ChevronRight } from "lucide-react";
import { fetchLibraryPage } from "../../lib/lesson-library/service.js";
import { useAuth } from "../../context/AuthContext.jsx";

const button="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-white/20 px-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40";
function usePage(fileId,page,retry=0){
  const {user}=useAuth();
  const [view,setView]=useState(null);
  const key=[user?.id,fileId,page,retry].join(":");
  useEffect(()=>{
    let alive=true,url=null;const controller=new AbortController();
    if(!user?.id||!fileId||!page)return;
    fetchLibraryPage(fileId,page,{signal:controller.signal}).then(blob=>{
      if(!alive)return;url=URL.createObjectURL(blob);setView({key,url,error:""});
    }).catch(error=>{if(alive)setView({key,url:null,error:error.message||"This protected page is not available."});});
    return()=>{alive=false;controller.abort();if(url)URL.revokeObjectURL(url);};
  },[key,fileId,page,user?.id]);
  return view?.key===key?view:null;
}
function Thumb({fileId,page,current,onClick,selected}){
  // Only three nearby pages are requested while the strip is explicitly open.
  const view=usePage(selected?null:fileId,page);
  const url=selected?current?.url:view?.url;
  return <button type="button" onClick={onClick} aria-label={"Open page "+page} aria-current={selected?"page":undefined} className={"flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg border p-1.5 "+(selected?"border-sky-400 bg-sky-400/10":"border-white/20 hover:bg-white/10")}>
    <div className="flex h-16 w-full items-center justify-center overflow-hidden rounded bg-black/30">{url?<img src={url} alt="" draggable={false} className="max-h-full max-w-full select-none object-contain"/>:<span className="text-xs text-white/60">{view?.error?"Unavailable":"Loading…"}</span>}</div><span className="text-xs text-white">{page}</span>
  </button>;
}
function draw(canvas,strokes,active,laser){
  if(!canvas)return;const ctx=canvas.getContext("2d");if(!ctx)return;
  const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
  for(const s of [...strokes,...(active?[active]:[])]) {
    if(!s.points.length)continue;
    ctx.globalAlpha=s.tool==="highlight"?.38:1;ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=Math.max(2,Math.min(w,h)*(s.tool==="highlight"?.025:.005));ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();
    s.points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));
    if(s.points.length===1){const [x,y]=s.points[0];ctx.beginPath();ctx.arc(x*w,y*h,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}else ctx.stroke();
  }
  ctx.globalAlpha=1;
  if(laser){ctx.fillStyle="#ff244c";ctx.shadowColor="#ff244c";ctx.shadowBlur=12;ctx.beginPath();ctx.arc(laser[0]*w,laser[1]*h,Math.max(6,Math.min(w,h)*.009),0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
}
// No original or permanent URL is given to the stage. Ink is local to this mounted
// presentation; it is never written to the slide, database or browser storage.
export default function ProtectedLibraryPage({fileId,page,pageCount,onPageChange}){
  const {user}=useAuth();const [retry,setRetry]=useState(0),[zoom,setZoom]=useState(1),[tools,setTools]=useState(false),[slides,setSlides]=useState(false),[tool,setTool]=useState("pen"),[color,setColor]=useState("#e11d48");
  const [natural,setNatural]=useState(null),[box,setBox]=useState({w:0,h:0}),[range,setRange]=useState(0),[revision,refresh]=useState(0);
  const current=usePage(fileId,page,retry),viewport=useRef(null),canvas=useRef(null),history=useRef(new Map()),active=useRef(null),laser=useRef(null);
  const key=[user?.id,fileId,page].join(":");
  const strokes=()=>history.current.get(key)||[];
  const repaint=()=>draw(canvas.current,strokes(),active.current?.key===key?active.current.stroke:null,laser.current);
  useEffect(()=>{history.current.clear();active.current=null;laser.current=null;},[user?.id]);
  useEffect(()=>{active.current=null;laser.current=null;setRange(Math.floor((page-1)/3));},[key,page]);
  useLayoutEffect(()=>{const el=viewport.current;if(!el)return;const read=()=>setBox({w:Math.max(1,el.clientWidth-12),h:Math.max(1,el.clientHeight-12)});read();const ro=new ResizeObserver(read);ro.observe(el);return()=>ro.disconnect();},[]);
  const size=natural?.url===current?.url?natural:null;
  const scale=size&&box.w&&box.h?Math.min(box.w/size.w,box.h/size.h)*zoom:0;
  const width=scale?size.w*scale:0,height=scale?size.h*scale:0;
  useLayoutEffect(()=>{const el=canvas.current;if(!el||!width||!height)return;const dpr=Math.min(2,window.devicePixelRatio||1),s=Math.min(dpr,4096/Math.max(width,height));el.width=Math.max(1,Math.round(width*s));el.height=Math.max(1,Math.round(height*s));repaint();},[key,width,height,revision,current?.url,tools]);
  const point=e=>{const rect=e.currentTarget.getBoundingClientRect();return [Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width)),Math.min(1,Math.max(0,(e.clientY-rect.top)/rect.height))];};
  const down=e=>{if(!tools||e.button!==0||active.current)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);if(tool==="laser"){laser.current=point(e);repaint();return;}
    if(strokes().length>=200||(!history.current.has(key)&&history.current.size>=150))return;
    active.current={key,id:e.pointerId,stroke:{tool,color:tool==="highlight"?"#facc15":color,points:[point(e)]}};repaint();
  };
  const move=e=>{if(!tools)return;if(tool==="laser"){laser.current=point(e);repaint();return;}const a=active.current;if(a?.id===e.pointerId&&a.key===key&&a.stroke.points.length<2048){a.stroke.points.push(point(e));repaint();}};
  const up=e=>{const a=active.current;if(a?.id===e.pointerId){if(a.key===key)history.current.set(key,[...strokes(),a.stroke]);active.current=null;refresh(x=>x+1);}if(tool==="laser"){laser.current=null;repaint();}};
  const cancel=()=>{active.current=null;laser.current=null;repaint();};
  const clear=()=>{history.current.delete(key);cancel();refresh(x=>x+1);};
  const undo=()=>{history.current.set(key,strokes().slice(0,-1));cancel();refresh(x=>x+1);};
  useEffect(()=>{const prevent=e=>{if((e.ctrlKey||e.metaKey)&&["p","s"].includes(e.key.toLowerCase()))e.preventDefault();};document.addEventListener("keydown",prevent);return()=>document.removeEventListener("keydown",prevent);},[]);
  const start=Math.min(Math.max(0,range),Math.max(0,Math.ceil(pageCount/3)-1))*3+1;
  return <div className="flex h-full min-h-0 w-full flex-col" data-testid="protected-planner-page" data-protected-document="" onContextMenu={e=>e.preventDefault()}>
    <style>{'@media print { body:has([data-protected-document]) #root { display:none !important; } body:has([data-protected-document])::after { content:"Protected e-Lab document — printing disabled."; color:#111; } }'}</style>
    <div className="tw-page-tools flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-b border-white/10 px-2 py-1.5">
      {onPageChange&&pageCount>1&&<button type="button" className={button} aria-expanded={slides} onClick={()=>{setSlides(v=>!v);setRange(Math.floor((page-1)/3));}}><LayoutGrid size={15}/> Slides</button>}
      <button type="button" className={button} aria-label="Zoom out" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.25))}><ZoomOut size={15}/></button>
      <button type="button" className={button} onClick={()=>setZoom(1)} title="Fit page" aria-label="Fit page">{zoom===1?"Fit":Math.round(zoom*100)+"%"}</button>
      <button type="button" className={button} aria-label="Zoom in" disabled={zoom>=2.5} onClick={()=>setZoom(z=>Math.min(2.5,z+.25))}><ZoomIn size={15}/></button>
      <button type="button" aria-pressed={tools} className={button+(tools?" bg-sky-500/30":"")} onClick={()=>{cancel();setTools(v=>!v);}}><Pen size={15}/> Annotate</button>
      {tools&&<div className="flex flex-wrap items-center gap-1" aria-label="Annotation tools">
        {[["pen","Pen",Pen],["highlight","Highlighter",Highlighter],["laser","Laser pointer",MousePointer2]].map(([id,label,Icon])=><button type="button" key={id} className={button+(tool===id?" bg-sky-500/30":"")} aria-label={label} title={label} aria-pressed={tool===id} onClick={()=>{cancel();setTool(id);}}><Icon size={15}/></button>)}
        {tool==="pen"&&["#e11d48","#2563eb","#16a34a","#111827","#ffffff"].map(c=><button type="button" key={c} aria-label={"Pen colour "+c} aria-pressed={color===c} className={"h-7 w-7 rounded-full border-2 "+(color===c?"border-sky-400 ring-1 ring-sky-400":"border-white/40")} style={{background:c}} onClick={()=>setColor(c)}/>)}
        <button type="button" className={button} aria-label="Undo annotation" title="Undo" disabled={!strokes().length} onClick={undo}><Undo2 size={15}/></button>
        <button type="button" className={button} aria-label="Clear annotations" title="Clear this page" disabled={!strokes().length} onClick={clear}><Trash2 size={15}/></button>
      </div>}
    </div>
    {slides&&onPageChange&&<div className="mx-auto flex w-full max-w-xl shrink-0 items-center justify-center gap-2 px-2 py-1.5" aria-label="Slide thumbnails">
      <button type="button" className={button} aria-label="Previous thumbnails" disabled={start<=1} onClick={()=>setRange(r=>r-1)}><ChevronLeft size={16}/></button>
      {Array.from({length:Math.min(3,pageCount-start+1)},(_,i)=>start+i).map(n=><Thumb key={fileId+":"+n} fileId={fileId} page={n} current={current} selected={n===page} onClick={()=>onPageChange(n)}/>)}
      <button type="button" className={button} aria-label="Next thumbnails" disabled={start+2>=pageCount} onClick={()=>setRange(r=>r+1)}><ChevronRight size={16}/></button>
    </div>}
    <div ref={viewport} className="relative flex min-h-0 flex-1 overflow-auto p-1.5">
      {!current?<p role="status" className="m-auto flex items-center gap-2 text-white/80"><Loader2 size={20} className="animate-spin"/> Loading protected page…</p>:current.error?<div className="m-auto max-w-md rounded-xl border border-white/20 p-5 text-center"><p role="alert">{current.error}</p><button type="button" onClick={()=>setRetry(n=>n+1)} className={button+" mt-3"}><RefreshCw size={16}/> Retry</button></div>:
      <div className="relative m-auto shrink-0" style={width?{width,height}:{maxWidth:"100%",maxHeight:"100%"}}>
        <img src={current.url} alt={"Page "+page+" of "+pageCount} draggable={false} onLoad={e=>setNatural({url:current.url,w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} className="block select-none object-contain" style={width?{width,height}:{maxWidth:"100%",maxHeight:"100%"}}/>
        <span aria-hidden="true" style={{position:"absolute",bottom:"2%",right:"2%",color:"rgba(30,64,100,.40)",background:"rgba(255,255,255,.45)",padding:"2px 5px",fontSize:"clamp(9px,1vw,14px)",pointerEvents:"none"}}>e-Lab.school · {user?.id?.slice(-8)}</span>
        <canvas ref={canvas} aria-label="Temporary annotation surface" className={"absolute inset-0 h-full w-full "+(tools?"touch-none cursor-crosshair":"pointer-events-none")} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel} onPointerLeave={()=>{if(tool==="laser"){laser.current=null;repaint();}}}/>
      </div>}
    </div>
  </div>;
}
