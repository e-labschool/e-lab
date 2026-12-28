import { useAuth } from "../../context/AuthContext.jsx";
import { sessionKey, useSessionState } from "../../lib/sessionState.js";
import "../../styles/teacher-workspace.css";
import { useState, useEffect } from "react";
import { useOutletContext, Link, useNavigate } from "react-router-dom";
import { ArrowRight, Presentation, ChevronRight, Plus, Loader2 } from "lucide-react";
import { getAllResources } from "../../data/resources-registry.js";
import { getConcept } from "../../data/concepts/index.js";
import { syllabusById, sectionsForLevel, displayCode } from "../../lib/planner/syllabus.js";
import CurriculumSwitch, { useTeacherCurriculum } from "../../components/planner/CurriculumSwitch.jsx";
import { listClassPlans, createClassPlan, addLessonBlock, listLessonBlocks } from "../../lib/classPlannerService.js";
import DeckCards from "./DecksHome.jsx";
import BundleCards from "./BundleCards.jsx";
import LibraryBrowser from "../../components/lesson-library/LibraryBrowser.jsx";
import Container from "../../components/ui/Container.jsx";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import EmptyStatePanel from "../../components/ui/EmptyStatePanel.jsx";

const SECTION_ACCENT = { Structure: "#3654D6", Reactivity: "#C96A21", "AS Level": "#3654D6", "A Level": "#C96A21" };

// One navigator for every syllabus the planner knows (IB DP and Cambridge AS & A Level), built from the SAME syllabus data the
// Class Planner and Resources use (lib/planner/syllabus.js) so the three tabs always agree.
// "By syllabus" = the guide's own order (unit > topic); "By topic" = one searchable A-Z list of topic names.
function levelSections(syl, cur) {
  if (syl.id !== "cambridge-9701") return syl.sections;
  const want = sectionsForLevel(cur.level === "AS & A" ? null : cur.level === "AS" ? "AS" : "A");
  return syl.sections.filter((s) => want.includes(s.label));
}
export function topicList(sections) {
  return sections.flatMap((s) => s.units.flatMap((u) => u.subtopics.map((t) => ({ code: displayCode(t.code), rawCode: t.code, label: t.title, unit: u.title }))))
    .sort((x, y) => x.label.localeCompare(y.label));
}
function SyllabusNav({ sections, view, query, selected, onSelect }) {
  const [open, setOpen] = useState(null);
  if (view === "topic") {
    const q = query.trim().toLowerCase();
    const list = topicList(sections).filter((t) => !q || `${t.label} ${t.code} ${t.unit}`.toLowerCase().includes(q));
    return (
      <nav className="flex flex-col gap-0.5 text-sm" data-testid="teach-topic-list">
        {list.length === 0 && <p className="px-2 py-1 text-xs text-[var(--color-ink-faint)]">No topic matches.</p>}
        {list.map((t) => (
          <button key={t.rawCode} type="button" onClick={() => onSelect({ code: t.rawCode, label: t.label })}
            className={`rounded-md px-2 py-1.5 text-left text-[13px] ${selected?.code === t.rawCode ? "bg-[var(--color-indigo-soft)] font-medium text-[var(--color-indigo)]" : "text-[var(--color-ink-soft)] hover:bg-[var(--color-ink)]/5"}`}>
            {t.label} <span className="text-[11px] text-[var(--color-ink-faint)]">{t.code}</span>
          </button>))}
      </nav>);
  }
  return (
    <nav className="flex flex-col gap-3 text-sm" data-testid="teach-syllabus-tree">
      {sections.map((section) => (
        <div key={section.label}>
          <p className="px-1 text-xs font-semibold uppercase tracking-wide" style={{ color: SECTION_ACCENT[section.label] }}>{section.label}</p>
          <div className="mt-1 flex flex-col gap-0.5">
            {section.units.map((unit) => {
              const isOpen = open === unit.code;
              return (
                <div key={unit.code}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : unit.code)} aria-expanded={isOpen}
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[13px] text-[var(--color-ink-soft)] hover:bg-[var(--color-ink)]/5">
                    <ChevronRight size={11} className={`shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                    <span className="font-medium">{displayCode(unit.code)}</span> {unit.title}
                  </button>
                  {isOpen && (
                    <div className="ml-4 flex flex-col gap-0.5 border-l border-[var(--color-line)] pl-2">
                      {unit.subtopics.map((sub) => (
                        <button key={sub.code} type="button" onClick={() => onSelect({ code: sub.code, label: sub.title })}
                          className={`rounded-md px-2 py-1 text-left text-xs ${selected?.code === sub.code ? "bg-[var(--color-indigo-soft)] font-medium text-[var(--color-indigo)]" : "text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"}`}>
                          {displayCode(sub.code)} {sub.title}
                        </button>))}
                    </div>)}
                </div>);
            })}
          </div>
        </div>))}
    </nav>);
}

function LegacyTeach() {
  const { subject } = useOutletContext();
  const [selectedSubtopic, setSelectedSubtopic] = useState(null);
  const [cur, setCur] = useTeacherCurriculum(); // same remembered choice as Class Planner and Resources; starts from the teacher's profile curriculum
  const [view, setView] = useState("syllabus"); const [query, setQuery] = useState("");
  const syl = syllabusById(cur.id); const sections = levelSections(syl, cur);
  const [noDecks, setNoDecks] = useState(false);
  const teacherResources = getAllResources().filter((r) => r.audience === "teacher");

  const grouped = teacherResources.reduce((acc, resource) => {
    const primaryConcept = getConcept(resource.conceptIds[0]);
    const topicLabel = primaryConcept?.title ?? "General";
    if (!acc[topicLabel]) acc[topicLabel] = [];
    acc[topicLabel].push(resource);
    return acc;
  }, {});
  const topics = Object.entries(grouped);

  return (
    <Container className="py-8 md:py-10">
      <div className="max-w-2xl">
        <h1 className="elab-ui-page-title mt-1.5 font-display text-[32px] font-bold tracking-tight text-[var(--color-ink)]">
          Editable {subject.label} decks
        </h1>
        <p className="mt-2 text-[15px] text-[var(--color-ink-soft)]">
          Browse the full syllabus, or explore classroom-ready teaching experiences below.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        <div className="elab-ui-panel rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
          <CurriculumSwitch className="mb-3" value={cur} onChange={(c) => { setCur({ ...c }); setSelectedSubtopic(null); }} />
          <p className="mb-3 text-[11px] text-[var(--color-ink-faint)]" data-testid="igcse-note">Cambridge IGCSE (0620) is being added; pick it here when it appears.</p>
          <div className="mb-3 inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="group" aria-label="Browse by">
            {[["syllabus", "By syllabus"], ["topic", "By topic"]].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={view === k} data-testid={`teach-view-${k}`} onClick={() => setView(k)}
                className={`min-h-[40px] px-3 text-xs font-semibold ${view === k ? "bg-[#eaf1ff] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{l}</button>))}
          </div>
          {view === "topic" && <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search topics" aria-label="Search topics"
            className="elab-ui-field elab-ui-filter mb-3 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm" data-testid="teach-topic-search" />}
          <SyllabusNav sections={sections} view={view} query={query} selected={selectedSubtopic} onSelect={setSelectedSubtopic} />
        </div>

        <div>
          {selectedSubtopic ? (
            <div className="rounded-md border border-[var(--color-line)] p-6">
              <p className="text-base font-semibold text-[var(--color-ink)]">{displayCode(selectedSubtopic.code)} {selectedSubtopic.label}</p>
              <div className="mt-3"><BundleCards code={selectedSubtopic.code} /></div>
              <div className="mt-3"><DeckCards key={selectedSubtopic.code} code={selectedSubtopic.code} heading={false} onEmpty={setNoDecks} /></div>
              {noDecks && <p className="mt-2 text-sm text-[var(--color-ink-faint)]">Teaching decks for this topic will be added soon.</p>}
              <AddToClassButton subtopic={selectedSubtopic} />
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <BundleCards />
              <DeckCards />
              {topics.length === 0 && (
                <EmptyStatePanel icon={Presentation} title="Teaching experiences are on the way" description="Teacher-led simulations will appear here, organized by topic, as they're built." />
              )}
              {topics.map(([topicLabel, resources]) => (
                <div key={topicLabel}>
                  <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">{topicLabel}</h2>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {resources.map((resource) => (
                      <Link key={resource.id} to={`/interactives/${resource.id}`}>
                        <Card className="flex items-center justify-between gap-3 p-4 transition-colors hover:border-[var(--color-ink)]">
                          <div>
                            <p className="text-sm font-medium text-[var(--color-ink)]">{resource.title}</p>
                            {resource.subtitle && <p className="text-xs text-[var(--color-ink-faint)]">{resource.subtitle}</p>}
                          </div>
                          <span className="inline-flex items-center gap-1 text-sm text-[var(--color-indigo)]">
                            Open <ArrowRight size={14} />
                          </span>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Container>
  );
}

// The Teach -> Class Planner connection: a teacher never has to leave
// Teach, search for this same content again, and manually recreate it —
// they pick (or create) a plan right here, and a lesson block referencing
// this subtopic is added immediately.
function AddToClassButton({ subtopic }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open && plans === null) listClassPlans().then(setPlans);
  }, [open, plans]);

  async function addTo(planId) {
    const existing = await listLessonBlocks(planId);
    await addLessonBlock(planId, {
      position: existing.length, blockType: "Explain", title: `${subtopic.code} ${subtopic.label}`,
      content: { placeholder: true }, durationMinutes: 10, sourceType: "elab_teach", sourceRef: subtopic.code,
    });
    navigate(`/teacher/class-planner/${planId}`);
  }

  async function createAndAdd() {
    setCreating(true);
    const plan = await createClassPlan({ title: `${subtopic.code} ${subtopic.label}`, topicCode: subtopic.code, durationMinutes: 60 });
    await addTo(plan.id);
  }

  return (
    <div className="mt-4">
      <Button size="sm" onClick={() => setOpen((v) => !v)}><Plus size={13} /> Add to Class</Button>
      {open && (
        <div className="elab-ui-panel mx-auto mt-3 max-w-xs rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3 text-left">
          {plans === null ? (
            <div className="flex justify-center py-3"><Loader2 className="h-4 w-4 animate-spin text-[var(--color-ink-faint)]" /></div>
          ) : (
            <>
              {plans.slice(0, 4).map((p) => (
                <button key={p.id} type="button" onClick={() => addTo(p.id)} className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/20 hover:text-[var(--color-ink)]">
                  {p.title}
                </button>
              ))}
              <button type="button" onClick={createAndAdd} disabled={creating} className="mt-1 block w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]">
                {creating ? "Creating\u2026" : "+ Create New Class Plan"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Teach() {
  const {user}=useAuth();
  const [mode,setMode]=useSessionState(user?.id?sessionKey("teacher",user.id,"teach-mode"):null,"library",{validate:v=>v==="library"||v==="legacy"});
  return <>
    <Container className={mode==="library"?"pt-7 pb-8 tw-teach":"pt-7 tw-teach"}>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5"><div><h1 className="elab-ui-page-title font-display text-[32px] font-bold tracking-tight">Teaching Decks</h1><p className="mt-1 text-sm text-[var(--color-ink-soft)]">Choose a session and start teaching instantly.</p></div><Link to="/teacher/class-planner" className="tw-secondary">Class Planner <ArrowRight size={15}/></Link></div>
      <div className="tw-switch mb-4 flex flex-wrap gap-1" role="tablist" aria-label="Teaching library view">
        {[["library","Teaching library"],["legacy","Existing decks"]].map(([k,label])=><button key={k} type="button" role="tab" aria-selected={mode===k} onClick={()=>setMode(k)} className={`min-h-[44px] rounded-lg border px-4 text-sm font-semibold ${mode===k?"border-[var(--color-indigo)] bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>{label}</button>)}
      </div>
      {mode==="library"&&<LibraryBrowser />}
    </Container>
    {mode==="legacy"&&<LegacyTeach />}
  </>;
}
