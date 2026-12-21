import { useState, useCallback, useRef, useEffect } from "react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { deriveAtom, CARBON_12, EMPTY_ATOM } from "./lib/atomState.js";
import { describeChange, autoBalanceLines } from "./lib/whatChanged.js";
import { tryChange, trySetProtons, toggleAutoBalance, nuclideStatus, LIMITS } from "./lib/atomControls.js";
import { useReducedMotion } from "./lib/useReducedMotion.js";
import { useSize } from "./lib/useSize.js";
import AtomVisualizer from "./components/AtomVisualizer.jsx";
import ParticleControls from "./components/ParticleControls.jsx";
import FlyingParticle from "./components/FlyingParticle.jsx";
import IdentityPanel from "./components/IdentityPanel.jsx";
import WhatChanged from "./components/WhatChanged.jsx";
import ConceptStrip from "./components/ConceptStrip.jsx";
import MiniPeriodicTable from "./components/MiniPeriodicTable.jsx";
import IsotopeComparison from "./components/IsotopeComparison.jsx";
import ChallengeMode from "./components/ChallengeMode.jsx";
import IsotopeMixer from "./components/IsotopeMixer.jsx";
import ShellPanel from "./components/ShellPanel.jsx";

// Container width (px) of the simulation's own box at which the side-by-side
// layout (atom ~66 % | controls ~34 %) replaces the stacked one. Container
// driven (ResizeObserver), never window driven.
export const WIDE_MIN_WIDTH = 860;

// Presentation (embedded / fullscreen / standalone) comes from the shared
// InteractiveFrame. This component holds only the SCIENTIFIC state: the three
// particle counts and the Auto-balance flag (unchecked by default).
export default function BuildAtomSimulation({ compact = false, standalone = false }) {
  const reducedMotion = useReducedMotion();
  const [view, setView] = useState("atom");
  const [motion, setMotion] = useState(true);
  const [shellDetails, setShellDetails] = useState(true);
  const [atom, setAtom] = useState(CARBON_12);
  const [autoBalance, setAutoBalance] = useState(false);
  const [lastChange, setLastChange] = useState(null);
  const [flights, setFlights] = useState([]);
  const [notice, setNotice] = useState(null);
  const [undoStack, setUndoStack] = useState([]); // BA-12: one-level-per-click undo for every change, element choice and wipe
  const flightIdRef = useRef(0);

  const derived = deriveAtom(atom);
  useEffect(() => { if (!motion || reducedMotion || view !== "atom") setFlights([]); }, [motion,reducedMotion,view]);

  const record = useCallback((type, prev, next, extra = []) => {
    const key = type === "proton" ? "protons" : type === "neutron" ? "neutrons" : "electrons";
    setLastChange({ type, delta: next[key] - prev[key], prevDerived: deriveAtom(prev), nextDerived: deriveAtom(next), extra });
  }, []);

  // Each +/- press goes through applyChange(): with Auto-balance OFF it changes
  // exactly one count by exactly one (no hidden neutron / electron / isotope
  // change); see lib/atomControls.js for the full contract.
  const handleChange = useCallback((type, delta) => {
    const result = tryChange(atom, type, delta, { autoBalance });
    if (result.refused) { setNotice({ kind: "refused", text: result.reason }); return; }
    const next = result.atom;
    setNotice(result.notes.length ? { kind: "adjusted", text: result.notes.join(" ") } : null);
    if (next === atom) return;
    setUndoStack((u) => [...u.slice(-29), { atom, autoBalance }]);
    setAtom(next);
    record(type, atom, next, autoBalance ? autoBalanceLines(type, atom, next) : []);
    if (!motion || reducedMotion || view !== "atom") return;
    flightIdRef.current += 1;
    const id = flightIdRef.current;
    setFlights((f) => [...f, { id, type, direction: delta > 0 ? "add" : "remove" }]);
  }, [atom, autoBalance, record, motion, reducedMotion, view]);

  const removeFlight = useCallback((id) => setFlights((f) => f.filter((flight) => flight.id !== id)), []);

  function handleSelectElement(atomicNumber) {
    const result = trySetProtons(atom, atomicNumber, { autoBalance });
    const next = result.atom;
    setNotice(result.notes.length ? { kind: "adjusted", text: result.notes.join(" ") } : null);
    if (next === atom) return;
    setUndoStack((u) => [...u.slice(-29), { atom, autoBalance }]);
    setAtom(next);
    setFlights([]);
    record("proton", atom, next, autoBalance ? autoBalanceLines("proton", atom, next) : []);
  }

  function handleToggleAutoBalance(on) {
    if (on === autoBalance) return;
    setUndoStack((u) => [...u.slice(-29), { atom, autoBalance }]);
    setFlights([]);
    setAutoBalance(on);
    setNotice(null);
    const next = toggleAutoBalance(atom, on);
    if (next !== atom) { setAtom(next); setLastChange(null); }
  }

  function handleUndo() { const last = undoStack[undoStack.length - 1]; if (!last) return; setUndoStack((u) => u.slice(0, -1)); setFlights([]); setAtom(last.atom); setAutoBalance(last.autoBalance); setLastChange(null); setNotice({ kind: "adjusted", text: "Undid the last change." }); }
  function handleStartEmpty() { setUndoStack((u) => [...u.slice(-29), { atom, autoBalance }]); setAtom(EMPTY_ATOM); setLastChange(null); setFlights([]); setNotice(null); setAutoBalance(false); }
  function handleResetCarbon() { setUndoStack([]); setAtom(CARBON_12); setView("atom"); setMotion(true); setShellDetails(true); setLastChange(null); setFlights([]); setNotice(null); setAutoBalance(false); }

  const change = lastChange ? describeChange(lastChange.type, lastChange.delta, lastChange.prevDerived, lastChange.nextDerived, lastChange.extra) : null;
  const highlightType = lastChange?.type;
  const stability = nuclideStatus(atom.protons, atom.neutrons).status;

  return (
    <InteractiveFrame title="Build an Atom" subtitle="Change the particles and discover what makes an atom what it is." compact={compact} standalone={standalone}>
      <BuildAtomWorkspace
        view={view} setView={setView} motion={motion} setMotion={setMotion} reducedMotion={reducedMotion}
        shellDetails={shellDetails} setShellDetails={setShellDetails}
        atom={atom}
        derived={derived}
        autoBalance={autoBalance}
        flights={flights}
        notice={notice}
        removeFlight={removeFlight}
        handleChange={handleChange}
        handleToggleAutoBalance={handleToggleAutoBalance}
        handleSelectElement={handleSelectElement}
        handleStartEmpty={handleStartEmpty}
        handleUndo={handleUndo}
        canUndo={undoStack.length > 0}
        handleResetCarbon={handleResetCarbon}
        change={change}
        highlightType={highlightType}
        unstable={stability === "radioactive" || stability === "unbound" || stability === "unknown"}
      />
    </InteractiveFrame>
  );
}

// Presentation only. One container-driven layout for embedded, fullscreen and
// new-tab:
//   wide (container >= 860 px): atom stage ~66 % | side panel ~34 %. The side
//     panel scrolls INSIDE itself; the particle controls are pinned at its top
//     so they are always visible. The stage fills its own grid cell, so it can
//     never reach the controls.
//   stacked (narrower): atom stage on top, panels below (in fullscreen / new
//     tab the panels scroll inside their own region; embedded they flow).
function BuildAtomWorkspace(props) {
  const { view, setView, motion, setMotion, reducedMotion, shellDetails, setShellDetails, atom, derived, autoBalance, notice, flights, removeFlight, handleChange, handleToggleAutoBalance, handleSelectElement, handleStartEmpty, handleResetCarbon, handleUndo, canUndo, change, highlightType, unstable } = props;
  const { isViewport } = useSimulationPresentation();
  const [rootRef, { width, height }] = useSize();
  // Sticky controls only when the container is tall enough to leave room for the panels below them.
  const stickyControls = height === 0 || height >= 640;
  const wide = width === 0 || width >= WIDE_MIN_WIDTH;

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">{"S1.2 • The Nuclear Atom"}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleUndo} disabled={!canUndo} className="rounded-md border border-[var(--color-line)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/30 disabled:cursor-not-allowed disabled:opacity-50" data-testid="atom-undo" title="Undo the last change (Start From Empty and element changes included)">
          Undo
        </button>
        <button type="button" onClick={handleStartEmpty} className="rounded-md border border-[var(--color-line)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/30" data-testid="atom-start-empty">
          Start From Empty
        </button>
        <button type="button" onClick={handleResetCarbon} className="rounded-md border border-[var(--color-line)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/30" data-testid="atom-reset-carbon">
          Reset to Carbon-12
        </button>
      </div>
    </div>
  );

  const buildControls = (
    <div className="flex flex-col gap-2" data-testid="atom-build-controls">
      <p className="text-center text-[10px] font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">Build It</p>
      <ParticleControls atom={atom} autoBalance={autoBalance} onToggleAutoBalance={handleToggleAutoBalance} onChange={handleChange} notice={notice} />
    </div>
  );

  // The stage is a positioned box with a definite size from the layout; the
  // visualiser is absolutely positioned inside it and scales to fit.
  const viewControls = (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2" data-testid="atom-view-controls">
      <div role="group" aria-label="Atom visual view" className="flex flex-wrap gap-1.5">
        {[["atom","Whole atom"],["nucleus","Nucleus close-up"]].map(([id,label]) => <button key={id} type="button" data-testid={`atom-view-${id}`} aria-pressed={view === id} onClick={() => setView(id)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${view===id?"border-[var(--color-indigo)] bg-[var(--color-indigo)] text-white":"border-[var(--color-line-strong,var(--color-line))] bg-[var(--color-paper-raised)] text-[var(--color-ink)]"}`}>{label}</button>)}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setMotion(m => !m)} disabled={reducedMotion} aria-pressed={!motion || reducedMotion} data-testid="atom-freeze" className="rounded-lg border border-[var(--color-line-strong,var(--color-line))] bg-[var(--color-paper-raised)] px-2.5 py-2 text-xs font-semibold text-[var(--color-ink)] disabled:opacity-50">{reducedMotion ? "Reduced motion" : motion ? "Pause motion" : "Resume motion"}</button>
        <button type="button" onClick={() => setShellDetails(s => !s)} aria-pressed={shellDetails} data-testid="atom-shell-details-toggle" className="rounded-lg border border-[var(--color-line-strong,var(--color-line))] bg-[var(--color-paper-raised)] px-2.5 py-2 text-xs font-semibold text-[var(--color-ink)]">{shellDetails?"Hide configuration":"Show configuration"}</button>
      </div>
    </div>
  );

  const atomStage = (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#253957] bg-[#0d172a]" data-testid="atom-stage-shell">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 px-3 pt-2 text-xs text-[#c6d9f4]">
        <span className="font-bold text-white" data-testid="atom-visual-identity">{derived.nuclideName ?? "Empty atom"}</span>
        <div className="flex flex-wrap items-center gap-2 tabular-nums" data-testid="atom-stage-counts">
          <span className="text-[#fda879]">● {atom.protons} p⁺</span><span className="text-[#d4dbe5]">● {atom.neutrons} n⁰</span><span className="text-[#9bcaff]">● {atom.electrons} e⁻</span>
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden" style={{ background: "radial-gradient(ellipse at center, #1c2d4d 0%, #0d172a 76%)" }} data-testid="atom-stage">
        <AtomVisualizer
          protons={atom.protons}
          neutrons={atom.neutrons}
          electrons={atom.electrons}
          view={view} motion={motion && !reducedMotion}
          highlightZ={highlightType === "proton"}
          highlightA={highlightType === "neutron"}
          highlightCharge={highlightType === "electron"}
          nucleusWarning={unstable}
        />
        {view === "atom" && motion && !reducedMotion && flights.map((flight) => (
          <FlyingParticle key={flight.id} flight={flight} onComplete={() => removeFlight(flight.id)} />
        ))}
      </div>
      <p className="shrink-0 px-3 pb-2 text-[11px] leading-snug text-[#bdd0eb]" data-testid="atom-model-note">
        {view === "nucleus" ? "Magnified schematic of protons and neutrons. Electron shells are outside this view; particles are not drawn to scale." : "Shell model, not electron trajectories. The nucleus and electrons are not drawn to scale."}
      </p>
    </div>
  );

  // Shell counts / arrangement / configuration for the ELECTRON count drawn in the stage.
  const shellPanel = shellDetails ? <ShellPanel protons={atom.protons} electrons={atom.electrons} /> : null;

  const identity = (
    <div className="flex flex-col gap-2">
      <p className="text-center text-[10px] font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">What Did You Build?</p>
      <IdentityPanel derived={derived} highlightZ={highlightType === "proton"} highlightA={highlightType === "neutron"} highlightCharge={highlightType === "electron"} />
      <IsotopeComparison protons={atom.protons} electrons={atom.electrons} />
    </div>
  );

  const secondary = (
    <div className="flex flex-col gap-3">
      <ChallengeMode atom={atom} derived={derived} />
      <IsotopeMixer initialZ={atom.protons} />
      <MiniPeriodicTable currentAtomicNumber={atom.protons} maxAtomicNumber={LIMITS.protons} onSelectElement={handleSelectElement} />
      <div>
        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">What Changed?</p>
        <WhatChanged change={change} />
      </div>
      <ConceptStrip highlightedType={highlightType} stacked />
    </div>
  );

  const rootStyle = isViewport ? undefined : wide ? { height: "clamp(560px, calc(100dvh - 8rem), 800px)" } : undefined;
  const rootCls = "mx-auto flex w-full min-w-0 flex-col gap-2 " + (isViewport ? "h-full min-h-0" : "");

  if (wide) {
    return (
      <div ref={rootRef} className={rootCls} style={{ maxWidth: isViewport ? undefined : 1500, ...rootStyle }} data-testid="atom-workspace" data-layout="wide">
        {toolbar}
        <div className="grid min-h-0 flex-1 gap-3" style={{ gridTemplateColumns: "minmax(0, 66fr) minmax(300px, 34fr)" }}>
          <div className="flex min-h-0 min-w-0 flex-col gap-2 overflow-y-auto overflow-x-hidden" data-testid="atom-column">
            {viewControls}
            <div className="min-h-[220px] min-w-0 flex-1">{atomStage}</div>
            {shellPanel}
          </div>
          <div className="min-h-0 min-w-0 overflow-y-auto overflow-x-hidden pr-1" data-testid="atom-side">
            <div className={(stickyControls ? "sticky top-0 z-10 " : "") + "bg-[var(--color-paper)] pb-2"}>{buildControls}</div>
            <div className="flex flex-col gap-3">
              {identity}
              {secondary}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STACKED. Fullscreen / new tab: stage takes ~40 % of the height, the panels
  // scroll in the rest. Embedded: a square-ish stage, then everything flows.
  return (
    <div ref={rootRef} className={rootCls + (isViewport ? " overflow-y-auto overflow-x-hidden" : "")} data-testid="atom-workspace" data-layout="stacked">
      {toolbar}
      {viewControls}
      <div className={isViewport ? "shrink-0" : "shrink-0"} style={{ height: isViewport ? "clamp(255px, 45%, 540px)" : `clamp(240px, ${Math.round(width * 0.9)}px, 420px)` }}>{atomStage}</div>
      {shellPanel}
      <div className={"flex flex-col gap-3 " + (isViewport ? "min-h-[220px] flex-1 overflow-y-auto overflow-x-hidden pr-1" : "min-h-0")} data-testid="atom-side">
        {buildControls}
        {identity}
        {secondary}
      </div>
    </div>
  );
}
