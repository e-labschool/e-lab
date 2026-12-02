import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { orbitalLobes, PHASE_COLORS } from "../lib/orbitals.js";
import { BALL_R, fillOf } from "../../isomerism-explorer/scene/MolModel.jsx";
import BondElectrons from "../../shared-3d/BondElectrons.jsx";
import { bondElectronBonds } from "../lib/bondElectrons.js";

// GENUINE 3D model of the reacting system.  Every frame it copies `ctl.frame` (computed by lib/geometry.js from the single reaction coordinate) into pre-allocated
// meshes: atoms, ordinary bonds, and PARTIAL bonds drawn as dashes whose opacity follows the bond strength (qualitative: no bond-order numbers).  Nothing is rebuilt
// while dragging.  The group carries the substrate pose; the camera is a separate object, so camera movement can never change the reaction.
const SPHERE = new THREE.SphereGeometry(1, 26, 18); const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false); const Y = new THREE.Vector3(0, 1, 0); const DASHES = 7;
const A = new THREE.Vector3(); const B = new THREE.Vector3(); const D = new THREE.Vector3(); const M = new THREE.Vector3(); const Q = new THREE.Quaternion(); const P = new THREE.Vector3();
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const BOND = "#98a2b6";
export const ROLE_COLORS = { nu: "#2563eb", carbon: "#ea580c", lg: "#16a34a" };

export default function ReactionGroup({ ctl, view, onAtom, hitRef }) {
  const sys = ctl.sys; const { invalidate } = useThree(); const group = useRef(); const tsLabel = useRef();
  useEffect(() => { const t = [40, 250, 800, 1800].map((ms) => setTimeout(invalidate, ms)); return () => t.forEach(clearTimeout); }, [invalidate]); // drei <Html> mounts its DOM asynchronously: repaint once it exists
  const grabRefs = useRef({}); const atomRefs = useRef({}); const bondRefs = useRef({}); const labelRefs = useRef({}); const ringRefs = useRef({}); const tsRef = useRef(); const axisRef = useRef(); const planeRef = useRef(); const lobeRefs = useRef([]); const nodeRef = useRef(); const solvRefs = useRef([]); const lobeMats = useMemo(() => ({ plus: new THREE.MeshStandardMaterial({ color: PHASE_COLORS.plus, transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.5 }), minus: new THREE.MeshStandardMaterial({ color: PHASE_COLORS.minus, transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.5 }) }), []);
  const atoms = useMemo(() => sys.graph.atoms, [sys]);
  const hiddenIds = useMemo(() => new Set([...sys.nuAtoms, ...sys.baseAtoms]), [sys]); // Explore: the nucleophile (and its proton acceptor) are not on the canvas until a nucleophile tile is dropped
  const pairs = useMemo(() => { const set = new Map(); for (const s of sys.states) for (const b of s.bonds) set.set(key(b.a, b.b), { a: b.a, b: b.b, order: b.order });
    for (const st of ctl.path.steps) for (const pr of [st.breaking, st.forming]) if (pr) set.set(key(...pr), set.get(key(...pr)) ?? { a: pr[0], b: pr[1], order: 1 });
    for (const st of ctl.path.steps) if (st.kind === "proton") { set.set(key(st.base, st.hydrogen), { a: st.base, b: st.hydrogen, order: 1 }); }
    return [...set.entries()]; }, [sys, ctl]);
  const mats = useMemo(() => { const m = {}; for (const a of atoms) if (!m[a.el]) m[a.el] = new THREE.MeshStandardMaterial({ color: fillOf(a.el), roughness: 0.42, metalness: 0.04 }); m.bond = new THREE.MeshStandardMaterial({ color: BOND, roughness: 0.5, metalness: 0.05 }); return m; }, [atoms]);
  const dashMats = useMemo(() => Object.fromEntries(pairs.map(([k]) => [k, new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.6, transparent: true, opacity: 0.6, depthWrite: false })])), [pairs]);
  const hitMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), []);
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); Object.values(dashMats).forEach((m) => m.dispose()); hitMat.dispose(); }, [mats, dashMats, hitMat]);
  const radius = (el) => (view.current.space ? elementStyle(el).vdw * 0.92 : BALL_R[el] ?? 0.4);

  useFrame(() => {
    const f = ctl.frame; const g = group.current; if (!g) return; const v = view.current;
    g.position.set(...ctl.sub.pos); g.quaternion.set(...ctl.sub.quat); const c = f.coords;
    for (const a of atoms) { const m = atomRefs.current[a.id]; const p = c[a.id]; if (!m) continue; if (!p || (v.hideNu && hiddenIds.has(a.id))) { m.visible = false; const lb = labelRefs.current[a.id]; if (lb) lb.style.display = "none"; continue; } m.position.set(p[0], p[1], p[2]); const R = radius(a.el); m.children[0].scale.setScalar(R); const hit = m.children[1]; if (hit) hit.scale.setScalar(Math.max(R * 1.2, 0.62));
      m.visible = v.showH || a.el !== "H"; const ring = ringRefs.current[a.id]; if (ring) { const role = v.roles ? (a.id === sys.Nu ? "nu" : a.id === sys.C ? "carbon" : a.id === sys.X ? "lg" : null) : null; ring.visible = !!role; if (role) { ring.material.color.set(ROLE_COLORS[role]); ring.scale.setScalar(R * 1.55); } }
      const grab = grabRefs.current[a.id]; if (grab) { const cue = ctl.cueTarget(); const on = !v.hideCue && cue && ((cue === "nu" && sys.nuAtoms[0] === a.id) || (cue === "lg" && a.id === sys.X)); grab.style.display = on ? "" : "none"; }
      const lab = labelRefs.current[a.id]; if (lab) { const L = f.labels[a.id]; const el = v.labels !== false && a.el !== "H" ? a.el : ""; const ch = L ? L.text : ""; const txt = el + ch; if (lab.dataset.t !== txt) { lab.dataset.t = txt; lab.textContent = ""; const b = document.createElement("b"); b.textContent = el; lab.appendChild(b); if (ch) { const i = document.createElement("i"); i.textContent = ch; lab.appendChild(i); } } lab.dataset.k = L?.kind ?? ""; lab.style.display = v.showCharges === false && !(v.labels !== false && a.el !== "H") ? "none" : ""; } }
    const live = new Set(f.bonds.map((b) => key(b.a, b.b)));
    for (const [k, def] of pairs) {
      const refs = bondRefs.current[k]; if (!refs) continue; const b = live.has(k) ? f.bonds.find((x) => key(x.a, x.b) === k) : null; const pa = c[def.a]; const pb = c[def.b];
      const hide = !b || !pa || !pb || (v.hideNu && (hiddenIds.has(def.a) || hiddenIds.has(def.b))) || (!v.showH && (atoms.find((x) => x.id === def.a).el === "H" || atoms.find((x) => x.id === def.b).el === "H")) || v.space;
      refs.solid.forEach((m) => { m.visible = false; }); refs.dash.forEach((m) => { m.visible = false; }); if (hide) continue;
      A.set(...pa); B.set(...pb); D.copy(B).sub(A); const L = D.length(); D.divideScalar(L || 1); Q.setFromUnitVectors(Y, D); const hb = atoms.find((x) => x.id === def.a).el === "H" || atoms.find((x) => x.id === def.b).el === "H"; const r = hb ? 0.062 : 0.082;
      if (b.style === "full") { const n = b.order; const off = n === 1 ? [0] : n === 2 ? [-0.1, 0.1] : [-0.17, 0, 0.17]; const perp = new THREE.Vector3(0, 0, 1).cross(D); if (perp.lengthSq() < 0.01) perp.set(1, 0, 0).cross(D); perp.normalize();
        for (let i = 0; i < n; i += 1) { const m = refs.solid[i]; m.visible = true; M.copy(A).add(B).multiplyScalar(0.5).addScaledVector(perp, off[i]); m.position.copy(M); m.quaternion.copy(Q); const rr = n > 1 ? r * 0.75 : r; m.scale.set(rr, L, rr); } }
      else { const mat = dashMats[k]; mat.opacity = 0.22 + 0.72 * b.p; const len = L / DASHES; for (let i = 0; i < DASHES; i += 1) { const m = refs.dash[i]; m.visible = true; P.copy(A).addScaledVector(D, (i + 0.5) * len); m.position.copy(P); m.quaternion.copy(Q); m.scale.set(r * 0.9, len * 0.5, r * 0.9); } }
    }
    { const on = !!v.orbitals && !v.hideNu; const op = v.orbOpacity ?? 0.4; lobeMats.plus.opacity = op; lobeMats.minus.opacity = op; const o = on ? orbitalLobes(sys, ctl.path, ctl.xi, c) : { lobes: [], node: null };
      lobeRefs.current.forEach((m, i) => { if (!m) return; const l = o.lobes[i]; m.visible = !!l; if (!l) return; m.material = lobeMats[l.phase]; m.position.set(...l.c); Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...l.dir)); m.quaternion.copy(Q); m.scale.set(l.rad, l.rad, l.half); });
      const nd = nodeRef.current; if (nd) { nd.visible = !!o.node; if (o.node) { nd.position.set(...o.node.node); Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...o.node.dir)); nd.quaternion.copy(Q); } } }
    { const on = !!v.solvation && v.solventCls === "protic"; const pool = solvRefs.current; let n = 0;
      if (on) { const sites = []; const X = c[sys.X]; const Cc = c[sys.C]; if (X && Cc && Math.hypot(X[0] - Cc[0], X[1] - Cc[1], X[2] - Cc[2]) > 2.8) sites.push([X, Cc, 4]); if (sys.nuc.charge < 0 && !ctl.engaged && !v.hideNu && c[sys.Nu]) sites.push([c[sys.Nu], Cc, 3]);
        for (const [site, ref, cnt] of sites) { A.set(...site); D.set(site[0] - ref[0], site[1] - ref[1], site[2] - ref[2]).normalize(); const e1 = new THREE.Vector3(0, 1, 0); if (Math.abs(D.y) > 0.9) e1.set(1, 0, 0); e1.cross(D).normalize(); const e2 = D.clone().cross(e1).normalize();
          for (let i = 0; i < cnt && n < pool.length; i += 1, n += 1) { const ph = (i / cnt) * 2 * Math.PI; const dir = D.clone().multiplyScalar(0.5).addScaledVector(e1, Math.cos(ph) * 0.85).addScaledVector(e2, Math.sin(ph) * 0.85).normalize(); const O = A.clone().addScaledVector(dir, 2.9); const perp = dir.clone().cross(e1.clone().multiplyScalar(Math.cos(ph + 1)).addScaledVector(e2, Math.sin(ph + 1))).normalize(); const grp = pool[n]; grp.visible = true; grp.children[0].position.copy(O); grp.children[1].position.copy(O).addScaledVector(dir, -0.96); grp.children[2].position.copy(O).addScaledVector(dir, -0.28).addScaledVector(perp, 0.92); [3, 4].forEach((ci, hi) => { const H = grp.children[hi + 1].position; const st = grp.children[ci]; const dv = H.clone().sub(O); const L = dv.length(); st.position.copy(O).addScaledVector(dv, 0.5); st.quaternion.setFromUnitVectors(Y, dv.normalize()); st.scale.set(0.04, L, 0.04); }); } } }
      for (let i = n; i < pool.length; i += 1) if (pool[i]) pool[i].visible = false; }
    const pl = planeRef.current; if (pl) { const on = !!v.plane && sys.retained.length === 3; pl.visible = on; if (on) { // the plane through the three retained attachment atoms: it follows the REAL geometry (flat at the SN2 TS / planar carbocation)
        const [p1, p2, p3] = sys.retained.map((r) => c[r.id]); A.set(...p1); B.set(...p2); D.set(...p3); M.copy(A).add(B).add(D).divideScalar(3); const n1 = B.clone().sub(A); const n2 = D.clone().sub(A); n1.cross(n2).normalize(); if (n1.z < 0) n1.negate(); Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n1); pl.position.copy(M); pl.quaternion.copy(Q); } }
    const tsEl = tsLabel.current; if (tsEl) { const on = !!f.stage.ts && v.tsMark !== false; tsEl.style.display = on ? "" : "none"; }
    const ax = axisRef.current; if (ax) { const on = !!v.axis; /* Explore/Learn: no guide line unless the teacher switches it on (Options > Approach axis guide) */ ax.visible = !!on; if (on) { const tipA = c[sys.X]; const nuP = c[sys.Nu]; const z0 = Math.min(-0.5, nuP[2] - 0.8); const z1 = Math.max(tipA[2] + 0.8, 1); ax.position.set(0, 0, (z0 + z1) / 2); ax.scale.set(0.012, z1 - z0, 0.012); ax.quaternion.setFromUnitVectors(Y, new THREE.Vector3(0, 0, 1)); } }
  });
  return (
    <>
    <BondElectrons getBonds={() => (view.current.bondE === false ? [] : bondElectronBonds(ctl, view.current.hideNu ? hiddenIds : null))} max={2} />
    <group ref={group}>
      {atoms.map((a) => (
        <group key={a.id} ref={(el) => { atomRefs.current[a.id] = el; }}>
          <mesh geometry={SPHERE} material={mats[a.el]} userData={{ atom: a.id }} />
          <mesh geometry={SPHERE} material={hitMat} userData={{ atom: a.id }} onClick={(e) => { e.stopPropagation(); if (e.delta <= 5) onAtom?.(a.id); }} />
          <mesh geometry={SPHERE} ref={(el) => { ringRefs.current[a.id] = el; }} visible={false} renderOrder={2}><meshBasicMaterial color="#2563eb" transparent opacity={0.28} depthWrite={false} /></mesh>
          <Html center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}><span className="ns-grab" style={{ display: "none" }} data-testid="ns-grab" aria-hidden="true" ref={(el) => { grabRefs.current[a.id] = el; }}><span>Drag me</span></span></Html>
          <Html center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="ns-atomlbl" data-el={a.el} data-atom={a.id} ref={(el) => { labelRefs.current[a.id] = el; }} /></Html>
        </group>))}
      {pairs.map(([k]) => (
        <group key={k}>
          {[0, 1, 2].map((i) => <mesh key={`s${i}`} geometry={CYL} material={mats.bond} visible={false} ref={(el) => { (bondRefs.current[k] ??= { solid: [], dash: [] }).solid[i] = el; }} />)}
          {Array.from({ length: DASHES }, (_, i) => <mesh key={`d${i}`} geometry={CYL} material={dashMats[k]} visible={false} ref={(el) => { (bondRefs.current[k] ??= { solid: [], dash: [] }).dash[i] = el; }} />)}
        </group>))}
      <mesh ref={planeRef} visible={false} renderOrder={0}><circleGeometry args={[1.8, 48]} /><meshBasicMaterial color="#7c3aed" transparent opacity={0.09} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (<group key={`solv${i}`} visible={false} ref={(el) => { solvRefs.current[i] = el; }}><mesh geometry={SPHERE} scale={0.27}><meshStandardMaterial color="#e2574c" transparent opacity={0.85} roughness={0.5} /></mesh><mesh geometry={SPHERE} scale={0.14}><meshStandardMaterial color="#f1f5f9" transparent opacity={0.95} /></mesh><mesh geometry={SPHERE} scale={0.14}><meshStandardMaterial color="#f1f5f9" transparent opacity={0.95} /></mesh><mesh geometry={CYL}><meshStandardMaterial color="#cbd5e1" /></mesh><mesh geometry={CYL}><meshStandardMaterial color="#cbd5e1" /></mesh></group>))}
      {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={`lobe${i}`} geometry={SPHERE} material={lobeMats.plus} visible={false} renderOrder={3} ref={(el) => { lobeRefs.current[i] = el; }} />)}
      <mesh ref={nodeRef} visible={false} renderOrder={3}><ringGeometry args={[0.28, 0.34, 40]} /><meshBasicMaterial color="#475569" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh geometry={CYL} ref={axisRef} visible={false} renderOrder={1}><meshBasicMaterial color="#64748b" transparent opacity={0.35} depthWrite={false} /></mesh>
      <group ref={tsRef} visible={false}><Html position={[0.55, 0.75, 0.2]} center zIndexRange={[6, 0]} style={{ pointerEvents: "none" }}><span className="ns-ts" data-testid="ts-mark" ref={tsLabel} style={{ display: "none" }}>‡</span></Html></group>
      {view.current.extra?.(ctl, group)}
    </group>
    </>
  );
}
