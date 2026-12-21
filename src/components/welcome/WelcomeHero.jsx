import { Link } from "react-router-dom";
import { FlaskConical, GraduationCap, Presentation } from "lucide-react";
import Container from "../ui/Container.jsx";
import LiveDemo from "../homepage/LiveDemo.jsx";
import { roleEntry } from "../homepage/useLandingLinks.js";

export default function WelcomeHero({ demoRequested, onTryDemo }) {
  return (
    <section className="landing-hero" aria-labelledby="hero-title">
      <Container className="grid items-center gap-8 py-9 md:py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12 lg:py-10">
        <div className="min-w-0">
          <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--landing-blue)]">
            <FlaskConical size={21} aria-hidden="true" /> Making science interactive
          </p>
          <h1 id="hero-title" className="font-display text-[clamp(2.55rem,4.45vw,4.35rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[var(--landing-heading)]">
            See the science.<br /><span className="text-[var(--landing-blue)]">Understand it.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[clamp(1rem,1.35vw,1.2rem)] leading-[1.65] text-[var(--color-ink-soft)]">
            Explore science through visual lessons, interactive simulations, focused practice and classroom-ready resources.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link className="landing-action landing-student" to={roleEntry("student")}><GraduationCap size={21} aria-hidden="true" /> I’m a student</Link>
            <Link className="landing-action landing-teacher" to={roleEntry("teacher")}><Presentation size={20} aria-hidden="true" /> I’m a teacher</Link>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-[var(--color-ink-soft)]">
            <strong className="font-semibold text-[var(--landing-heading)]">IB Diploma Chemistry available</strong><span aria-hidden="true"> · </span>IGCSE &amp; A Level coming soon
          </p>
        </div>
        <div className="min-w-0 scroll-mt-24" id="demo"><LiveDemo requested={demoRequested} onRequest={onTryDemo} /></div>
      </Container>
    </section>
  );
}
