import { useMemo, useState } from "react";
import { buildMechanism, frameForState } from "../lib/mechanism2d.js";
import { Btn } from "./parts.jsx";
import MechanismPanel from "../../shared-mechanism/MechanismPanel.jsx";
import { useCtl } from "./Workspace.jsx";

// MECHANISM DRAWER (nucleophilic substitution): the generic shared panel plus this simulation's frames and its SN1 face switch.  It only READS the reaction state.
export default function MechanismDrawer({ ctl, onClose }) {
  useCtl(ctl); const sys = ctl.sys; const path = ctl.path; const [face, setFace] = useState(ctl.face >= 0 ? 1 : -1);
  const mech = useMemo(() => buildMechanism(sys, path, { face }), [sys, path, face]);
  const live = frameForState(mech, sys, path, ctl.xi, ctl.frame.stage.id);
  const faceSwitch = sys.mech === "sn1";
  const extra = (f, all) => (faceSwitch && (all || f.id === "sn1-attack")) ? (<div className="ns-drawer-face" role="group" aria-label="Face the nucleophile attacks">
    <span>Attack on the</span><Btn on={face > 0} onClick={() => setFace(1)} testId="mech-face-same" className="ns-mini">face the leaving group left</Btn><Btn on={face < 0} onClick={() => setFace(face < 0 ? 1 : -1)} testId="mech-face-opposite" className="ns-mini">opposite face</Btn>{face !== (ctl.face >= 0 ? 1 : -1) && <span className="mt-alt-face" data-testid="mech-alt-face">Alternative face in diagram only</span>}</div>) : null;
  return <MechanismPanel frames={mech.frames} live={live} onClose={onClose} prefix="ns" Btn={Btn} extra={extra} follow={false} />;
}
