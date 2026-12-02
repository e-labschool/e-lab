import { useMemo } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import MolStage from "../../isomerism-explorer/scene/MolStage.jsx";
import { FORM, BREAK } from "./view.js";
import "./view.js";

// The ONE 3D stage of Polymer Studio: MolStage (ball-and-stick / space-filling, orbit camera, picking) plus the dashed "ghost" bonds of a transition (forming = green, breaking = amber)
// drawn from the live frame, and a coarse-grained bead chain (one bead per repeat unit) used only for chains too long to draw atom by atom.  Both are labelled in the host's hint line.
const world = (m, p) => new THREE.Vector3(...p).applyQuaternion(new THREE.Quaternion(...m.pose.quat)).add(new THREE.Vector3(...m.pose.pos)).toArray();
export function Ghosts({ model, ghosts }) {
  if (!model || !ghosts) return null;
  const mk = (list, colour, kind) => list.map(({ pair, w }, i) => { const A = model.coords[pair[0]]; const B = model.coords[pair[1]]; if (!A || !B) return null; const op = kind === "form" ? 0.35 + 0.65 * w : 0.35 + 0.65 * w;
    return <Line key={`${kind}${i}`} points={[world(model, A), world(model, B)]} color={colour} dashed dashSize={0.14} gapSize={0.1} lineWidth={3.2} transparent opacity={op} />; });
  return <group data-testid="ps-ghosts">{mk(ghosts.forming, FORM, "form")}{mk(ghosts.breaking, BREAK, "break")}</group>;
}
/** Coarse-grained chain: n beads on a gentle zigzag / coil path (NOT atoms).  Each bead stands for one repeat unit. */
export function CoarseChain({ n, coil = false, colour = "#38bdf8", pose }) {
  const pts = useMemo(() => { const out = []; for (let i = 0; i < n; i += 1) { const t = i / Math.max(1, n - 1); out.push(coil ? [Math.cos(i * 0.55) * 2.2 + (t - 0.5) * 3, (t - 0.5) * 9, Math.sin(i * 0.55) * 2.2] : [(t - 0.5) * 16, (i % 2 ? 0.28 : -0.28), 0]); } return out; }, [n, coil]);
  const p = pose ?? { pos: [0, 0, 0], quat: [0, 0, 0, 1] };
  return (<group position={p.pos} quaternion={p.quat} data-testid="ps-coarse">
    <Line points={pts} color="#64748b" lineWidth={2.5} />
    {pts.map((q, i) => <mesh key={i} position={q}><sphereGeometry args={[0.32, 14, 10]} /><meshStandardMaterial color={colour} roughness={0.45} /></mesh>)}</group>);
}
export default function PolyStage({ product = "Polymer Studio", ghostModel = null, ghosts = null, extra = null, ...props }) {
  return <MolStage product={product} scene3d={<>{extra}<Ghosts model={ghostModel} ghosts={ghosts} /></>} {...props} />;
}
