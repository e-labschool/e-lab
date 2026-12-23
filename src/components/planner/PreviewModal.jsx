import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X, Plus, Play, ExternalLink } from "lucide-react";
import { useDeckUserId } from "../../lib/decks/useDeckUser.js";
import { getDeck } from "../../lib/decks/deckService.js";
import { viewResource } from "../../lib/resourceActions.js";
import { kindOf } from "../../lib/decks/deckModel.js";
import { findSubtopic } from "../../lib/planner/syllabus.js";

// The eye button: look inside a bank item before adding it. Nothing here changes the lesson.
export default function PreviewModal({ item, onClose, onAdd }) {
  const uid = useDeckUserId(); const [deck, setDeck] = useState(null); const [msg, setMsg] = useState("");
  useEffect(() => { if (item.open?.type === "deck") getDeck(uid, item.open.id).then(setDeck); }, [item, uid]);
  const topic = item.codes.map((c) => findSubtopic(c)).filter(Boolean)[0];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose} role="dialog" aria-label={`Preview ${item.title}`} data-testid="preview">
      <div className="elab-ui-dialog max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">{item.kind}{topic ? ` · ${topic.code} ${topic.title}` : ""}</p><h2 className="mt-1 text-lg font-bold text-[var(--color-ink)]">{item.title}</h2><p className="text-sm text-[var(--color-ink-soft)]">{item.sub}</p></div>
          <button type="button" onClick={onClose} aria-label="Close preview" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-faint)] hover:bg-black/5"><X size={18} /></button>
        </div>
        {item.desc && <p className="mt-3 text-sm text-[var(--color-ink)]">{item.desc}</p>}
        {item.open?.type === "deck" && (deck ? (
          <ol className="mt-3 flex flex-col gap-1" data-testid="preview-slides">
            {deck.slides.map((s, i) => { const k = kindOf(s.kind); return (
              <li key={s.id} className="flex items-center gap-2 rounded-md border border-[var(--color-line)] px-2.5 py-1.5 text-sm">
                <span className="w-6 text-xs font-semibold text-[var(--color-ink-faint)]">{i + 1}</span>
                {k && <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-white" style={{ background: k.tone }}>{k.label}</span>}
                <span className="truncate text-[var(--color-ink)]">{s.title || s.type}</span>
              </li>); })}
          </ol>) : <p className="mt-3 text-sm text-[var(--color-ink-faint)]">Loading slides…</p>)}
        {item.open?.type === "questions" && <p className="mt-3 text-sm text-[var(--color-ink)]">Adds the first 5 of the {item.open.ids.length} published questions for this topic. You can swap them in Question Builder.</p>}
        {msg && <p className="mt-3 text-sm text-[var(--color-coral)]">{msg}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => { onAdd(item); onClose(); }} className="flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2647C4] px-4 text-sm font-semibold text-white"><Plus size={16} /> Add to lesson</button>
          {item.open?.type === "deck" && <Link to={`/teacher/decks/${item.open.id}/present`} className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] px-4 text-sm font-semibold"><Play size={15} /> Present</Link>}
          {item.open?.type === "sim" && <Link to={`/interactives/${item.open.id}`} className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] px-4 text-sm font-semibold"><ExternalLink size={15} /> Open simulation</Link>}
          {item.open?.type === "resource" && <button type="button" onClick={async () => { const r = await viewResource(item.raw); if (r && r.ok === false) setMsg(r.message || "That file can't be previewed here."); }} className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-line)] px-4 text-sm font-semibold"><ExternalLink size={15} /> Open file</button>}
        </div>
      </div>
    </div>
  );
}
