import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { X, ChevronLeft, ChevronRight, StickyNote } from "lucide-react";
import { backToAdmin } from "../../lib/adminNavigation.jsx";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { getDeck } from "../../lib/decks/deckService.js";
import SlideView from "../../components/decks/SlideView.jsx";
import Filmstrip from "../../components/decks/Filmstrip.jsx";
import "../../components/decks/deck.css";

export default function DeckPresent() {
  const { deckId } = useParams(); const nav = useNavigate(); const location=useLocation(); const admin=location.pathname.startsWith("/admin/"); const exit=()=>admin?backToAdmin(nav,location,`/admin/decks/${deckId}`):((window.history.state?.idx??0)>0?nav(-1):nav("/teacher/teach",{replace:true})); const uid = useDeckUserId();
  const [deck, setDeck] = useState(undefined); useEffect(() => { let on = true; getDeck(uid, deckId).then((d) => on && setDeck(d)); return () => { on = false; }; }, [uid, deckId]); const slides = deck?.slides ?? [];
  const [i, setI] = useState(0); const [notes, setNotes] = useState(false); const [strip, setStrip] = useState(false);
  const go = useCallback((n) => setI((v) => Math.max(0, Math.min(slides.length - 1, typeof n === "function" ? n(v) : n))), [slides.length]);
  useEffect(() => {
    const k = (e) => { if (e.target.closest?.("input,textarea,select,[contenteditable]")) return; if (e.key === "ArrowRight" || e.key === "PageDown") go((v) => v + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") go((v) => v - 1); else if (e.key === "Escape") exit(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [go, nav, location]);
  if (deck === undefined) return <div className="p-10">Loading…</div>;
  if (!deck) return <div className="p-10">Deck not found.</div>;
  const s = slides[i];
  return (
    <div className="deck-theme deck-dark flex h-[100dvh] flex-col bg-[var(--deck-bg)] text-[var(--deck-ink)]" data-testid="deck-present">
      <header className="flex items-center gap-3 px-4 py-2">
        <button type="button" onClick={() => setStrip((v) => !v)} className="min-h-[44px] rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="deck-strip-toggle">Slides</button>
        <span className="font-semibold">{deck.title}</span><span className="flex-1" />
        <span className="text-sm text-[var(--deck-soft)]" data-testid="deck-counter">{i + 1} / {slides.length}</span>
        <button type="button" onClick={() => setNotes((v) => !v)} aria-pressed={notes} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="deck-notes-toggle"><StickyNote size={16} /> Notes</button>
        <button type="button" onClick={exit} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="deck-exit"><X size={16} /> Exit</button>
      </header>
      <div className="flex min-h-0 flex-1">
        {strip && <Filmstrip slides={slides} index={i} onPick={go} />}
        <main className="relative min-h-0 flex-1 overflow-auto" data-testid="deck-stage">
          <div className={s?.type === "simulation" ? "h-full" : "h-full"}>{s && <SlideView key={s.id} slide={s} present scope={`present:${deck.id}`} />}</div>
        </main>
        {notes && <aside className="w-[280px] shrink-0 overflow-auto border-l border-[var(--deck-line)] bg-[var(--deck-panel)] p-4 text-sm leading-relaxed" data-testid="deck-notes">{s?.note || <span className="text-[var(--deck-soft)]">No notes for this slide.</span>}</aside>}
      </div>
      <footer className="flex items-center justify-between gap-3 px-4 py-3">
        <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="flex min-h-[56px] min-w-[120px] items-center justify-center gap-2 rounded-xl border border-[var(--deck-line)] text-lg font-semibold disabled:opacity-40" data-testid="deck-back"><ChevronLeft /> Back</button>
        <div className="flex gap-1.5" aria-hidden="true">{slides.map((x, k) => <i key={x.id} className={`h-2.5 w-2.5 rounded-full ${k === i ? "bg-white" : "bg-white/30"}`} />)}</div>
        <button type="button" onClick={() => go(i + 1)} disabled={i === slides.length - 1} className="flex min-h-[56px] min-w-[140px] items-center justify-center gap-2 rounded-xl bg-white text-lg font-semibold text-[#14233a] disabled:opacity-40" data-testid="deck-next">Next <ChevronRight /></button>
      </footer>
    </div>
  );
}
