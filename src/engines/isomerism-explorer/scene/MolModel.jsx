import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { neighbours, elementOf } from "../../hydrocarbon-studio/lib/molecularGraph.js";

// GENUINE 3D ball-and-stick / space-filling model.  The model DESCRIPTOR `desc` = { graph, coords, pose } is a plain mutable object: controllers
// (spin, drag, ring flip ...) change desc.coords / desc.pose and call the stage's invalidate(); every frame this component copies those numbers into the
// existing meshes.  Nothing is re-created per frame (shared geometry, per-model materials) -- see docs/ISOMERISM_EXPLORER.md "Performance".
const SPHERE = new THREE.SphereGeometry(1, 28, 20); const CYL = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false); const Y = new THREE.Vector3(0, 1, 0);
export const BALL_R = { H: 0.24, C: 0.38, N: 0.37, O: 0.36, F: 0.32, Cl: 0.46, Br: 0.5, I: 0.56 };
export const FILL = { C: "#2b2f36", H: "#f2f4f8", O: "#d93a30", N: "#2858d8", Cl: "#2f9d57", F: "#9be68f", Br: "#a5452f", I: "#7b45b8" };
export const fillOf = (el) => FILL[el] ?? elementStyle(el).color;
const BOND = "#98a2b6";
const tmpA = new THREE.Vector3(); const tmpB = new THREE.Vector3(); const tmpD = new THREE.Vector3(); const tmpP = new THREE.Vector3(); const tmpQ = new THREE.Quaternion();

function perpendicular(desc, bond, d) {
  const c = desc.coords; for (const end of [bond.a, bond.b]) for (const n of neighbours(desc.graph, end)) {
    if (n.other === (end === bond.a ? bond.b : bond.a)) continue; const v = new THREE.Vector3(...c[n.other]).sub(new THREE.Vector3(...c[end])); const cr = d.clone().cross(v);
    if (cr.length() > 0.2) return cr.cross(d).normalize(); }
  const t = Math.abs(d.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); return d.clone().cross(t).normalize();
}

export default function MolModel({ desc, space = false, showH = true, atomHalo, bondHalo, opacity = 1, onAtom, onBond, labels = false, selectedAtom, selectedBond }) {
  const g = desc.graph; const group = useRef(); const atomRefs = useRef({}); const haloRefs = useRef({}); const bondRefs = useRef({}); const sleeveRefs = useRef({}); const hitRefs = useRef({});
  const mats = useMemo(() => { const m = {}; const t = opacity < 1; for (const a of g.atoms) if (!m[a.el]) m[a.el] = new THREE.MeshStandardMaterial({ color: fillOf(a.el), roughness: 0.42, metalness: 0.04, transparent: t, opacity, depthWrite: !t });
    m.bond = new THREE.MeshStandardMaterial({ color: BOND, roughness: 0.5, metalness: 0.05, transparent: t, opacity, depthWrite: !t }); return m; }, [g, opacity]);
  useEffect(() => () => { for (const m of Object.values(mats)) m.dispose(); }, [mats]);
  const rimMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#8d97b0", side: THREE.BackSide, transparent: opacity < 1, opacity }), [opacity]);
  const sticks = useMemo(() => g.bonds.map((b) => ({ b, n: b.order === 1 ? 1 : b.order === 2 ? 2 : 3, hb: elementOf(g, b.a) === "H" || elementOf(g, b.b) === "H" })), [g]);
  const rad = (el) => (space ? elementStyle(el).vdw * 0.92 : BALL_R[el] ?? 0.4);
  const vis = (el) => showH || el !== "H";
  useFrame(() => {
    const c = desc.coords; const pose = desc.pose; const grp = group.current; if (!grp) return;
    grp.position.set(pose.pos[0], pose.pos[1], pose.pos[2]); grp.quaternion.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3]);
    for (const a of g.atoms) { const m = atomRefs.current[a.id]; const p = c[a.id]; if (m && p) m.position.set(p[0], p[1], p[2]); }
    for (const s of sticks) { const refs = bondRefs.current[s.b.id]; const A = c[s.b.a]; const B = c[s.b.b]; if (!refs || !A || !B) continue;
      tmpA.set(A[0], A[1], A[2]); tmpB.set(B[0], B[1], B[2]); tmpD.copy(tmpB).sub(tmpA); const L = tmpD.length() || 1e-6; tmpD.divideScalar(L); tmpQ.setFromUnitVectors(Y, tmpD);
      const off = s.n === 1 ? [0] : s.n === 2 ? [-0.1, 0.1] : [-0.17, 0, 0.17]; const pr = s.n > 1 ? perpendicular(desc, s.b, tmpD.clone()) : null; const r = s.hb ? 0.065 : 0.085;
      refs.forEach((m, i) => { if (!m) return; tmpP.copy(tmpA).add(tmpB).multiplyScalar(0.5); if (pr) tmpP.addScaledVector(pr, off[i] ?? 0); m.position.copy(tmpP); m.quaternion.copy(tmpQ); const rr = i >= s.n ? 0 : s.n > 1 ? r * 0.75 : r; m.scale.set(rr, L, rr); });
      const ht = hitRefs.current[s.b.id]; if (ht) { ht.position.copy(tmpA).add(tmpB).multiplyScalar(0.5); ht.quaternion.copy(tmpQ); ht.scale.set(r * 3.4, L * 0.7, r * 3.4); }
      const sl = sleeveRefs.current[s.b.id]; if (sl) { sl.position.copy(tmpA).add(tmpB).multiplyScalar(0.5); sl.quaternion.copy(tmpQ); sl.scale.set(r * (s.n > 1 ? 3.6 : 3), L, r * (s.n > 1 ? 3.6 : 3)); } }
  });
  const stopClick = (fn) => (e) => { e.stopPropagation(); if (e.delta > 5) return; fn?.(e); };
  return (
    <group ref={group} userData={{ model: desc.key }}>
      {g.atoms.map((a) => { const h = atomHalo?.get?.(a.id) ?? (selectedAtom === a.id ? "#38bdf8" : null); const R = rad(a.el); return (
        <group key={a.id} ref={(el) => { atomRefs.current[a.id] = el; }} visible={vis(a.el)}>
          <mesh geometry={SPHERE} scale={R} material={mats[a.el]} onClick={stopClick(() => onAtom?.(a.id, desc.key))} onPointerOver={() => { if (onAtom) document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }} userData={{ atom: a.id, model: desc.key }} />
          {a.el === "H" && !space && <mesh geometry={SPHERE} scale={R * 1.045} material={rimMat} />}
          {h && <mesh geometry={SPHERE} scale={R * 1.42} renderOrder={3} ref={(el) => { haloRefs.current[a.id] = el; }}><meshBasicMaterial color={h} transparent opacity={0.46} depthWrite={false} /></mesh>}
          {labels && <Html center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="iso-atomlbl" style={{ color: elementStyle(a.el).text === "#ffffff" ? "#fff" : "#14233a" }}>{a.el}</span></Html>}
        </group>); })}
      {!space && sticks.map((s) => { const hid = !vis(elementOf(g, s.b.a)) || !vis(elementOf(g, s.b.b)); const sleeve = bondHalo?.get?.(s.b.id) ?? (selectedBond === s.b.id ? "#38bdf8" : null); return (
        <group key={s.b.id} visible={!hid}>
          {[0, 1, 2].map((i) => <mesh key={i} geometry={CYL} material={mats.bond} visible={i < s.n} ref={(el) => { (bondRefs.current[s.b.id] ??= [])[i] = el; }} onClick={stopClick(() => onBond?.(s.b.id, desc.key))} />)}
          {onBond && <mesh geometry={CYL} ref={(el) => { hitRefs.current[s.b.id] = el; }} onClick={stopClick(() => onBond?.(s.b.id, desc.key))}><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>}
          {sleeve && <mesh geometry={CYL} renderOrder={2} ref={(el) => { sleeveRefs.current[s.b.id] = el; }} onClick={stopClick(() => onBond?.(s.b.id, desc.key))}><meshBasicMaterial color={sleeve} transparent opacity={0.45} depthWrite={false} /></mesh>}
        </group>); })}
    </group>
  );
}

