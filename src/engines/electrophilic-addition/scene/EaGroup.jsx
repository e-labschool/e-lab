import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import BondElectrons from "../../shared-3d/BondElectrons.jsx";
import { bondElectronBonds } from "../lib/bondElectrons.js";
import { FILL, BALL_R } from "../../isomerism-explorer/scene/MolModel.jsx";
import { planeNormalOf } from "../lib/geom.js";

// GENUINE 3D model of the whole scene.  Every frame it copies `scene.frame` into PRE-ALLOCATED meshes (atoms, bonds, orbital lobes, halos): nothing is created or destroyed while
// dragging.  A bond that is forming or breaking is a dashed line whose opacity follows its strength (qualitative: no bond-order numbers); the second line of a C=C fades as the
// pi bond is used.  Labels, partial charges and curly arrows are an HTML/SVG overlay (ui/Overlay.jsx) re-projected from the same coordinates.
const SPHERE = new THREE.SphereGeometry(1, 24, 16); const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false); const Y = new THREE.Vector3(0, 1, 0); const Z = new THREE.Vector3(0, 0, 1);
const MAXA = 90; const MAXB = 100; const DASHES = 6; const MAXL = 40; const NSOLID = 3;
const A = new THREE.Vector3(); const B = new THREE.Vector3(); const D = new THREE.Vector3(); const Q = new THREE.Quaternion(); const P = new THREE.Vector3(); const N = new THREE.Vector3(); const PERP = new THREE.Vector3();
export const ORB = { plus: "#3b82f6", minus: "#f97316", pi: "#14b8a6", empty: "#a855f7" };

export default function EaGroup({ scene, view }) {
  const { invalidate } = useThree(); const atomRefs = useRef([]); const bondRefs = useRef([]); const lobeRefs = useRef([]);
  useEffect(() => { const t = [40, 250, 800, 1800].map((ms) => setTimeout(invalidate, ms)); return () => t.forEach(clearTimeout); }, [invalidate]);
  const mats = useMemo(() => { const m = {}; for (const el of ["H", "C", "O", "Cl", "Br", "I"]) m[el] = new THREE.MeshStandardMaterial({ color: FILL[el] ?? elementStyle(el).color, roughness: 0.42, metalness: 0.04 });
    m.bond = new THREE.MeshStandardMaterial({ color: "#98a2b6", roughness: 0.5, metalness: 0.05 }); m.hit = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
    m.halo = new THREE.MeshBasicMaterial({ color: "#2563eb", transparent: true, opacity: 0.2, depthWrite: false });
    for (const k of ["plus", "minus", "pi", "empty"]) m[k] = new THREE.MeshStandardMaterial({ color: ORB[k], transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.5 }); return m; }, []);
  const dashMats = useMemo(() => Array.from({ length: MAXB }, () => new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.6, transparent: true, opacity: 0.6, depthWrite: false })), []);
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); dashMats.forEach((m) => m.dispose()); }, [mats, dashMats]);

  useFrame(() => {
    const f = scene.frame; const g = scene.displayGraph(); const co = f.coords; const v = view.current; const atoms = g.atoms; const sel = new Set(scene.selectedMol()?.atoms ?? []);
    const adj = {}; for (const b of f.bonds) { (adj[b.a] ??= []).push(b.b); (adj[b.b] ??= []).push(b.a); }
    for (let i = 0; i < MAXA; i += 1) { const grp = atomRefs.current[i]; if (!grp) continue; const a = atoms[i]; const p = a ? co[a.id] : null; if (!a || !p) { grp.visible = false; continue; }
      grp.visible = true; grp.position.set(p[0], p[1], p[2]); const R = v.space ? elementStyle(a.el).vdw * 0.9 : (BALL_R[a.el] ?? 0.4); const mesh = grp.children[0]; mesh.material = mats[a.el] ?? mats.C; mesh.scale.setScalar(R); mesh.userData.atom = a.id;
      const hit = grp.children[1]; hit.scale.setScalar(Math.max(R * 1.25, 0.6)); hit.userData.atom = a.id; const halo = grp.children[2]; halo.visible = sel.has(a.id); halo.scale.setScalar(R * 1.55); }
    for (let i = 0; i < MAXB; i += 1) { const grp = bondRefs.current[i]; if (!grp) continue; const b = f.bonds[i]; const pa = b ? co[b.a] : null; const pb = b ? co[b.b] : null; for (const c of grp.children) c.visible = false; if (!b || !pa || !pb || v.space || b.p <= 0.02) continue;
      A.set(...pa); B.set(...pb); D.copy(B).sub(A); const L = D.length(); if (L < 1e-6) continue; D.divideScalar(L); Q.setFromUnitVectors(Y, D);
      const hb = scene.attrs(b.a)?.el === "H" || scene.attrs(b.b)?.el === "H"; const r = hb ? 0.062 : 0.078;
      if (b.p >= 0.995) { const n = Math.min(NSOLID, Math.max(1, b.n)); const total = n + (b.pi > 0.02 ? 1 : 0);
        PERP.set(0, 0, 0); const nb = (adj[b.a] ?? []).find((o) => o !== b.b) ?? (adj[b.b] ?? []).find((o) => o !== b.a); if (nb && co[nb]) { N.set(...co[nb]).sub(A); N.addScaledVector(D, -N.dot(D)); PERP.copy(N); } if (PERP.lengthSq() < 1e-6) PERP.set(0, 0, 1).cross(D); if (PERP.lengthSq() < 1e-6) PERP.set(1, 0, 0).cross(D); PERP.normalize();
        for (let k = 0; k < total; k += 1) { const off = total === 1 ? 0 : (k - (total - 1) / 2) * 0.17; const fade = k >= n; const m = grp.children[fade ? NSOLID : k]; m.visible = true; if (fade) dashMats[i].opacity = 0.15 + 0.85 * b.pi; P.copy(A).add(B).multiplyScalar(0.5).addScaledVector(PERP, off); m.position.copy(P); m.quaternion.copy(Q); m.scale.set(r * (fade ? 0.75 : 1), L, r * (fade ? 0.75 : 1)); m.material = fade ? dashMats[i] : mats.bond; } }
      else { const len = L / DASHES; dashMats[i].opacity = 0.2 + 0.75 * b.p; for (let k = 0; k < DASHES; k += 1) { const m = grp.children[NSOLID + 1 + k]; m.visible = true; P.copy(A).addScaledVector(D, (k + 0.5) * len); m.position.copy(P); m.quaternion.copy(Q); m.scale.set(r * (0.6 + 0.4 * b.p), len * 0.5, r * (0.6 + 0.4 * b.p)); } } }
    // ---- orbitals: the p orbital of every sp2 carbon (two lobes of ONE orbital); the pi density; the EMPTY p orbital of a carbocation
    let oi = 0; const lobes = lobeRefs.current; for (let i = 0; i < lobes.length; i += 1) if (lobes[i]) lobes[i].visible = false;
    const lobe = (mat, c, ax, s, rx, ry, rz) => { const m = lobes[oi]; oi += 1; if (!m) return; m.visible = true; m.material = mat; m.position.set(c[0] + ax[0] * s, c[1] + ax[1] * s, c[2] + ax[2] * s); Q.setFromUnitVectors(Z, N.set(...ax)); m.quaternion.copy(Q); m.scale.set(rx, ry, rz); };
    const orb = !!(v.orbitals || v.porb); const pi = !!(v.pi || v.density); const op = v.orbOpacity ?? 0.42; mats.plus.opacity = op; mats.minus.opacity = op; mats.pi.opacity = op * 0.9; mats.empty.opacity = op * 0.8;
    if (orb || pi) { const dbl = new Set(); for (const b of f.bonds) if (b.n >= 2 || b.pi > 0.02) { dbl.add(b.a); dbl.add(b.b); }
      const sp2 = (id) => (adj[id] ?? []).length === 3 && co[id]; const axisOf = (id) => { const nb = adj[id]; return planeNormalOf(nb.map((o) => co[o])); };
      for (const a of atoms) { if (a.el !== "C" || !sp2(a.id)) continue; const isDbl = dbl.has(a.id); const cation = (a.charge ?? 0) > 0; if (!isDbl && !cation) continue; const ax = axisOf(a.id); const c = co[a.id];
        if (cation && !isDbl) { if (orb) { lobe(mats.empty, c, ax, 0.66, 0.4, 0.4, 0.66); lobe(mats.empty, c, ax, -0.66, 0.4, 0.4, 0.66); } }
        else if (orb && !pi) { lobe(mats.plus, c, ax, 0.66, 0.38, 0.38, 0.68); lobe(mats.minus, c, ax, -0.66, 0.38, 0.38, 0.68); } }
      if (pi) for (const b of f.bonds) { if (!(b.n >= 2 || b.pi > 0.02) || !co[b.a] || !co[b.b] || scene.attrs(b.a)?.el !== "C" || scene.attrs(b.b)?.el !== "C") continue; const strength = b.n >= 2 ? Math.max(0.15, 1 - 0) : b.pi; const ax = (adj[b.a] ?? []).length === 3 ? axisOf(b.a) : [0, 1, 0]; const c = [(co[b.a][0] + co[b.b][0]) / 2, (co[b.a][1] + co[b.b][1]) / 2, (co[b.a][2] + co[b.b][2]) / 2];
        const dir = [co[b.b][0] - co[b.a][0], co[b.b][1] - co[b.a][1], co[b.b][2] - co[b.a][2]]; const L = Math.hypot(...dir); const m1 = lobes[oi]; const m2 = lobes[oi + 1]; oi += 2; if (!m1 || !m2) break; for (const [m, s] of [[m1, 1], [m2, -1]]) { m.visible = true; m.material = mats.pi; m.position.set(c[0] + ax[0] * 0.6 * s, c[1] + ax[1] * 0.6 * s, c[2] + ax[2] * 0.6 * s);
          // an ellipsoid long along the C=C bond, flat across the plane: ONE pi bond, above and below
          Q.setFromUnitVectors(Z, N.set(dir[0] / L, dir[1] / L, dir[2] / L)); m.quaternion.copy(Q); m.scale.set(0.3 * strength + 0.04, 0.3 * strength + 0.04, L * 0.5 + 0.35); } } }
    void invalidate;
  });
  useEffect(() => { invalidate(); }, [view, invalidate]);
  return (
    <group>
      <BondElectrons getBonds={() => (view.current.bondE === false ? [] : bondElectronBonds(scene))} max={3} />
      {Array.from({ length: MAXA }, (_, i) => (
        <group key={`a${i}`} ref={(el) => { atomRefs.current[i] = el; }} visible={false}>
          <mesh geometry={SPHERE} material={mats.C} userData={{ atom: null }} />
          <mesh geometry={SPHERE} material={mats.hit} userData={{ atom: null }} />
          <mesh geometry={SPHERE} material={mats.halo} visible={false} renderOrder={2} />
        </group>))}
      {Array.from({ length: MAXB }, (_, i) => (
        <group key={`b${i}`} ref={(el) => { bondRefs.current[i] = el; }}>
          {Array.from({ length: NSOLID }, (_, k) => <mesh key={k} geometry={CYL} material={mats.bond} visible={false} />)}
          <mesh geometry={CYL} material={dashMats[i]} visible={false} />
          {Array.from({ length: DASHES }, (_, k) => <mesh key={`d${k}`} geometry={CYL} material={dashMats[i]} visible={false} />)}
        </group>))}
      {Array.from({ length: MAXL }, (_, i) => <mesh key={`o${i}`} geometry={SPHERE} material={mats.plus} visible={false} renderOrder={3} ref={(el) => { lobeRefs.current[i] = el; }} />)}
    </group>);
}
