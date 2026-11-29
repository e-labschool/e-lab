import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { FILL } from "../../isomerism-explorer/scene/MolModel.jsx";
import { BALL_R } from "../data/chemdata.js";
import { electronMarkers } from "../lib/electrons.js";
import { radicalAxis } from "../lib/geom.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";

// GENUINE 3D model of the whole scene.  Every frame it copies `scene.frame` (computed by lib/paths.js from the reaction coordinate, or from the free poses) into
// PRE-ALLOCATED meshes (atoms, bonds, electron markers, orbital lobes, labels): nothing is created or destroyed while dragging.  Partial bonds are dashes whose
// opacity follows the bond strength (qualitative: no bond-order numbers).  The camera is a separate object, so camera movement can never change a reaction.
const SPHERE = new THREE.SphereGeometry(1, 24, 16); const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false); const Y = new THREE.Vector3(0, 1, 0); const Z = new THREE.Vector3(0, 0, 1);
const MAXA = 72; const MAXB = 90; const DASHES = 6; const MAXE = 150; const MAXL = 30; const MAXO = 8; const MAXG = 16; const MAXP = 14;
const A = new THREE.Vector3(); const B = new THREE.Vector3(); const D = new THREE.Vector3(); const Q = new THREE.Quaternion(); const P = new THREE.Vector3();
const BOND = "#98a2b6";
export const COLORS = { bondA: "#f59e0b", bondB: "#2563eb", bond: "#0f766e", lone: "#334155", unpaired: "#e11d48", moving: "#f59e0b", plus: "#3b82f6", minus: "#f97316" };

export default function SceneGroup({ scene, view, uvRef }) {
  const { invalidate } = useThree(); const atomRefs = useRef([]); const bondRefs = useRef([]); const eRefs = useRef([]); const ringRefs = useRef([]); const lblRefs = useRef([]); const lobeRefs = useRef([]); const guideRefs = useRef([]); const phRefs = useRef([]);
  const hlRef = useRef(); const selRef = useRef(); const selRef2 = useRef(); const tsRef = useRef(); const tsEl = useRef(); const lampRef = useRef(); const aimRef = useRef(); const beamRef = useRef(); const excRef = useRef();
  useEffect(() => { const t = [40, 250, 800, 1800].map((ms) => setTimeout(invalidate, ms)); return () => t.forEach(clearTimeout); }, [invalidate]);
  const mats = useMemo(() => { const m = {}; for (const el of ["H", "C", "Cl", "Br"]) m[el] = new THREE.MeshStandardMaterial({ color: FILL[el] ?? elementStyle(el).color, roughness: 0.42, metalness: 0.04 }); m.bond = new THREE.MeshStandardMaterial({ color: BOND, roughness: 0.5, metalness: 0.05 });
    m.lone = new THREE.MeshBasicMaterial({ color: COLORS.lone }); m.bondE = new THREE.MeshBasicMaterial({ color: COLORS.bondA }); m.bondF = new THREE.MeshBasicMaterial({ color: COLORS.bondB }); m.unpaired = new THREE.MeshBasicMaterial({ color: COLORS.unpaired }); m.moving = new THREE.MeshBasicMaterial({ color: COLORS.moving });
    m.hit = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }); m.plus = new THREE.MeshStandardMaterial({ color: COLORS.plus, transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.5 }); m.minus = new THREE.MeshStandardMaterial({ color: COLORS.minus, transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.5 });
    m.sigma = new THREE.MeshStandardMaterial({ color: "#14b8a6", transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.5 }); return m; }, []);
  const dashMats = useMemo(() => Array.from({ length: MAXB }, () => new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.6, transparent: true, opacity: 0.6, depthWrite: false })), []);
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); dashMats.forEach((m) => m.dispose()); }, [mats, dashMats]);
  const reducedBeam = useRef(0);

  const lastSig = useRef("");
  useFrame(() => {
    const sigAcc = { s: "" };
    const f = scene.frame; const g = scene.displayGraph(); const co = f.coords; const v = view.current; const atoms = g.atoms; const showH = true; void showH;
    // ---- atoms
    for (let i = 0; i < MAXA; i += 1) { const grp = atomRefs.current[i]; if (!grp) continue; const a = atoms[i]; const p = a ? co[a.id] : null; if (!a || !p) { grp.visible = false; continue; }
      grp.visible = true; grp.position.set(p[0], p[1], p[2]); const R = v.space ? elementStyle(a.el).vdw * 0.9 : (BALL_R[a.el] ?? 0.4); const mesh = grp.children[0]; mesh.material = mats[a.el] ?? mats.C; mesh.scale.setScalar(R); mesh.userData.atom = a.id; const hit = grp.children[1]; hit.scale.setScalar(Math.max(R * 1.25, 0.6)); hit.userData.atom = a.id; }
    // ---- bonds
    const live = f.bonds; for (let i = 0; i < MAXB; i += 1) { const grp = bondRefs.current[i]; if (!grp) continue; const b = live[i]; const pa = b ? co[b.a] : null; const pb = b ? co[b.b] : null; const solid = grp.children[0];
      for (const c of grp.children) c.visible = false; if (!b || !pa || !pb || v.space || b.p <= 0.02) continue; A.set(...pa); B.set(...pb); D.copy(B).sub(A); const L = D.length(); if (L < 1e-6) continue; D.divideScalar(L); Q.setFromUnitVectors(Y, D);
      const hb = scene.attrs(b.a)?.el === "H" || scene.attrs(b.b)?.el === "H"; const r = hb ? 0.062 : 0.082;
      if (b.p >= 0.995) { solid.visible = true; P.copy(A).add(B).multiplyScalar(0.5); solid.position.copy(P); solid.quaternion.copy(Q); solid.scale.set(r, L, r); }
      else { const len = L / DASHES; dashMats[i].opacity = 0.2 + 0.75 * b.p; for (let k = 0; k < DASHES; k += 1) { const m = grp.children[1 + k]; m.visible = true; P.copy(A).addScaledVector(D, (k + 0.5) * len); m.position.copy(P); m.quaternion.copy(Q); m.scale.set(r * (0.6 + 0.4 * b.p), len * 0.5, r * (0.6 + 0.4 * b.p)); } } }
    // ---- electrons
    const markers = v.electrons ? electronMarkers(scene) : []; let ni = 0; let ri = 0;
    for (let i = 0; i < MAXE; i += 1) { const m = eRefs.current[i]; if (!m) continue; const mk = markers[i]; if (!mk) { m.visible = false; continue; } m.visible = true; m.position.set(...mk.pos);
      if (mk.kind === "unpaired") { m.material = mk.c === 0 ? mats.bondE : mk.c === 1 ? mats.bondF : mats.unpaired; m.scale.setScalar(mk.c != null ? 0.125 : 0.12); const ring = ringRefs.current[ri]; ri += 1; if (ring) { ring.visible = true; ring.position.set(...mk.pos); ring.scale.setScalar(0.2); } }
      else if (mk.kind === "moving") { m.material = mk.c === 1 ? mats.bondF : mats.bondE; m.scale.setScalar(0.125); } else if (mk.kind === "bond") { m.material = mk.c === 1 ? mats.bondF : mats.bondE; m.scale.setScalar(0.105); } else if (mk.kind === "lone" && mk.c != null) { m.material = mk.c === 1 ? mats.bondF : mats.bondE; m.scale.setScalar(0.105); } else { m.material = mats.lone; m.scale.setScalar(0.07); } ni += 1; }
    for (let i = ri; i < ringRefs.current.length; i += 1) if (ringRefs.current[i]) ringRefs.current[i].visible = false;
    // ---- labels (heavy atoms, charged atoms, radicals): element + charge + radical dot
    let li = 0; for (const a of atoms) { if (li >= MAXL) break; const p = co[a.id]; if (!p) continue; const q = a.charge ?? 0; const rad = a.rad ?? 0; const show = (a.el !== "H" && v.labels) || (a.el === "H" && (q !== 0 || rad > 0)); if (!show) continue;
      const el = lblRefs.current[li]; if (!el || !el.g || !el.span) continue; el.g.position.set(p[0], p[1], p[2]); el.g.visible = true; sigAcc.s += `${li}:${p[0].toFixed(3)},${p[1].toFixed(3)},${p[2].toFixed(3)};`; const sup = q === 0 ? "" : `${Math.abs(q) > 1 ? Math.abs(q) : ""}${q > 0 ? "+" : "−"}`; const dot = rad > 0 && v.charges ? "•" : ""; const txt = `${a.el}${v.charges ? sup : ""}${dot}`;
      if (el.span.dataset.t !== txt) { el.span.dataset.t = txt; el.span.textContent = ""; const b = document.createElement("b"); b.textContent = a.el; el.span.appendChild(b); const extra = document.createElement("i"); extra.textContent = txt.slice(a.el.length); el.span.appendChild(extra); } el.span.dataset.el = a.el; el.span.dataset.kind = q !== 0 ? "ion" : rad > 0 ? "radical" : "neutral"; el.span.dataset.atom = a.id; li += 1; }
    for (let i = li; i < MAXL; i += 1) { const l = lblRefs.current[i]; if (!l) continue; l.g.visible = false; if (l.span && l.span.dataset.t) { l.span.dataset.t = ""; l.span.textContent = ""; } } // an unused label is emptied (drei's Html does not hide itself on a demand frameloop; an empty label is display:none) sigAcc.s += `n${li};`; // a label that is no longer used must be hidden by one more frame (demand frameloop)
    // ---- ts mark
    const ts = f.cxs.find((c) => c.ts); const tg = tsRef.current; if (tg) { tg.visible = !!ts && v.tsMark !== false; if (tsEl.current) tsEl.current.style.display = tg.visible ? "" : "none"; if (ts && co[ts.tsAtom]) tg.position.set(co[ts.tsAtom][0], co[ts.tsAtom][1] + 0.75, co[ts.tsAtom][2]); }
    // ---- highlights: regenerated radical and selection
    const place = (ref, id, s) => { const m = ref.current; if (!m) return; const p = id ? co[id] : null; m.visible = !!p; if (p) { m.position.set(...p); m.scale.setScalar(s); } };
    const now = typeof performance !== "undefined" ? performance.now() : 0; const hl = scene.highlight && (scene.highlightUntil == null || now < scene.highlightUntil) ? scene.highlight : null; place(hlRef, hl, 0.95); place(selRef, scene.selection[0] && co[scene.selection[0]] ? scene.selection[0] : null, 0.75); place(selRef2, scene.selection[1] && co[scene.selection[1]] ? scene.selection[1] : null, 0.75);
    const exc = f.cxs.find((c) => c.excited && c.stage !== "separated"); const ex = excRef.current; if (ex) { ex.visible = !!exc; if (exc) { const s0 = exc.sites; const a0 = co[s0[0]]; const a1 = co[s0[s0.length - 1]]; if (a0 && a1) { ex.position.set((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2, (a0[2] + a1[2]) / 2); ex.scale.setScalar(0.7 + 0.12 * Math.hypot(a0[0] - a1[0], a0[1] - a1[1], a0[2] - a1[2])); } } }
    // ---- orbitals: the singly occupied p orbital of a radical carbon (two lobes of ONE orbital, one electron); the sigma / sigma* picture of a halogen molecule
    let oi = 0; const lobes = lobeRefs.current; for (let i = 0; i < MAXO; i += 1) if (lobes[i]) lobes[i].visible = false;
    if (v.orbitals) { mats.plus.opacity = v.orbOpacity ?? 0.4; mats.minus.opacity = v.orbOpacity ?? 0.4; mats.sigma.opacity = (v.orbOpacity ?? 0.4) * 0.9;
      for (const a of atoms) { if (a.el === "C" && (a.rad ?? 0) === 1) { const nb = neighbours(g, a.id); if (nb.length !== 3 || !co[a.id]) continue; const ax = radicalAxis(co, a.id, nb.map((n) => n.other)); const c = co[a.id]; for (const s of [1, -1]) { const m = lobes[oi]; oi += 1; if (!m) break; m.visible = true; m.material = s > 0 ? mats.plus : mats.minus; m.position.set(c[0] + ax[0] * 0.72 * s, c[1] + ax[1] * 0.72 * s, c[2] + ax[2] * 0.72 * s); Q.setFromUnitVectors(Z, new THREE.Vector3(...ax)); m.quaternion.copy(Q); m.scale.set(0.42, 0.42, 0.72); } }
        else if (["Cl", "Br"].includes(a.el)) { const nb = neighbours(g, a.id); if (nb.length === 1 && g.atoms.find((x) => x.id === nb[0].other).el === a.el && a.id < nb[0].other && co[nb[0].other]) { const p0 = co[a.id]; const p1 = co[nb[0].other]; const m = lobes[oi]; oi += 1; if (!m) break; m.visible = true; m.material = mats.sigma; m.position.set((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2); D.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); const L = D.length(); D.normalize(); Q.setFromUnitVectors(Z, D); m.quaternion.copy(Q); m.scale.set(0.5, 0.5, L * 0.62 + 0.3); } } } }
    // ---- approach guide: the line along which a halogen radical must come in (C-H axis) / the axis of the p orbital
    for (let i = 0; i < MAXG; i += 1) if (guideRefs.current[i]) guideRefs.current[i].visible = false;
    if (v.guide) { let gi = 0; const xr = atoms.filter((a) => ["Cl", "Br"].includes(a.el) && (a.rad ?? 0) === 1 && neighbours(g, a.id).length === 0);
      const cand = []; if (xr.length) for (const a of atoms) { if (a.el !== "H") continue; const nb = neighbours(g, a.id); const c = nb.length === 1 && g.atoms.find((x) => x.id === nb[0].other).el === "C" ? nb[0].other : null; if (!c || scene.entryOfAtom(a.id) >= 0) continue; let dm = 1e9; for (const x of xr) { const q = co[x.id]; const ph = co[a.id]; dm = Math.min(dm, Math.hypot(q[0] - ph[0], q[1] - ph[1], q[2] - ph[2])); } cand.push({ a, c, dm }); }
      cand.sort((p, q) => p.dm - q.dm); // the guide is drawn for the hydrogens nearest the halogen radical only (a few lines, not one per hydrogen)
      for (const { a, c } of cand.slice(0, 2)) { if (gi >= MAXG) break; const pc = co[c]; const ph = co[a.id]; A.set(...ph); D.set(ph[0] - pc[0], ph[1] - pc[1], ph[2] - pc[2]).normalize(); const m = guideRefs.current[gi]; gi += 1; m.visible = true; P.copy(A).addScaledVector(D, 1.1); m.position.copy(P); Q.setFromUnitVectors(Y, D); m.quaternion.copy(Q); m.scale.set(0.012, 0.95, 0.012); } }
    // drei <Html> reads its group's position BEFORE this callback runs, so a label would stay one frame stale on a demand frameloop: render once more whenever a label moved
    if (tg) sigAcc.s += `${tg.visible}:${tg.position.x.toFixed(3)},${tg.position.y.toFixed(3)};`; if (sigAcc.s !== lastSig.current) { lastSig.current = sigAcc.s; invalidate(); }
    // ---- UV lamp, beam, photons
    const uv = scene.uv; const pose = scene.uvPose(); const showUv = !!v.uv && !!pose; const lamp = pose ? pose.lamp : [0, 0, 0]; const aim = pose ? pose.aim : [0, 0, 0]; if (aimRef.current) aimRef.current.visible = false; for (const r of [lampRef, beamRef]) if (r.current) r.current.visible = showUv;
    if (showUv) { lampRef.current.position.set(...lamp); D.set(aim[0] - lamp[0], aim[1] - lamp[1], aim[2] - lamp[2]); const L0 = D.length() || 1; D.normalize(); Q.setFromUnitVectors(Z, D); lampRef.current.quaternion.copy(Q); const beamLen = Math.max(0.5, L0 - 0.55); beamRef.current.visible = uv.on; beamRef.current.position.set(lamp[0] + D.x * beamLen / 2, lamp[1] + D.y * beamLen / 2, lamp[2] + D.z * beamLen / 2); beamRef.current.quaternion.setFromUnitVectors(Y, D); beamRef.current.scale.set(0.05, beamLen, 0.05);
      const t = (typeof performance !== "undefined" ? performance.now() : 0) / 1000; for (let i = 0; i < MAXP; i += 1) { const ph = phRefs.current[i]; if (!ph) continue; ph.visible = uv.on && !v.reduced; if (!ph.visible) continue; const s = ((t * 2.2 + i / MAXP * 1) % 1); const d = s * beamLen; ph.position.set(lamp[0] + D.x * d, lamp[1] + D.y * d, lamp[2] + D.z * d); ph.scale.setScalar(0.07); } void L0; reducedBeam.current += 0; }
  });
  useEffect(() => { if (!scene.uv.on) return undefined; let raf = 0; const loop = () => { invalidate(); raf = requestAnimationFrame(loop); }; if (!view.current.reduced) raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [invalidate, view, scene, scene.uv.on]);
  useEffect(() => { invalidate(); }, [view, invalidate]);
  return (
    <group>
      {Array.from({ length: MAXA }, (_, i) => (
        <group key={`a${i}`} ref={(el) => { atomRefs.current[i] = el; }} visible={false}>
          <mesh geometry={SPHERE} material={mats.C} userData={{ atom: null }} />
          <mesh geometry={SPHERE} material={mats.hit} userData={{ atom: null }} />
        </group>))}
      {Array.from({ length: MAXB }, (_, i) => (
        <group key={`b${i}`} ref={(el) => { bondRefs.current[i] = el; }}>
          <mesh geometry={CYL} material={mats.bond} visible={false} />
          {Array.from({ length: DASHES }, (_, k) => <mesh key={k} geometry={CYL} material={dashMats[i]} visible={false} />)}
        </group>))}
      {Array.from({ length: MAXE }, (_, i) => <mesh key={`e${i}`} geometry={SPHERE} material={mats.lone} visible={false} ref={(el) => { eRefs.current[i] = el; }} renderOrder={5} />)}
      {Array.from({ length: 10 }, (_, i) => <mesh key={`r${i}`} visible={false} ref={(el) => { ringRefs.current[i] = el; }} renderOrder={6}><ringGeometry args={[0.8, 1, 24]} /><meshBasicMaterial color={COLORS.unpaired} transparent opacity={0.8} side={THREE.DoubleSide} depthTest={false} /></mesh>)}
      {Array.from({ length: MAXL }, (_, i) => (
        <group key={`l${i}`} visible={false} ref={(el) => { if (el) lblRefs.current[i] = { g: el, span: lblRefs.current[i]?.span ?? null }; }}>
          <Html center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="fr-atomlbl" ref={(el) => { if (el) { lblRefs.current[i] = { g: lblRefs.current[i]?.g, span: el }; } }} /></Html>
        </group>))}
      {Array.from({ length: MAXO }, (_, i) => <mesh key={`o${i}`} geometry={SPHERE} material={mats.plus} visible={false} renderOrder={3} ref={(el) => { lobeRefs.current[i] = el; }} />)}
      {Array.from({ length: MAXG }, (_, i) => <mesh key={`g${i}`} geometry={CYL} visible={false} ref={(el) => { guideRefs.current[i] = el; }} renderOrder={1}><meshBasicMaterial color="#64748b" transparent opacity={0.45} depthWrite={false} /></mesh>)}
      <mesh geometry={SPHERE} ref={hlRef} visible={false} renderOrder={2}><meshBasicMaterial color="#facc15" transparent opacity={0.28} depthWrite={false} /></mesh>
      <mesh geometry={SPHERE} ref={selRef} visible={false} renderOrder={2}><meshBasicMaterial color="#2563eb" transparent opacity={0.22} depthWrite={false} /></mesh>
      <mesh geometry={SPHERE} ref={selRef2} visible={false} renderOrder={2}><meshBasicMaterial color="#2563eb" transparent opacity={0.22} depthWrite={false} /></mesh>
      <mesh geometry={SPHERE} ref={excRef} visible={false} renderOrder={2}><meshBasicMaterial color="#a855f7" transparent opacity={0.16} depthWrite={false} /></mesh>
      <group ref={tsRef} visible={false}><Html center zIndexRange={[6, 0]} style={{ pointerEvents: "none" }}><span className="fr-ts" data-testid="fr-ts-mark" ref={tsEl} style={{ display: "none" }}>‡</span></Html></group>
      <group ref={lampRef} visible={false}><mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.28, 0.4, 0.9, 20]} /><meshStandardMaterial color="#7c3aed" /></mesh><mesh position={[0, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.46, 0.34, 20, 1, true]} /><meshStandardMaterial color="#c4b5fd" side={THREE.DoubleSide} /></mesh><mesh><sphereGeometry args={[0.8, 12, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh></group>
      <mesh ref={aimRef} visible={false}><sphereGeometry args={[0.01, 4, 3]} /></mesh>
      <mesh geometry={CYL} ref={beamRef} visible={false} renderOrder={1}><meshBasicMaterial color="#a78bfa" transparent opacity={0.28} depthWrite={false} /></mesh>
      {Array.from({ length: MAXP }, (_, i) => <mesh key={`p${i}`} geometry={SPHERE} visible={false} ref={(el) => { phRefs.current[i] = el; }} renderOrder={4}><meshBasicMaterial color="#c4b5fd" transparent opacity={0.8} depthWrite={false} /></mesh>)}
    </group>);
}
