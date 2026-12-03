import { lazy, Suspense } from "react";
import ELabLoader from "./components/ui/ELabLoader.jsx";
import { createBrowserRouter } from "react-router-dom";
import Shell from "./components/layout/Shell.jsx";
import { ImageLightboxProvider } from "./components/image-viewer/ImageLightbox.jsx";
import ProtectedRoute from "./components/auth/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Explore from "./pages/Explore.jsx";
import ExploreCurriculum from "./pages/ExploreCurriculum.jsx";
import Topics from "./pages/Topics.jsx";
import ConceptPage from "./pages/ConceptPage.jsx";
import Interactives from "./pages/Interactives.jsx";
import InteractivePage from "./pages/InteractivePage.jsx";
import SimulationStandalonePage from "./pages/SimulationStandalonePage.jsx";
import Teachers from "./pages/Teachers.jsx";
import About from "./pages/About.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import ForgotPasswordPage from "./pages/ForgotPasswordPage.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import NotFound from "./pages/NotFound.jsx";

import StudentLayout from "./pages/student/StudentLayout.jsx";
import CurriculumSubjectSelect from "./pages/student/CurriculumSubjectSelect.jsx";
import LearnLayout from "./components/learn/LearnLayout.jsx";
import LearnCmsHome from "./components/learn/LearnCmsHome.jsx";
import LearnLessonPage from "./components/learn/LearnLessonPage.jsx";
import SolveHome from "./pages/student/solve/SolveHome.jsx";
import StudentProgressPage from "./pages/student/StudentProgressPage.jsx";
import StudentProfilePage from "./pages/student/StudentProfilePage.jsx";
import ResourcesLanding from "./pages/student/resources/ResourcesLanding.jsx";
import ResourcesCategoryPage from "./pages/student/resources/CategoryPage.jsx";

import TeacherLayout from "./pages/teacher/TeacherLayout.jsx";
import TeacherTeach from "./pages/teacher/Teach.jsx";
import ClassPlanner from "./pages/teacher/ClassPlanner.jsx";
import ClassPlanWorkspace from "./pages/teacher/ClassPlanWorkspace.jsx";
import NewLessonByTopic from "./pages/teacher/NewLessonByTopic.jsx";
import ReadyLesson from "./pages/teacher/ReadyLesson.jsx";
import PresentClass from "./pages/teacher/PresentClass.jsx";
import DeckEditor from "./pages/teacher/DeckEditor.jsx";
import DeckPresent from "./pages/teacher/DeckPresent.jsx";
import AdminDecks from "./pages/admin/AdminDecks.jsx";
import AdminTeacherResources from "./pages/admin/TeacherResources.jsx";
import TeacherResources from "./pages/teacher/Resources.jsx";
import TeacherProfilePage from "./pages/teacher/TeacherProfilePage.jsx";

import AdminLayout from "./pages/admin/AdminLayout.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import { RoleIndexRedirect, RoleIndexResume, LearnIndexResume } from "./lib/lastRoute.jsx";
import AdminResources from "./pages/admin/resources/AdminResources.jsx";
import AdminFolders from "./pages/admin/folders/AdminFolders.jsx";
import AdminLearnContent from "./pages/admin/learn/AdminLearnContent.jsx";
import LessonEditor from "./pages/admin/learn/LessonEditor.jsx";
import ContentOverview from "./pages/admin/learn/ContentOverview.jsx";
import AdminQuestionBank from "./pages/admin/questions/AdminQuestionBank.jsx";
import QuestionEditor from "./pages/admin/questions/QuestionEditor.jsx";
import ImportQuestions from "./pages/admin/questions/ImportQuestions.jsx";
import AdminUsers from "./pages/admin/users/AdminUsers.jsx";
import AdminAccess from "./pages/admin/access/AdminAccess.jsx";
import AdminSettings from "./pages/admin/settings/AdminSettings.jsx";
import AdminBackupRestore from "./pages/admin/backup/AdminBackupRestore.jsx";


function lazyWithChunkRefresh(factory, key) {
  return lazy(async () => {
    const retryKey = `e-lab:chunk-refresh:${key}`;
    try {
      const module = await factory();
      try { sessionStorage.removeItem(retryKey); } catch { /* storage may be unavailable */ }
      return module;
    } catch (error) {
      const message = String(error?.message || error || "");
      const isChunkFetchError = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(message);
      let alreadyRetried = false;
      try { alreadyRetried = sessionStorage.getItem(retryKey) === "1"; } catch { /* storage may be unavailable */ }
      if (isChunkFetchError && !alreadyRetried && typeof window !== "undefined") {
        try { sessionStorage.setItem(retryKey, "1"); } catch { /* storage may be unavailable */ }
        window.location.reload();
        return new Promise(() => {});
      }
      throw error;
    }
  });
}

// Simulation library / viewer and the admin access screen are only needed once someone opens them, so they load as
// their own chunks and add nothing to the landing page's initial JavaScript.
const SimulationsLibraryPage = lazyWithChunkRefresh(() => import("./pages/shared/SimulationPages.jsx").then((m) => ({ default: m.SimulationsLibraryPage })), "simulations-library");
const SimulationViewPage = lazyWithChunkRefresh(() => import("./pages/shared/SimulationPages.jsx").then((m) => ({ default: m.SimulationViewPage })), "simulation-view");
const AdminSimulations = lazyWithChunkRefresh(() => import("./pages/admin/simulations/AdminSimulations.jsx"), "admin-simulations");
const pageFallback = <div className="flex min-h-[60vh] items-center justify-center"><ELabLoader /></div>;

// Q Builder pulls in PDF/Word export libraries (jsPDF, docx) that are only
// needed once a teacher actually opens it — lazy-loaded so those libraries
// never load on the rest of the site, same pattern already used for the
// interactive engines' component loaders in resources-registry.js.
const TeacherQBuilder = lazyWithChunkRefresh(() => import("./pages/teacher/QBuilder.jsx"), "teacher-question-builder");

// Challenge Builder/Session/Report pull in QuestionRenderer ->
// StimulusRenderer, which drags in every question-visual component the Q
// Builder uses (VSEPR diagrams, spectra, etc.) — lazy-loaded so that
// weight only loads when a student actually starts/resumes a challenge,
// not on every page view. SolveHome itself stays eager (it's the direct
// child of the main Solve route and has no such heavy dependency).
const ChallengeBuilder = lazyWithChunkRefresh(() => import("./pages/student/solve/ChallengeBuilder.jsx"), "challenge-builder");
const ChallengeSession = lazyWithChunkRefresh(() => import("./pages/student/solve/ChallengeSession.jsx"), "challenge-session");
const ChallengeReport = lazyWithChunkRefresh(() => import("./pages/student/solve/ChallengeReport.jsx"), "challenge-report");

// /student and /teacher are deliberately SEPARATE top-level route trees,
// not nested under the public Shell — StudentLayout/TeacherLayout render
// their own complete chrome (header, nav, account menu) via ProtectedRoute,
// so nesting them under Shell would double up the header. Shell (with the
// public Header/Footer) covers only the public site.
const router = createBrowserRouter([
  {
    path: "/",
    element: <Shell />,
    children: [
      { index: true, element: <Home /> },

      { path: "auth", element: <AuthPage /> },
      { path: "forgot-password", element: <ForgotPasswordPage /> },
      { path: "reset-password", element: <ResetPassword /> },

      // Canonical content routes — unchanged, still directly reachable.
      { path: "explore", element: <Explore /> },
      { path: "explore/:curriculumId", element: <ExploreCurriculum /> },
      { path: "topics", element: <Topics /> },
      { path: "topics/:conceptId", element: <ConceptPage /> },
      { path: "interactives", element: <Interactives /> },
      { path: "interactives/:interactiveId", element: <InteractivePage /> },
      { path: "teachers", element: <Teachers /> },
      { path: "about", element: <About /> },

      { path: "*", element: <NotFound /> },
    ],
  },
  {
    // Deliberately OUTSIDE Shell -- "Open in New Tab" opens a focused,
    // standalone simulation experience, not the public site chrome (full
    // header/nav/footer) wrapped around it. No role/auth gate: any e-Lab
    // simulation is already reachable unauthenticated via a Learn page
    // block, so this route mirrors that, just without the surrounding
    // chapter content. See PART 2/PART 8 of the simulation-controls brief
    // this route was added for.
    path: "/simulation/:simulationId",
    element: <SimulationStandalonePage />,
  },
  {
    path: "/student",
    element: <StudentLayout />,
    children: [
      { index: true, element: <RoleIndexResume role="student" fallbackElement={<CurriculumSubjectSelect />} /> },
      {
        path: "learn",
        element: <LearnLayout />,
        children: [
          { index: true, element: <LearnIndexResume fallbackElement={<LearnCmsHome />} /> },
          { path: ":conceptId", element: <LearnLessonPage /> },
        ],
      },
      { path: "solve", element: <SolveHome /> },
      { path: "solve/new", element: <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><ELabLoader /></div>}><ChallengeBuilder /></Suspense> },
      { path: "solve/:challengeId/report", element: <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><ELabLoader /></div>}><ChallengeReport /></Suspense> },
      { path: "simulations", element: <Suspense fallback={pageFallback}><SimulationsLibraryPage role="student" /></Suspense> },
      { path: "simulations/:simulationId", element: <Suspense fallback={pageFallback}><SimulationViewPage role="student" /></Suspense> },
      { path: "resources", element: <ResourcesLanding /> },
      { path: "resources/:categoryId", element: <ResourcesCategoryPage /> },
      { path: "progress", element: <StudentProgressPage /> },
      { path: "profile", element: <StudentProfilePage /> },
    ],
  },
  {
    // Deliberately OUTSIDE StudentLayout — a fresh top-level route with no
    // header, no nav tabs, no account menu, rather than StudentLayout's
    // chrome conditionally hidden. This is what actually makes "no normal
    // e-Lab navigation during an active challenge" true architecturally,
    // not just visually: there is no nav here to accidentally leave
    // reachable via a missed condition. Still protected the same way as
    // every other student route.
    path: "/student/solve/:challengeId",
    element: (
      <ProtectedRoute role="student">
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><ELabLoader /></div>}>
          <ImageLightboxProvider><ChallengeSession /></ImageLightboxProvider>
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    // Same reasoning as the Challenge session above — Present Class hides
    // the Teacher sidebar entirely, which only works architecturally by
    // living outside TeacherLayout, not via a conditionally-hidden nav.
    path: "/teacher/class-planner/:planId/present",
    element: (
      <ProtectedRoute role="teacher">
        <PresentClass />
      </ProtectedRoute>
    ),
  },
  {
    path: "/admin/decks/:deckId/present",
    element: (
      <ProtectedRoute role="admin">
        <DeckPresent />
      </ProtectedRoute>
    ),
  },
  {
    path: "/teacher/decks/:deckId/present",
    element: (
      <ProtectedRoute role="teacher">
        <DeckPresent />
      </ProtectedRoute>
    ),
  },
  {
    path: "/teacher",
    element: <TeacherLayout />,
    children: [
      { index: true, element: <RoleIndexRedirect role="teacher" fallback="/teacher/teach" /> },
      { path: "teach", element: <TeacherTeach /> },
      { path: "decks/:deckId", element: <DeckEditor /> },
      { path: "class-planner", element: <ClassPlanner /> },
      { path: "class-planner/new", element: <NewLessonByTopic /> },
      { path: "class-planner/:planId", element: <ClassPlanWorkspace /> },
      { path: "class-planner/:planId/ready", element: <ReadyLesson /> },
      { path: "question-builder", element: <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><ELabLoader /></div>}><TeacherQBuilder /></Suspense> },
      { path: "simulations", element: <Suspense fallback={pageFallback}><SimulationsLibraryPage role="teacher" /></Suspense> },
      { path: "simulations/:simulationId", element: <Suspense fallback={pageFallback}><SimulationViewPage role="teacher" /></Suspense> },
      { path: "resources", element: <TeacherResources /> },
      { path: "profile", element: <TeacherProfilePage /> },
    ],
  },
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      { index: true, element: <RoleIndexResume role="admin" fallbackElement={<AdminDashboard />} /> },
      { path: "learn-content", element: <AdminLearnContent /> },
      { path: "learn-content/overview", element: <ContentOverview /> },
      { path: "learn-content/new", element: <LessonEditor /> },
      { path: "learn-content/:pageId", element: <LessonEditor /> },
      { path: "teacher-resources", element: <AdminTeacherResources /> },
      { path: "decks", element: <AdminDecks /> },
      { path: "decks/:deckId", element: <DeckEditor admin /> },
      { path: "resources", element: <AdminResources /> },
      { path: "folders", element: <AdminFolders /> },
      { path: "question-bank", element: <AdminQuestionBank /> },
      { path: "question-bank/new", element: <QuestionEditor /> },
      { path: "question-bank/import", element: <ImportQuestions /> },
      { path: "question-bank/:questionId", element: <QuestionEditor /> },
      { path: "users", element: <AdminUsers /> },
      { path: "access", element: <AdminAccess /> },
      { path: "backup", element: <AdminBackupRestore /> },
      { path: "simulations", element: <Suspense fallback={pageFallback}><AdminSimulations /></Suspense> },
      { path: "settings", element: <AdminSettings /> },
    ],
  },
]);

export default router;
