import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { X, ChevronLeft, ChevronRight, StickyNote, Maximize, Minimize, LayoutGrid } from "lucide-react";
import { backToAdmin } from "../../lib/adminNavigation.jsx";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { getDeck } from "../../lib/decks/deckService.js";
import SlideView from "../../components/decks/SlideView.jsx";
import Filmstrip from "../../components/decks/Filmstrip.jsx";
import { usePresentationFullscreen } from "../../components/lesson-library/usePresentationFullscreen.js";
import "../../components/decks/deck.css";
import "../../styles/teacher-workspace.css";

const control="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--deck-line)] px-3 text-sm font-medium disabled:opacity-40";
export default function DeckPresent() {
  const { deckId }=useParams(); const nav=useNavigate(); const location=useLocation();
  const admin=location.pathname.startsWith("/admin/");
  const exit=useCallback(()=>admin?backToAdmin(nav,location,`/admin/decks/${deckId}`):((window.history.state?.idx??0)>0?nav(-1):nav("/teacher/teach",{replace:true})),[nav,admin,location,deckId]);
  const uid=useDeckUserId();
  const {stage,full,fullError,fullscreen}=usePresentationFullscreen();
  const [result,setResult]=useState(null),[retry,setRetry]=useState(0);
  const key=JSON.stringify([uid,deckId,retry]);
  const current=result?.key===key?result:null;
  const deck=current?.deck, slides=deck?.slides??[];
  const [i,setI]=useState(0),[notes,setNotes]=useState(false),[strip,setStrip]=useState(false);
  useEffect(()=>{let live=true;setI(0);getDeck(uid,deckId).then(deck=>{if(live)setResult({key,deck});}).catch(()=>{if(live)setResult({key,error:"This deck could not be loaded."});});return()=>{live=false;};},[uid,deckId,key]);
  const go=useCallback(n=>setI(v=>Math.max(0,Math.min(slides.length-1,typeof n==="function"?n(v):n))),[slides.length]);
  useEffect(()=>{
    const k=e=>{if(e.target.closest?.('input,textarea,select,[contenteditable],iframe,[data-testid="deck-stage"] button'))return;
      if(e.key==="ArrowRight"||e.key==="PageDown"){e.preventDefault();go(v=>v+1);}
      else if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();go(v=>v-1);}
      else if(e.key==="Escape"&&!document.fullscreenElement)exit();
    };window.addEventListener("keydown",k);return()=>window.removeEventListener("keydown",k);
  },[go,exit]);
  const s=slides[i];
  const narrow=()=>window.matchMedia("(max-width:767px)").matches;
  return <div ref={stage} className="tw-present deck-theme deck-dark flex h-[100dvh] flex-col bg-[var(--deck-bg)] text-[var(--deck-ink)]" data-testid="deck-present">
    <header className="flex items-center gap-2 border-b border-[var(--deck-line)]">
      <button type="button" onClick={exit} className={control} data-testid="deck-exit"><X size={16}/> Exit</button>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={deck?.title}>{deck?.title||"Teaching deck"}</span>
      <button type="button" onClick={()=>{setStrip(v=>!v);if(narrow())setNotes(false);}} aria-pressed={strip} className={control} data-testid="deck-strip-toggle"><LayoutGrid size={16}/> Slides</button>
      <button type="button" onClick={()=>{setNotes(v=>!v);if(narrow())setStrip(false);}} aria-pressed={notes} className={control} data-testid="deck-notes-toggle"><StickyNote size={16}/> Notes</button>
      <button type="button" onClick={fullscreen} className={control} aria-label={full?"Exit full screen":"Full screen"} title={full?"Exit full screen":"Full screen"}>{full?<Minimize size={16}/>:<Maximize size={16}/>}<span className="hidden lg:inline">{full?"Exit full screen":"Full screen"}</span></button>
    </header>
    <div className="tw-present-stage">
      {strip&&slides.length>0&&<div className="tw-deck-strip"><Filmstrip slides={slides} index={i} onPick={n=>{go(n);if(narrow())setStrip(false);}}/></div>}
      <main className="relative min-h-0 min-w-0 flex-1 overflow-auto" data-testid="deck-stage">
        {!current?<p role="status" className="grid h-full place-items-center">Loading deck…</p>:current.error?<div className="grid h-full place-content-center gap-3 text-center"><p role="alert">{current.error}</p><button className={control} onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:!deck?<p className="grid h-full place-items-center">Deck not found.</p>:!s?<p className="grid h-full place-items-center">This deck has no slides yet.</p>:<div className="h-full"><SlideView key={s.id} slide={s} present scope={`present:${deck.id}`}/></div>}
      </main>
      {notes&&<aside className="tw-deck-notes shrink-0 overflow-auto border-l border-[var(--deck-line)] bg-[var(--deck-panel)] p-4 text-sm leading-relaxed" data-testid="deck-notes"><div className="mb-3 flex items-center justify-between font-semibold">Presenter notes<button className={control} onClick={()=>setNotes(false)} aria-label="Close notes"><X size={15}/></button></div>{s?.note||<span className="text-[var(--deck-soft)]">No notes for this slide.</span>}</aside>}
    </div>
    {fullError&&<p role="status" className="px-3 text-xs text-white/75">{fullError}</p>}
    <footer className="flex items-center justify-between border-t border-[var(--deck-line)]">
      <button type="button" onClick={()=>go(i-1)} disabled={i===0||!slides.length} className={control} data-testid="deck-back"><ChevronLeft size={18}/> Back</button>
      <div className="min-w-0 flex-1 max-w-[240px] text-center"><div className="text-xs tabular-nums text-[var(--deck-soft)]" data-testid="deck-counter">{slides.length?i+1:0} / {slides.length}</div><div className="tw-present-progress mt-1"><div style={{width:`${slides.length?(i+1)/slides.length*100:0}%`}}/></div></div>
      <button type="button" onClick={()=>go(i+1)} disabled={i>=slides.length-1||!slides.length} className={control+" bg-white !text-[#14233a]"} data-testid="deck-next">Next <ChevronRight size={18}/></button>
    </footer>
  </div>;
}
