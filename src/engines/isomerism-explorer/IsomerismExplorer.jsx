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
import { findCategory } from "./ui/nav.js";
import { LEARN_ITEMS, PENDING, itemIndex } from "./ui/learnItems.js";
import Explore from "./ui/Explore.jsx";
import { ModeSwitch, LearnList, NextBar } from "../shared-learn-explore/index.js";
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

// ISOMERISM EXPLORER -- Same Formula, Different Structures.  A compact Learn | Explore switch (default Explore: a blank canvas and a tray of molecules); Learn has a left list
// with ONE investigation per button (structural first, then stereoisomerism).  The chemistry lives in ./lib (pure, tested); the UI only presents it.  See docs/ISOMERISM_EXPLORER.md.
// No curriculum labels appear anywhere in this simulation's UI (checked by the tests).
const lab = (kind) => function Lab(props) { return <StructLab {...props} kind={kind} />; };
const INVESTIGATIONS = { intro: Intro, chain: lab("chain"), position: lab("position"), functional: lab("functional"), ring: lab("ring"), metamerism: lab("metamerism"), tautomerism: Tautomer, conformational: Conformational, geometrical: Geometrical, optical: Optical };
const ready = (id) => id in INVESTIGATIONS;
const EXPLORE_HELP = { help: ["Drag a molecule tile from the tray onto the blank canvas (or press Enter on it). Add as many as you like.", "Select a molecule: its round turn handle spins just that molecule when you drag it, and the bin removes just that molecule.", "Drag a molecule's body to move it. Drag empty space to orbit the camera; scroll or pinch to zoom; Reset view puts the camera back.", "The line under the canvas names each molecule and says how the molecules relate (same molecule, mirror images, structural isomers ...)."], info: ["Names and formulae are derived from each structure; mirror-image and same-molecule checks compare the stereochemistry, not the way a molecule happens to be turned.", "Switch to Learn for guided investigations; the canvas is kept exactly as you left it."] };

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [mode, setMode] = useSimulationSessionState("mode", config?.mode === "learn" ? "learn" : "explore", (v) => v === "learn" || v === "explore");
  const [inv, setInv] = useSimulationSessionState("inv", config?.investigation && ready(config.investigation) ? config.investigation : "intro", (v) => ready(v));
  const [sub, setSub] = useSimulationSessionState("sub", null, (v) => v === null || typeof v === "string");
  const [present, setPresent] = useState(false); const [pop, setPop] = useState(null); const cat = findCategory(inv);
  const store = useRef({ items: [], seq: 0, sel: null }); // the Explore canvas lives here, so Learn <-> Explore never loses the student's work
  const hooks = useRef(null); const Inv = INVESTIGATIONS[inv] ?? Intro; const ctx = { reduced, present, layout, sub, setSub, hooks, dark };
  useEffect(() => { globalThis.__ISO_TEST = { state: () => ({ mode, cat, inv, sub, present, layout }), inv: () => hooks.current, advance: (ms) => stepClock(ms) }; return () => { delete globalThis.__ISO_TEST; }; }, [mode, cat, inv, sub, present, layout]);
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc); }, [present]);
  const pick = useCallback((id, sb = null) => { setInv(id); setSub(sb); setPop(null); }, [setInv, setSub]);
  const sel = itemIndex(inv, sub); const goItem = (i) => { const it = LEARN_ITEMS[i]; if (it && ready(it.inv)) pick(it.inv, it.topic); };
  const changeMode = (m) => { setMode(m); setPop(null); };
  const learn = mode === "learn"; const h = learn ? (HELP_HAS(`${inv}:${sub}`) ? helpFor(`${inv}:${sub}`) : helpFor(inv)) : EXPLORE_HELP;
  return (
    <div ref={rootRef} className="iso-root elab-sim" data-testid="isomerism-explorer" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-inv={inv}>
      <header className="iso-header">
        <div className="iso-brand"><span className="iso-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="iso-title">Isomerism Explorer</h2><p className="iso-subtitle">Same Formula, Different Structures</p></div></div>
        <div className="iso-modewrap"><ModeSwitch mode={mode} onChange={changeMode} /></div>
        <div className="iso-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={Info} onClick={() => setPop(pop === "info" ? null : "info")} on={pop === "info"} testId="info" label="More info">More info</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {pop && <Popover title={pop === "help" ? (learn ? "How to use this investigation" : "How to use the canvas") : "More information"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{(pop === "help" ? h.help : h.info).map((t) => <li key={t}>{t}</li>)}</ul></Popover>}
      </header>
      {learn ? (
        <div className={"iso-main has-list" + (present ? " is-present" : "")}>
          {!present && <LearnList title="Isomerism" subtitle="pick one investigation" items={LEARN_ITEMS} sel={sel} onPick={goItem} note={PENDING.length ? `Not yet available in this version: ${PENDING.join(", ")}.` : undefined} testId="le-learnlist" ariaLabel="Isomerism investigations: choose one" />}
          <div className="iso-learncol">
            <Suspense fallback={<p className="iso-loading">Loading…</p>}><Inv key={inv} ctx={ctx} /></Suspense>
            {!present && <NextBar testId="iso-nextbar" index={sel} total={LEARN_ITEMS.length} title={LEARN_ITEMS[sel]?.label} caption={h.help?.[0]}
              endHint="That was the last investigation. Try Explore: drag molecules onto a blank canvas and compare them yourself."
              onNext={() => goItem(Math.min(LEARN_ITEMS.length - 1, sel + 1))} onBack={() => sel > 0 && goItem(sel - 1)} onFinish={() => changeMode("explore")} />}
          </div>
        </div>) : (
        <div className="iso-main iso-main-explore"><Explore store={store.current} reduced={reduced} hooks={hooks} present={present} /></div>)}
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
