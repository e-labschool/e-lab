import "../../styles/student-workspace.css";
import { clampLessonPage } from "../../lib/premiumWorkspace.js";
import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation, useNavigationType, Link } from "react-router-dom";
import { sessionKey } from "../../lib/sessionState.js";
import { useScrollRestoration } from "../../lib/scrollRestore.js";
import { ChevronLeft, ChevronRight, CheckCircle2, RotateCcw } from "lucide-react";
import { getPublishedLesson, listPublishedLessonMeta } from "../../lib/learnContentService.js";
import { getLearnCmsCurriculumTree } from "../../data/learnCmsCurriculum.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { saveUserScopedValue, loadUserScopedValue } from "../../lib/userScopedStorage.js";
import LearnBlockRenderer from "./LearnBlockRenderer.jsx";
import LearnBlocksLayout from "./LearnBlocksLayout.jsx";
import CheckYourUnderstanding from "./CheckYourUnderstanding.jsx";
import ELabLoader from "../ui/ELabLoader.jsx";
import { splitLearnReadingPages } from "../../lib/learnPagination.js";
import { useDisplaySettings } from "../../context/DisplaySettingsContext.jsx";
import { useLearningProgress } from "../../context/ProgressContext.jsx";
import { getConceptIdsForLessonCodes } from "../../lib/learn-tree.js";
import { filterBlocksForStudent, filterSyllabusCodesForStudent, lessonOrderValue, canStudentAccessQuestionLevel } from "../../lib/learnLevelAccess.js";
import { LessonModeNav, LessonMediaContent, useLessonMedia, RelatedPractise, relatedSimulations, lessonModeIds } from "./LessonMediaModes.jsx";
import { practiceTopicPath } from "../../lib/workspacePresentation.js";
import { useAccessConfig } from "../../lib/access/AccessConfigContext.jsx";
import CopyrightNotice from "../layout/CopyrightNotice.jsx";

/** Determines prev/next PUBLISHED lesson purely from parent topic +
 * display order + curriculum hierarchy — Admin never creates nav links
 * manually. If the current lesson is last in its topic, looks ahead to
 * the first published lesson of the next topic in curriculum order. */
function findAdjacentLessons(currentLesson, allLessons, tree, studentLevel) {
  // flatTopicIds must be SUBTOPIC ids in curriculum order — parent_topic
  // is always a subtopic id, never the higher-level topic/unit id. Using
  // topic-level ids here (the original bug) meant flatTopicIds.indexOf()
  // could never find a match, silently breaking "next topic" lookup too.
  const flatTopicIds = tree.flatMap((section) => section.topics.flatMap((t) => t.subtopics.map((s) => s.id)));
  const sameTopicLessons = allLessons
    .filter((l) => l.parent_topic === currentLesson.parent_topic)
    .sort((a, b) => lessonOrderValue(a, studentLevel) - lessonOrderValue(b, studentLevel) || a.id.localeCompare(b.id));
  const indexInTopic = sameTopicLessons.findIndex((l) => l.id === currentLesson.id);

  const prev = indexInTopic > 0 ? sameTopicLessons[indexInTopic - 1] : null;
  let next = indexInTopic < sameTopicLessons.length - 1 ? sameTopicLessons[indexInTopic + 1] : null;
  let nextIsNewTopic = false;

  if (!next) {
    const topicIndex = flatTopicIds.indexOf(currentLesson.parent_topic);
    for (let i = topicIndex + 1; i < flatTopicIds.length; i++) {
      const candidates = allLessons.filter((l) => l.parent_topic === flatTopicIds[i]).sort((a, b) => lessonOrderValue(a, studentLevel) - lessonOrderValue(b, studentLevel) || a.id.localeCompare(b.id));
      if (candidates.length > 0) {
        next = candidates[0];
        nextIsNewTopic = true;
        break;
      }
    }
  }

  return { prev, next, nextIsNewTopic };
}

export default function LearnLessonPage() {
  const { conceptId: pageId } = useParams(); // param name kept as conceptId — see LearnLayout.jsx
  const navigate = useNavigate();
  const location = useLocation();
  const navType = useNavigationType();
  // Reload / browser Back-Forward land on the same lesson and should reopen at
  // the saved scroll offset; a fresh navigation (sidebar click, Next lesson)
  // starts at the top. Live tab switches never get here: nothing remounts.
  const [restoreScroll] = useState(navType === "POP");
  const restoreScrollRef = useRef(restoreScroll);
  const { user, profile } = useAuth();
  const studentLevel = profile?.level;
  const { settings: displaySettings } = useDisplaySettings();
  const { openConcept, markConceptsCompleted, restartConcept, statusFor } = useLearningProgress();
  const [loadedLesson, setLesson] = useState(null);
  const lesson=loadedLesson?.scope===JSON.stringify([pageId,studentLevel,user?.id])?loadedLesson.data:null;
  const [retry,setRetry]=useState(0);
  const {catalogue} = useAccessConfig();
  const media = useLessonMedia(pageId,studentLevel,user?.id,{enabled:!!lesson && !lesson.locked && lesson.page.parent_topic!=="__welcome__"});
  const [allPublishedLessons, setAllPublishedLessons] = useState([]);
  const [adjacent, setAdjacent] = useState({ prev: null, next: null, nextIsNewTopic: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [contentPage, setContentPage] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState("");

  // Two genuinely different intents land on this same route, and they
  // must NOT be conflated (this was the actual bug): a NORMAL/RESUME
  // entry (opening Learn again, a sidebar click, a cross-reference link,
  // browser refresh) should reopen wherever this student last was inside
  // THIS lesson. A SEQUENTIAL entry — "Next Lesson" / "Previous Concept",
  // which follow curriculum order rather than the student's history — must
  // always land on a specific page of the destination lesson regardless
  // of any old remembered position there. The two "Previous Concept" /
  // "Next Lesson" buttons below are the ONLY call sites that set this
  // navigation state; sidebar links, search, topic-link blocks and every
  // resume/redirect route deliberately leave it unset, so they keep the
  // existing resume behaviour unchanged.
  //   learnNavIntent: "next" -> always the FIRST content page
  //   learnNavIntent: "prev" -> always the LAST content page
  //   (unset)               -> the student's remembered page, if any
  const learnNavIntent = location.state?.learnNavIntent;

  useEffect(() => {
    let live=true;const scope=JSON.stringify([pageId,studentLevel,user?.id]);
    setLoading(true);
    setError(null);setFinishError("");
    Promise.all([getPublishedLesson(pageId, studentLevel), listPublishedLessonMeta(studentLevel)])
      .then(([data, allLessons]) => {
        if(!live)return;
        if (!data?.page) throw new Error("This lesson isn't available.");
        setLesson({scope,data});
        setAllPublishedLessons(allLessons);
        setAdjacent(findAdjacentLessons(data.page, allLessons, getLearnCmsCurriculumTree(), studentLevel));

        if (learnNavIntent === "next") {
          // Sequential entry always starts a chapter from its beginning —
          // never restores a stale remembered position, and never skips
          // pages just because they were already marked complete on an
          // earlier visit.
          setContentPage(0);
        } else if (learnNavIntent === "prev") {
          // Symmetric case for "Previous Concept": always its LAST page.
          // The exact index depends on pagination, which is computed at
          // render time from the just-loaded blocks — Infinity is clamped
          // to `pages.length - 1` by the existing safePage logic below,
          // so this never needs to duplicate that pagination math here.
          setContentPage(Infinity);
        } else {
          // Normal/resume entry: reopen the last internal page the
          // student was on for THIS specific lesson, if remembered. If
          // Admin has since removed pages, the clamp below (safePage)
          // keeps this safe.
          const remembered = user?.id ? loadUserScopedValue(user.id, `learn:last-page:${pageId}`, 0) : 0;
          setContentPage(remembered);
        }
        if (user?.id&&!data.locked) saveUserScopedValue(user.id, "learn:last-lesson", pageId);
        if (restoreScrollRef.current) restoreScrollRef.current = false; else window.scrollTo({ top: 0, behavior: "auto" });
      })
      .catch((err) => {if(live)setError(err.message || "Couldn't load this lesson.");})
      .finally(() => {if(live)setLoading(false);});
    return()=>{live=false;};
    // learnNavIntent is read once per navigation to this pageId, not
    // tracked as a reactive dependency — the intent describes how THIS
    // visit began, and must not retrigger this effect on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, studentLevel, user?.id,retry]);

  const permittedSyllabusCodes = lesson?.page&&!lesson.locked ? filterSyllabusCodesForStudent((lesson.page.syllabus_codes?.length ? lesson.page.syllabus_codes : [lesson.page.lesson_code]), studentLevel) : [];
  const progressConceptIds = getConceptIdsForLessonCodes(permittedSyllabusCodes);
  useEffect(() => {
    for (const conceptId of progressConceptIds) openConcept(conceptId);
    // Only opening a different mapped lesson should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressConceptIds.join("|")]);

  // Keeps "last-visited" in sync with wherever the student actually ends
  // up, independent of HOW they got there — sequential Next/Previous
  // navigation resolves its own starting page on load (above) but must
  // still update this record, so a normal resume later reopens exactly
  // there (not some older remembered page). Also covers every page-button
  // click, so goToContentPage below doesn't need its own separate persist
  // call. Declared above the early returns (all hooks in this component
  // must run on every render, in the same order) and computes its own
  // safe page independently of the render-only `pages`/`safePage`
  // variables further down, which don't exist yet before `lesson` loads.
  useEffect(() => {
    if (!user?.id || !lesson || lesson.locked || loading) return;
    const blocks = filterBlocksForStudent(lesson.blocks, studentLevel);
    const pageCount = splitLearnReadingPages(blocks,lesson.page.parent_topic==="__welcome__").length;
    const safe = clampLessonPage(contentPage,pageCount);
    saveUserScopedValue(user.id, `learn:last-page:${pageId}`, safe);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, contentPage, lesson, studentLevel, user?.id,loading]);

  useScrollRestoration({
    key: sessionKey("scroll", "learn", user?.id||"anonymous",pageId, Number.isFinite(contentPage) ? contentPage : "last"),
    ready: !loading && Boolean(lesson),
    allow: restoreScroll,
    once: true,
  });

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><ELabLoader /></div>;
  if (error) return <div className="p-10 text-center text-sm"><p role="alert" className="text-[var(--color-coral)]">{error}</p><button className="sw-control mt-3" onClick={()=>setRetry(n=>n+1)}>Retry lesson</button></div>;
  if (!lesson) return <div className="flex min-h-[50vh] items-center justify-center"><ELabLoader/></div>;

  if(lesson.locked)return <section className="mx-auto mt-12 max-w-2xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-8 text-center"><span aria-hidden="true" className="text-3xl">🔒</span><h1 className="mt-3 text-2xl font-bold">{lesson.page.title}</h1><p className="mt-3 text-[var(--color-ink-soft)]">This topic is locked. Premium access unlocks the full lesson, linked practice and media.</p><button className="sw-control mt-4" onClick={()=>setRetry(n=>n+1)}>Check access again</button></section>;
  const isWelcome = lesson.page.parent_topic === "__welcome__";
  const curriculumTree = getLearnCmsCurriculumTree();
  const orderedTopicIds = curriculumTree.flatMap((section) => section.topics.flatMap((topic) => topic.subtopics.map((subtopic) => subtopic.id)));
  let firstLearningLesson = null;
  for (const topicId of orderedTopicIds) {
    const candidates = allPublishedLessons
      .filter((item) => item.parent_topic === topicId)
      .sort((a, b) => lessonOrderValue(a, studentLevel) - lessonOrderValue(b, studentLevel) || a.id.localeCompare(b.id));
    if (candidates.length) { firstLearningLesson = candidates[0]; break; }
  }
  const topicMeta = findTopicMeta(lesson.page.parent_topic);
  const visibleBlocks = filterBlocksForStudent(lesson.blocks, studentLevel);
  const visibleCheckQuestions = (lesson.checkQuestions || []).filter((item) => canStudentAccessQuestionLevel(studentLevel, item?.question?.level || item?.level || "SL/HL"));
  const simulations=relatedSimulations(catalogue,permittedSyllabusCodes,visibleBlocks);
  const wantedMode = new URLSearchParams(location.search).get("mode");
  const mode = !isWelcome && lessonModeIds.includes(wantedMode) ? wantedMode : "read";
  function changeMode(next) {
    const params = new URLSearchParams(location.search);
    if(next==="read")params.delete("mode");else params.set("mode",next);
    navigate({pathname:location.pathname,search:params.toString()?("?"+params.toString()):""},{replace:true,state:location.state});
    window.scrollTo({top:0,behavior:"auto"});
  }
  const hasCheck = visibleBlocks.some(b=>b.block_type==="check_understanding") && visibleCheckQuestions.length>0;
  const pages = splitLearnReadingPages(visibleBlocks,isWelcome);
  const safePage = clampLessonPage(contentPage,pages.length);
  const activePage = pages[safePage];
  const isFirstContentPage = safePage === 0;
  const isLastContentPage = safePage === pages.length - 1;

  function goToContentPage(nextPage) {
    const clamped = Math.max(0, Math.min(nextPage, pages.length - 1));
    setContentPage(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className={`sw-reader mx-auto w-full py-6 sm:py-10 ${displaySettings.contentWidth === "wide" ? "max-w-[1240px]" : "max-w-[980px]"} ${displaySettings.sideSpacing === "compact" ? "px-4 sm:px-5 lg:px-6" : displaySettings.sideSpacing === "roomy" ? "px-6 sm:px-10 lg:px-14" : "px-5 sm:px-8 lg:px-10"}`}>
      {topicMeta && (
        <p className="text-xs text-[var(--color-ink-faint)]">
          {topicMeta.sectionLabel} <ChevronRight size={11} className="inline" /> {topicMeta.topicLabel}
        </p>
      )}
      <p className="mt-1 font-mono text-xs font-semibold text-[var(--color-indigo)]">{lesson.page.lesson_code}</p>
      <h1 className="mt-1 font-content text-[2rem] leading-tight font-bold tracking-tight text-[var(--color-lesson-title)]">{lesson.page.title}</h1>

      {!isWelcome && <LessonModeNav mode={mode} onChange={changeMode}/>}
      {!isWelcome && media.error && mode!=="listen" && mode!=="watch" && <p className="mt-2 text-xs text-[var(--color-ink-soft)]">Audio/video catalogue unavailable. <button type="button" className="underline" onClick={media.retry}>Retry</button></p>}
      {mode==="listen"||mode==="watch"||mode==="explore"?<LessonMediaContent key={pageId+":"+mode} mode={mode} items={media.items} blocks={visibleBlocks} simulations={simulations} loading={media.loading} error={media.error} onRetry={media.retry}/>:null}
      {!isWelcome && <div hidden={mode!=="practise"} key={"practise:"+pageId}>
        {hasCheck ? <CheckYourUnderstanding pageId={pageId} checkQuestions={visibleCheckQuestions} progressConceptIds={progressConceptIds}/> :
          <p className="mt-5 rounded-xl border border-[var(--color-line)] p-5 text-sm text-[var(--color-ink-soft)]">No lesson check has been published for this chapter yet.</p>}
        <RelatedPractise lesson={lesson.page} allLessons={allPublishedLessons} active={mode==="practise"}/>
        <Link className="mt-5 inline-flex rounded-lg border border-[var(--color-line)] px-4 py-3 text-sm font-semibold text-[var(--color-indigo)]" to={practiceTopicPath((permittedSyllabusCodes[0]||lesson.page.lesson_code||"").match(/^[SR]\s*\d+\.\d+/i)?.[0]||"")}>More practice in the question bank <ChevronRight size={15}/></Link>
      </div>}
      {mode==="read" && <>
      {pages.length > 1 && (
        <div className="sw-page-nav mt-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--color-ink-soft)]">Page {safePage + 1} of {pages.length}</p>
            {activePage.label && <p className="mt-0.5 text-sm font-medium text-[var(--color-ink)]">{activePage.label}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Lesson pages">
            {pages.length>8?<select className="sw-control" aria-label="Choose lesson page" value={safePage} onChange={e=>goToContentPage(Number(e.target.value))}>{pages.map((p,index)=><option key={index} value={index}>Page {index+1}{p.label?" · "+p.label:""}</option>)}</select>:pages.map((_, index) => (
              <button key={index} type="button" onClick={() => goToContentPage(index)} aria-current={safePage === index ? "page" : undefined} className={`h-8 min-w-8 rounded-md px-2 text-xs font-semibold ${safePage === index ? "bg-[var(--color-action-indigo)] text-white" : "border border-[var(--color-line)] bg-[var(--color-paper-raised)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"}`}>
                {index + 1}
              </button>
            ))}
          </div>
          <div className="sw-reading-progress" aria-hidden="true"><span style={{width:`${(safePage+1)/pages.length*100}%`}}/></div>
        </div>
      )}

      <LearnBlocksLayout
        className="mt-6 elab-content"
        blocks={activePage.blocks}
        renderBlock={(block, { inCell }) =>
          block.block_type === "check_understanding" ? (
            <CheckYourUnderstanding key={block.id} pageId={pageId} checkQuestions={visibleCheckQuestions} progressConceptIds={progressConceptIds} />
          ) : (
            <LearnBlockRenderer key={block.id} block={block} inCell={inCell} />
          )
        }
      />

      {pages.length > 1 && (
        <div className="mt-8 flex flex-wrap gap-3 items-center justify-between border-t border-[var(--color-line)] pt-5">
          {!isFirstContentPage ? (
            <button type="button" onClick={() => goToContentPage(safePage - 1)} className="flex items-center gap-1 rounded-md border border-[var(--color-line)] px-3 py-2 text-sm font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">
              <ChevronLeft size={15} /> Previous Page
            </button>
          ) : <span />}
          {!isLastContentPage && (
            <button type="button" onClick={() => goToContentPage(safePage + 1)} className="flex items-center gap-1 rounded-md bg-[var(--color-action-indigo)] px-3 py-2 text-sm font-semibold text-white">
              Next Page <ChevronRight size={15} />
            </button>
          )}
        </div>
      )}

      {isWelcome && isLastContentPage && firstLearningLesson && (
        <div className="mt-8 flex justify-center border-t border-[var(--color-line)] pt-6">
          <button type="button" onClick={() => navigate(`/student/learn/${firstLearningLesson.id}`, { state: { learnNavIntent: "next" } })} className="inline-flex items-center gap-2 rounded-md bg-[var(--color-action-indigo)] px-6 py-3 text-base font-semibold text-white shadow-sm">Let’s learn! <ChevronRight size={17}/></button>
        </div>
      )}

      {!isWelcome && (isFirstContentPage || isLastContentPage) && (
        <div className="mt-5 border-t border-[var(--color-line)] pt-5">
          {isFirstContentPage && adjacent.prev && !isLastContentPage && (
            <button type="button" onClick={() => navigate(`/student/learn/${adjacent.prev.id}`, { state: { learnNavIntent: "prev" } })} className="flex items-center gap-1 text-sm font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">
              <ChevronLeft size={15} /> Previous Concept
            </button>
          )}

          {isLastContentPage && (
            <div className="rounded-lg border border-[var(--color-end-unit-border)] bg-[var(--color-end-unit-bg)] p-4 sm:p-5">
              <p className="text-sm font-semibold text-[var(--color-ink)]">End of this chapter</p>
              <p className="mt-1 text-xs text-[var(--color-ink-soft)]">Finish to record this lesson in Progress, restart from Page 1, or continue to the next published lesson.</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {hasCheck && <button type="button" onClick={()=>changeMode("practise")} className="flex items-center gap-1.5 rounded-md border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2 text-sm font-semibold text-[var(--color-indigo)]">Practise this chapter <ChevronRight size={15}/></button>}
                <button
                  type="button"
                  disabled={finishing || !progressConceptIds.length || progressConceptIds.every((id) => statusFor(id) === "completed")}
                  onClick={async () => {
                    setFinishError("");
                    setFinishing(true);
                    try {
                      await markConceptsCompleted(progressConceptIds);
                    } catch (err) {
                      console.error("Could not finish mapped Learn lesson", err);
                      setFinishError(err?.message || "Could not save completion. Please try again.");
                    } finally {
                      setFinishing(false);
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-md bg-[var(--color-end-unit-finish)] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--color-end-unit-finish-hover)] disabled:cursor-default disabled:opacity-70"
                >
                  <CheckCircle2 size={15} /> {finishing ? "Finishing…" : progressConceptIds.length && progressConceptIds.every((id) => statusFor(id) === "completed") ? "Finished ✓" : "Finish"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if(progressConceptIds.some(id=>statusFor(id)==="completed")&&!window.confirm("Restart this chapter and reset its completion status?"))return;
                    progressConceptIds.forEach((id) => restartConcept(id));
                    goToContentPage(0);
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--color-end-unit-secondary)] bg-[var(--color-end-unit-secondary)] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--color-end-unit-secondary-hover)]"
                >
                  <RotateCcw size={15} /> Restart Chapter
                </button>
                {adjacent.next && (
                  <button
                    type="button"
                    onClick={() => navigate(`/student/learn/${adjacent.next.id}`, { state: { learnNavIntent: "next" } })}
                    className="flex items-center gap-1.5 rounded-md border border-[var(--color-end-unit-next)] bg-[var(--color-end-unit-next)] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--color-end-unit-next-hover)]"
                  >
                    Next Lesson <ChevronRight size={15} />
                  </button>
                )}
              </div>
              {finishError && (
                <p role="alert" className="mt-3 text-xs font-medium text-[var(--color-coral)]">{finishError}</p>
              )}
              {!progressConceptIds.length && (
                <p className="mt-3 text-[11px] text-[var(--color-ink-faint)]">Progress tracking will activate when this lesson has at least one valid syllabus code selected in Admin.</p>
              )}
            </div>
          )}
        </div>
      )}

      </>}
      <CopyrightNotice variant="lesson" />
    </div>
  );
}

function findTopicMeta(topicId) {
  // topicId here is always a SUBTOPIC id (parent_topic) — must search
  // section.topics[].subtopics, not section.topics itself, or this
  // silently returns null and the breadcrumb renders nothing (the same
  // root confusion as the sidebar/adjacent-lesson bugs above).
  const tree = getLearnCmsCurriculumTree();
  for (const section of tree) {
    for (const topic of section.topics) {
      const subtopic = topic.subtopics.find((s) => s.id === topicId);
      if (subtopic) return { sectionLabel: section.label, topicLabel: subtopic.label };
    }
  }
  return null;
}
