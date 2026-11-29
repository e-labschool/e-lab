import { useId } from "react";
import { Maximize2, Presentation, RotateCcw, SlidersHorizontal } from "lucide-react";
import MolecularViewer from "../components/MolecularViewer.jsx";

export const DEFAULT_DISPLAY = Object.freeze({ model: "ball", showH: true, labels: false, autoRotate: false });
export const validDisplay = (v) => !!v && (v.model === "ball" || v.model === "space") && typeof v.showH === "boolean" && typeof v.labels === "boolean" && typeof v.autoRotate === "boolean";

/** The 3D stage: the viewer, a small toolbar (fit / reset view / Presentation Mode), Display Options and the honest model label. */
export default function ModelStage({ graph, coords, display, setDisplay, overlay, selection, ghosts, hoverSlot, numbering, onAtom, onBond, onSlot, onEmpty, fitKey, apiRef, reducedMotion, onPresent, presenting = false, children, caption = true, testId, onReset, onView, previewEl, showFit = true }) {
  const set = (k, v) => setDisplay({ ...display, [k]: v }); const uid = useId();
  return (
    <div className="hc-stage" data-testid={testId ?? "stage"} data-model={display.model}>
      <MolecularViewer graph={graph} coords={coords} model={display.model} showH={display.showH} labels={display.labels} numbering={numbering ?? overlay?.numbering ?? null}
        overlay={overlay} selection={selection} ghosts={ghosts} hoverSlot={hoverSlot} onAtom={onAtom} onBond={onBond} onSlot={onSlot} onEmpty={onEmpty}
        fitKey={fitKey} onView={onView} previewEl={previewEl} autoRotate={display.autoRotate} apiRef={apiRef} reducedMotion={reducedMotion} onReset={onReset} />
      <div className="hc-stagebar" role="toolbar" aria-label="Model view">
        {showFit && <button type="button" className="hc-iconbtn" onClick={() => apiRef.current?.fit()} title="Fit molecule to view" aria-label="Fit molecule to view" data-testid="view-fit"><Maximize2 size={18} aria-hidden="true" /></button>}
        {showFit && <button type="button" className="hc-iconbtn" onClick={() => apiRef.current?.reset()} title="Reset view" aria-label="Reset view" data-testid="view-reset"><RotateCcw size={18} aria-hidden="true" /></button>}
        <details className="hc-opts" data-testid="display-options">
          <summary className="hc-iconbtn" aria-label="Display options" title="Display options"><SlidersHorizontal size={18} aria-hidden="true" /></summary>
          <div className="hc-optsbody" role="group" aria-label="Display options">
            <fieldset><legend>Model</legend>
              <label><input type="radio" name={`${uid}-m`} checked={display.model === "ball"} onChange={() => set("model", "ball")} data-testid="opt-ball" /> Ball-and-stick</label>
              <label><input type="radio" name={`${uid}-m`} checked={display.model === "space"} onChange={() => set("model", "space")} data-testid="opt-space" /> Space-filling</label>
            </fieldset>
            <label><input type="checkbox" checked={display.showH} onChange={(e) => set("showH", e.target.checked)} data-testid="opt-hydrogens" /> Show hydrogen atoms</label>
            <label><input type="checkbox" checked={display.labels} onChange={(e) => set("labels", e.target.checked)} data-testid="opt-labels" /> Atom labels</label>
            <label><input type="checkbox" checked={display.autoRotate} onChange={(e) => set("autoRotate", e.target.checked)} data-testid="opt-rotate" /> Slow auto-rotate</label>
          </div>
        </details>
        {onPresent && <button type="button" className={"hc-iconbtn" + (presenting ? " is-on" : "")} onClick={onPresent} title={presenting ? "Exit Presentation Mode" : "Presentation Mode"} aria-label={presenting ? "Exit Presentation Mode" : "Presentation Mode"} aria-pressed={presenting} data-testid="present-toggle"><Presentation size={18} aria-hidden="true" /></button>}
      </div>
      {caption && <p className="hc-caption" data-testid="model-caption">Idealised educational model: standard bond lengths and angles, not a quantum-chemical calculation.</p>}
      {children}
    </div>
  );
}
