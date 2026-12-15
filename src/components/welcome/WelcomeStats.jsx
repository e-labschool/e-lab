import { useMemo } from "react";
import Container from "../ui/Container.jsx";
import { welcomeStats } from "../../lib/welcomeStats.js";

export default function WelcomeStats() {
  const s = useMemo(welcomeStats, []);
  const items = [
    { big: s.simsLabel, small: "live simulations, more added regularly" },
    { big: s.conceptsLabel, small: "chemistry concepts to learn" },
    { big: "SL + HL", small: "clearly separated" },
    { big: "IB", small: "live now, more coming" },
  ];
  return (
    <section aria-label="e-Lab at a glance" className="pb-4">
      <Container>
        <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] shadow-[0_10px_30px_-12px_rgba(20,30,80,0.25)] md:grid-cols-4">
          {items.map((it) => (
            <div key={it.small} className="border-b border-r border-[var(--color-line)] px-4 py-6 text-center last:border-r-0 md:border-b-0">
              <div className="font-display text-3xl font-bold text-[var(--color-indigo)]" data-stat={it.small}>{it.big}</div>
              <div className="mt-1 text-sm font-medium text-[var(--color-ink-soft)]">{it.small}</div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
