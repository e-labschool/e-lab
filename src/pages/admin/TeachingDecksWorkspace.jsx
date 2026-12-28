import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FolderTree, Presentation } from "lucide-react";
import LessonLibraryAdmin from "./LessonLibraryAdmin.jsx";
import AdminDecks from "./AdminDecks.jsx";

// Both entry URLs render the same workspace. Session packages use the existing
// protected Lesson Library storage and publish flow. The original editable
// master-deck editor remains available without copying or migrating anything.
export default function TeachingDecksWorkspace() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "editable" ? "editable" : "folders";
  const [visited, setVisited] = useState(() => new Set([view]));
  function select(next) {
    if (next === view) return;
    setVisited(previous => new Set([...previous, view, next]));
    setParams(previous => {
      const p = new URLSearchParams(previous);
      if (next === "editable") p.set("view", "editable"); else p.delete("view");
      return p;
    });
  }
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6" data-testid="teaching-decks-workspace">
      <header className="mb-5">
        <h1 className="font-display text-[28px] font-bold text-[var(--color-ink)]">Teaching Decks</h1>
        <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Upload once. Teachers can present a session immediately in Teach or schedule it in Class Planner.</p>
        <div role="group" aria-label="Teaching decks view" className="admin-workspace-tabs mt-4 flex flex-wrap">
          {[
            ["folders", "Session folders", FolderTree],
            ["editable", "Editable decks", Presentation]
          ].map(([id, label, Icon]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => select(id)}
              className="admin-workspace-tab">
              <Icon size={17} aria-hidden="true"/>{label}
            </button>
          ))}
        </div>
      </header>
      {(visited.has("folders") || view === "folders") && <div hidden={view !== "folders"}><LessonLibraryAdmin embedded/></div>}
      {(visited.has("editable") || view === "editable") && <div hidden={view !== "editable"}><AdminDecks embedded/></div>}
    </section>
  );
}
