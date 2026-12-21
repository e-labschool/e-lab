import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ClipboardCheck, FlaskConical, GraduationCap, Presentation } from "lucide-react";
import Container from "../ui/Container.jsx";
import { roleEntry } from "../homepage/useLandingLinks.js";

const audience = [
  { role:"student", Icon:GraduationCap, title:"Understand, not just memorise", description:"Learn concepts through interactive lessons and simulations.", items:["Learn", "Simulations", "Assess"] },
  { role:"teacher", Icon:Presentation, title:"Your classroom, ready to go", description:"Open a lesson deck instantly or plan your next class.", items:["Lesson Library", "Class Planner", "Question Builder"] },
];
const features = [
  { Icon: BookOpen, title:"Learn at your own pace", description:"Structured lessons with clear explanations." },
  { Icon: FlaskConical, title:"Experiment and visualise", description:"Interactive models, graphs and experiments." },
  { Icon: ClipboardCheck, title:"Practise with confidence", description:"Topic-wise exam practice and progress." },
  { Icon: Presentation, title:"Teach with confidence", description:"Classroom-ready resources and class planning." },
];
export default function WelcomeStats() {
  return (
    <section aria-label="What e-Lab offers" className="landing-benefits">
      <Container className="grid gap-4 pb-8 pt-2 md:grid-cols-2">
        {audience.map(({role,Icon,title,description,items}) => (
          <Link key={role} to={roleEntry(role)} className={`landing-audience landing-audience-${role} group`}>
            <span className="landing-audience-icon"><Icon size={27} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold tracking-tight text-[var(--landing-heading)] sm:text-[1.4rem]">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-soft)]">{description}</p>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--color-ink-soft)]">
                {items.map(item => <li key={item} className="flex items-center gap-1.5"><span className="font-semibold text-[var(--color-teal)]" aria-hidden="true">✓</span>{item}</li>)}
              </ul>
            </div>
            <ArrowRight className="landing-audience-arrow hidden shrink-0 sm:block" size={18} aria-hidden="true" />
          </Link>
        ))}
      </Container>
      <div className="border-y border-[var(--color-line)]">
        <Container className="grid gap-5 py-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({Icon,title,description}) => (
            <div key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 shrink-0 text-[var(--landing-blue)]" size={25} aria-hidden="true" />
              <div><h3 className="font-semibold leading-snug text-[var(--landing-heading)]">{title}</h3><p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-soft)]">{description}</p></div>
            </div>
          ))}
        </Container>
      </div>
    </section>
  );
}
