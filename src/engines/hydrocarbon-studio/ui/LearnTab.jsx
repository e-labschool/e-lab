import { useMemo, useRef } from "react";
import { Hammer } from "lucide-react";
import AnalysisPanel from "./AnalysisPanel.jsx";
import BondEvidence from "./BondEvidence.jsx";
import ModelStage from "./ModelStage.jsx";
import { useOverlay } from "./useGuide.js";
import { MINE, learnItems } from "./learnItems.js";
import { LearnList, NextBar, BlankCanvas } from "../../shared-learn-explore/index.js";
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

/** The shared big NEXT bar over the Learn list (molecules by class, then the naming challenge as the last step; the end button is "Try Explore"). */
export function LearnNext({ learnId, hasMine, onPick, onExplore, title, caption }) {
  const items = learnItems(hasMine); const idx = items.findIndex((x) => x.id === learnId);
  return <NextBar testId="hc-nextbar" index={idx} total={items.length} title={title} caption={caption}
    endHint="That was the last activity. Try Explore: build your own hydrocarbon and watch it get its name."
    onNext={() => onPick(items[Math.min(items.length - 1, idx + 1)].id)} onBack={() => idx > 0 && onPick(items[idx - 1].id)} onFinish={onExplore} />;
}

export default function LearnTab({ learnId, setLearnId, mol, hasMine, display, setDisplay, reps, setReps, guide, selection, setSelection, onEdit, onExplore, onPresent, presenting, reducedMotion, viewerApi }) {
  const a = useMemo(() => analyse(mol.graph), [mol.graph]); const overlay = useOverlay(mol.graph, a.naming, guide);
  const own = useRef(null); const apiRef = viewerApi ?? own; const chosen = !!learnId;
  const pick = (id) => { setLearnId(id); setSelection({ atom: null, bond: null }); };
  return (
    <div className={"hc-tab hc-tab-learn" + (reps.model ? "" : " hc-nomodel") + (chosen ? "" : " hc-nochoice")} data-testid="tab-learn">
      <LearnLeft learnId={learnId} hasMine={hasMine} onPick={pick} />
      {!chosen && <div className="hc-stagecol"><BlankCanvas message="Press Start: the molecules appear one at a time (or pick one on the left)" className="hc-blankstage hc-stage" />
        <LearnNext learnId={learnId} hasMine={hasMine} onPick={pick} onExplore={onExplore} /></div>}
      {chosen && reps.model && <div className="hc-stagecol">
        <ModelStage graph={mol.graph} coords={mol.coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection}
          onAtom={(id) => setSelection({ atom: id, bond: null })} onBond={(id) => setSelection({ atom: null, bond: id })} onEmpty={() => setSelection({ atom: null, bond: null })}
          fitKey={learnId} apiRef={apiRef} reducedMotion={reducedMotion} onPresent={onPresent} presenting={presenting}>
          <button type="button" className="hc-btn hc-btn-primary hc-editfloat" onClick={onEdit} data-testid="edit-in-builder" title="Copy this molecule into Explore and edit it; the library entry is unchanged"><Hammer size={15} aria-hidden="true" /> Edit in Explore</button>
        </ModelStage>
        <BondEvidence graph={mol.graph} display={display} setDisplay={setDisplay} />
        <LearnNext learnId={learnId} hasMine={hasMine} onPick={pick} onExplore={onExplore} title={a.identity.status === "named" ? a.identity.display : "Valid structure"} caption={`${a.classification?.label ?? "Hydrocarbon"} · molecular formula ${a.formula.text}`} />
      </div>}
      {chosen && <AnalysisPanel graph={mol.graph} coords={mol.coords} selection={selection} onSelect={(s) => setSelection(s ? { atom: s.atom ?? null, bond: s.bond ?? null } : { atom: null, bond: null })} reps={reps} setReps={setReps} guide={guide} overlay={overlay} />}
    </div>
  );
}
