import { useMemo, useRef } from "react";
import { Hammer } from "lucide-react";
import AnalysisPanel from "./AnalysisPanel.jsx";
import ModelStage from "./ModelStage.jsx";
import { useOverlay } from "./useGuide.js";
import { MINE, learnItems } from "./learnItems.js";
import { LearnList, BigCaption, BlankCanvas } from "../../shared-learn-explore/index.js";
import { analyse } from "../lib/analysis.js";
import { generateCoords } from "../lib/geometryEngine.js";
import { libraryGraph } from "../data/hydrocarbonLibrary.js";

/** Learn: ONE molecule per button (grouped by class, fixed order, Next highlighted); a button puts only that molecule on the canvas with its name and formula. */
export function useLearnMolecule(id, custom) {
  return useMemo(() => { if (id === MINE && custom) return custom; const graph = libraryGraph(id === MINE || !id ? "butane" : id); return { graph, coords: generateCoords(graph) }; }, [id, custom]);
}

export function LearnLeft({ learnId, hasMine, onPick }) {
  const items = learnItems(hasMine); const sel = items.findIndex((x) => x.id === learnId);
  return <LearnList title="Molecules" subtitle="one molecule per button" items={items} sel={sel} onPick={(i) => onPick(items[i].id)} />;
}

export default function LearnTab({ learnId, setLearnId, mol, hasMine, display, setDisplay, reps, setReps, guide, selection, setSelection, onEdit, onPresent, presenting, reducedMotion, viewerApi }) {
  const a = useMemo(() => analyse(mol.graph), [mol.graph]); const overlay = useOverlay(mol.graph, a.naming, guide);
  const own = useRef(null); const apiRef = viewerApi ?? own; const chosen = !!learnId;
  const pick = (id) => { setLearnId(id); setSelection({ atom: null, bond: null }); };
  return (
    <div className={"hc-tab hc-tab-learn" + (reps.model ? "" : " hc-nomodel") + (chosen ? "" : " hc-nochoice")} data-testid="tab-learn">
      <LearnLeft learnId={learnId} hasMine={hasMine} onPick={pick} />
      {!chosen && <BlankCanvas message="Choose a molecule on the left: only that one appears on the canvas" className="hc-stagecol hc-blankstage" />}
      {chosen && reps.model && <div className="hc-stagecol">
        <BigCaption inline title={a.identity.status === "named" ? a.identity.display : "Valid structure"} caption={`${a.classification?.label ?? "Hydrocarbon"} · molecular formula ${a.formula.text}`}
          actions={<button type="button" className="hc-btn hc-btn-primary" onClick={onEdit} data-testid="edit-in-builder" title="Copy this molecule into Explore and edit it; the library entry is unchanged"><Hammer size={15} aria-hidden="true" /> Edit in Explore</button>} />
        <ModelStage graph={mol.graph} coords={mol.coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection}
          onAtom={(id) => setSelection({ atom: id, bond: null })} onBond={(id) => setSelection({ atom: null, bond: id })} onEmpty={() => setSelection({ atom: null, bond: null })}
          fitKey={learnId} apiRef={apiRef} reducedMotion={reducedMotion} onPresent={onPresent} presenting={presenting} />
      </div>}
      {chosen && <AnalysisPanel graph={mol.graph} coords={mol.coords} selection={selection} onSelect={(s) => setSelection(s ? { atom: s.atom ?? null, bond: s.bond ?? null } : { atom: null, bond: null })} reps={reps} setReps={setReps} guide={guide} overlay={overlay} />}
    </div>
  );
}
