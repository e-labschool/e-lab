import "./IonizationEnergy.css";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { RotateCcw } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { IONIZATION_DATA } from "./lib/ionizationData.js";
import { deriveAtomState, getRemovalOrder } from "./lib/atomState.js";
import { useReducedMotion } from "./lib/useReducedMotion.js";
import AtomVisualization from "./components/AtomVisualization.jsx";
import EnergyControl from "./components/EnergyControl.jsx";
import ConfigurationPanel from "./components/ConfigurationPanel.jsx";
import IonizationDataTable from "./components/IonizationDataTable.jsx";
import IonizationGraph from "./components/IonizationGraph.jsx";

const DEFAULT_Z = 12; // Magnesium -- the element the brief's worked examples centre on

export default function IonizationEnergyExplorer({ compact = false, standalone = false }) {
  const reducedMotion = useReducedMotion();
  const [atomicNumber, setAtomicNumber] = useState(DEFAULT_Z);
  const [electronsRemoved, setElectronsRemoved] = useState(0);
  const [suppliedEnergy, setSuppliedEnergy] = useState(0);
  const [removing, setRemoving] = useState(null); // in-flight animation descriptor, or null
  const [feedback, setFeedback] = useState(null);
  const [innerShellPulse, setInnerShellPulse] = useState(false);
  const [predictions, setPredictions] = useState({}); // { [step]: { choice: string|null, correct: boolean } } for the CURRENT element
  const [showAll, setShowAll] = useState(false);
  const removalId = useRef(0);

  const atomState = useMemo(() => deriveAtomState(atomicNumber, electronsRemoved), [atomicNumber, electronsRemoved]);
  const element = atomState.element;
  const values = element.successiveIonizationEnergies;
  // One removal-order label per ionization step, for the graph's tooltip
  // ("electron removed from 2p") -- removalOrder[i] is the sublevel that
  // IE[i+1] removes an electron from, straight from the same reversed-
  // Aufbau sequence atomState.js's deriveAtomState uses internally.
  const removalOrder = useMemo(() => getRemovalOrder(atomicNumber), [atomicNumber]);

  const handleSelectElement = useCallback((z) => {
    removalId.current += 1;
    setAtomicNumber(z);
    setElectronsRemoved(0);
    setSuppliedEnergy(0);
    setRemoving(null);
    setFeedback(null);
    setInnerShellPulse(false);
    setPredictions({});
  }, []);

  const handleReset = useCallback(() => {
    removalId.current += 1;
    setElectronsRemoved(0);
    setSuppliedEnergy(0);
    setRemoving(null);
    setFeedback(null);
    setInnerShellPulse(false);
    setPredictions({});
    setShowAll(false);
  }, []);

  const handlePredict = useCallback((choice) => {
    const step = electronsRemoved + 1;
    setPredictions((p) => ({ ...p, [step]: choice === null ? { choice: null, correct: false } : { choice, correct: choice === atomState.nextSublevel } }));
  }, [electronsRemoved, atomState]);

  const handleSupply = useCallback(() => {
    if (!atomState || atomState.isFullyIonized || removing) return;
    const currentIE = atomState.nextIonizationEnergy;
    if (!(suppliedEnergy >= currentIE)) {
      setFeedback({ text: `Not enough energy: ${Math.round(suppliedEnergy).toLocaleString()} kJ mol⁻¹ is short by ${Math.round(currentIE - suppliedEnergy).toLocaleString()} kJ mol⁻¹. The electron remains bound.`, tone: "warn" });
      return;
    }
    const shell = atomState.nextShell;
    const occupancyAtRemoval = atomState.shells[shell];
    setFeedback(null);
    setRemoving({ id: ++removalId.current, shell, indexInShell: occupancyAtRemoval - 1, occupancyAtRemoval, energy: suppliedEnergy, threshold:currentIE, removed:electronsRemoved, z:atomicNumber, prevSpecies:atomState.speciesSymbol });
  }, [atomState, suppliedEnergy, removing, electronsRemoved, atomicNumber]);

  // The controller owns the commit, not a DOM transition. Switching the
  // representation/fullscreen cannot duplicate, cancel or change the energy
  // of an already-started removal. Reset/element choice invalidate it.
  useEffect(() => {
    if (!removing) return;
    const t=setTimeout(()=>{
      if(removalId.current!==removing.id)return;
      const nextRemoved=removing.removed+1;
      const nextState=deriveAtomState(removing.z,nextRemoved);
      const emptied=!(nextState.shells[removing.shell]>0);
      const excess=Math.max(0,removing.energy-removing.threshold);
      setElectronsRemoved(nextRemoved);
      setSuppliedEnergy(0);
      setRemoving(null);
      setInnerShellPulse(emptied);
      let text=`Electron removed. ${removing.prevSpecies} → ${nextState.speciesSymbol}.`;
      if(excess>0)text+=` In this simplified energy balance, the excess ${Math.round(excess).toLocaleString()} kJ mol⁻¹ becomes electron kinetic energy.`;
      if(nextState.isInnerShellJump)text+=" Notice the jump! The next electron is in an inner shell: closer to the nucleus and less shielded.";
      setFeedback({text,tone:"success"});
    },reducedMotion?260:950);
    return ()=>clearTimeout(t);
  },[removing,reducedMotion]);
  useEffect(()=>{
    if(!innerShellPulse)return;
    const t=setTimeout(()=>setInnerShellPulse(false),950);
    return ()=>clearTimeout(t);
  },[innerShellPulse]);
  const canSupply = !atomState.isFullyIonized && !removing;

  return (
    <InteractiveFrame title="Ionization Energy Explorer" subtitle="Supply energy to successively remove electrons and watch the atom respond" compact={compact} standalone={standalone}>
      <IonizationEnergyWorkspace
        atomicNumber={atomicNumber}
        element={element}
        values={values}
        atomState={atomState}
        handleSelectElement={handleSelectElement}
        handleReset={handleReset}
        removing={removing}
        reducedMotion={reducedMotion}
        innerShellPulse={innerShellPulse}
        suppliedEnergy={suppliedEnergy}
        setSuppliedEnergy={setSuppliedEnergy}
        handleSupply={handleSupply}
        canSupply={canSupply}
        feedback={feedback}
        removalOrder={removalOrder}
        prediction={predictions[atomState.electronsRemoved + 1] ?? (showAll ? {choice:null,correct:false} : null)}
        onPredict={handlePredict}
        onSkip={() => handlePredict(null)}
        revealedUpTo={atomState.electronsRemoved + (predictions[atomState.electronsRemoved + 1] ? 1 : 0)}
        showAll={showAll}
        setShowAll={setShowAll}
      />
    </InteractiveFrame>
  );
}

// A single responsive workspace in embedded and presentation modes. Panels
// remain mounted across view changes: graph mode, comparisons, input values
// and the ongoing experiment are preserved.
function IonizationEnergyWorkspace({
  atomicNumber, element, values, atomState, handleSelectElement, handleReset,
  removing, reducedMotion, innerShellPulse, suppliedEnergy, setSuppliedEnergy,
  handleSupply, canSupply, feedback, removalOrder, prediction, onPredict,
  onSkip, revealedUpTo, showAll, setShowAll,
}) {
  const { isViewport } = useSimulationPresentation();
  const [view,setView]=useState("experiment");
  return <div className={`ie-workspace ${isViewport?"ie-viewport":""}`} data-testid="ie-workspace" data-view={view}>
    <div className="ie-toolbar">
      <label htmlFor="ie-element-select" className="flex items-center gap-2 text-xs font-semibold text-[var(--color-ink-soft)]">Element
        <select id="ie-element-select" aria-label="Select element" value={atomicNumber}
          onChange={e=>handleSelectElement(Number(e.target.value))} className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-2 py-2 text-sm text-[var(--color-ink)]">
          {IONIZATION_DATA.map(el=><option key={el.atomicNumber} value={el.atomicNumber}>{el.symbol} — {el.name}</option>)}
        </select>
      </label>
      <div role="group" aria-label="Main view" className="ie-view-options">
        {[["experiment","Experiment"],["atom","Atom focus"],["graph","Graph focus"]].map(([id,label])=><button key={id} data-testid={`ie-view-${id}`} type="button" aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-ink)]">
        <input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)} data-testid="ie-show-all" className="h-4 w-4 accent-[var(--color-indigo)]"/>
        Show all values (no prediction)
      </label>
      <button type="button" onClick={handleReset} aria-label="Reset to neutral atom" className="ie-reset"><RotateCcw size={14} aria-hidden="true"/> Reset</button>
    </div>
    <div className="ie-experiment" hidden={view==="graph"} data-testid="ie-experiment">
      <div className="ie-atom-card">
        <div className="ie-atom-heading">
          <span className="text-lg font-bold text-[#edf6ff]" data-testid="ie-stage-species">{atomState.speciesSymbol}</span>
          <span className="ie-stage-count" data-testid="ie-stage-electrons">{atomState.element.atomicNumber} protons · {atomState.electronCount} electron{atomState.electronCount===1?"":"s"}</span>
          <span className="ie-stage-count">{removing?"Removing electron…":atomState.isFullyIonized?"Fully ionized":prediction?`Next: ${atomState.nextSublevel}`:`IE ${atomState.electronsRemoved+1}`}</span>
        </div>
        <div className="ie-atom-visual">
          <AtomVisualization atomState={atomState} removing={removing} reducedMotion={reducedMotion} innerShellPulse={innerShellPulse} revealTarget={!!prediction}/>
        </div>
      </div>
      <div className="ie-controls" data-testid="ie-control-column">
        <EnergyControl atomState={atomState} suppliedEnergy={suppliedEnergy} onChangeSupplied={setSuppliedEnergy} onSupply={handleSupply} disabled={!canSupply} feedback={feedback} prediction={prediction} onPredict={onPredict} onSkip={onSkip} step={atomState.electronsRemoved+1}/>
        <ConfigurationPanel atomState={atomState}/>
      </div>
    </div>
    <div className="ie-evidence" hidden={view==="atom"} data-testid="ie-evidence">
      <div className="ie-table-slot"><IonizationDataTable element={element} values={values} currentStep={atomState.electronsRemoved+1} revealedUpTo={showAll?Infinity:revealedUpTo}/></div>
      <div className="ie-graph-slot"><IonizationGraph element={element} values={values} currentStep={atomState.electronsRemoved+1} removalOrder={removalOrder} revealedUpTo={revealedUpTo} showAll={showAll} onSelectZ={handleSelectElement} selectableZ={z=>IONIZATION_DATA.some(e=>e.atomicNumber===z)}/></div>
    </div>
  </div>;
}
