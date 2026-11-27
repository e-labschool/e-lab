import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// 3D OVERLAYS that follow a molecule descriptor (pose and coordinates) every frame: p orbitals with their pi overlap, and a translucent molecular plane.
// Colours encode orbital PHASE (+ / -), not electric charge.  Nothing is allocated per frame.
const SPH = new THREE.SphereGeometry(1, 24, 16); const PLANE = new THREE.PlaneGeometry(1, 1);
const X = new THREE.Vector3(1, 0, 0); const Y = new THREE.Vector3(0, 1, 0); const Z = new THREE.Vector3(0, 0, 1);
const v = new THREE.Vector3(); const w = new THREE.Vector3(); const q = new THREE.Quaternion(); const q2 = new THREE.Quaternion();
const POS = "#3b82f6"; const NEG = "#ef4444"; const CLOUD = "#a78bfa";

/** p orbitals at the two sp2 carbons plus the pi electron density between them.  getState() -> { a: {pos, axis}, b: {pos, axis}, overlap }. */
export function Orbitals({ desc, getState, show = true }) {
  const root = useRef(); const lobes = useRef([]); const clouds = useRef([]); const cloudMat = useRef();
  useFrame(() => {
    const g = root.current; if (!g) return; g.visible = show; if (!show) return;
    const p = desc.pose; g.position.set(p.pos[0], p.pos[1], p.pos[2]); g.quaternion.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]);
    const s = getState(); const ends = [s.a, s.b];
    ends.forEach((e, i) => { const axis = v.set(e.axis[0], e.axis[1], e.axis[2]).normalize(); q.setFromUnitVectors(Y, axis);
      [1, -1].forEach((sgn, k) => { const m = lobes.current[i * 2 + k]; if (!m) return; m.position.set(e.pos[0] + axis.x * 0.66 * sgn, e.pos[1] + axis.y * 0.66 * sgn, e.pos[2] + axis.z * 0.66 * sgn); m.quaternion.copy(q); m.scale.set(0.34, 0.62, 0.34); }); });
    const A = w.set(s.a.pos[0], s.a.pos[1], s.a.pos[2]); const B = v.set(s.b.pos[0], s.b.pos[1], s.b.pos[2]); const bond = B.clone().sub(A); const L = bond.length(); q2.setFromUnitVectors(X, bond.normalize());
    const mid = A.clone().add(B).multiplyScalar(0.5); const axm = new THREE.Vector3(s.a.axis[0] + s.b.axis[0], s.a.axis[1] + s.b.axis[1], s.a.axis[2] + s.b.axis[2]); const ol = Math.max(0, s.overlap); if (axm.length() > 1e-6) axm.normalize();
    [1, -1].forEach((sgn, k) => { const m = clouds.current[k]; if (!m) return; m.position.copy(mid).addScaledVector(axm, 0.62 * sgn * (0.35 + 0.65 * ol)); m.quaternion.copy(q2); m.scale.set(L * 0.5 + 0.55, 0.2 + 0.2 * ol, 0.34); });
    if (cloudMat.current) cloudMat.current.opacity = 0.06 + 0.36 * ol;
  });
  return (
    <group ref={root} visible={show}>
      {[0, 1, 2, 3].map((i) => (<mesh key={i} geometry={SPH} ref={(m) => { lobes.current[i] = m; }} renderOrder={4}><meshStandardMaterial color={i % 2 === 0 ? POS : NEG} transparent opacity={0.55} roughness={0.35} depthWrite={false} /></mesh>))}
      {[0, 1].map((i) => (<mesh key={`c${i}`} geometry={SPH} ref={(m) => { clouds.current[i] = m; }} renderOrder={3}><meshBasicMaterial ref={i === 0 ? cloudMat : undefined} color={CLOUD} transparent opacity={0.3} depthWrite={false} /></mesh>))}
    </group>);
}

/** A subtle translucent plane through `centre` with unit `normal` (and in-plane direction `u` for orientation), following the molecule's pose. */
export function PlaneIndicator({ desc, getPlane, show = true, size = [5.4, 3.4], color = "#14b8a6" }) {
  const root = useRef(); const mesh = useRef();
  useFrame(() => {
    const g = root.current; if (!g) return; g.visible = show; if (!show) return; const p = desc.pose; g.position.set(p.pos[0], p.pos[1], p.pos[2]); g.quaternion.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]);
    const s = getPlane(); const m = mesh.current; if (!m) return; m.position.set(s.centre[0], s.centre[1], s.centre[2]); q.setFromUnitVectors(Z, v.set(s.normal[0], s.normal[1], s.normal[2]).normalize());
    const u = w.set(s.u[0], s.u[1], s.u[2]); const ux = X.clone().applyQuaternion(q); const ang = Math.atan2(ux.clone().cross(u).dot(v), ux.dot(u)); q2.setFromAxisAngle(v, ang); m.quaternion.copy(q2.multiply(q)); m.scale.set(size[0], size[1], 1);
  });
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), [color]);
  return (<group ref={root} visible={show}><mesh ref={mesh} geometry={PLANE} material={mat} renderOrder={1} /></group>);
}

/** A subtle transparent MIRROR PLANE at x = 0 (normal along x) between an object on the left and its image on the right.  Purely a visual aid:
 *  the image's coordinates are the mathematical reflection of the original's in this plane (lib/optical.js). */
export function MirrorPlane({ show = true, size = [3.6, 4.6] }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }), []);
  const edge = useMemo(() => new THREE.LineBasicMaterial({ color: "#0ea5e9", transparent: true, opacity: 0.55 }), []);
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), []);
  return (<group visible={show} rotation={[0, Math.PI / 2, 0]} scale={[size[0], size[1], 1]} data-testid="mirror-plane"><mesh geometry={PLANE} material={mat} renderOrder={1} /><lineSegments geometry={geo} material={edge} /></group>);
}
