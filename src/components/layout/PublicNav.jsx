import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, GraduationCap, Menu, Presentation, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import AccountMenu from "../auth/AccountMenu.jsx";
import PortalHonours from "../badges/PortalHonours.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import { roleEntry, scrollToId } from "../homepage/useLandingLinks.js";

// Public-site navigation + auth entry (rendered by Header on every public page).  Links: Simulations, Learn, For
// teachers, About, Log in, Create free account.  Signed-in students / teachers get their own area's Simulations / Learn
// links; everyone else gets the landing-page sections.  Auth routing is unchanged: plain links to /auth.
const linkCls = "rounded-md px-3 py-2 text-sm font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-indigo)]";

function useNavItems() {
  const { user, profile } = useAuth();
  const role = user ? profile?.role : null;
  if (role === "student") return [
    { label: "Learn", to: "/student/learn" }, { label: "Simulations", to: "/student/simulations" },
    { label: "Practise", to: "/student/solve" }, { label: "Progress", to: "/student/progress" },
  ];
  if (role === "teacher") return [
    { label: "Teach", to: "/teacher/teach" }, { label: "Class planner", to: "/teacher/class-planner" },
    { label: "Question builder", to: "/teacher/question-builder" }, { label: "Simulations", to: "/teacher/simulations" },
  ];
  return [{ label: "Explore", to: "/#how-it-works" }, { label: "Simulations", to: "/#demo" }];
}

// Curricula menu: IB is live; the others are shown but not clickable ("Coming soon") while IB launches first.
const CURRICULA_MENU = [
  { id: "ib-dp", label: "IB Diploma Chemistry", note: "SL and HL", live: true },
  { id: "cambridge-igcse", label: "Cambridge IGCSE", note: "Coming soon", live: false },
  { id: "cambridge-as-a-level", label: "AS & A Level", note: "Coming soon", live: false },
];
function CurriculaMenu({ onNavigate, stacked = false }) {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key=e=>{if(e.key==="Escape")setOpen(false);};
    document.addEventListener("pointerdown", close);document.addEventListener("keydown",key);
    return () => {document.removeEventListener("pointerdown", close);document.removeEventListener("keydown",key);};
  }, [open]);
  const ibTo = user && (profile?.role === "student" || profile?.role === "teacher") ? `/${profile.role}` : "/explore/ib-dp";
  const items = CURRICULA_MENU.map((c) => c.live
    ? <Link key={c.id} to={ibTo} onClick={() => { setOpen(false); onNavigate?.(); }} className="flex items-center justify-between gap-6 rounded-md px-3 py-2 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-indigo-soft)]"><span>{c.label}</span><span className="rounded-full bg-[var(--color-teal-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-teal)]">Live</span></Link>
    : <div key={c.id} aria-disabled="true" className="flex items-center justify-between gap-6 rounded-md px-3 py-2 text-sm text-[var(--color-ink-faint)]"><span>{c.label}</span><span className="text-[11px] font-semibold">{c.note}</span></div>);
  if (stacked) return <div className="flex flex-col"><p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Curricula</p>{items}</div>;
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className={`${linkCls} inline-flex items-center gap-1`}>Curricula <ChevronDown size={14} aria-hidden="true" /></button>
      {open && <div role="menu" className="absolute left-0 top-full z-50 mt-1 min-w-[260px] rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1.5 shadow-xl">{items}</div>}
    </div>
  );
}

function AuthControls({ onNavigate, stacked = false }) {
  const { isConfigured, user, profile, loadingSession } = useAuth();
  if (!isConfigured) return null;
  if (loadingSession) return <div className="h-8 w-8 animate-pulse rounded-full bg-[var(--color-line)]" />;
  if (user) return <div className="flex items-center gap-2">{profile?.role==="admin"&&<Link to="/admin" onClick={onNavigate} className="rounded-lg bg-[var(--color-action-indigo)] px-3 py-2 text-xs font-semibold text-white">Admin console</Link>}<AccountMenu /><PortalHonours/></div>;
  return (
    <div className={stacked ? "flex flex-col gap-2" : "flex items-center gap-2"}>
      <Link to="/auth" onClick={onNavigate} className="landing-action landing-signin landing-nav-action">Sign in</Link>
      <Link to={roleEntry("student")} onClick={onNavigate} className="landing-action landing-student landing-nav-action"><GraduationCap size={17} aria-hidden="true" /> I’m a student</Link>
      <Link to={roleEntry("teacher")} onClick={onNavigate} className="landing-action landing-teacher landing-nav-action"><Presentation size={17} aria-hidden="true" /> I’m a teacher</Link>
    </div>
  );
}

export default function PublicNav() {
  const { user } = useAuth();
  const items = useNavItems();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false),mobileButton=useRef(null),mobileMenu=useRef(null);
  useEffect(() => { setOpen(false); }, [location.pathname, location.hash]);
  useEffect(()=>{if(!open)return;const outside=e=>{if(!mobileButton.current?.contains(e.target)&&!mobileMenu.current?.contains(e.target))setOpen(false);};const escape=e=>{if(e.key==="Escape"){setOpen(false);mobileButton.current?.focus();}};document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};},[open]);

  function onItemClick(e, to) {
    setOpen(false);
    // Already on the landing page: scroll straight to the section (a repeated hash link would not re-trigger routing).
    if (to.startsWith("/#") && location.pathname === "/") {
      e.preventDefault();
      navigate(to);
      scrollToId(to.slice(2));
    }
  }

  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
        {items.map((it) => it.to.includes("#")
          ? <Link key={it.label} to={it.to} onClick={(e) => onItemClick(e, it.to)} className={linkCls}>{it.label}</Link>
          : <NavLink key={it.label} to={it.to} className={linkCls}>{it.label}</NavLink>)}
        <CurriculaMenu />
      </nav>
      <div className="flex items-center gap-2">
        {!user && <ThemeToggle />}
        <div className={user ? "" : "hidden xl:block"}><AuthControls /></div>
        <button ref={mobileButton} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="public-mobile-menu" aria-label={open ? "Close menu" : "Open menu"}
          className="rounded-md p-2 text-[var(--color-ink)] hover:bg-[var(--color-line)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-indigo)] xl:hidden">
          {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>
      {open && (
        <div ref={mobileMenu} id="public-mobile-menu" className="absolute inset-x-0 top-full border-b border-[var(--color-line)] bg-[var(--color-paper)] px-4 py-3 shadow-lg xl:hidden">
          <nav aria-label="Main (mobile)" className="flex flex-col">
            <CurriculaMenu stacked onNavigate={() => setOpen(false)} />
            {items.map((it) => <Link key={it.label} to={it.to} onClick={(e) => onItemClick(e, it.to)} className={`${linkCls} py-2.5`}>{it.label}</Link>)}
          </nav>
          {!user && <div className="mt-3 border-t border-[var(--color-line)] pt-3"><AuthControls stacked onNavigate={() => setOpen(false)} /></div>}
        </div>
      )}
    </>
  );
}
