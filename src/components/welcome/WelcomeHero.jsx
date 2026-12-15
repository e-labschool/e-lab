import { Link } from "react-router-dom";
import Container from "../ui/Container.jsx";
import LiveDemo from "../homepage/LiveDemo.jsx";

/** Welcome hero: short headline, one paragraph about e-Lab, two actions, and the real (lazy) simulation on the right. */
export default function WelcomeHero({ demoRequested, onTryDemo }) {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden py-10 md:py-16">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-10 -z-10 h-72 w-72 rounded-full bg-[var(--color-amber)]/15 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 -z-10 h-96 w-96 rounded-full bg-[var(--color-indigo)]/15 blur-3xl" />
      <Container className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
        <div className="min-w-0">
          <p className="inline-flex rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-1 text-xs font-semibold text-[var(--color-indigo)]">IB Chemistry is live &middot; IGCSE and A Level coming soon</p>
          <h1 id="hero-title" className="mt-4 font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight text-[var(--color-ink)] sm:text-5xl lg:text-[3.4rem]">
            Run the experiment.{" "}
            <span className="bg-gradient-to-r from-[var(--color-indigo)] via-[var(--color-violet,#7A4FB0)] to-[var(--color-amber)] bg-clip-text text-transparent">Understand the chemistry.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-[var(--color-ink-soft)]">
            e-Lab is an interactive chemistry platform for <strong className="text-[var(--color-ink)]">IB, IGCSE and A Level</strong>. Students explore live simulations, learn from clear lessons and practise exam questions. Teachers plan lessons, build question papers and see how their class is doing. All in one place.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/auth?tab=create-account" className="inline-flex items-center rounded-lg bg-[var(--color-indigo)] px-6 py-3 text-[15px] font-semibold text-white shadow-[0_8px_20px_-6px_rgba(54,84,214,0.6)] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-indigo)] focus-visible:ring-offset-2">Start free &rarr;</Link>
            <button type="button" onClick={onTryDemo} data-try-simulation className="inline-flex items-center rounded-lg border border-[var(--color-indigo)] bg-[var(--color-paper-raised)] px-6 py-3 text-[15px] font-semibold text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-indigo)] focus-visible:ring-offset-2">Explore a simulation</button>
          </div>
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--color-ink-faint)]"><span>&#10003; SL and HL clearly marked</span><span>&#10003; Built by a chemistry teacher</span><span>&#10003; Sign up in a minute</span></p>
        </div>
        <div className="min-w-0 scroll-mt-20" id="demo"><LiveDemo requested={demoRequested} onRequest={onTryDemo} /></div>
      </Container>
    </section>
  );
}
