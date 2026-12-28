import { useEffect, useRef } from "react";
import { BLOCK_TYPES, BLOCK_CATEGORIES } from "../../../../data/learnBlockRegistry.jsx";

/** Compact "Add block" menu (3 category columns). Closes on Escape or an outside click. `onPick(type)`; `onClose()`. */
export default function AddBlockMenu({ onPick, onClose, align = "right", label = "Add block" }) {
  const ref = useRef(null);
  useEffect(() => {
    const down = (e) => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.("[data-add-trigger]")) onClose?.(); };
    const key = (e) => { if (e.key === "Escape") onClose?.(); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    ref.current?.scrollIntoView?.({ block: "nearest" });
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [onClose]);
  return (
    <div ref={ref} role="menu" aria-label={label} data-testid="add-block-menu" className={`absolute top-full z-40 mt-1 max-h-[70vh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2 shadow-lg ${align === "right" ? "right-0" : "left-0"}`}>
      <div className="grid gap-x-3 gap-y-1 sm:grid-cols-3">
        {BLOCK_CATEGORIES.map((cat) => (
          <div key={cat.id}>
            <p className="px-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">{cat.label}</p>
            {Object.entries(BLOCK_TYPES).filter(([, t]) => t.category === cat.id).map(([type, t]) => (
              <button key={type} type="button" role="menuitem" onClick={() => onPick(type)} className="flex h-8 w-full items-center gap-1.5 rounded px-1.5 text-left text-xs text-[var(--color-ink-soft)] hover:bg-[var(--color-indigo-soft)] hover:text-[var(--color-indigo)]">
                <t.icon size={13} className="shrink-0" /> <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
