import { useEffect, useMemo, useRef, useState } from "react";
import { X, Lock } from "lucide-react";
import Medal, { ribbonGradient } from "./Medal.jsx";
import { BADGE_GROUPS, computeBadges, earnedBadges } from "../../lib/badges.js";

/**
 * The honours strip: every earned badge contributes its ribbon colours to ONE continuous rectangle
 * (no gaps, no medals).  Clicking it opens every medal individually.
 */
export default function HonoursStrip({ overview, className = "", width = 320, compact = false }) {
  const badges = useMemo(() => computeBadges(overview || {}), [overview]);
  const earned = earnedBadges(badges);
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const label = earned.length === 0 ? "Honours: no badges yet. Open the list of badges you can earn." : `Honours: ${earned.length} badge${earned.length === 1 ? "" : "s"} earned. Open all badges.`;

  return (
    <div className={`inline-flex flex-col items-center ${className}`} style={{ width: `min(${width}px, 100%)` }}>
      <button ref={btn} type="button" onClick={() => setOpen(true)} aria-label={label} aria-haspopup="dialog" data-testid="honours-strip"
        className="group relative block overflow-hidden rounded-md outline-offset-4 transition-transform hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-[var(--color-indigo)]"
        style={{ width: "100%", height: compact ? 22 : 34, boxShadow: "0 0 0 2.5px #d9a93f, 0 6px 12px -4px rgba(0,0,0,.35)", background: earned.length ? undefined : "repeating-linear-gradient(90deg,#cbd5e1 0 14px,#e2e8f0 14px 28px)" }}>
        {earned.length > 0 && (
          <span className="flex h-full w-full" data-testid="honours-segments">
            {earned.map((b) => <span key={b.id} data-segment={b.id} className="block h-full" style={{ flex: 1, background: ribbonGradient(b.ribbon) }} />)}
          </span>
        )}
        {earned.length === 0 && <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-slate-600">Earn your first badge</span>}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "repeating-linear-gradient(0deg,rgba(0,0,0,.14) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgba(255,255,255,.35),transparent 45%,rgba(0,0,0,.25))" }} />
      </button>
      {!compact && <span className="mt-1.5 text-[11px] font-semibold text-[var(--color-ink-faint)]">{earned.length} of {badges.length} badges · tap to open</span>}
      {open && <BadgePanel badges={badges} onClose={() => { setOpen(false); btn.current?.focus(); }} />}
    </div>
  );
}

const TABS = [{ id: "all", label: "All" }, ...BADGE_GROUPS.map((g) => ({ id: g.id, label: g.label.replace(" complete", "s").replace("Syllabus journey", "Syllabus").replace("Weekly habits", "Habits") }))];

function BadgePanel({ badges, onClose }) {
  const [tab, setTab] = useState("all");
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  const earned = earnedBadges(badges).length;
  const groups = BADGE_GROUPS.filter((g) => tab === "all" || tab === g.id);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-6" onClick={onClose} data-testid="honours-backdrop">
      <div role="dialog" aria-modal="true" aria-label="Honours and badges" onClick={(e) => e.stopPropagation()} data-testid="honours-panel"
        className="elab-ui-panel my-auto w-full max-w-5xl rounded-3xl border-2 border-[var(--color-indigo)] bg-[var(--color-paper-raised)] p-5 shadow-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">Honours · {earned} earned of {badges.length}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close honours" className="grid h-10 w-10 place-items-center rounded-full border border-[var(--color-line)] text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]"><X size={18} /></button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Badge groups">
          {TABS.map((t) => <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)} data-tab={t.id}
            className={`min-h-9 rounded-full px-3.5 text-[13px] font-bold ${tab === t.id ? "bg-[var(--color-indigo)] text-white" : "bg-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>{t.label}</button>)}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {groups.map((g) => {
            const items = badges.filter((b) => b.group === g.id);
            return (
              <section key={g.id} className={`rounded-2xl bg-[color-mix(in_srgb,var(--color-indigo)_5%,var(--color-paper-raised))] p-3.5 ${g.id === "syllabus" || g.id === "topic" || g.id === "assessment" ? "md:col-span-2" : ""}`} aria-label={g.label}>
                <p className="text-sm font-bold text-[var(--color-ink)]">{g.label} <span className="font-semibold text-[var(--color-ink-faint)]">· {items.filter((b) => b.earned).length}/{items.length}</span></p>
                <p className="text-[11.5px] font-semibold text-[var(--color-ink-faint)]">{g.sub}</p>
                <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
                  {items.map((b) => (
                    <div key={b.id} data-badge={b.id} data-earned={b.earned ? "1" : "0"} className="flex flex-col items-center text-center">
                      <Medal badge={b} size={56} />
                      <p className="mt-1 text-[12px] font-bold leading-tight text-[var(--color-ink)]">{b.name}</p>
                      <p className="mt-0.5 text-[10.5px] font-semibold leading-snug text-[var(--color-ink-faint)]" title={b.how}>{b.earned ? b.how : <span className="inline-flex items-center gap-1"><Lock size={10} />{b.current} / {b.target}</span>}</p>
                      {!b.earned && <span className="mt-1 block h-1.5 w-16 overflow-hidden rounded-full bg-[var(--color-line)]" aria-hidden="true"><span className="block h-full rounded-full bg-[var(--color-ink-faint)]" style={{ width: `${Math.round((b.current / b.target) * 100)}%` }} /></span>}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
