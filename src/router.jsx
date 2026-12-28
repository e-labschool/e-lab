import { lazy, Suspense } from "react";
import ELabLoader from "./components/ui/ELabLoader.jsx";
import { createBrowserRouter } from "react-router-dom";
import Shell from "./components/layout/Shell.jsx";
import { ImageLightboxProvider } from "./components/image-viewer/ImageLightbox.jsx";
import ProtectedRoute from "./components/auth/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import StudentClasses from "./pages/student/StudentClasses.jsx";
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
import SignedInHome from "./components/welcome/SignedInHome.jsx";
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

import { RoleIndexResume, LearnIndexResume } from "./lib/lastRoute.jsx";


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

// Admin and most teacher screens load on demand, so students and visitors never download them.
const AdminLayout = lazyWithChunkRefresh(() => import("./pages/admin/AdminLayout.jsx"), "AdminLayout");
const AdminDashboard = lazyWithChunkRefresh(() => import("./pages/admin/AdminDashboard.jsx"), "AdminDashboard");
const AdminResources = lazyWithChunkRefresh(() => import("./pages/admin/resources/AdminResources.jsx"), "AdminResources");
const AdminFolders = lazyWithChunkRefresh(() => import("./pages/admin/folders/AdminFolders.jsx"), "AdminFolders");
const AdminLearnContent = lazyWithChunkRefresh(() => import("./pages/admin/learn/AdminLearnContent.jsx"), "AdminLearnContent");
const LessonEditor = lazyWithChunkRefresh(() => import("./pages/admin/learn/LessonEditor.jsx"), "LessonEditor");
const MediaCatalogue = lazyWithChunkRefresh(() => import("./pages/admin/learn/MediaCatalogue.jsx"), "MediaCatalogue");
const ContentOverview = lazyWithChunkRefresh(() => import("./pages/admin/learn/ContentOverview.jsx"), "ContentOverview");
const AdminQuestionBank = lazyWithChunkRefresh(() => import("./pages/admin/questions/AdminQuestionBank.jsx"), "AdminQuestionBank");
const QuestionEditor = lazyWithChunkRefresh(() => import("./pages/admin/questions/QuestionEditor.jsx"), "QuestionEditor");
const ImportQuestions = lazyWithChunkRefresh(() => import("./pages/admin/questions/ImportQuestions.jsx"), "ImportQuestions");
const AdminUsers = lazyWithChunkRefresh(() => import("./pages/admin/users/AdminUsers.jsx"), "AdminUsers");
const AdminAccess = lazyWithChunkRefresh(() => import("./pages/admin/access/AdminAccess.jsx"), "AdminAccess");
const AdminSettings = lazyWithChunkRefresh(() => import("./pages/admin/settings/AdminSettings.jsx"), "AdminSettings");
const AdminBackupRestore = lazyWithChunkRefresh(() => import("./pages/admin/backup/AdminBackupRestore.jsx"), "AdminBackupRestore");
const TeachingDecksWorkspace = lazyWithChunkRefresh(() => import("./pages/admin/TeachingDecksWorkspace.jsx"), "TeachingDecksWorkspace");
const LibraryPresent = lazyWithChunkRefresh(() => import("./pages/teacher/LibraryPresent.jsx"), "LibraryPresent");
const AdminTeacherResources = lazyWithChunkRefresh(() => import("./pages/admin/TeacherResources.jsx"), "AdminTeacherResources");
const TeacherResources = lazyWithChunkRefresh(() => import("./pages/teacher/Resources.jsx"), "TeacherResources");
const ClassPlanWorkspace = lazyWithChunkRefresh(() => import("./pages/teacher/ClassPlanWorkspace.jsx"), "ClassPlanWorkspace");
const NewLessonByTopic = lazyWithChunkRefresh(() => import("./pages/teacher/NewLessonByTopic.jsx"), "NewLessonByTopic");
const ReadyLesson = lazyWithChunkRefresh(() => import("./pages/teacher/ReadyLesson.jsx"), "ReadyLesson");
const PresentClass = lazyWithChunkRefresh(() => import("./pages/teacher/PresentClass.jsx"), "PresentClass");
const DeckEditor = lazyWithChunkRefresh(() => import("./pages/teacher/DeckEditor.jsx"), "DeckEditor");
const DeckPresent = lazyWithChunkRefresh(() => import("./pages/teacher/DeckPresent.jsx"), "DeckPresent");
const ScheduleLibrarySession = lazyWithChunkRefresh(() => import("./pages/teacher/ScheduleLibrarySession.jsx"), "ScheduleLibrarySession");
const ClassPlanner = lazyWithChunkRefresh(() => import("./pages/teacher/ClassPlanner.jsx"), "ClassPlanner");
const TeacherProfilePage = lazyWithChunkRefresh(() => import("./pages/teacher/TeacherProfilePage.jsx"), "TeacherProfilePage");
const TeacherClasses = lazyWithChunkRefresh(() => import("./pages/teacher/TeacherClasses.jsx"), "TeacherClasses");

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

      // Content URLs retain their paths, but require a registered, active session.
      { path: "explore", element: <ProtectedRoute><Explore /></ProtectedRoute> },
      { path: "explore/:curriculumId", element: <ProtectedRoute><ExploreCurriculum /></ProtectedRoute> },
      { path: "topics", element: <ProtectedRoute><Topics /></ProtectedRoute> },
      { path: "topics/:conceptId", element: <ProtectedRoute><ConceptPage /></ProtectedRoute> },
      { path: "interactives", element: <ProtectedRoute><Interactives /></ProtectedRoute> },
      { path: "interactives/:interactiveId", element: <ProtectedRoute><InteractivePage /></ProtectedRoute> },
      { path: "teachers", element: <Teachers /> },
      { path: "about", element: <About /> },

      { path: "*", element: <NotFound /> },
    ],
  },
  {
    // Standalone simulations keep the focused layout, with the same sign-in gate.
    path: "/simulation/:simulationId",
    element: <ProtectedRoute><SimulationStandalonePage /></ProtectedRoute>,
  },
  {
    path: "/student",
    element: <StudentLayout />,
    children: [
      { index: true, element: <SignedInHome role="student" /> },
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
      { path: "classes", element: <StudentClasses /> },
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
        <Suspense fallback={pageFallback}><PresentClass  /></Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/admin/decks/:deckId/present",
    element: (
      <ProtectedRoute role="admin">
        <Suspense fallback={pageFallback}><DeckPresent  /></Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/teacher/lesson-library/:fileId/present",
    element: <ProtectedRoute role="teacher"><Suspense fallback={pageFallback}><LibraryPresent /></Suspense></ProtectedRoute>,
  },
  {
    path: "/admin/lesson-library/:fileId/present",
    element: <ProtectedRoute role="admin"><Suspense fallback={pageFallback}><LibraryPresent admin /></Suspense></ProtectedRoute>,
  },
  {
    path: "/teacher/decks/:deckId/present",
    element: (
      <ProtectedRoute role="teacher">
        <Suspense fallback={pageFallback}><DeckPresent  /></Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/teacher",
    element: <TeacherLayout />,
    children: [
      { index: true, element: <SignedInHome role="teacher" /> },
      { path: "teach", element: <TeacherTeach /> },
      { path: "decks/:deckId", element: <Suspense fallback={pageFallback}><DeckEditor  /></Suspense> },
      { path: "classes", element: <Suspense fallback={pageFallback}><TeacherClasses  /></Suspense> },
      { path: "class-planner", element: <Suspense fallback={pageFallback}><ClassPlanner  /></Suspense> },
      { path: "class-planner/library", element: <Suspense fallback={pageFallback}><ScheduleLibrarySession /></Suspense> },
      { path: "class-planner/new", element: <Suspense fallback={pageFallback}><NewLessonByTopic  /></Suspense> },
      { path: "class-planner/:planId", element: <Suspense fallback={pageFallback}><ClassPlanWorkspace  /></Suspense> },
      { path: "class-planner/:planId/ready", element: <Suspense fallback={pageFallback}><ReadyLesson  /></Suspense> },
      { path: "question-builder", element: <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><ELabLoader /></div>}><TeacherQBuilder /></Suspense> },
      { path: "simulations", element: <Suspense fallback={pageFallback}><SimulationsLibraryPage role="teacher" /></Suspense> },
      { path: "simulations/:simulationId", element: <Suspense fallback={pageFallback}><SimulationViewPage role="teacher" /></Suspense> },
      { path: "resources", element: <Suspense fallback={pageFallback}><TeacherResources  /></Suspense> },
      { path: "profile", element: <Suspense fallback={pageFallback}><TeacherProfilePage  /></Suspense> },
    ],
  },
  {
    path: "/admin",
    element: <Suspense fallback={pageFallback}><AdminLayout  /></Suspense>,
    children: [
      { index: true, element: <RoleIndexResume role="admin" fallbackElement={<Suspense fallback={pageFallback}><AdminDashboard  /></Suspense>} /> },
      { path: "learn-content", element: <Suspense fallback={pageFallback}><AdminLearnContent  /></Suspense> },
      { path: "learn-content/media", element: <Suspense fallback={pageFallback}><MediaCatalogue /></Suspense> },
      { path: "learn-content/overview", element: <Suspense fallback={pageFallback}><ContentOverview  /></Suspense> },
      { path: "learn-content/new", element: <Suspense fallback={pageFallback}><LessonEditor  /></Suspense> },
      { path: "learn-content/:pageId", element: <Suspense fallback={pageFallback}><LessonEditor  /></Suspense> },
      { path: "lesson-library", element: <Suspense fallback={pageFallback}><TeachingDecksWorkspace /></Suspense> },
      { path: "teacher-resources", element: <Suspense fallback={pageFallback}><AdminTeacherResources  /></Suspense> },
      { path: "decks", element: <Suspense fallback={pageFallback}><TeachingDecksWorkspace /></Suspense> },
      { path: "decks/:deckId", element: <Suspense fallback={pageFallback}><DeckEditor admin /></Suspense> },
      { path: "resources", element: <Suspense fallback={pageFallback}><AdminResources  /></Suspense> },
      { path: "folders", element: <Suspense fallback={pageFallback}><AdminFolders  /></Suspense> },
      { path: "question-bank", element: <Suspense fallback={pageFallback}><AdminQuestionBank  /></Suspense> },
      { path: "question-bank/new", element: <Suspense fallback={pageFallback}><QuestionEditor  /></Suspense> },
      { path: "question-bank/import", element: <Suspense fallback={pageFallback}><ImportQuestions  /></Suspense> },
      { path: "question-bank/:questionId", element: <Suspense fallback={pageFallback}><QuestionEditor  /></Suspense> },
      { path: "users", element: <Suspense fallback={pageFallback}><AdminUsers  /></Suspense> },
      { path: "access", element: <Suspense fallback={pageFallback}><AdminAccess  /></Suspense> },
      { path: "backup", element: <Suspense fallback={pageFallback}><AdminBackupRestore  /></Suspense> },
      { path: "simulations", element: <Suspense fallback={pageFallback}><AdminSimulations /></Suspense> },
      { path: "settings", element: <Suspense fallback={pageFallback}><AdminSettings  /></Suspense> },
    ],
  },
]);

export default router;
