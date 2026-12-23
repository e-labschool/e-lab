import "../../styles/teacher-workspace.css";
import { Link } from "react-router-dom";
import { Presentation, Play, Pencil } from "lucide-react";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { listMasters, listCopies, hasNewerMaster, deleteCopy, matchesPlacement } from "../../lib/decks/deckService.js";
import { useState, useEffect } from "react";

export default function DeckCards({ code = null, heading = true, onEmpty }) {
  const uid = useDeckUserId(); const [copies, setCopies] = useState([]); const [all, setAll] = useState([]); const [ready, setReady] = useState(false);const [error,setError]=useState("");const [busy,setBusy]=useState(null);const [retry,setRetry]=useState(0);
  useEffect(() => {let live=true;setReady(false);setError("");Promise.all([listMasters(),listCopies(uid)]).then(([m,c])=>{if(live){setAll(m);setCopies(c);setReady(true);}}).catch(()=>{if(live)setError("Could not load editable decks.");});return()=>{live=false;};},[uid,retry]); // eslint-disable-line react-hooks/exhaustive-deps
  const inScope = (d) => !code || matchesPlacement(d, code); const masters = all.filter(inScope);
  useEffect(() => { if (ready) onEmpty?.(masters.length === 0 && copies.filter(inScope).length === 0); }, [ready, masters.length, copies.length, code]); // eslint-disable-line react-hooks/exhaustive-deps
  if(!ready)return <div className="tw-session p-4" data-testid="decks-home">{error?<><p role="alert">{error}</p><button className="tw-secondary mt-3" onClick={()=>setRetry(n=>n+1)}>Retry</button></>:<p role="status">Loading editable decks…</p>}</div>;
  return (
    <div data-testid="decks-home">
      {error&&<p role="alert" className="mb-3 text-sm text-[var(--color-coral)]">{error}</p>}
      {heading && <><h2 className="font-display text-xl font-semibold text-[var(--color-ink)]">Teaching decks</h2>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Ready-made slides with live simulations. Present as they are, or press Customise to make your own copy.</p></>}
      {copies.filter(inScope).length > 0 && (<>
        <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">My copies</h2>
        <div className="mt-2 grid gap-3 md:grid-cols-2" data-testid="deck-copies">
          {copies.filter(inScope).map((d) => (
            <div key={d.id} className="tw-session p-4">
              <div className="font-semibold text-[var(--color-ink)]">{d.title}</div>
              <div className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{d.slides.length} slides{hasNewerMaster(d, all) ? " · newer original available" : ""}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/teacher/decks/${d.id}/present`} className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--color-action-indigo)] px-4 text-sm font-semibold text-white"><Play size={15} /> Present</Link>
                <Link to={`/teacher/decks/${d.id}`} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-line)] px-4 text-sm"><Pencil size={15} /> Edit</Link>
                <button type="button" className="min-h-[44px] rounded-lg px-3 text-sm text-[var(--color-coral)]" disabled={busy!==null} onClick={async () => { if(!window.confirm("Delete this personal deck copy? The original will not be changed."))return;setBusy(d.id);setError("");try{await deleteCopy(uid,d.id);setRetry(n=>n+1);}catch{setError("Could not delete this copy. Please try again.");}finally{setBusy(null);} }}>{busy===d.id?"Deleting…":"Delete copy"}</button>
              </div>
            </div>))}
        </div></>)}
      {masters.length > 0 && <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">Ready-made decks</h2>}
      <div className="mt-2 grid gap-3 md:grid-cols-2" data-testid="deck-masters">
        {masters.map((d) => (
          <div key={d.id} className="tw-session p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-ink-faint)]"><Presentation size={14} /> {(d.placements ?? []).map((p) => p.code).join(", ")} · {d.slides.length} slides</div>
            <div className="mt-1 font-semibold text-[var(--color-ink)]">{d.title}</div>
            <p className="mt-1 text-sm text-[var(--color-ink-soft)]">{d.summary}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to={`/teacher/decks/${d.id}/present`} className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--color-action-indigo)] px-4 text-sm font-semibold text-white" data-testid={`deck-present-${d.id}`}><Play size={15} /> Present</Link>
              <Link to={`/teacher/decks/${d.id}`} className="elab-ui-control min-h-[44px] rounded-lg border border-[var(--color-line)] px-4 py-2.5 text-sm" data-testid={`deck-open-${d.id}`}>Open</Link>
            </div>
          </div>))}
      </div>
    </div>
  );
}
