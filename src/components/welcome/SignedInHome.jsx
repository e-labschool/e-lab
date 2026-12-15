import { Link } from "react-router-dom";
import { BookOpen, FlaskConical, PenLine, FolderOpen, TrendingUp, CalendarDays, FileEdit, Presentation } from "lucide-react";
import Container from "../ui/Container.jsx";

const STUDENT = [
  { to: "/student/learn", icon: BookOpen, title: "Continue learning", text: "Pick up your lessons where you left off.", tone: "indigo" },
  { to: "/student/simulations", icon: FlaskConical, title: "Try a simulation", text: "Change the variables and watch the chemistry respond.", tone: "teal" },
  { to: "/student/solve", icon: PenLine, title: "Practise questions", text: "Exam-style questions, marked SL or HL.", tone: "amber" },
  { to: "/student/progress", icon: TrendingUp, title: "My progress", text: "See what you have mastered and what needs another look.", tone: "violet" },
  { to: "/student/resources", icon: FolderOpen, title: "Practicals and resources", text: "Practicals, worksheets and revision sheets.", tone: "indigo" },
];
const TEACHER = [
  { to: "/teacher/class-planner", icon: CalendarDays, title: "Plan a lesson", text: "Choose syllabus statements and build the lesson.", tone: "indigo" },
  { to: "/teacher/question-builder", icon: FileEdit, title: "Build a question paper", text: "Pick topics, level and marks, then export with a mark scheme.", tone: "amber" },
  { to: "/teacher/simulations", icon: FlaskConical, title: "Use simulations", text: "Project one in class or set it as homework.", tone: "teal" },
  { to: "/teacher/teach", icon: Presentation, title: "Slides and decks", text: "Present, edit or build your own class decks.", tone: "violet" },
  { to: "/teacher/resources", icon: FolderOpen, title: "Worksheets and practicals", text: "Ready-to-use files for every session.", tone: "indigo" },
];
const TONES = { indigo: "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]", teal: "bg-[var(--color-teal-soft)] text-[var(--color-teal)]", amber: "bg-[var(--color-amber-soft)] text-[var(--color-amber)]", violet: "bg-[var(--color-violet-soft)] text-[var(--color-violet)]" };

/** The home page once someone is signed in: one clear heading and a link to each part of their area. */
export default function SignedInHome({ role, profile }) {
  const teacher = role === "teacher";
  const items = teacher ? TEACHER : STUDENT;
  const first = (profile?.full_name || "").trim().split(/\s+/).filter((w) => !/^(mr|mrs|ms|miss|dr|prof)\.?$/i.test(w))[0] || "";
  const course = [profile?.curriculum, profile?.level].filter(Boolean).join(" · ");
  return (
    <section aria-labelledby="home-title" className="py-10 md:py-14" data-signed-in-home={role}>
      <Container>
        <p className="text-sm font-medium text-[var(--color-ink-soft)]">{first ? `Welcome back, ${first}` : "Welcome back"}{course && !teacher ? ` · ${course}` : ""}</p>
        <h1 id="home-title" className="mt-2 font-display text-4xl font-bold tracking-tight text-[var(--color-ink)] md:text-5xl">{teacher ? "Start teaching" : "Start learning"}</h1>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ to, icon: Icon, title, text, tone }) => (
            <Link key={to} to={to} className="group rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-6 shadow-[0_8px_24px_-14px_rgba(20,30,80,0.3)] transition-all hover:-translate-y-0.5 hover:border-[var(--color-indigo)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-indigo)]">
              <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${TONES[tone]}`}><Icon size={22} aria-hidden="true" /></span>
              <h2 className="mt-4 font-display text-xl font-semibold text-[var(--color-ink)]">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-soft)]">{text}</p>
              <p className="mt-3 text-sm font-semibold text-[var(--color-indigo)]">Open &rarr;</p>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
