import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route, Outlet } from "react-router-dom";
import "../../src/styles/index.css";
import DecksHome from "../../src/pages/teacher/DecksHome.jsx";
import DeckEditor from "../../src/pages/teacher/DeckEditor.jsx";
import Teach from "../../src/pages/teacher/Teach.jsx";
import AdminDecks from "../../src/pages/admin/AdminDecks.jsx";
import ResourceForm from "../../src/pages/admin/resources/ResourceForm.jsx";
import ClassPlanner from "../../src/pages/teacher/ClassPlanner.jsx";
import ClassPlanWorkspace from "../../src/pages/teacher/ClassPlanWorkspace.jsx";
import { useState } from "react";
import TopicPicker from "../../src/components/planner/TopicPicker.jsx";
import NewLessonByTopic from "../../src/pages/teacher/NewLessonByTopic.jsx";
import ReadyLesson from "../../src/pages/teacher/ReadyLesson.jsx";
import PresentClass from "../../src/pages/teacher/PresentClass.jsx";
import AdminTeacherResources from "../../src/pages/admin/TeacherResources.jsx";
import { AuthContext } from "../../src/context/AuthContext.jsx";
import CambridgeLearnHome from "../../src/components/learn/CambridgeLearnHome.jsx";
import DeckPresent from "../../src/pages/teacher/DeckPresent.jsx";
function PickerDemo() { const [v, setV] = useState([]); return <div className="mx-auto max-w-2xl p-4"><TopicPicker value={v} onChange={setV} /><pre data-testid="picked">{JSON.stringify(v)}</pre></div>; }
// Verification harness only (not part of the app build): the three deck pages without the sign-in gate.
const start = new URLSearchParams(location.search).get("at") || "/teacher/decks";
createRoot(document.getElementById("root")).render(
  <MemoryRouter initialEntries={[start]}>
    <Routes>
      <Route element={<Outlet context={{ subject: { label: "Chemistry" } }} />}><Route path="/teacher/teach" element={<Teach />} /></Route>
      <Route path="/admin/decks" element={<div className="p-4"><AdminDecks /></div>} />
      <Route path="/admin/decks/:deckId" element={<div className="p-4"><DeckEditor admin /></div>} />
      <Route path="/admin/decks/:deckId/present" element={<DeckPresent />} />
      <Route path="/admin/resource-form" element={<ResourceForm resource={null} onClose={() => {}} onSaved={() => {}} />} />
      <Route path="/admin/teacher-resources" element={<div className="p-4"><AdminTeacherResources /></div>} />
      <Route path="/student/learn" element={<AuthContext.Provider value={{ user: { id: "stu-1" }, profile: { curriculum: "Cambridge AS & A Level", level: "SL" } }}><CambridgeLearnHome /></AuthContext.Provider>} />
      <Route path="/picker" element={<PickerDemo />} />
      <Route path="/teacher/class-planner" element={<ClassPlanner />} />
      <Route path="/teacher/class-planner/:planId" element={<ClassPlanWorkspace />} />
      <Route path="/teacher/class-planner/new" element={<NewLessonByTopic />} />
      <Route path="/teacher/class-planner/:planId/ready" element={<ReadyLesson />} />
      <Route path="/teacher/class-planner/:planId/present" element={<PresentClass />} />
      <Route path="/interactives/:id" element={<div data-testid="sim-page">sim</div>} />
      <Route path="/teacher/decks" element={<div className="p-4"><DecksHome /></div>} />
      <Route path="/teacher/decks/:deckId" element={<div className="p-4"><DeckEditor /></div>} />
      <Route path="/teacher/decks/:deckId/present" element={<DeckPresent />} />
    </Routes>
  </MemoryRouter>);
