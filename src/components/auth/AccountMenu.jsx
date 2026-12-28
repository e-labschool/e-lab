import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, ShieldCheck, ChevronRight, LogOut, Moon, SlidersHorizontal, Sun, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import { DisplaySettingsFields } from "../layout/DisplaySettingsButton.jsx";
import "./accountMenu.css";

function initialsFor(name, email) {
  if (name?.trim()) {
    const parts = name.trim().split(/\s+/);
    return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
  }
  return (email?.[0] ?? "?").toUpperCase();
}

function Appearance() {
  const { theme, setTheme } = useTheme();
  return <section className="account-appearance">
    <p className="account-menu-label">Appearance</p>
    <div className="account-theme-options" role="group" aria-label="Colour theme">
      <button type="button" aria-pressed={theme === "light"} onClick={() => setTheme("light")}><Sun size={15} aria-hidden="true"/> Light</button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}><Moon size={15} aria-hidden="true"/> Dark</button>
    </div>
  </section>;
}

// Keep personal and appearance controls together instead of filling the header.
export default function AccountMenu({ displaySettings = false }) {
  const { user, profile, signOut } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState("account");
  const ref = useRef(null);
  const avatarRef = useRef(null);
  const displayButtonRef = useRef(null);
  const backRef = useRef(null);

  const close = () => { setOpen(false); setPanel("account"); };
  useEffect(() => { close(); }, [location.pathname, location.search, location.hash]);
  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) close();
    }
    function handleKey(e) {
      if (e.key !== "Escape") return;
      if (panel === "display") { setPanel("account"); requestAnimationFrame(() => displayButtonRef.current?.focus()); }
      else { close(); avatarRef.current?.focus(); }
    }
    document.addEventListener("pointerdown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, panel]);
  useEffect(() => {
    if (open && panel === "display") backRef.current?.focus();
  }, [open, panel]);

  return (
    <div className="account-menu relative" ref={ref}>
      <button
        ref={avatarRef}
        type="button"
        onClick={() => { if (open) close(); else { setPanel("account"); setOpen(true); } }}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-action-indigo)] text-xs font-semibold text-white transition-transform hover:scale-105"
      >
        {initialsFor(profile?.full_name, user?.email)}
      </button>
      {open && (
        <div className="account-menu-popup" role="group" aria-label={panel === "display" ? "Display settings" : "Account options"}>
          {panel === "display" ? (
            <div className="account-display-panel">
              <button ref={backRef} type="button" className="account-menu-row account-display-back" onClick={() => { setPanel("account"); requestAnimationFrame(() => displayButtonRef.current?.focus()); }}><ArrowLeft size={16}/> Account</button>
              <p className="mb-1 font-semibold text-[var(--color-ink)]">Display settings</p>
              <p className="mb-4 text-xs text-[var(--color-ink-soft)]">Saved for this profile</p>
              <DisplaySettingsFields/>
            </div>
          ) : (
            <>
              <div className="account-menu-identity">
                <p className="truncate text-sm font-semibold text-[var(--color-ink)]">{profile?.full_name || "Your account"}</p>
                {profile?.role && <p className="text-xs capitalize text-[var(--color-ink-soft)]">{profile.role}</p>}
                <p className="truncate text-xs text-[var(--color-ink-soft)]">{user?.email}</p>
              </div>
              <Link to={`/${profile?.role ?? "student"}/profile`} onClick={close} className="account-menu-row"><UserRound size={16} aria-hidden="true"/> Profile</Link>
              {profile?.role==="admin"&&<Link to="/admin" onClick={close} className="account-menu-row"><ShieldCheck size={16}/> Admin console</Link>}
              <Appearance/>
              {displaySettings && <button ref={displayButtonRef} type="button" className="account-menu-row" onClick={() => setPanel("display")}><SlidersHorizontal size={16} aria-hidden="true"/> Display settings <ChevronRight size={15} className="ml-auto" aria-hidden="true"/></button>}
              <div className="account-signout"><button type="button" onClick={() => { close(); signOut(); }} className="account-menu-row"><LogOut size={16} aria-hidden="true"/> Sign out</button></div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
