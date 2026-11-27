import { useMemo, useRef } from "react";
import LibraryPanel, { MINE } from "./LibraryPanel.jsx";
import AnalysisPanel from "./AnalysisPanel.jsx";
import ModelStage from "./ModelStage.jsx";
import { useOverlay } from "./useGuide.js";
import { analyse } from "../lib/analysis.js";
import { generateCoords } from "../lib/geometryEngine.js";
import { libraryGraph } from "../data/hydrocarbonLibrary.js";

/** Learn: pick a library molecule, rotate it, read every representation and its name, step through the naming guide. */
export function useLearnMolecule(id, custom) {
  return useMemo(() => { if (id === MINE && custom) return custom; const graph = libraryGraph(id === MINE ? "butane" : id); return { graph, coords: generateCoords(graph) }; }, [id, custom]);
}

export default function LearnTab({ learnId, setLearnId, mol, hasMine, layout, display, setDisplay, reps, setReps, guide, selection, setSelection, onEdit, onPresent, presenting, reducedMotion, viewerApi }) {
  const a = useMemo(() => analyse(mol.graph), [mol.graph]); const overlay = useOverlay(mol.graph, a.naming, guide);
  const own = useRef(null); const apiRef = viewerApi ?? own;
  return (
    <div className={"hc-tab hc-tab-learn" + (reps.model ? "" : " hc-nomodel")} data-testid="tab-learn">
      <LibraryPanel id={learnId} hasMine={hasMine} collapsible={layout === "narrow" || layout === "medium"} onPick={(id) => { setLearnId(id); setSelection({ atom: null, bond: null }); }} onEdit={onEdit} />
      {reps.model && <div className="hc-stagecol">
        <ModelStage graph={mol.graph} coords={mol.coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection}
          onAtom={(id) => setSelection({ atom: id, bond: null })} onBond={(id) => setSelection({ atom: null, bond: id })} onEmpty={() => setSelection({ atom: null, bond: null })}
          fitKey={learnId} apiRef={apiRef} reducedMotion={reducedMotion} onPresent={onPresent} presenting={presenting} />
      </div>}
      <AnalysisPanel graph={mol.graph} coords={mol.coords} selection={selection} onSelect={(s) => setSelection(s ? { atom: s.atom ?? null, bond: s.bond ?? null } : { atom: null, bond: null })} reps={reps} setReps={setReps} guide={guide} overlay={overlay} />
    </div>
  );
}
