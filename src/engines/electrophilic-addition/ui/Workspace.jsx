import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import EaStage from "../scene/EaStage.jsx";
import Overlay from "./Overlay.jsx";
import { MoleculeTools, ResetView } from "../../shared-learn-explore/index.js";

export const useScene = (scene) => useSyncExternalStore(useCallback((f) => scene.subscribe(f), [scene]), () => scene.version);

// Floating tools beside the ONE selected molecule on the Explore canvas (turn handle + dustbin, both >= 44 px).  Selecting, turning or deleting never advances a reaction.
function Tools({ scene, apiRef, boxRef }) {
  useScene(scene); const [at, setAt] = useState(null);
  useEffect(() => { let raf = 0; const loop = () => { const m = scene.selectedMol(); const api = apiRef.current; const box = boxRef.current; if (m && api && box) { const p = api.screenOf(m.center); const r = box.getBoundingClientRect(); const x = Math.max(8, Math.min(r.width - 100, p.x + 46)); const y = Math.max(8, Math.min(r.height - 60, p.y + 34)); setAt((o) => (o && Math.abs(o.x - x) < 1 && Math.abs(o.y - y) < 1 ? o : { x, y })); } else setAt((o) => (o ? null : o)); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [scene, apiRef, boxRef]);
  const m = scene.selectedMol(); if (!m) return null;
  return <MoleculeTools at={at} name={m.label} onRotate={(dx, dy) => { const api = apiRef.current; if (api) scene.rotateMol(m.atom, dx, dy, api.basisAt(m.center)); }} onDelete={() => scene.deleteMol(m.atom)} />;
}
export default function Workspace({ scene, view, apiRef, reduced, fit, tools = false, message, nextbar = null, drawer = null, children, below = null, present = false }) {
  useScene(scene); const box = useRef(null); const vref = view;
  const keyExtra = useCallback((e) => { if (e.key === "[" || e.key === "]") { e.preventDefault(); scene.nudgeXi(0, e.key === "]" ? 0.05 : -0.05); return true; } return false; }, [scene]);
  const cx = scene.cxs[0];
  return (
    <div className="ea-ws" data-testid="ea-workspace" data-engaged={cx ? "1" : "0"} data-xi={cx ? cx.xi.toFixed(3) : ""} data-present={present ? "1" : "0"}>
      <div className="ea-visualgrid le-fill">
      <div className="ea-stagewrap" ref={box} data-le-drop="1">
        <EaStage scene={scene} view={vref} apiRef={apiRef} reduced={reduced} keyExtra={keyExtra} fit={fit} autoFit={tools} testId="ea-stage" />
        <Overlay scene={scene} apiRef={apiRef} view={vref} />
        {tools && <Tools scene={scene} apiRef={apiRef} boxRef={box} />}
        <ResetView onClick={() => apiRef.current?.resetView()} />
        {children}
      </div>
        {drawer}
      </div>
      {nextbar}
      {message != null && <div className="ea-info" role="status" aria-live="polite" data-testid="ea-info">{message}</div>}
      {below && <div className="ea-below">{below}</div>}
    </div>);
}
