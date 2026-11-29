import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { buildMechanism, frameForState } from "../lib/mechanism2d.js";
import { Btn } from "./parts.jsx";
import MechanismFigure from "./MechanismFigure.jsx";
import { useCtl } from "./Workspace.jsx";

// MECHANISM DRAWER: the textbook / exam-answer mechanism, one step at a time (Previous / Next) or all at once.  It only READS the reaction state: opening, closing,
// stepping and switching to "all steps" never change xi, the stage or the 3D scene.  A tag marks the step that matches what the 3D view shows right now.
export default function MechanismDrawer({ ctl, onClose }) {
  useCtl(ctl); const sys = ctl.sys; const path = ctl.path;
  const [face, setFace] = useState(ctl.face >= 0 ? 1 : -1); const [all, setAll] = useState(false);
  const mech = useMemo(() => buildMechanism(sys, path, { face }), [sys, path, face]);
  const live = frameForState(mech, sys, path, ctl.xi, ctl.frame.stage.id); const [idx, setIdx] = useState(live);
  useEffect(() => { const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [onClose]);
  const n = mech.frames.length; const i = Math.min(idx, n - 1); const f = mech.frames[i];
  const faceSwitch = sys.mech === "sn1" && (all || f.id === "sn1-attack");
  const renderFrame = (fr, k) => (
    <section key={fr.id} className={"ns-mech-frame" + (k === live ? " is-live" : "")} data-testid={`mech-frame-${fr.id}`} aria-label={fr.title}>
      <header><h4>{fr.title}</h4>{k === live && <span className="ns-livetag" data-testid="mech-live-tag">matches the 3D view</span>}</header>
      <MechanismFigure frame={fr} />
      <p className="ns-mech-note">{fr.note}</p>
    </section>);
  return (
    <aside className="ns-drawer" data-testid="mech-drawer" role="dialog" aria-label="Mechanism: how to write it">
      <header className="ns-drawer-head"><h3>Mechanism</h3><span className="ns-drawer-count" data-testid="mech-count">{all ? `All ${n} step${n > 1 ? "s" : ""}` : `Step ${i + 1} of ${n}`}</span>
        <button type="button" className="ns-iconbtn ns-iconbig" onClick={onClose} aria-label="Close the mechanism" data-testid="mech-close"><X size={20} aria-hidden="true" /></button></header>
      <div className="ns-drawer-nav" role="group" aria-label="Mechanism steps">
        <Btn icon={ChevronLeft} onClick={() => setIdx(Math.max(0, i - 1))} disabled={all || i <= 0} testId="mech-prev" className="ns-big" label="Previous step">Previous</Btn>
        <Btn icon={ChevronRight} onClick={() => setIdx(Math.min(n - 1, i + 1))} disabled={all || i >= n - 1} testId="mech-next" className="ns-big" label="Next step">Next</Btn>
        <Btn on={all} onClick={() => setAll(!all)} testId="mech-all" className="ns-big" label="Show all steps at once">All steps</Btn>
        <Btn onClick={() => setIdx(live)} disabled={all || i === live} testId="mech-sync" className="ns-big" label="Go to the step that matches the 3D view">Match 3D</Btn>
      </div>
      {faceSwitch && (<div className="ns-drawer-face" role="group" aria-label="Face the nucleophile attacks">
        <span>Attack on the</span><Btn on={face > 0} onClick={() => setFace(1)} testId="mech-face-same" className="ns-mini">face the leaving group left</Btn><Btn on={face < 0} onClick={() => setFace(face < 0 ? 1 : -1)} testId="mech-face-opposite" className="ns-mini">opposite face</Btn></div>)}
      <div className={"ns-drawer-body" + (all ? "" : " is-single")} data-testid="mech-body">
        {all ? mech.frames.map((fr, k) => renderFrame(fr, k)) : renderFrame(f, i)}
      </div>
    </aside>);
}
