import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, FlaskConical } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { CIE_TOPICS } from "../../data/curricula/cambridge-9701/syllabus.js";
import { simIdsForCode } from "../../data/curricula/cambridge-9701/simulationMap.js";
import { CATALOGUE_BY_ID } from "../../data/simulationCatalogue.js";
import { CIE_LEVELS, loadCieLevel, saveCieLevel } from "../../lib/cambridgeStudent.js";

// Learn for AS & A Level students: the 9701 topics for their level, each sub-topic with the simulations that fit it.
// Lessons for 9701 are not written yet, and the page says so plainly instead of hiding the gap.
export default function CambridgeLearnHome() {
  const { user, profile } = useAuth();
  const [level, setLevel] = useState(() => loadCieLevel(user?.id, profile)); const [open, setOpen] = useState({});
  const topics = useMemo(() => CIE_TOPICS.filter((t) => t.level === level), [level]);
  const pick = (l) => { setLevel(l); saveCieLevel(user?.id, l); setOpen({}); };
  return (
    <div className="mx-auto max-w-3xl px-5 py-8" data-testid="cie-learn">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Cambridge AS &amp; A Level Chemistry (9701)</p>
      <h1 className="mt-1 font-display text-[28px] font-bold tracking-tight text-[var(--color-ink)]">Topics</h1>
      <div className="mt-4 inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="group" aria-label="Level">
        {CIE_LEVELS.map((l) => <button key={l.id} type="button" aria-pressed={level === l.id} data-testid={`cie-level-${l.id}`} onClick={() => pick(l.id)} className={`min-h-[44px] px-5 text-sm font-semibold ${level === l.id ? "bg-[#eaf1ff] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{l.title}</button>)}
      </div>
      <p className="mt-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3 text-sm text-[var(--color-ink-soft)]" data-testid="cie-note">Lessons for this course are coming soon. Meanwhile, each topic lists the simulations that match it.</p>
      <ul className="mt-5 flex flex-col gap-2">
        {topics.map((t) => { const isOpen = open[t.n]; const sims = simIdsForCode(`C${t.n}`).length;
          return (
            <li key={t.n} className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]" data-testid="cie-topic">
              <button type="button" aria-expanded={!!isOpen} onClick={() => setOpen((o) => ({ ...o, [t.n]: !o[t.n] }))} className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left">
                {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                <span className="font-mono text-xs text-[var(--color-ink-faint)]">{t.n}</span><span className="flex-1 font-semibold text-[var(--color-ink)]">{t.title}</span>
                {sims > 0 && <span className="text-xs text-[var(--color-ink-faint)]">{sims} simulation{sims > 1 ? "s" : ""}</span>}
              </button>
              {isOpen && (
                <ul className="border-t border-[var(--color-line)] px-4 py-2">
                  {t.subs.map((s) => { const ids = simIdsForCode(`C${t.n}.${s.n}`).filter((id) => CATALOGUE_BY_ID[id]);
                    return (
                      <li key={s.n} className="py-2" data-testid="cie-sub">
                        <p className="text-sm font-medium text-[var(--color-ink)]"><span className="mr-2 font-mono text-xs text-[var(--color-ink-faint)]">{t.n}.{s.n}</span>{s.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          {ids.map((id) => { const e = CATALOGUE_BY_ID[id]; return <Link key={id} to={`/student/simulations/${id}`} data-testid="cie-sim" className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[#eaf1ff] px-2.5 text-xs font-semibold text-[#1d5fd0]"><FlaskConical size={13} />{e.label}</Link>; })}
                          <span className="text-xs text-[var(--color-ink-faint)]">Lesson: coming soon</span>
                        </div>
                      </li>); })}
                </ul>)}
            </li>); })}
      </ul>
    </div>
  );
}
