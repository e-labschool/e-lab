import { useEffect, useRef, useState } from "react";
import { BookOpenCheck, FlaskConical, HelpCircle, Presentation, Settings2, X } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css";
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import { Btn, Popover, Seg, Toggle } from "./ui/parts.jsx";
import { REPS, REP_OK } from "./ui/common.jsx";
import AdditionTab from "./ui/AdditionTab.jsx";
import CondensationTab from "./ui/CondensationTab.jsx";
import RepeatTab from "./ui/RepeatTab.jsx";
import PropertiesTab from "./ui/PropertiesTab.jsx";
import { HELP } from "./data/text.js";
import "./PolymerStudio.css";

// POLYMER STUDIO -- From Monomers to Materials.  Four tabs; each keeps its own workspace when you switch away and back (a kept store), panels never reset anything, and every
// on/off control restores the exact previous state.  The chemistry lives in ./lib (pure, tested); this file is the shell.
const TABS = [{ id: "addition", label: "Addition Polymerization" }, { id: "condensation", label: "Condensation Polymerization" }, { id: "repeat", label: "Repeating Unit Explorer" }, { id: "properties", label: "Structure & Properties" }];
const TAB_OK = (v) => TABS.some((t) => t.id === v);

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [tab, setTab] = useSimulationSessionState("tab", config?.tab ?? "addition", TAB_OK); const [rep, setRep] = useSimulationSessionState("rep", "ball", REP_OK);
  const [view, setViewState] = useState({ labels: false, colourMonomer: false }); const setView = (p) => setViewState((s) => ({ ...s, ...p }));
  const [pop, setPop] = useState(null); const [present, setPresent] = useState(false);
  const store = useRef({}).current; const test = useRef({}).current;
  useEffect(() => { globalThis.__PS_TEST = { tabs: test, state: () => ({ tab, rep, view, pop, present, layout }), setTab, setRep, setView, setPop, setPresent }; return () => { delete globalThis.__PS_TEST; }; });
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [present]);
  const repSeg = <Seg value={rep} onChange={setRep} label="Representation" testId="rep" options={REPS} />;
  const optionsBtn = (
    <div className="ps-menuwrap">
      <Btn icon={Settings2} onClick={() => setPop(pop === "options" ? null : "options")} on={pop === "options"} testId="options" label="Options" className="ps-big44">Options</Btn>
      {pop === "options" && (<Popover title="Options" onClose={() => setPop(null)} testId="options-menu" className="ps-optmenu">
        <fieldset><legend>View</legend>
          <Toggle checked={view.labels} onChange={(v) => setView({ labels: v })} testId="opt-labels">Atom labels (3D)</Toggle>
          <Toggle checked={view.colourMonomer} onChange={(v) => setView({ colourMonomer: v })} testId="opt-colour">Color by monomer</Toggle></fieldset>
        <fieldset><legend>About</legend><div className="ps-row"><Btn icon={BookOpenCheck} onClick={() => setPop("about")} testId="about" label="About this model">About this model</Btn></div></fieldset>
      </Popover>)}
    </div>);
  const ctx = { store, rep, reduced, present, test, view, dark, repSeg, optionsBtn };
  const threeD = tab !== "properties" && tab !== "repeat";
  const help = pop === "about" ? HELP.about : HELP.use;
  return (
    <div ref={rootRef} className="ps-root elab-sim" data-testid="polymer-studio" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-tab={tab} data-rep={rep}>
      <header className="ps-header">
        <div className="ps-brand"><span className="ps-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="ps-title">Polymer Studio</h2><p className="ps-subtitle">From Monomers to Materials</p></div></div>
        <div className="ps-tabs" role="tablist" aria-label="Section">{TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={"ps-tab" + (tab === t.id ? " is-on" : "")} data-testid={`tab-${t.id}`} onClick={() => { setTab(t.id); setPop(null); }}>{t.label}</button>)}</div>
        <div className="ps-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {(pop === "help" || pop === "about") && <Popover title={pop === "help" ? "How to use this simulation" : "About this model"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{help.map((t) => <li key={t}>{t}</li>)}</ul>{pop === "help" && <div className="ps-row"><Btn icon={BookOpenCheck} onClick={() => setPop("about")} testId="about-from-help" label="About this model">About this model</Btn></div>}</Popover>}
      </header>
      <div className={"ps-body" + (present ? " is-present" : "")}>
        {tab === "addition" && <AdditionTab ctx={ctx} />}
        {tab === "condensation" && <CondensationTab ctx={ctx} />}
        {tab === "repeat" && <RepeatTab ctx={ctx} />}
        {tab === "properties" && <PropertiesTab ctx={ctx} />}
      </div>
      {threeD && false && null}
    </div>);
}

// Registered under the id "polymer-studio"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function PolymerStudio({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Polymer Studio — From Monomers to Materials" subtitle="Build addition and condensation polymers, find repeating units and link structure to properties" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>);
}
