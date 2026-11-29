import GuardedFrame from "../../shared-3d/GuardedFrame.jsx";
import Scene3D from "./Scene3D.jsx";
import Viewer2D from "./Viewer2D.jsx";
import useTweenedCoords from "./useTweenedCoords.js";

// The one molecular viewer: shared guarded frame (WebGL detection, context-loss recovery, keyboard orbit/zoom), a tween between coordinate
// sets, the 3D scene when WebGL works and the usable 2D projection when it does not.
export default function MolecularViewer({ graph, coords, model = "ball", showH = true, labels = false, numbering, overlay, selection, ghosts, hoverSlot, onAtom, onBond, onSlot, onEmpty, fitKey, autoRotate = false, apiRef, reducedMotion = false, angles, className = "hc-viewer", testId = "molecular-viewer", ariaLabel = "Interactive 3D molecular model", onReset, onView, previewEl }) {
  const shown = useTweenedCoords(coords, { enabled: !reducedMotion, resetKey: fitKey });
  const common = { graph, coords: shown, model, showH, labels, numbering, overlay, selection, ghosts, hoverSlot, onAtom, onBond, onSlot, onEmpty, angles, onView, previewEl };
  return (
    <GuardedFrame className={className} testId={testId} ariaLabel={ariaLabel} onReset={onReset}
      noGL={<Viewer2D {...common} apiRef={apiRef} />}
      render={({ canvasKey, aa, camRef }) => (
        <Scene3D {...common} fitKey={fitKey} autoRotate={autoRotate && !reducedMotion} apiRef={apiRef} camRef={camRef} aa={aa} canvasKey={canvasKey} />
      )} />
  );
}
