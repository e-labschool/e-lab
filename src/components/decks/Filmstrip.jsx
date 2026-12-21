import { Plus, Copy, Trash2, ChevronUp, ChevronDown, Atom } from "lucide-react";
import { slideSummary, kindOf } from "../../lib/decks/deckModel.js";

export default function Filmstrip({ slides, index, onPick, editable = false, onMove, onDuplicate, onDelete, onAdd }) {
  return (
    <nav aria-label="Slides" className="flex w-[172px] shrink-0 flex-col gap-2 overflow-y-auto border-r border-[var(--deck-line)] bg-[var(--deck-panel)] p-2" data-testid="deck-filmstrip">
      {slides.map((s, i) => (
        <div key={s.id} draggable={editable}
          onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(i)); e.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(e) => editable && e.preventDefault()}
          onDrop={(e) => { if (!editable) return; e.preventDefault(); const from = Number(e.dataTransfer.getData("text/plain")); if (Number.isInteger(from)) onMove?.(from, i); }}
          className="group relative">
          <button type="button" onClick={() => onPick(i)} aria-current={i === index ? "true" : undefined} data-testid={`deck-thumb-${i}`}
            className={`flex min-h-[64px] w-full items-start gap-2 rounded-lg border-2 p-2 text-left text-xs ${editable && i === index ? "pb-8" : ""} ${i === index ? "border-[var(--deck-accent)] bg-[var(--deck-bg)]" : "border-[var(--deck-line)] bg-[var(--deck-bg)]"}`}>
            <span className="font-semibold text-[var(--deck-soft)]">{i + 1}</span>
            <span className="flex-1 leading-tight text-[var(--deck-ink)]">{kindOf(s.kind) && <i className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: kindOf(s.kind).tone }} aria-hidden="true" />}{s.type === "simulation" && <Atom size={12} className="mr-1 inline text-[var(--deck-accent)]" aria-hidden="true" />}{slideSummary(s)}</span>
          </button>
          {editable && i === index && (
            <div className="absolute bottom-1 right-1 flex gap-0.5 rounded bg-[var(--deck-bg)] p-0.5 shadow-sm">
              <button type="button" aria-label="Move slide up" disabled={i === 0} onClick={() => onMove?.(i, i - 1)} className="grid h-7 w-7 place-items-center rounded hover:bg-[var(--deck-panel)] disabled:opacity-30"><ChevronUp size={14} /></button>
              <button type="button" aria-label="Move slide down" disabled={i === slides.length - 1} onClick={() => onMove?.(i, i + 1)} className="grid h-7 w-7 place-items-center rounded hover:bg-[var(--deck-panel)] disabled:opacity-30"><ChevronDown size={14} /></button>
            </div>
          )}
        </div>
      ))}
      {editable && (
        <>
          <button type="button" onClick={onAdd} className="flex min-h-[48px] items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--deck-soft)] text-sm text-[var(--deck-soft)]" data-testid="deck-add-slide"><Plus size={16} /> Add slide</button>
          <div className="flex gap-1"><button type="button" onClick={onDuplicate} className="flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--deck-line)] bg-[var(--deck-bg)] text-xs" data-testid="deck-dup"><Copy size={14} /> Duplicate</button>
          <button type="button" onClick={onDelete} className="flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--deck-line)] bg-[var(--deck-bg)] text-xs text-[var(--deck-danger)]" data-testid="deck-del"><Trash2 size={14} /> Delete</button></div>
        </>
      )}
    </nav>
  );
}
