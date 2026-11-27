import { useMemo } from "react";
import { BookOpen } from "lucide-react";
import BuilderWorkbench from "./BuilderWorkbench.jsx";
import AnalysisPanel from "./AnalysisPanel.jsx";
import { useOverlay } from "./useGuide.js";
import { analyse } from "../lib/analysis.js";

/** Explore & Build: the builder on the left / centre, the live analysis (name, formulae, naming guide) on the right. */
export default function BuildTab({ onOpenInLearn, studio, display, setDisplay, reps, setReps, guide, onPresent, presenting, reducedMotion, viewerApi }) {
  const { ws, selection } = studio; const a = useMemo(() => analyse(ws.graph), [ws.graph]); const overlay = useOverlay(ws.graph, a.naming, guide);
  return (
    <div className="hc-tab hc-tab-build" data-testid="tab-build">
      <BuilderWorkbench studio={studio} display={display} setDisplay={setDisplay} overlay={overlay} onPresent={onPresent} presenting={presenting} reducedMotion={reducedMotion} viewerApi={viewerApi}
        notes={<div className="hc-group"><button type="button" className="hc-btn hc-btn-wide" onClick={onOpenInLearn} disabled={!ws.graph.atoms.length} data-testid="open-in-learn" title="Study a copy of this molecule in Learn; the builder keeps your original"><BookOpen size={14} aria-hidden="true" /> Open in Learn</button></div>} />
      <AnalysisPanel graph={ws.graph} coords={ws.coords} selection={selection} onSelect={(s) => studio.select(s)} reps={reps} setReps={setReps} lockModel guide={guide} overlay={overlay} />
    </div>
  );
}
