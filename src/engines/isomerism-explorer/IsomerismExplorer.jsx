import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { FlaskConical, HelpCircle, Info, Presentation, X } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css"; // frame (.sd-frame*) rules shared by every dashboard-framed simulation
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import { stepClock } from "./lib/clock.js";
import { CATEGORIES, DEFAULT_INV, NAV, findCategory } from "./ui/nav.js";
import SideNav from "./ui/SideNav.jsx";
import { Btn, Popover } from "./ui/parts.jsx";
import { HELP, helpFor } from "./data/help.js";
const HELP_HAS = (k) => k in HELP;
import Intro from "./ui/inv/Intro.jsx";
import StructLab from "./ui/inv/StructLab.jsx";
import Tautomer from "./ui/inv/Tautomer.jsx";
import Conformational from "./ui/inv/Conformational.jsx";
import Geometrical from "./ui/inv/Geometrical.jsx";
import Optical from "./ui/inv/Optical.jsx";
import "./IsomerismExplorer.css";

// ISOMERISM EXPLORER -- Same Formula, Different Structures.  Two primary categories (Structural | Stereoisomerism); the side navigation lists the
// investigations of the selected category.  The chemistry lives in ./lib (pure, tested); the UI only presents it.  See docs/ISOMERISM_EXPLORER.md.
// No curriculum labels appear anywhere in this simulation's UI (checked by the tests).
const lab = (kind) => function Lab(props) { return <StructLab {...props} kind={kind} />; };
const INVESTIGATIONS = { intro: Intro, chain: lab("chain"), position: lab("position"), functional: lab("functional"), ring: lab("ring"), metamerism: lab("metamerism"), tautomerism: Tautomer, conformational: Conformational, geometrical: Geometrical, optical: Optical };
const ready = (id) => id in INVESTIGATIONS;

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [cat, setCat] = useSimulationSessionState("cat", CATEGORIES.some((c) => c.id === config?.category) ? config.category : "structural", (v) => v in NAV);
  const [inv, setInv] = useSimulationSessionState("inv", config?.investigation && ready(config.investigation) ? config.investigation : "intro", (v) => ready(v));
  const [sub, setSub] = useSimulationSessionState("sub", null, (v) => v === null || typeof v === "string");
  const [navOpen, setNavOpen] = useState(layout !== "narrow"); const [present, setPresent] = useState(false); const [pop, setPop] = useState(null);
  const hooks = useRef(null); const Inv = INVESTIGATIONS[inv] ?? Intro; const ctx = { reduced, present, layout, sub, setSub, hooks, dark };
  useEffect(() => { if (layout === "narrow") setNavOpen(false); }, [layout]);
  useEffect(() => { globalThis.__ISO_TEST = { state: () => ({ cat, inv, sub, present, layout }), inv: () => hooks.current, advance: (ms) => stepClock(ms) }; return () => { delete globalThis.__ISO_TEST; }; }, [cat, inv, sub, present, layout]);
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc); }, [present]);
  const pick = useCallback((id, s = null, done = false) => { setInv(id); setSub(s); setPop(null); if (layout === "narrow" && done) setNavOpen(false); }, [setInv, setSub, layout]);
  const pickCat = (c) => { const first = DEFAULT_INV[c]; const keep = findCategory(inv) === c && ready(inv); setCat(c); if (!keep) pick(ready(first) ? first : NAV[c].items.find((i) => ready(i.id))?.id ?? "intro"); };
  const h = HELP_HAS(`${inv}:${sub}`) ? helpFor(`${inv}:${sub}`) : helpFor(inv);
  return (
    <div ref={rootRef} className="iso-root elab-sim" data-testid="isomerism-explorer" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-inv={inv}>
      <header className="iso-header">
        <div className="iso-brand"><span className="iso-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="iso-title">Isomerism Explorer</h2><p className="iso-subtitle">Same Formula, Different Structures</p></div></div>
        <nav className="iso-cats" role="tablist" aria-label="Isomerism categories" data-testid="categories">
          {CATEGORIES.map((c) => (<button key={c.id} type="button" role="tab" aria-selected={cat === c.id} tabIndex={cat === c.id ? 0 : -1} className={"iso-cat" + (cat === c.id ? " is-on" : "")} data-testid={`cat-${c.id}`} onClick={() => pickCat(c.id)}
            onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const n = CATEGORIES[(CATEGORIES.findIndex((x) => x.id === c.id) + 1) % 2]; pickCat(n.id); requestAnimationFrame(() => document.querySelector(`[data-testid="cat-${n.id}"]`)?.focus()); } }}>{c.label}</button>))}
        </nav>
        <div className="iso-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={Info} onClick={() => setPop(pop === "info" ? null : "info")} on={pop === "info"} testId="info" label="More info">More info</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {pop && <Popover title={pop === "help" ? "How to use this investigation" : "More information"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{(pop === "help" ? h.help : h.info).map((t) => <li key={t}>{t}</li>)}</ul></Popover>}
      </header>
      <div className={"iso-main" + (navOpen || present ? "" : " nav-closed")}>
        {!present && <SideNav cat={cat} inv={inv} sub={sub} onPick={pick} open={navOpen} setOpen={setNavOpen} ready={ready} />}
        <Suspense fallback={<p className="iso-loading">Loading…</p>}><Inv key={inv} ctx={ctx} /></Suspense>
      </div>
    </div>);
}

// Registered under the id "isomerism-explorer"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function IsomerismExplorer({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Isomerism Explorer" subtitle="Same formula, different structures" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>);
}
export { lazy };
