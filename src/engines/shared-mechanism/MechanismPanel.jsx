import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import MechanismFigure from "./MechanismFigure.jsx";

// GENERIC MECHANISM DRAWER (mount it from any organic simulation).  It only READS: opening, closing, stepping and "All steps" never change the 3D state.
//   frames       the ordered frames (schema in ./frame.js)
//   live         index of the frame that matches the 3D view right now (a tag marks it); `phase` (optional) dims reactants / products as the 3D coordinate advances
//   prefix       CSS class prefix of the host simulation ("ns" | "fr"), so the host's stylesheet styles the panel
//   renderButton the host passes its own button component (keeps 44 px smartboard sizing and the toggle look)
//   extra        optional node, or (frame, all) => node, rendered under the nav (e.g. the face switch of SN1)
//   follow       when true the panel keeps showing the live frame as the 3D reaction advances (until the user steps by hand)
export default function MechanismPanel({ frames, live, phase = null, onClose, prefix = "fr", Btn, extra = null, title = "Mechanism", follow = true, testId = "mech-drawer", figureClass }) {
  const [all, setAll] = useState(false); const [manual, setManual] = useState(follow ? null : live);
  useEffect(() => { if (follow) setManual(null); }, [live, follow]); // follow: a new live step (3D advanced / Learn Next) takes the panel along
  const n = frames.length; const idx = manual != null ? manual : live; const i = Math.min(Math.max(0, idx), n - 1); const f = frames[i];
  useEffect(() => { const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [onClose]);
  const renderFrame = (fr, k) => (
    <section key={fr.id} className={`${prefix}-mech-frame` + (k === live ? " is-live" : "")} data-testid={`mech-frame-${fr.id}`} aria-label={fr.title}>
      <header><h4>{fr.title}</h4>{k === live && <span className={`${prefix}-livetag`} data-testid="mech-live-tag">matches the 3D view</span>}</header>
      <MechanismFigure frame={fr} className={figureClass ?? `${prefix}-mech-svg`} phase={k === live ? phase : null} />
      {fr.equation && <p className={`${prefix}-mech-eq`} data-testid="mech-equation">{fr.equation}</p>}
      <p className={`${prefix}-mech-note`}>{fr.note}</p>
    </section>);
  return (
    <aside className={`${prefix}-drawer`} data-testid={testId} role="dialog" aria-label="Mechanism: how to write it">
      <header className={`${prefix}-drawer-head`}><h3>{title}</h3><span className={`${prefix}-drawer-count`} data-testid="mech-count">{all ? `All ${n} step${n > 1 ? "s" : ""}` : `Step ${i + 1} of ${n}`}</span>
        <button type="button" className={`${prefix}-iconbtn ${prefix}-iconbig`} onClick={onClose} aria-label="Close the mechanism" data-testid="mech-close"><X size={20} aria-hidden="true" /></button></header>
      <div className={`${prefix}-drawer-nav`} role="group" aria-label="Mechanism steps">
        <Btn icon={ChevronLeft} onClick={() => setManual(Math.max(0, i - 1))} disabled={all || i <= 0} testId="mech-prev" className={`${prefix}-big`} label="Previous step">Previous</Btn>
        <Btn icon={ChevronRight} onClick={() => setManual(Math.min(n - 1, i + 1))} disabled={all || i >= n - 1} testId="mech-next" className={`${prefix}-big`} label="Next step">Next</Btn>
        <Btn on={all} onClick={() => setAll(!all)} testId="mech-all" className={`${prefix}-big`} label="Show all steps at once">All steps</Btn>
        <Btn onClick={() => setManual(follow ? null : live)} disabled={all || i === live} testId="mech-sync" className={`${prefix}-big`} label="Go to the step that matches the 3D view">Match 3D</Btn>
      </div>
      {typeof extra === "function" ? extra(f, all) : extra}
      <div className={`${prefix}-drawer-body` + (all ? "" : " is-single")} data-testid="mech-body">{all ? frames.map((fr, k) => renderFrame(fr, k)) : renderFrame(f, i)}</div>
    </aside>);
}
