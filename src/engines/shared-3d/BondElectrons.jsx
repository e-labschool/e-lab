import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BE_COLORS, bondElectronState } from "./bondElectrons.js";

/**
 * SHARED 3D "BondElectrons": the two bonding electrons of each listed bond as two big dots on top of the bond (always readable: drawn without depth test, with a dark rim).
 * Put it inside the <Canvas>.  `getBonds()` is called every frame and returns the bonds to decorate:
 *     [{ id, A: [x,y,z], B: [x,y,z], mode: "homolytic" | "heterolytic", to?: "a" | "b", t: 0..1, rA?, rB? }]     (t = how far the bond has broken)
 * `onState(states)` (optional) receives the computed states each frame (the simulations keep them for their test hooks).  Nothing is drawn for an empty list.
 * The meshes are pre-allocated (`max` bonds, two dots each); nothing is created while dragging or animating.
 */
export default function BondElectrons({ getBonds, max = 4, onState }) {
  const { camera } = useThree(); const fwd = useMemo(() => new THREE.Vector3(), []); const refs = useRef([]); const mats = useMemo(() => BE_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })), []);
  const rim = useMemo(() => new THREE.MeshBasicMaterial({ color: "#0f172a", depthTest: false, transparent: true, side: THREE.BackSide }), []); const geo = useMemo(() => new THREE.SphereGeometry(1, 20, 14), []);
  useEffect(() => () => { mats.forEach((m) => m.dispose()); rim.dispose(); geo.dispose(); }, [mats, rim, geo]);
  useFrame(() => {
    const list = (getBonds?.() ?? []).slice(0, max); const states = [];
    for (let i = 0; i < max * 2; i += 1) { const g = refs.current[i]; if (g) g.visible = false; }
    list.forEach((b, bi) => { camera.getWorldDirection(fwd); const st = bondElectronState({ A: b.A, B: b.B, mode: b.mode, to: b.to, t: b.t, rA: b.rA, rB: b.rB, view: [fwd.x, fwd.y, fwd.z] }); states.push({ id: b.id, ...st });
      st.dots.forEach((d, k) => { const g = refs.current[bi * 2 + k]; if (!g) return; g.visible = true; g.position.set(d.pos[0], d.pos[1], d.pos[2]); g.scale.setScalar(st.radius); g.children[0].material = mats[k]; g.userData.state = { bond: b.id, dot: k, stage: st.stage }; }); });
    onState?.(states);
  });
  return (
    <group name="bond-electrons" renderOrder={30}>
      {Array.from({ length: max * 2 }, (_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} visible={false} renderOrder={30}>
          <mesh geometry={geo} material={mats[i % 2]} renderOrder={31} />
          <mesh geometry={geo} material={rim} scale={1.28} renderOrder={30} />
        </group>))}
    </group>);
}
