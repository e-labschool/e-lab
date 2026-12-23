import "../../styles/student-workspace.css";
import { useState, useEffect, useRef } from "react";
import { Outlet, Link, Navigate, useParams, useOutletContext } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import CurriculumSidebar from "./LearnCmsSidebar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { isIgcseProfile } from "../../data/signupProfile.js";
import { isCambridgeProfile } from "../../lib/cambridgeStudent.js";
import { usePreferences } from "../../context/PreferencesContext.jsx";

// Desktop: a 260px collapsible sidebar that slides out (not just fades) —
// fast, subtle animation per the brief. Tablet: same, just narrower.
// Mobile: the sidebar becomes a full slide-in drawer instead of ever
// permanently occupying width. Collapse preference persists for signed-in
// students via usePreferences; signed-out visitors just keep it for the
// session (component state).
export default function LearnLayout() {
  const { conceptId } = useParams();
  const { subject } = useOutletContext();
  const { sidebarCollapsed: savedSidebarCollapsed, setSidebarCollapsed } = usePreferences();
  const [sidebarCollapsed, setLocalSidebarCollapsed] = useState(savedSidebarCollapsed);
  useEffect(() => setLocalSidebarCollapsed(savedSidebarCollapsed), [savedSidebarCollapsed]);
  const toggleSidebar = () => { const next = !sidebarCollapsed; setLocalSidebarCollapsed(next); setSidebarCollapsed(next); };
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawer=useRef(null);
  useEffect(()=>{setMobileOpen(false);},[conceptId]);
  useEffect(()=>{const el=drawer.current;if(!el)return;if(mobileOpen&&!el.open)el.showModal();else if(!mobileOpen&&el.open)el.close();},[mobileOpen]);
  useEffect(()=>{const mq=window.matchMedia("(min-width:768px)");const close=()=>{if(mq.matches)setMobileOpen(false);};mq.addEventListener("change",close);return()=>mq.removeEventListener("change",close);},[]);
  const basePath = "/student/learn";
  const { profile } = useAuth();
  // AS & A Level students have no IB lesson tree: they get the 9701 topic page on its own
  if (isIgcseProfile(profile)) return <section className="mx-auto max-w-3xl px-6 py-14"><h1 className="font-display text-3xl font-bold text-[var(--color-ink)]">Cambridge IGCSE Chemistry</h1><p className="mt-3 text-[var(--color-ink-soft)]">IGCSE lessons are planned. Explore the interactive science simulations while this curriculum is being prepared.</p><Link to="/student/simulations" className="mt-5 inline-flex rounded-lg bg-[var(--color-action-indigo)] px-4 py-3 font-semibold text-white">Explore simulations</Link></section>;
  if (isCambridgeProfile(profile)) return conceptId ? <Navigate to="/student/learn" replace/> : <Outlet context={{ subject, basePath }} />;

  return (
    <div className="sw-learn relative flex min-h-[calc(100vh-4rem)]">
      {/* Desktop/tablet collapsible panel */}
      <aside
        className={`sticky hidden shrink-0 self-start overflow-hidden border-r border-[var(--color-line)] bg-[var(--color-paper)] transition-[width] duration-200 ease-out md:block ${
          sidebarCollapsed ? "w-0 border-r-0" : "w-[260px]"
        }`}
        style={{top:"var(--portal-header-height, 64px)",height:"calc(100vh - var(--portal-header-height, 64px))"}}
      >
        <div inert={sidebarCollapsed?true:undefined} className="h-full w-[260px] overflow-y-auto overscroll-contain px-3 py-5">
          <CurriculumSidebar activeConceptId={conceptId} basePath={basePath} />
        </div>
      </aside>

      {/* Collapse/reopen edge button — desktop/tablet only */}
      <button
        type="button"
        onClick={toggleSidebar}
        aria-expanded={!sidebarCollapsed} aria-label={sidebarCollapsed ? "Show curriculum panel" : "Hide curriculum panel"}
        style={{top:"calc(var(--portal-header-height, 64px) + 10px)"}}
        className="sticky hidden h-8 w-8 shrink-0 -translate-x-1/2 items-center justify-center self-start rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] text-[var(--color-ink-faint)] shadow-sm hover:text-[var(--color-ink)] md:flex"
      >
        {sidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
      </button>

      <dialog ref={drawer} className="sw-topics-drawer md:hidden" aria-label="Lesson topics" onCancel={()=>setMobileOpen(false)} onClose={()=>setMobileOpen(false)} onClick={e=>{if(e.target===e.currentTarget)setMobileOpen(false);}}>
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-4 py-3"><h2 className="font-semibold">Topics</h2><button type="button" className="sw-control" aria-label="Close topics" onClick={()=>setMobileOpen(false)}><X size={18}/></button></div>
        {mobileOpen&&<div className="p-3" onClick={e=>{if(e.target.closest?.("a[href]"))setMobileOpen(false);}}><CurriculumSidebar activeConceptId={conceptId} basePath={basePath}/></div>}
      </dialog>
      <div className="min-w-0 flex-1">
        <div className="sw-mobile-topics md:hidden"><button type="button" className="sw-control" aria-expanded={mobileOpen} onClick={()=>setMobileOpen(true)}><PanelLeftOpen size={18}/> Topics</button></div>
        <Outlet context={{ subject, basePath }} />
      </div>
    </div>
  );
}
