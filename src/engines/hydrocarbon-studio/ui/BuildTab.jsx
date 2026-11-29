import { useMemo } from "react";
import { BookOpen, Undo2 } from "lucide-react";
import BuilderWorkbench from "./BuilderWorkbench.jsx";
import BuilderBoundary from "./BuilderBoundary.jsx";
import AnalysisPanel from "./AnalysisPanel.jsx";
import { useOverlay } from "./useGuide.js";
import { analyse } from "../lib/analysis.js";
import { newWorkspace } from "../lib/builderOps.js";

function BuildInner({ onOpenInLearn, onReturn, studio, display, setDisplay, reps, setReps, guide, onPresent, presenting, reducedMotion, viewerApi }) {
  const { ws, selection } = studio; const a = useMemo(() => analyse(ws.graph), [ws.graph]); const overlay = useOverlay(ws.graph, a.naming, guide);
  return (
    <>
      <BuilderWorkbench studio={studio} display={display} setDisplay={setDisplay} overlay={overlay} onPresent={onPresent} presenting={presenting} reducedMotion={reducedMotion} viewerApi={viewerApi}
        notes={<div className="hc-group">
          {onReturn && <button type="button" className="hc-btn hc-big hc-btn-wide" onClick={onReturn} data-testid="edit-return" title="Go back to the Learn tab exactly as you left it"><Undo2 size={18} aria-hidden="true" /> Back to Learn</button>}
          <button type="button" className="hc-btn hc-big hc-btn-wide" onClick={onOpenInLearn} disabled={!ws.graph.atoms.length} data-testid="open-in-learn" title="Study a copy of this molecule in Learn; the builder keeps your original"><BookOpen size={18} aria-hidden="true" /> Open in Learn</button>
        </div>} />
      <AnalysisPanel graph={ws.graph} coords={ws.coords} selection={selection} onSelect={(s) => studio.select(s)} reps={reps} setReps={setReps} lockModel guide={guide} overlay={overlay} />
    </>
  );
}

/** Explore & Build: the builder on the left / centre, the live analysis (name, formulae, naming guide) on the right.  An error boundary keeps a
 *  rendering fault from blanking the screen: it offers Undo instead. */
export default function BuildTab(props) {
  const { studio } = props;
  return (
    <div className="hc-tab hc-tab-build" data-testid="tab-build">
      <BuilderBoundary studio={studio} fresh={() => newWorkspace(studio.ws.mode)}><BuildInner {...props} /></BuilderBoundary>
    </div>
  );
}
