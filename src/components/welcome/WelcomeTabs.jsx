import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../ui/Container.jsx";
import SimulationThumb from "../simulation-library/SimulationThumb.jsx";
import { getLiveSimulations } from "../../data/simulationCatalogue.js";
import { getAllConcepts } from "../../data/concepts/index.js";

// A short built-in sample for the preview only; real questions live in the question bank behind sign-in.
const SAMPLE_QUESTIONS = [
  { q: "Calculate the pH of 0.100 mol dm⁻³ ethanoic acid (Ka = 1.74 × 10⁻⁵).", marks: 3, level: "SL" },
  { q: "State why the boiling point of water is higher than that of hydrogen sulfide.", marks: 2, level: "SL" },
  { q: "Predict the shape and bond angle of SF₄ using VSEPR theory.", marks: 2, level: "HL" },
  { q: "Explain why increasing temperature increases the rate of a reaction.", marks: 3, level: "SL" },
];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function Row({ n, tone, title, text, to, cta, children, flip }) {
  const tones = { indigo: "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]", amber: "bg-[#FBEEE0] text-[#C96A21]", teal: "bg-[#E1F1EE] text-[#2B7A6E]", violet: "bg-[#EEE6F7] text-[#7A4FB0]" };
  return (
    <div className="grid items-center gap-6 border-b border-[var(--color-line)] py-8 last:border-b-0 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-10">
      <div className={`min-w-0 ${flip ? "md:order-2" : ""}`}>
        <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold ${tones[tone]}`}>{n}</span>
        <h3 className="mt-3 font-display text-2xl font-semibold text-[var(--color-ink)]">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--color-ink-soft)]">{text}</p>
        <Link to={to} className="mt-3 inline-block text-sm font-semibold text-[var(--color-indigo)] hover:underline">{cta} &rarr;</Link>
      </div>
      <div className="min-w-0 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 shadow-[0_10px_30px_-14px_rgba(20,30,80,0.25)]">{children}</div>
    </div>
  );
}

export default function WelcomeTabs() {
  const [role, setRole] = useState("student");
  const sim = useMemo(() => pick(getLiveSimulations()), []);
  const concept = useMemo(() => pick(getAllConcepts()), []);
  const q = useMemo(() => pick(SAMPLE_QUESTIONS), []);
  const join = `/auth?role=${role}&tab=create-account`;
  const tab = (id, label) => (
    <button type="button" role="tab" aria-selected={role === id} onClick={() => setRole(id)} data-role-tab={id}
      className={`rounded-full px-6 py-2.5 text-sm font-semibold transition-colors ${role === id ? "bg-[var(--color-action-indigo)] text-white shadow" : "text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"}`}>{label}</button>
  );
  return (
    <section id="how-it-works" aria-labelledby="tabs-title" className="scroll-mt-20 py-12 md:py-16">
      <Container>
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-[var(--color-indigo)]">See what you get</p>
        <h2 id="tabs-title" className="mt-2 text-center font-display text-3xl font-bold text-[var(--color-ink)] md:text-4xl">One platform. Two ways to use it.</h2>
        <div role="tablist" aria-label="I am a" className="mx-auto mt-6 flex w-fit gap-1 rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1">{tab("student", "I am a student")}{tab("teacher", "I am a teacher")}</div>

        {role === "student" ? (
          <div className="mt-6" data-panel="student">
            <Row n="1" tone="indigo" title="Try a simulation" text="Change the variables, watch the particles respond and see the graph move. Sign in to start experimenting." to="/student/simulations" cta="Open simulations">
              <SimulationThumb id={sim.id} src={sim.thumbnail} label={sim.label} className="max-h-[300px] rounded-lg" />
              <p className="mt-3 text-sm font-semibold text-[var(--color-ink)]">{sim.label}</p>
            </Row>
            <Row n="2" tone="amber" title="Learn the content" text="Clear lessons that follow the syllabus, with the simulation right beside the idea." to="/student/learn" cta="Start learning" flip>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Today&rsquo;s topic</p>
              <p className="mt-1 font-display text-xl font-semibold text-[var(--color-ink)]">{concept.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">{concept.description}</p>
            </Row>
            <Row n="3" tone="teal" title="Practise exam questions" text="Exam-style questions with mark schemes, marked SL or HL so you only see what you need." to="/student/solve" cta="Practise now">
              <span className="rounded-full bg-[var(--color-indigo-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-indigo)]">{q.level}</span> <span className="text-xs text-[var(--color-ink-faint)]">[{q.marks} marks]</span>
              <p className="mt-2 text-[15px] font-medium text-[var(--color-ink)]">{q.q}</p>
            </Row>
            <Row n="4" tone="violet" title="Track your progress" text="See what you have mastered and what needs another look. It updates as you learn." to="/student/progress" cta="See my progress" flip>
              <img src="/landing/progress.webp" alt="Student progress dashboard" loading="lazy" className="w-full rounded-lg" />
            </Row>
          </div>
        ) : (
          <div className="mt-6" data-panel="teacher">
            <Row n="1" tone="indigo" title="Open a ready-to-teach lesson or plan ahead" text="Open the Lesson Library to teach instantly, or schedule a session using Class Planner." to="/teacher/teach" cta="Open Teach">
              <img src="/landing/teacher-simulations.webp" alt="Teacher simulation library" loading="lazy" className="w-full rounded-lg" />
            </Row>
            <Row n="2" tone="amber" title="Build question papers" text="Choose topics, level and marks, then export a ready paper with its mark scheme." to="/teacher/question-builder" cta="Open the question builder" flip>
              <img src="/landing/assess.webp" alt="Question builder" loading="lazy" className="w-full rounded-lg" />
            </Row>
            <Row n="3" tone="teal" title="Use simulations in class" text="Project a simulation, or set one as homework. Every simulation shows live readings." to="/teacher/simulations" cta="Browse simulations">
              <SimulationThumb id={sim.id} src={sim.thumbnail} label={sim.label} className="max-h-[300px] rounded-lg" />
              <p className="mt-3 text-sm font-semibold text-[var(--color-ink)]">{sim.label}</p>
            </Row>
          </div>
        )}
        <div className="mt-8 text-center"><Link to={join} className="inline-flex rounded-lg bg-[var(--color-action-indigo)] px-6 py-3 text-[15px] font-semibold text-white shadow hover:brightness-110">{role === "student" ? "Start learning free" : "Start teaching free"} &rarr;</Link></div>
      </Container>
    </section>
  );
}
