import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import ProtectedRoute from "../auth/ProtectedRoute.jsx";
import Wordmark from "./Wordmark.jsx";
import AccountMenu from "../auth/AccountMenu.jsx";
import PortalHonours from "../badges/PortalHonours.jsx";
import SubjectSelector from "./SubjectSelector.jsx";
import { ArrowLeft } from "lucide-react";
import SiteSearch from "./SiteSearch.jsx";
import { useDisplaySettings } from "../../context/DisplaySettingsContext.jsx";
import CopyrightNotice from "./CopyrightNotice.jsx";
import "./portal.css";

// Exactly the same navigation component is mounted on the role's welcome
// page, lesson pages and all normal portal sections. Full-screen presenter
// and assessment-session routes intentionally remain distraction-free.
function TopTabBar({ tabs, role, subject }) {
  const navigate = useNavigate();
  const location = useLocation();
  const home = `/${role}`;
  const atHome = location.pathname.replace(/\/$/, "") === home;
  const back = () => { if ((window.history.state?.idx ?? 0) > 0) navigate(-1); else navigate(home); };
  return (
    <header className="portal-header" data-testid="portal-header" data-role={role}>
      <div className="portal-header-inner">
        <div className="portal-brand">
          <Wordmark to={home} homeLabel="e-Lab home" />
          <div className="portal-home-actions">
            <button type="button" onClick={back} disabled={atHome} aria-label="Go back" title="Back" className="portal-back"><ArrowLeft size={16} aria-hidden="true"/></button>
            <NavLink to={home} end aria-label="Home" title="Home" className={({isActive})=>`portal-home-icon ${isActive ? "is-active" : ""}`}>Home</NavLink>
          </div>
        </div>
        <nav className="portal-nav" aria-label={`${role} navigation`}>
          {tabs.map((tab) => <NavLink key={tab.to} to={tab.to} end={tab.end} data-tone={tab.tone} className={({isActive})=>`portal-tab portal-tone ${isActive ? "is-active" : ""}`}><tab.icon size={16} aria-hidden="true"/>{tab.label}</NavLink>)}
        </nav>
        <div className="portal-tools">
          <SiteSearch role={role}/>
          <SubjectSelector subject={subject}/><AccountMenu displaySettings/>{role==="student"&&<PortalHonours/>}
        </div>
      </div>
    </header>
  );
}

function AppSidebarLayout({ tabs, role, subject, programmeId, subjectId }) {
  const { settings } = useDisplaySettings();
  const layoutRef = useRef(null);
  // A responsive header may occupy two rows. Keep sticky Learn controls
  // below its actual height rather than behind it during scrolling.
  useEffect(() => {
    const layout = layoutRef.current;
    const header = layout?.querySelector(".portal-header");
    if (!header) return;
    const footer = layout.querySelector(":scope > footer");
    const sync = () => {
      const height = header.getBoundingClientRect().height;
      if (height > 0) layout.style.setProperty("--portal-header-height", height + "px");
      if (footer) layout.style.setProperty("--portal-footer-height", footer.getBoundingClientRect().height + "px");
    };
    sync();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    observer?.observe(header);
    if (footer) observer?.observe(footer);
    window.addEventListener("resize", sync);
    return () => { observer?.disconnect(); window.removeEventListener("resize", sync); };
  }, []);
  const displayClass = `elab-display-surface elab-text-${settings.textSize} elab-width-${settings.contentWidth} elab-lines-${settings.lineSpacing} elab-contrast-${settings.contrast}`;
  return (
    <div ref={layoutRef} className="portal-layout flex min-h-screen flex-col">
      <TopTabBar tabs={tabs} role={role} subject={subject} />
      <main className={`flex-1 bg-[var(--color-paper)] ${displayClass}`}>
        <Outlet context={{ subject, programmeId, subjectId }} />
      </main>
      <CopyrightNotice />
    </div>
  );
}

export default function ProtectedAppSidebarLayout({ role, ...rest }) {
  return <ProtectedRoute role={role}><AppSidebarLayout role={role} {...rest}/></ProtectedRoute>;
}
