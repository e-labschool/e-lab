import { useState, useMemo, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { ArrowLeft, Play, RotateCcw } from "lucide-react";
import { adminReturnState, useAdminBack, useRegisterAdminBack } from "../../lib/adminNavigation.jsx";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { getDeck, customise, saveCopy, resetCopy, hasNewerMaster, listMasters, saveMaster, publishMaster, adoptBundled } from "../../lib/decks/deckService.js";
import { getLearnTree } from "../../lib/learn-tree.js";
import { SLIDE_KINDS, SLIDE_TYPES, newSlide, moveSlide, removeSlide, duplicateSlide } from "../../lib/decks/deckModel.js";
import { getLiveSimulations } from "../../data/simulationCatalogue.js";
import { SIM_STARTS } from "../../data/decks/simStarts.js";
import SlideView from "../../components/decks/SlideView.jsx";
import Filmstrip from "../../components/decks/Filmstrip.jsx";
import "../../components/decks/deck.css";

const field = "min-h-[44px] w-full rounded-lg border border-[var(--deck-line)] bg-[var(--deck-bg)] px-3 py-2 text-sm text-[var(--deck-ink)]";

// admin = editing a MASTER deck (what every teacher gets by default); otherwise a teacher viewing a master or editing their own copy.
export default function DeckEditor({ admin = false }) {
  const { deckId } = useParams(); const uid = useDeckUserId();
  const [loaded, setLoaded] = useState({ id: null, deck: undefined, masters: [] });
  useEffect(() => { let on = true; Promise.all([getDeck(uid, deckId), listMasters({ includeDrafts: admin })]).then(([d, m]) => { if (on) setLoaded({ id: deckId, deck: d, masters: m }); }); return () => { on = false; }; }, [uid, deckId, admin]);
  if (loaded.id !== deckId) return <div className="p-10 text-sm">Loading…</div>; // never show the previous deck while the new one loads
  const { deck, masters } = loaded;
  return <DeckEditorInner key={deckId} deck0={deck} masters={masters} admin={admin} uid={uid} />; // a new deck id (e.g. after Customise) starts the editor fresh
}

const base = (admin) => (admin ? "/admin/decks" : "/teacher/decks");
const TREE_CODES = () => getLearnTree().sections.flatMap((sec) => sec.topics.flatMap((t) => t.subtopics.map((x) => ({ code: x.code, label: `${x.code} ${x.label}` }))));

function DeckEditorInner({ deck0, masters, admin, uid }) {
  const nav = useNavigate(); const location = useLocation(); const info = location.state; const [showInfo, setShowInfo] = useState(true);
  const [deck, setDeck] = useState(deck0); const [i, setI] = useState(0); const [picker, setPicker] = useState(false); const [saved, setSaved] = useState(true); const timer = useRef(null);
  const sims = useMemo(() => getLiveSimulations(), []);
  const back = useAdminBack("/admin/decks?view=editable");
  const pending = useRef(null), queue = useRef(Promise.resolve());
  const persist = (d) => (admin ? saveMaster(d) : saveCopy(uid, d));
  function flush() {
    clearTimeout(timer.current); timer.current=null;
    if (!pending.current) return queue.current;
    const next=pending.current; pending.current=null;
    const job=queue.current.catch(()=>{}).then(()=>persist(next));
    queue.current=job;
    job.then(()=>{if(!pending.current && queue.current===job)setSaved(true);}).catch(()=>{if(queue.current===job&&!pending.current)pending.current=next;setSaved(false);});
    return job;
  }
  const leave = async () => {
    try { await flush(); if(admin) back(); else nav("/teacher/teach"); }
    catch(e){window.alert("Could not save the latest deck changes. Please try again.");}
  };
  useRegisterAdminBack(admin ? leave : undefined);
  useEffect(() => () => { if(pending.current)flush().catch(()=>{}); else clearTimeout(timer.current); }, []);

  if (!deck) return <div className="p-10">Deck not found. <Link to={admin ? "/admin/decks?view=editable" : "/teacher/teach"} className="underline">Back</Link></div>;
  const editable = admin || !!deck.custom; const slides = deck.slides; const s = slides[Math.min(i, slides.length - 1)];
  const commit = (next) => { setDeck(next); pending.current=next; setSaved(false); clearTimeout(timer.current); timer.current=setTimeout(()=>flush().catch(()=>{}),500); };
  const setSlides = (arr) => commit({ ...deck, slides: arr });
  const patch = (p) => setSlides(slides.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const add = (type) => { const arr = [...slides.slice(0, i + 1), newSlide(type), ...slides.slice(i + 1)]; setSlides(arr); setI(i + 1); setPicker(false); };
  const onCustomise = async () => { const c = await customise(uid, deck.id); if (c) nav(`/teacher/decks/${c.id}`, { replace: true }); };
  const starts = SIM_STARTS[s?.sim] ?? [];
  return (
    <div className="deck-theme flex h-[calc(100dvh-120px)] min-h-[520px] flex-col overflow-hidden rounded-xl border border-[var(--deck-line)] bg-[var(--deck-bg)]" data-testid="deck-editor">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--deck-line)] px-3 py-2">
        <button type="button" onClick={leave} className="grid h-11 w-11 place-items-center rounded-lg border border-[var(--deck-line)]" aria-label={admin ? "Back to Teaching decks" : "Back to Teach"}><ArrowLeft size={18} /></button>
        <h1 className="font-display text-lg font-semibold text-[var(--deck-ink)]">{deck.title}</h1>
        <span className="rounded-md bg-[var(--deck-panel)] px-2 py-0.5 text-xs text-[var(--deck-soft)]">{admin ? (deck.status === "published" ? "Published" : "Draft") : editable ? "My copy" : "Ready-made deck"}</span>
        {!admin && editable && hasNewerMaster(deck, masters) && <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs text-amber-900">A newer version of the original is available</span>}
        <span className="flex-1" />
        {editable && <span className="text-xs text-[var(--deck-soft)]">{saved ? "Saved" : "Saving…"}</span>}
        {editable && !admin && <button type="button" onClick={async () => { const f = await resetCopy(uid, deck.id); if (f) { setDeck(f); setI(0); } }} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--deck-line)] px-3 text-sm" data-testid="deck-reset"><RotateCcw size={15} /> Reset to original</button>}
        {!editable && <button type="button" onClick={onCustomise} className="min-h-[44px] rounded-lg border border-[var(--deck-accent)] px-4 text-sm font-semibold text-[var(--deck-accent)]" data-testid="deck-customise">Customise</button>}
        <button type="button" onClick={async()=>{try{await flush();nav(`${base(admin)}/${deck.id}/present`,admin?{state:adminReturnState(location)}:undefined);}catch{window.alert("Save failed. Please try again before presenting.");}}} className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--deck-action)] px-4 text-sm font-semibold text-white" data-testid="deck-present-btn"><Play size={15} /> Present</button>
      </header>
      {admin && info?.imported && showInfo && (
        <div className="flex items-start gap-3 border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" data-testid="deck-import-banner">
          <div className="flex-1"><b>Imported {info.imported} slides from PowerPoint as a draft.</b> Check each slide, add simulations where you want them, set the lesson stage, then Publish.
            {info.warnings?.length > 0 && <ul className="mt-1 list-disc pl-5">{info.warnings.map((w, k) => <li key={k}>{w}</li>)}</ul>}</div>
          <button type="button" onClick={() => setShowInfo(false)} className="min-h-[36px] rounded-md px-2 text-xs underline">Dismiss</button>
        </div>)}
      <div className="flex min-h-0 flex-1">
        <Filmstrip slides={slides} index={i} onPick={setI} editable={editable}
          onMove={(f, t) => { setSlides(moveSlide(slides, f, t)); setI(t); }}
          onDuplicate={() => { setSlides(duplicateSlide(slides, i)); setI(i + 1); }}
          onDelete={() => { if (slides.length > 1) { setSlides(removeSlide(slides, i)); setI(Math.max(0, i - 1)); } }}
          onAdd={() => setPicker((v) => !v)} />
        <div className="flex min-w-0 flex-1 flex-col">
          {picker && editable && (
            <div className="flex flex-wrap gap-2 border-b border-[var(--deck-line)] bg-[var(--deck-panel)] p-2" data-testid="deck-type-picker">
              {SLIDE_TYPES.map((t) => <button key={t.id} type="button" onClick={() => add(t.id)} className="min-h-[44px] rounded-lg border border-[var(--deck-line)] bg-[var(--deck-bg)] px-4 text-sm font-semibold text-[var(--deck-ink)]" data-testid={`deck-add-${t.id}`}>{t.label}</button>)}
            </div>
          )}
          <div className="flex min-h-0 flex-1">
            <div className="min-w-0 flex-1 overflow-auto bg-[var(--deck-bg)]" data-testid="deck-preview">{s && <SlideView key={s.id} slide={s} scope={`edit:${deck.id}`} />}</div>
            {editable && s && (
              <aside className="flex w-[300px] shrink-0 flex-col gap-3 overflow-auto border-l border-[var(--deck-line)] bg-[var(--deck-panel)] p-3 text-sm" data-testid="deck-props">
                {admin && (
                  <div className="flex flex-col gap-2 rounded-lg border border-[var(--deck-line)] bg-[var(--deck-bg)] p-2" data-testid="deck-meta">
                    <div className="text-xs font-bold uppercase tracking-wide text-[var(--deck-soft)]">Deck details</div>
                    <label className="flex flex-col gap-1">Deck title<input className={field} value={deck.title} onChange={(e) => commit({ ...deck, title: e.target.value })} data-testid="deck-m-title" /></label>
                    <label className="flex flex-col gap-1">Summary<textarea rows={2} className={field} value={deck.summary ?? ""} onChange={(e) => commit({ ...deck, summary: e.target.value })} /></label>
                    <label className="flex flex-col gap-1">Topic key (stays the same if the syllabus is renumbered)<input className={field} value={deck.topicKey ?? ""} onChange={(e) => commit({ ...deck, topicKey: e.target.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-") })} data-testid="deck-m-key" /></label>
                    <div>Shown under<div className="mt-1 flex flex-wrap gap-1" data-testid="deck-m-places">{(deck.placements ?? []).map((p) => <button key={p.syllabus + p.code} type="button" onClick={() => commit({ ...deck, placements: deck.placements.filter((x) => x !== p) })} className="min-h-[36px] rounded-md bg-[var(--deck-panel)] px-2 text-xs" title="Remove">{p.code} ×</button>)}</div>
                      <select className={`${field} mt-1`} value="" onChange={(e) => { const code = e.target.value; if (code && !(deck.placements ?? []).some((p) => p.code === code)) commit({ ...deck, placements: [...(deck.placements ?? []), { syllabus: "ib-dp", code }] }); }} data-testid="deck-m-add-place"><option value="">Add a sub-topic…</option>{TREE_CODES().map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select></div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="min-h-[44px] rounded-lg bg-[var(--deck-action)] px-3 text-sm font-semibold text-white" onClick={async () => { await flush(); const d = await publishMaster({ ...deck }, deck.status !== "published"); setDeck(d); }} data-testid="deck-m-publish">{deck.status === "published" ? "Unpublish" : "Publish"}</button>
                      {deck.status === "published" && <button type="button" className="min-h-[44px] rounded-lg border border-[var(--deck-line)] px-3 text-sm" onClick={async () => { await flush(); const d = await publishMaster({ ...deck }, true); setDeck(d); }} data-testid="deck-m-release" title="Teachers with their own copy see 'newer original available'">Release update (v{deck.version})</button>}
                    </div>
                  </div>
                )}
                <label className="flex flex-col gap-1">Slide title<input className={field} value={s.title} onChange={(e) => patch({ title: e.target.value })} data-testid="deck-f-title" /></label>
                {s.type === "text" && <label className="flex flex-col gap-1">Bullets (one per line)<textarea rows={8} className={field} value={(s.bullets ?? []).join("\n")} onChange={(e) => patch({ bullets: e.target.value.split("\n") })} data-testid="deck-f-bullets" /></label>}
                {s.type === "steps" && <label className="flex flex-col gap-1">Problem or intro (optional)<textarea rows={3} className={field} value={s.intro ?? ""} onChange={(e) => patch({ intro: e.target.value })} /></label>}
                {s.type === "steps" && <label className="flex flex-col gap-1">Steps (one per line)<textarea rows={8} className={field} value={(s.steps ?? []).join("\n")} onChange={(e) => patch({ steps: e.target.value.split("\n") })} /></label>}
                {s.type === "question" && (<><label className="flex flex-col gap-1">Question<textarea rows={4} className={field} value={s.prompt} onChange={(e) => patch({ prompt: e.target.value })} /></label><label className="flex flex-col gap-1">Answer<textarea rows={4} className={field} value={s.answer} onChange={(e) => patch({ answer: e.target.value })} /></label></>)}
                {s.type === "image" && (<><label className="flex flex-col gap-1">Image address (URL)<input className={field} value={s.src} onChange={(e) => patch({ src: e.target.value })} /></label><label className="flex flex-col gap-1">Caption<input className={field} value={s.caption} onChange={(e) => patch({ caption: e.target.value })} /></label></>)}
                {s.type === "simulation" && (<>
                  <label className="flex flex-col gap-1">Simulation<select className={field} value={s.sim} onChange={(e) => patch({ sim: e.target.value, start: null })} data-testid="deck-f-sim">{sims.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                  <label className="flex flex-col gap-1">Start on<select className={field} value={s.start ?? ""} onChange={(e) => patch({ start: e.target.value || null })} data-testid="deck-f-start"><option value="">Default start</option>{starts.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                </>)}
                <label className="flex flex-col gap-1">Lesson stage<select className={field} value={s.kind ?? ""} onChange={(e) => patch({ kind: e.target.value || undefined })} data-testid="deck-f-kind"><option value="">None</option>{SLIDE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
                <label className="flex flex-col gap-1">Teacher note (only you see it)<textarea rows={4} className={field} value={s.note ?? ""} onChange={(e) => patch({ note: e.target.value })} data-testid="deck-f-note" /></label>
              </aside>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
