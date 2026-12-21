import { Link } from "react-router-dom";
import { Presentation, Play, Pencil } from "lucide-react";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { listMasters, listCopies, hasNewerMaster, deleteCopy, matchesPlacement } from "../../lib/decks/deckService.js";
import { useState, useEffect } from "react";

export default function DeckCards({ code = null, heading = true, onEmpty }) {
  const uid = useDeckUserId(); const [copies, setCopies] = useState([]); const [all, setAll] = useState([]); const [ready, setReady] = useState(false);
  const load = () => Promise.all([listMasters(), listCopies(uid)]).then(([m, c]) => { setAll(m); setCopies(c); setReady(true); });
  useEffect(() => { load(); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const inScope = (d) => !code || matchesPlacement(d, code); const masters = all.filter(inScope);
  useEffect(() => { if (ready) onEmpty?.(masters.length === 0 && copies.filter(inScope).length === 0); }, [ready, masters.length, copies.length, code]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-testid="decks-home">
      {heading && <><h2 className="font-display text-xl font-semibold text-[var(--color-ink)]">Teaching decks</h2>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Ready-made slides with live simulations. Present as they are, or press Customise to make your own copy.</p></>}
      {copies.filter(inScope).length > 0 && (<>
        <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">My copies</h2>
        <div className="mt-2 grid gap-3 md:grid-cols-2" data-testid="deck-copies">
          {copies.filter(inScope).map((d) => (
            <div key={d.id} className="rounded-xl border border-[var(--color-line)] p-4">
              <div className="font-semibold text-[var(--color-ink)]">{d.title}</div>
              <div className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{d.slides.length} slides{hasNewerMaster(d, all) ? " · newer original available" : ""}</div>
              <div className="mt-3 flex gap-2">
                <Link to={`/teacher/decks/${d.id}/present`} className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--color-accent,#1d5fd0)] px-4 text-sm font-semibold text-white"><Play size={15} /> Present</Link>
                <Link to={`/teacher/decks/${d.id}`} className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-line)] px-4 text-sm"><Pencil size={15} /> Edit</Link>
                <button type="button" className="min-h-[44px] rounded-lg px-3 text-sm text-[var(--color-coral)]" onClick={async () => { await deleteCopy(uid, d.id); load(); }}>Delete copy</button>
              </div>
            </div>))}
        </div></>)}
      {masters.length > 0 && <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">Ready-made decks</h2>}
      <div className="mt-2 grid gap-3 md:grid-cols-2" data-testid="deck-masters">
        {masters.map((d) => (
          <div key={d.id} className="rounded-xl border border-[var(--color-line)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-ink-faint)]"><Presentation size={14} /> {(d.placements ?? []).map((p) => p.code).join(", ")} · {d.slides.length} slides</div>
            <div className="mt-1 font-semibold text-[var(--color-ink)]">{d.title}</div>
            <p className="mt-1 text-sm text-[var(--color-ink-soft)]">{d.summary}</p>
            <div className="mt-3 flex gap-2">
              <Link to={`/teacher/decks/${d.id}/present`} className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--color-accent,#1d5fd0)] px-4 text-sm font-semibold text-white" data-testid={`deck-present-${d.id}`}><Play size={15} /> Present</Link>
              <Link to={`/teacher/decks/${d.id}`} className="min-h-[44px] rounded-lg border border-[var(--color-line)] px-4 py-2.5 text-sm" data-testid={`deck-open-${d.id}`}>Open</Link>
            </div>
          </div>))}
      </div>
    </div>
  );
}
