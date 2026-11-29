import { useMemo } from "react";
import MechanismPanel from "../../shared-mechanism/MechanismPanel.jsx";
import { frsFrames, fissionFrames } from "../lib/mechanism2d.js";
import { useScene } from "./hooks.js";
import { Btn } from "./parts.jsx";

// THE MECHANISM DRAWER of this simulation: the generic shared panel fed with the 2D frames generated from the same elementary steps as the 3D engine.  It only READS the
// scene (opening, closing and stepping never touch the 3D state).  The live frame follows the 3D coordinate (Explore) or Next / Back (Learn).
const KIND_FRAME = { fission: "initiation", hat: "prop1", transfer: "prop2" };
const STAGE_FRAME = { initiation: "initiation", prop1: "prop1", prop2: "prop2", termination: "term-xx" };

/** Id of the frame that matches what the 3D scene shows right now. */
const recombFrame = (spec) => { const n = [spec.elA, spec.elB].filter((x) => x === "C").length; return n === 2 ? "term-rr" : n === 1 ? "term-rx" : "term-xx"; };
const frameOfKind = (kind, spec) => (kind === "recombine" ? recombFrame(spec) : KIND_FRAME[kind]);
/** Id of the frame that matches what the 3D scene shows right now: the engaged step, else the last committed step of this stage, else the stage's first frame. */
export function liveFrameId(scene, stage) {
  if (scene.mechFrame) return scene.mechFrame; // Learn: the lesson step names its frame
  const cx = scene.cxs[0]?.cx; if (cx) return frameOfKind(cx.kind, cx.spec) ?? STAGE_FRAME[stage];
  const ev = scene.events.at(-1); if (ev && ev.spec) return frameOfKind(ev.kind, ev.spec);
  return STAGE_FRAME[stage] ?? "initiation";
}
export default function MechDrawer({ scene, kind, opts, fmode, stage, onClose, follow = true }) {
  useScene(scene);
  const frames = useMemo(() => (kind === "fission" ? fissionFrames({ homolytic: opts.homolytic, heterolytic: opts.heterolytic }) : frsFrames({ smiles: opts.smiles, X: opts.X, envKey: opts.envKey })), [kind, opts.homolytic, opts.heterolytic, opts.smiles, opts.X, opts.envKey]);
  const id = kind === "fission" ? (scene.mechFrame ?? (fmode === "heterolytic" ? "heterolytic" : "homolytic")) : liveFrameId(scene, stage);
  const live = Math.max(0, frames.findIndex((f) => f.id === id)); const e = scene.cxs[0]; const phase = e ? (e.xi >= 0.5 ? "products" : "reactants") : null;
  return <MechanismPanel frames={frames} live={live} phase={phase} onClose={onClose} prefix="fr" Btn={Btn} follow={follow} title={kind === "fission" ? "Mechanism: bond fission" : "Mechanism"} testId="mech-drawer" />;
}
