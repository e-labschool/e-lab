import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import * as THREE from "three";
import StudioLighting from "../../shared-3d/StudioLighting.jsx";
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { orbitPosition } from "../../shared-3d/stageKeys.js";
import { neighbours, monocycle, elementOf } from "../lib/molecularGraph.js";
import { boundingRadius } from "../lib/geometryEngine.js";
import { principalRotation } from "../lib/viewAlign.js";
import { OVERLAY_COLOURS as COL } from "./overlays.js";
import { add, cross, norm, perp, scale, sub, len } from "../lib/vec3.js";

// The 3D scene: atoms are spheres, bonds are cylinders (a double / triple bond is 2 / 3 parallel cylinders, an aromatic bond one cylinder
// plus a translucent ring), every position comes from the coordinate set of the SAME molecular graph.  Selection / overlay highlights
// are extra translucent halos: the molecule itself is never recoloured.
const SPHERE = new THREE.SphereGeometry(1, 28, 20); const CYL = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false);
const Y = new THREE.Vector3(0, 1, 0);
const BALL_R = { C: 0.38, H: 0.24 }; const CARBON_FILL = "#2b2f36";
const fillOf = (el) => (el === "C" ? CARBON_FILL : elementStyle(el).color);
export const DEFAULT_DIR = norm([0.1, 0.16, 1]);
const alignQuat = (graph, coords) => { const R = principalRotation(graph, coords); const m = new THREE.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1); return new THREE.Quaternion().setFromRotationMatrix(m); };

function Stick({ a, b, radius, color, opacity = 1, onClick, offset = [0, 0, 0], data }) {
  const { pos, quat, length } = useMemo(() => {
    const A = new THREE.Vector3(a[0] + offset[0], a[1] + offset[1], a[2] + offset[2]); const B = new THREE.Vector3(b[0] + offset[0], b[1] + offset[1], b[2] + offset[2]);
    const d = B.clone().sub(A); const length = d.length() || 1e-6; const quat = new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());
    return { pos: A.add(B).multiplyScalar(0.5), quat, length };
  }, [a, b, offset]);
  return (
    <mesh geometry={CYL} position={pos} quaternion={quat} scale={[radius, length, radius]} onClick={onClick} userData={data} renderOrder={opacity < 1 ? 2 : 0}>
      <meshStandardMaterial color={color} roughness={0.5} metalness={0.05} transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1} />
    </mesh>
  );
}

function ViewerBridge({ apiRef, camRef, coords, fitKey, controls, pad, alignRef, realign, onView }) {
  const { camera, gl, size, invalidate } = useThree();
  const viewRef = useRef(onView); viewRef.current = onView;
  useFrame(() => { viewRef.current?.(); }); // runs only when a frame is rendered (camera moved / scene changed): the floating tools follow it
  const last = useRef({ key: null, R: 0 });
  const R = useMemo(() => boundingRadius(coords) + pad, [coords, pad]);
  const distFor = (r) => { const fov = (camera.fov * Math.PI) / 360; const asp = size.width / Math.max(1, size.height); return (r / Math.sin(fov)) * (asp < 1 ? 1 / asp : 1) * 1.02; };
  const place = (dir, r) => { const d = distFor(r); camera.position.set(dir[0] * d, dir[1] * d, dir[2] * d); camera.near = 0.1; camera.far = Math.max(60, d * 8); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); if (controls.current) { controls.current.target.set(0, 0, 0); controls.current.minDistance = 2; controls.current.maxDistance = d * 4; controls.current.update(); } invalidate(); };
  useEffect(() => {
    if (last.current.key !== fitKey) { place(DEFAULT_DIR, R); last.current = { key: fitKey, R }; return; }
    if (R > last.current.R * 1.02) { // the molecule grew: zoom out just enough to keep it in view, keep the viewing direction
      const dir = camera.position.clone().normalize().toArray(); const need = distFor(R); if (camera.position.length() < need) { camera.position.set(dir[0] * need, dir[1] * need, dir[2] * need); if (controls.current) controls.current.maxDistance = need * 4; controls.current?.update(); } last.current.R = R; invalidate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [R, fitKey, size.width, size.height]);
  useEffect(() => {
    const api = {
      fit() { realign(); const dir = camera.position.clone().normalize().toArray(); place(dir, R); last.current.R = R; },
      reset() { realign(); place(DEFAULT_DIR, R); last.current.R = R; },
      orbit(az, pol) { const p = orbitPosition([camera.position.x, camera.position.y, camera.position.z], [0, 0, 0], az, pol); camera.position.set(p[0], p[1], p[2]); camera.lookAt(0, 0, 0); controls.current?.update(); invalidate(); },
      zoom(f) { const d = camera.position.length(); const nd = Math.min(controls.current?.maxDistance ?? 1e9, Math.max(controls.current?.minDistance ?? 1, d * f)); camera.position.multiplyScalar(nd / d); controls.current?.update(); invalidate(); },
      distance() { return camera.position.length(); },
      screenOf(p) { const v = new THREE.Vector3(p[0], p[1], p[2]).applyQuaternion(alignRef.current).project(camera); const r = gl.domElement.getBoundingClientRect(); return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height, clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height }; },
      direction() { return camera.position.clone().normalize().toArray(); },
      pose() { return { dir: camera.position.clone().normalize().toArray(), dist: camera.position.length() }; },
      setPose(p) { if (!p?.dir) return; camera.position.set(p.dir[0] * p.dist, p.dir[1] * p.dist, p.dir[2] * p.dist); camera.lookAt(0, 0, 0); controls.current?.update(); invalidate(); },
    };
    if (apiRef) apiRef.current = api; if (camRef) camRef.current = api;
    return () => { if (apiRef) apiRef.current = null; if (camRef) camRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [R, camera, gl, invalidate, size.width, size.height]);
  return null;
}

function perpendicularFor(graph, coords, bond) {
  const A = coords[bond.a]; const B = coords[bond.b]; const d = norm(sub(B, A));
  for (const end of [bond.a, bond.b]) for (const n of neighbours(graph, end)) { if (n.other === (end === bond.a ? bond.b : bond.a)) continue; const v = sub(coords[n.other], coords[end]); const c = cross(d, v); if (len(c) > 0.2) return norm(cross(c, d)); }
  return perp(d);
}

export default function Scene3D({ graph, coords, model, showH, labels, numbering, overlay, selection, ghosts, hoverSlot, onAtom, onBond, onSlot, onEmpty, fitKey, autoRotate, apiRef, camRef, aa, canvasKey, angles, onView, previewEl }) {
  const controls = useRef(null); const down = useRef([0, 0]);
  const space = model === "space";
  const coordsRef = useRef(coords); const graphRef = useRef(graph); useEffect(() => { coordsRef.current = coords; graphRef.current = graph; }, [coords, graph]);
  const [align, setAlign] = useState(() => alignQuat(graph, coords)); const alignRef = useRef(align); useEffect(() => { alignRef.current = align; }, [align]);
  const realign = useCallback(() => setAlign(alignQuat(graphRef.current, coordsRef.current)), []);
  useEffect(() => { realign(); }, [fitKey, realign]);
  const atoms = useMemo(() => graph.atoms.filter((a) => (showH || a.el !== "H") && coords[a.id]), [graph, coords, showH]);
  const bonds = useMemo(() => graph.bonds.filter((b) => coords[b.a] && coords[b.b] && (showH || (elementOf(graph, b.a) !== "H" && elementOf(graph, b.b) !== "H"))), [graph, coords, showH]);
  const aromaticRing = useMemo(() => { const r = monocycle(graph); if (!r || !r.every((id, i) => neighbours(graph, id).find((n) => n.other === r[(i + 1) % r.length])?.bond.aromatic)) return null; return r; }, [graph]);
  const radius = (el) => (space ? elementStyle(el).vdw * 0.92 : BALL_R[el] ?? 0.35);
  const selAtom = selection?.atom; const selBond = selection?.bond; const extra = selection?.atoms;
  const halo = (id) => (id === selAtom ? { c: COL.select, o: 0.45, k: 1.45 } : extra?.has(id) ? { c: COL.added, o: 0.5, k: 1.4 } : overlay?.subAtoms.has(id) ? { c: COL.sub, o: 0.42, k: 1.35 } : overlay?.parentAtoms.has(id) ? { c: COL.parent, o: 0.36, k: 1.35 } : null);
  const handleMissed = (e) => { if (Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 5) return; onEmpty?.(); };
  const stop = (fn) => (e) => { e.stopPropagation(); if (e.delta > 5) return; fn(); };
  return (
    <Canvas key={canvasKey} frameloop={autoRotate ? "always" : "demand"} dpr={[1, 2]} gl={{ antialias: aa, alpha: true, powerPreference: "default", preserveDrawingBuffer: false }} camera={{ fov: 32, position: [2, 3, 12] }} style={{ position: "absolute", inset: 0 }}
      onPointerDown={(e) => { down.current = [e.clientX, e.clientY]; }} onPointerMissed={handleMissed}>
      <StudioLighting intensity={0.85} />
      <OrbitControls ref={controls} makeDefault enablePan enableDamping dampingFactor={0.14} rotateSpeed={0.85} zoomSpeed={0.9} autoRotate={autoRotate} autoRotateSpeed={1.4} screenSpacePanning />
      <ViewerBridge apiRef={apiRef} camRef={camRef} coords={coords} fitKey={fitKey} controls={controls} pad={space ? 2.1 : 0.6} alignRef={alignRef} realign={realign} onView={onView} />
      <group quaternion={align}>
        {atoms.map((a) => { const p = coords[a.id]; const r = radius(a.el); const h = halo(a.id); return (
          <group key={a.id}>
            <mesh geometry={SPHERE} position={p} scale={r} onClick={stop(() => onAtom?.(a.id))} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }} userData={{ atom: a.id }}>
              <meshStandardMaterial color={fillOf(a.el)} roughness={0.42} metalness={0.04} />
            </mesh>
            {a.el === "H" && !space && <mesh geometry={SPHERE} position={p} scale={r * 1.045}><meshBasicMaterial color="#8d97b0" side={THREE.BackSide} /></mesh>}
            {h && <mesh geometry={SPHERE} position={p} scale={r * h.k} renderOrder={3}><meshBasicMaterial color={h.c} transparent opacity={h.o} depthWrite={false} /></mesh>}
          </group>); })}
        {!space && bonds.map((b) => {
          const A = coords[b.a]; const B = coords[b.b]; const hb = elementOf(graph, b.a) === "H" || elementOf(graph, b.b) === "H"; const rad = hb ? 0.065 : 0.085; const col = "#98a2b6";
          const click = stop(() => onBond?.(b.id)); const sel = selBond === b.id; const sleeve = sel ? COL.select : overlay?.multiBonds.has(b.id) ? COL.multi : overlay?.subBonds.has(b.id) ? COL.sub : overlay?.parentBonds.has(b.id) ? COL.parent : null;
          let sticks;
          if (b.aromatic || b.order === 1) sticks = [[0, 0, 0]];
          else { const n = perpendicularFor(graph, coords, b); const d = b.order === 2 ? [-0.1, 0.1] : [-0.17, 0, 0.17]; sticks = d.map((o) => scale(n, o)); }
          return (
            <group key={b.id}>
              {sticks.map((off, i) => <Stick key={i} a={A} b={B} radius={b.order > 1 && !b.aromatic ? rad * 0.75 : rad} color={col} offset={off} onClick={click} />)}
              {sleeve && <Stick a={A} b={B} radius={rad * (b.order > 1 ? 4.2 : 3)} color={sleeve} opacity={sel ? 0.5 : 0.4} onClick={click} />}
            </group>);
        })}
        {!space && aromaticRing && (() => { const P = aromaticRing.map((id) => coords[id]); const cen = P.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / P.length); const n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0]))); const R = P.reduce((s, p) => s + len(sub(p, cen)), 0) / P.length * 0.62;
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n)); return <mesh position={cen} quaternion={q} renderOrder={2} data-testid="aromatic-ring"><torusGeometry args={[R, 0.045, 10, 56]} /><meshBasicMaterial color="#7c6cf0" transparent opacity={0.55} depthWrite={false} /></mesh>; })()}
        {ghosts?.map((s) => { const hover = hoverSlot === s.key; const isH = s.kind === "h"; const anchor = coords[s.atom]; if (!anchor || !s.pos) return null; return (
          <group key={s.key}>
            {!isH && <Stick a={anchor} b={s.pos} radius={0.035} color="#38bdf8" opacity={0.55} />}
            <mesh geometry={SPHERE} position={s.pos} scale={isH ? 0.46 : 0.3} renderOrder={4} onClick={(e) => { e.stopPropagation(); if (e.delta > 5) return; if (e.intersections?.some((i) => i.object?.userData?.atom === s.atom)) onAtom?.(s.atom); else onSlot?.(s); }} onPointerOver={() => { document.body.style.cursor = "copy"; }} onPointerOut={() => { document.body.style.cursor = ""; }} userData={{ slot: s.key }}>
              <meshBasicMaterial color={hover ? "#0ea5e9" : "#38bdf8"} transparent opacity={isH ? (hover ? 0.55 : 0.32) : hover ? 0.9 : 0.6} depthWrite={false} />
            </mesh>
            {hover && previewEl && <mesh geometry={SPHERE} position={s.pos} scale={BALL_R[previewEl] ?? 0.35} renderOrder={5}><meshStandardMaterial color={fillOf(previewEl)} roughness={0.42} transparent opacity={0.78} depthWrite={false} /></mesh>}
          </group>); })}
        {labels && atoms.map((a) => <Html key={`l${a.id}`} position={coords[a.id]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className={"hc-atomlbl hc-atomlbl--" + a.el}>{a.el}</span></Html>)}
        {numbering && atoms.filter((a) => numbering.has(a.id)).map((a) => <Html key={`n${a.id}`} position={add(coords[a.id], [0, 0.62, 0.2])} center zIndexRange={[9, 0]} style={{ pointerEvents: "none" }}><span className="hc-numlbl" data-testid={`num3d-${a.id}`}>{numbering.get(a.id)}</span></Html>)}
        {angles?.map((an, i) => <Html key={`ang${i}`} position={an.pos} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}><span className="hc-anglbl">{an.text}</span></Html>)}
      </group>
    </Canvas>
  );
}
