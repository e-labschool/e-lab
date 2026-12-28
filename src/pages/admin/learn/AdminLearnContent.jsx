import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useLocation, useNavigationType, useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronRight, Plus, Loader2, FileText, Pencil, Trash2 } from "lucide-react";
import { getLearnCmsCurriculumTree } from "../../../data/learnCmsCurriculum.js";
import { listLessonsForTopic, reorderLessons } from "../../../lib/learnContentService.js";
import { useAuth } from "../../../context/AuthContext.jsx";
import { loadLearnDraft } from "../../../lib/learnAdminDraft.js";
import { CompactList, CompactRow } from "../../../components/admin/CompactRow.jsx";
import { useSessionState, sessionKey, readSession, writeSession } from "../../../lib/sessionState.js";
import { adminReturnState } from "../../../lib/adminNavigation.jsx";
import DeleteLearnLessonDialog from "../../../components/admin/DeleteLearnLessonDialog.jsx";
import Button from "../../../components/ui/Button.jsx";

export default function AdminLearnContent() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const location = useLocation();
  const navType = useNavigationType();
  const [params, setParams] = useSearchParams();
  const tree = useMemo(() => getLearnCmsCurriculumTree(), []);
  const memoryKey = user?.id ? sessionKey("admin", user.id, "learn-list") : null;
  const [remembered, setRemembered] = useSessionState(memoryKey, { topic: null, flow: "SL", open: [] }, {validate:v=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Array.isArray(v.open)&&v.open.every(x=>typeof x==="string")&&(v.topic===null||typeof v.topic==="string")&&["SL","HL"].includes(v.flow)});
  const requestedTopic = params.get("topic") || remembered.topic;
  const selectedTopic = tree.some(s => s.topics.some(t => t.subtopics.some(x => x.id === requestedTopic))) ? requestedTopic : null;
  const flowLevel = (params.get("flow") || remembered.flow) === "HL" ? "HL" : "SL";
  const selectedParent = tree.flatMap(s => s.topics).find(t => t.subtopics.some(x => x.id === selectedTopic))?.id;
  const openTopics = new Set(remembered.open || []);
  useEffect(() => {
    if (selectedParent) setRemembered(prev => ({ ...prev, topic: selectedTopic, flow: flowLevel, open: [...new Set([...(prev.open || []), selectedParent])] }));
  }, [selectedParent, selectedTopic, flowLevel]);
  const [welcomeLesson, setWelcomeLesson] = useState(undefined);
  const [welcomeError, setWelcomeError] = useState("");
  const [welcomeRetry, setWelcomeRetry] = useState(0);
  const [retry, setRetry] = useState(0);
  const reorderLock = useRef(false);
  const [reordering, setReordering] = useState(false);
  const [lessons, setLessons] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const root = useRef(null);
  const scrollKey = memoryKey && sessionKey(memoryKey, selectedTopic, flowLevel, "scroll");
  function setSelection(topic, flow) {
    setLoadError(""); setNotice("");
    setLessons(null);
    setRemembered(prev => ({ ...prev, topic, flow }));
    const q = new URLSearchParams(params);
    if (topic) q.set("topic", topic); else q.delete("topic");
    q.set("flow", flow);
    setParams(q, { replace: true, state: { adminReturned: true } });
  }
  const setSelectedTopic = topic => { if (topic !== selectedTopic) setSelection(topic, flowLevel); };
  const setFlowLevel = flow => { if (flow !== flowLevel) setSelection(selectedTopic, flow); };
  // Bare sidebar navigation can resume an in-progress draft, but a real
  // browser Back, filtered deep link or explicit return must show the list.
  useEffect(() => {
    if (!user?.id || navType !== "PUSH" || location.state?.adminReturned || params.has("topic") || params.has("flow")) return;
    const draft = loadLearnDraft(user.id);
    if (draft?.pageId) navigate(`/admin/learn-content/${draft.pageId}`, { replace: true, state: { adminReturn: `/admin/learn-content?topic=${encodeURIComponent(draft.formDraft?.parentTopic || selectedTopic || "")}&flow=${flowLevel}` } });
  }, [user?.id]);
  function openPage(to) {
    if (scrollKey) writeSession(scrollKey, root.current?.closest("main")?.scrollTop || 0);
    navigate(to, { state: adminReturnState(location) });
  }

  useEffect(() => {
    let live=true;setWelcomeLesson(undefined);setWelcomeError("");
    listLessonsForTopic("__welcome__").then(rows=>{if(live)setWelcomeLesson(rows[0]||null);})
      .catch(()=>{if(live)setWelcomeError("Could not load the welcome page.");});
    return()=>{live=false;};
  }, [user?.id,welcomeRetry]);

  useEffect(() => {
    if (!selectedTopic) return;
    let live = true;
    setLessons(null); setLoadError("");
    listLessonsForTopic(selectedTopic, flowLevel).then(rows => {
      if (!live) return;
      setLessons(flowLevel === "SL" ? rows.filter(lesson => String(lesson.level || "SL/HL").toUpperCase() !== "HL") : rows);
    }).catch(err => { if (live) { setLoadError(err.message || "Could not load lessons."); setLessons([]); } });
    return () => { live = false; };
  }, [selectedTopic, flowLevel, user?.id, retry]);
  useEffect(() => {
    if (lessons === null || !scrollKey) return;
    const main = root.current?.closest("main");
    const y = readSession(scrollKey, 0);
    if (main && Number.isFinite(y)) main.scrollTop = y;
  }, [lessons === null, scrollKey]);
  function toggleTopic(topicId) {
    setRemembered(prev => {
      const next = new Set(prev.open || []);
      if (next.has(topicId)) next.delete(topicId); else next.add(topicId);
      return { ...prev, open: [...next] };
    });
  }

  // Drag & drop reorder (CompactList reports from / to indexes; `to` is the final index).
  async function moveLessonTo(from, to) {
    if (reorderLock.current || !lessons || from === to || from < 0 || to < 0 || from >= lessons.length || to >= lessons.length) return;
    const next = [...lessons];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    reorderLock.current=true;
    setLessons(next);
    setReordering(true);setNotice("");setLoadError("");
    try {
      await reorderLessons(next.map((lesson) => lesson.id), flowLevel);
      const orderField = flowLevel === "HL" ? "display_order_hl" : "display_order_sl";
      setLessons(next.map((lesson, index) => ({ ...lesson, [orderField]: index + 1, ...(flowLevel === "SL" ? { display_order: index + 1 } : {}) })));
    } catch (err) {
      // Writes were separate requests; never present an optimistic rollback
      // as the saved order. Reload the authoritative list on partial failure.
      setNotice("The lesson order could not be fully saved. Reloading the saved order.");
      setRetry(n=>n+1);
    } finally {
      reorderLock.current=false;setReordering(false);
    }
  }

  const selectedMeta = selectedTopic && findTopicLabel(tree, selectedTopic);

  return (
    <div ref={root} className="mx-auto max-w-6xl px-4 py-7 md:px-6 md:py-10">
      {deleting && <DeleteLearnLessonDialog lesson={deleting} onClose={() => setDeleting(null)} onDeleted={id => { setLessons(prev => prev?.filter(l => l.id !== id) ?? []); setDeleting(null); setNotice("Lesson deleted."); }} />}
      {notice && <p role="status" className="mb-3 text-sm text-[var(--color-teal)]">{notice}</p>}

      <h1 className="font-display text-2xl font-semibold text-[var(--color-ink)]">Learn Content</h1>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Create and publish Student Learn lessons — changes go live immediately, no deployment needed.</p>
      <button type="button" onClick={() => openPage("/admin/learn-content/overview")} className="mt-3 inline-flex min-h-9 items-center rounded-md border border-[var(--color-line)] px-3 text-xs font-semibold text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]">Content overview, search and review</button>
      <button type="button" onClick={()=>openPage("/admin/learn-content/media")} className="ml-2 mt-3 inline-flex min-h-9 items-center rounded-md border border-[var(--color-line)] px-3 text-xs font-semibold text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]">Audio Studio & Video Library</button>

      <div className="mt-6 grid gap-5 md:grid-cols-[minmax(210px,260px)_minmax(0,1fr)]">
        <nav aria-label="Learn curriculum" className="space-y-3">
          <div className="mb-4 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Student Learn landing</p>
            <button type="button" disabled={welcomeLesson===undefined||reordering||!!deleting} onClick={() => welcomeLesson ? openPage(`/admin/learn-content/${welcomeLesson.id}`) : openPage(`/admin/learn-content/new?parentTopic=__welcome__`)} className="mt-1 w-full rounded-md px-2 py-2 text-left text-sm font-semibold text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]">Welcome Page</button>
            {welcomeError?<div className="px-2 pb-2 text-xs"><p role="alert" className="text-[var(--color-coral)]">{welcomeError}</p><button type="button" className="mt-1 font-semibold text-[var(--color-indigo)]" onClick={()=>setWelcomeRetry(n=>n+1)}>Retry</button></div>:welcomeLesson===undefined?<p role="status" className="px-2 pb-1 text-xs text-[var(--color-ink-soft)]">Loading…</p>:<p className="px-2 pb-1 text-[11px] text-[var(--color-ink-faint)]">Add your welcome message here. Students see a “Let’s learn!” button automatically.</p>}
          </div>
          {tree.map((section) => (
            <div key={section.id}>
              <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">{section.label}</p>
              {section.topics.map((topic) => (
                <div key={topic.id}>
                  <button type="button" onClick={() => toggleTopic(topic.id)} aria-expanded={topic.subtopics.length===1||openTopics.has(topic.id)} className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm font-medium text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/30">
                    <span><span className="mr-1.5 font-mono font-semibold text-[var(--color-ink)]">{topic.code}</span>{topic.label}</span>
                    {topic.subtopics.length > 1 && (openTopics.has(topic.id) ? <ChevronDown size={13} /> : <ChevronRight size={13} />)}
                  </button>
                  {(openTopics.has(topic.id) || topic.subtopics.length === 1) && (
                    <div className="ml-2 border-l border-[var(--color-line)] pl-2">
                      {topic.subtopics.map((subtopic) => (
                        <button
                          key={subtopic.id}
                          type="button"
                          onClick={() => setSelectedTopic(subtopic.id)} aria-current={selectedTopic===subtopic.id?"page":undefined} disabled={reordering || !!deleting}
                          className={`block w-full rounded-md px-2 py-1.5 text-left text-xs ${selectedTopic === subtopic.id ? "bg-[var(--color-indigo-soft)] font-medium text-[var(--color-indigo)]" : "text-[var(--color-ink-faint)] hover:bg-[var(--color-line)]/30"}`}
                        >
                          <span className="mr-1.5 font-mono font-semibold text-[var(--color-ink)]">{subtopic.code}</span>{subtopic.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </nav>

        <div>
          {!selectedTopic ? (
            <p className="text-sm text-[var(--color-ink-faint)]">Select a topic on the left to manage its lessons.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--color-ink)]">{selectedMeta}</h2>
                  <div className="mt-2 inline-flex rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-1" aria-label="Learn flow to arrange">
                    {[
                      ["SL", "SL flow"],
                      ["HL", "HL flow"],
                    ].map(([value, label]) => (
                      <button key={value} type="button" onClick={() => setFlowLevel(value)} aria-pressed={flowLevel===value} disabled={reordering || !!deleting} className={`rounded px-3 py-1.5 text-xs font-semibold ${flowLevel === value ? "bg-[var(--color-action-indigo)] text-white" : "text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/30"}`}>{label}</button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--color-ink-faint)]">SL flow contains shared/SL content only. HL flow contains all SL content plus HL-only lessons and can be ordered independently.</p>
                </div>
                <Button size="sm" disabled={lessons===null||!!loadError||reordering||!!deleting} onClick={() => openPage(`/admin/learn-content/new?parentTopic=${encodeURIComponent(selectedTopic)}`)}><Plus size={14} /> Create Lesson</Button>
              </div>

              {loadError ? (
                <div className="mt-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5"><p role="alert" className="text-sm text-[var(--color-coral)]">{loadError}</p><Button size="sm" variant="secondary" className="mt-3" onClick={()=>setRetry(n=>n+1)}>Retry loading lessons</Button></div>
              ) : lessons === null ? (
                <div className="mt-8 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-[var(--color-ink-faint)]" /></div>
              ) : lessons.length === 0 ? (
                <div className="mt-8 flex flex-col items-center gap-2 rounded-md border border-dashed border-[var(--color-line)] py-10 text-center">
                  <FileText size={20} className="text-[var(--color-ink-faint)]" />
                  <p className="text-sm text-[var(--color-ink-faint)]">No lessons yet.</p>
                  <Button size="sm" variant="secondary" onClick={() => openPage(`/admin/learn-content/new?parentTopic=${encodeURIComponent(selectedTopic)}`)}><Plus size={14} /> Create Lesson</Button>
                </div>
              ) : (
                <div className="mt-4 overflow-hidden rounded-md border border-[var(--color-line)]">
                  <div className="border-b border-[var(--color-line)] bg-[var(--color-line)]/10 px-4 py-2 text-xs text-[var(--color-ink-faint)]">
                    Drag lessons to change the {flowLevel} Student Learn order. New lessons are added at the bottom of both flows.{reordering ? " Saving order…" : ""}
                  </div>
                  <div className="p-1.5">
                    <CompactList onReorder={reordering||deleting?null:moveLessonTo} ariaLabel={`${flowLevel} lessons`} testId="lesson-list">
                      {lessons.map((lesson, index) => (
                        <CompactRow
                          key={lesson.id}
                          id={lesson.id}
                          index={index}
                          chip={{ label: (lesson.syllabus_codes && lesson.syllabus_codes[0]) || lesson.lesson_code || `#${index + 1}`, tone: lesson.level === "HL" ? "violet" : "indigo" }}
                          title={lesson.title}
                          onActivate={reordering?undefined:()=>openPage(`/admin/learn-content/${lesson.id}`)}
                          badges={[{ label: lesson.level === "HL" ? "HL only" : "SL + HL", tone: lesson.level === "HL" ? "violet" : "neutral" }, { label: lesson.status, tone: lesson.status === "published" ? "teal" : "neutral" }]}
                          actions={[{ key: "edit", label: `Edit ${lesson.title}`, icon: Pencil, tone: "primary", disabled:reordering, onClick: () => openPage(`/admin/learn-content/${lesson.id}`) }, { key: "delete", label: `Delete ${lesson.title}`, icon: Trash2, tone: "danger", disabled: reordering, onClick: () => setDeleting(lesson) }]}
                        />
                      ))}
                    </CompactList>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function findTopicLabel(tree, subtopicId) {
  for (const section of tree) {
    for (const topic of section.topics) {
      const subtopic = topic.subtopics.find((s) => s.id === subtopicId);
      if (subtopic) return `${subtopic.code} \u2014 ${subtopic.label}`;
    }
  }
  return subtopicId;
}
