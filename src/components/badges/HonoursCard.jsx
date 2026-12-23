import { useEffect, useState } from "react";
import HonoursStrip from "./HonoursStrip.jsx";
import { getProgressOverview } from "../../lib/progressAnalytics.js";
import { useAuth } from "../../context/AuthContext.jsx";

/** Profile header card: the continuous honours strip.  Loads its own data and fails quietly (a profile
 *  must never break because progress could not load). */
export default function HonoursCard() {
  const { profile, user } = useAuth();
  const [overview, setOverview] = useState(null);
  useEffect(() => {
    let live = true;
    getProgressOverview(profile?.level).then((o) => { if (live) setOverview(o); }).catch(() => { if (live) setOverview(null); });
    return () => { live = false; };
  }, [profile?.level, user?.id]);
  if (!overview) return null;
  return (
    <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-[0_1px_2px_rgba(20,30,80,0.05),0_4px_12px_-4px_rgba(20,30,80,0.08)]" aria-label="Honours" data-testid="honours-card">
      <div>
        <p className="font-display text-lg font-bold text-[var(--color-ink)]">Your honours</p>
        <p className="text-sm text-[var(--color-ink-soft)]">Every badge you earn adds its colours to your ribbon.</p>
      </div>
      <HonoursStrip overview={overview} width={340} />
    </section>
  );
}
