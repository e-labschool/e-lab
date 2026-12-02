import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Check, Undo2, X, Link2 } from "lucide-react";
import { Btn, Seg } from "./parts.jsx";
import { pairInfo, specsFor, elOf, nbIds } from "../lib/steps.js";
import { describe } from "../lib/naming.js";

// FINE CONTROL: the alternative to a precise drag (slider, step buttons, a TAP route that brings a reagent to a chosen carbon).  Every control drives the SAME scene state as the drag.
const carbonLabel = (g, id) => { const n = nbIds(g, id).filter((o) => elOf(g, o) === "H").length; return n === 0 ? "C (no H)" : n === 1 ? "CH" : `CH${["", "", "₂", "₃"][n]}`; };
export function bringOptions(scene) {
  const g = scene.graph; const sel = scene.selMol ? scene.bodyOfAtom(scene.selMol) : null; const out = []; if (!sel) return out;
  for (const other of scene.bodies.values()) { if (other.id === sel.id) continue; const info = pairInfo(g, sel.atoms, other.atoms); if (info.unsupported) continue; const specs = specsFor(info); const seen = new Set();
    const sites = specs.map((s) => ({ site: s.Ca ?? s.C ?? s.Catt ?? s.H, kind: s.kind })).filter((s) => { if (seen.has(s.site)) return false; seen.add(s.site); return true; });
    const carbons = sites.filter((s) => elOf(g, s.site) === "C"); const reagent = info.reagent.ids; const sub = info.sub.ids;
    const need = info.kind === "halonium" || info.kind === "protonation" || info.kind === "capture";
    sites.forEach((s, i) => { if (info.kind === "halonium" && i > 0) return; const lbl = elOf(g, s.site) === "C" ? `the ${carbonLabel(g, s.site)} carbon${carbons.length > 1 && carbons.filter((c) => carbonLabel(g, c.site) === carbonLabel(g, s.site)).length > 1 ? ` (${["first", "second"][carbons.findIndex((c) => c.site === s.site)] ?? ""})` : ""}` : "the acidic hydrogen";
      const what = describe(g, reagent, null).display; out.push({ key: `${other.id}-${s.site}`, need, text: info.kind === "halonium" ? `Bring ${what} over the middle of the C=C` : `Bring ${what} to ${lbl}`, run: (face) => scene.bringTo(reagent[0], s.site, { face }), siteAtom: s.site, reagent: reagent[0] }); }); void sub; }
  return out;
}
export default function FineControl({ scene, onClose }) {
  const [face, setFace] = useState(1); const opts = bringOptions(scene); const cx = scene.cxs[0]; const [msg, setMsg] = useState(null);
  return (
    <section className="ea-fine-panel" data-testid="fine-control" aria-label="Fine control">
      <header><h4>Fine control</h4><button type="button" className="ea-iconbtn" onClick={onClose} aria-label="Close fine control" data-testid="fine-close"><X size={16} aria-hidden="true" /></button></header>
      {cx ? (<div className="ea-row">
        <label className="ea-slider"><span>Progress of this step</span><input type="range" min="0" max="1" step="0.01" value={cx.xi} onChange={(e) => scene.setXi(0, Number(e.target.value))} aria-label="Progress of the step (reaction coordinate)" data-testid="fine-slider" /></label>
        <Btn icon={ChevronLeft} onClick={() => scene.nudgeXi(0, -0.1)} testId="fine-back" label="Step back a little">Back</Btn><Btn icon={ChevronRight} onClick={() => scene.nudgeXi(0, 0.1)} testId="fine-fwd" label="Step forward a little">Forward</Btn>
        <Btn icon={Check} onClick={() => { scene.setXi(0, 1); scene.endDrag(); }} testId="fine-complete" label="Complete this step">Complete step</Btn><Btn icon={Undo2} onClick={() => scene.undo()} testId="fine-release" label="Release: take the step back">Release</Btn></div>)
        : (<div className="ea-row"><Btn icon={Undo2} onClick={() => scene.undo()} testId="fine-undo" label="Undo the last step or deletion">Undo</Btn>
          <p className="ea-fine">Select a reagent molecule (tap it), then choose where to bring it. Or just drag it to the alkene.</p></div>)}
      {!cx && opts.length > 0 && (<div className="ea-row" data-testid="fine-bring">
        <Seg value={face} onChange={setFace} label="Approach from which face of the alkene or cation" testId="fine-face" options={[{ id: 1, label: "From above" }, { id: -1, label: "From below" }]} />
        {opts.map((o) => <Btn key={o.key} icon={Link2} onClick={() => { const r = o.run(o.need ? face : null); setMsg(r.ok ? null : r.reason); }} testId="fine-bring-btn" label={o.text}>{o.text}</Btn>)}</div>)}
      {msg && <p className="ea-unsupported" role="status" data-testid="fine-msg">{msg}</p>}
    </section>);
}
