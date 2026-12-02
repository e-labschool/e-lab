import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import { ORBIT_PROPS } from "../../shared-3d/pointerModel.js";
import * as THREE from "three";
import GuardedFrame from "../../shared-3d/GuardedFrame.jsx";
import StudioLighting from "../../shared-3d/StudioLighting.jsx";
import { NoWebGLNotice } from "../../shared-3d/StageShell.jsx";
import { POL_ANGLE, UNPOLARISED_PLANES, amplitudeAfter, angleOfPoint, dragBeta, intensity, planeAt, planeDir, polarisedPassed, segAngle, wrap180 } from "../lib/polar.js";

// A 3D POLARIMETER laid out along the x axis: lamp, polariser, sample tube, analyser, detector.  Everything is drawn from ONE mutable state object `S`
// { alpha, beta, pct, t, waves, pol } owned by the investigation (S.pol = polariser axis, S.alpha = rotation by the sample, S.beta = analyser axis); the end-on dial in the
// page is drawn from the same numbers (lib/polar.js axesOf), and `api.axes()` reads the angles back from the real 3D objects so a test can prove they agree.
//   unpolarised light  : eight waves, each in a different plane, from the lamp; every wave except the one along the polariser axis is stopped at the polariser
//   plane-polarised    : ONE wave at the polariser angle, turned steadily inside the tube by alpha, leaving the tube at pol + alpha (a translucent sheet shows that plane)
//   analyser           : turned by the user (drag the ring or the knobs, the slider, or the arrow keys); only the component along its axis continues:
//                        amplitude |cos(theta)|, brightness I = I0 cos^2(theta), theta = angle between the plane of the light and the analyser axis
const X = { lamp: -8.5, pol: -4.9, t0: -3.0, t1: 2.4, ana: 4.5, det: 7.0 }; const A0 = 0.62; const K = 5.2; const OMEGA = 5; const SEG = 90; const DISC = 1.35; const RING = 1.62;
const WAVE_COL = ["#f59e0b", "#ef4444", "#10b981", "#3b82f6", "#a855f7", "#ec4899", "#14b8a6", "#84cc16"]; const BEAM = "#eab308";
const LabelCtx = createContext(true);
/** A floating text label (hidden when looking along the beam, where everything lines up and labels would pile up). */
function Lbl({ position, cls = "iso-polar-lbl", children }) { const on = useContext(LabelCtx); return on ? <Html position={position} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className={cls}>{children}</span></Html> : null; }
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** One sine wave from x0 to x1.  plane(S, x) = its plane (degrees) at x; amp(S, x) = relative amplitude 0..1. */
function Wave({ S, x0, x1, plane, amp, color, width = 3, phase = 0, opacity = 1 }) {
  const ref = useRef(); const init = useMemo(() => Array.from({ length: SEG + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / SEG, 0, 0]), [x0, x1]); const buf = useMemo(() => new Float32Array((SEG + 1) * 3), []);
  useFrame(() => { const l = ref.current; if (!l) return; let mx = 0;
    for (let i = 0; i <= SEG; i += 1) { const x = x0 + ((x1 - x0) * i) / SEG; const a = A0 * amp(S, x); const [dy, dz] = planeDir(plane(S, x)); const taper = Math.min(1, i / 5) * Math.min(1, (SEG - i) / 5); const w = a * Math.sin(K * x - OMEGA * S.t + phase) * taper; buf[i * 3] = x; buf[i * 3 + 1] = w * dy; buf[i * 3 + 2] = w * dz; if (a > mx) mx = a; }
    l.visible = S.waves && mx > 0.012; if (l.visible) l.geometry.setPositions(buf); });
  return <Line ref={ref} points={init} color={color} lineWidth={width} transparent opacity={opacity} />;
}
/** A translucent sheet showing the PLANE of vibration of the light (it contains the beam and the direction of the wiggle). */
function PlaneSheet({ S, x, len = 1.5, angleOf, color = BEAM, label, labelY = -2.0, name }) {
  const g = useRef(); const half = 1.45; const outline = useMemo(() => [[-len / 2, -half, 0], [len / 2, -half, 0], [len / 2, half, 0], [-len / 2, half, 0], [-len / 2, -half, 0]], [len]);
  useFrame(() => { if (g.current) g.current.rotation.x = -(angleOf(S) * Math.PI) / 180; });
  return (<group position={[x, 0, 0]}><group ref={g} name={name}><mesh><planeGeometry args={[len, half * 2]} /><meshBasicMaterial color={color} transparent opacity={0.2} side={THREE.DoubleSide} depthWrite={false} /></mesh><Line points={outline} color={color} lineWidth={2} /></group>
    {label && <Lbl position={[0, labelY, 0]} cls="iso-polar-lbl is-plane">{label}</Lbl>}</group>);
}
/** A polariser / analyser: a translucent disc with slats and an explicit bright TRANSMISSION AXIS, turned about the beam by angleOf(S). */
function Polaroid({ S, x, angleOf, label, color = "#64748b", axisColor = "#0f172a", name, handle = false, labelDx = 0 }) {
  const g = useRef(); useFrame(() => { if (g.current) g.current.rotation.x = -(angleOf(S) * Math.PI) / 180; }); // clockwise for an observer at +x is a negative rotation about +x
  const axis = useMemo(() => [[0, -RING - 0.05, 0], [0, RING + 0.05, 0]], []);
  return (<group position={[x, 0, 0]}><group ref={g} name={name}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[DISC, DISC, 0.12, 40]} /><meshStandardMaterial color={color} transparent opacity={0.35} roughness={0.5} /></mesh>
    {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((z) => <mesh key={z} position={[0, 0, z]}><boxGeometry args={[0.1, 2.5 * Math.sqrt(Math.max(0.05, 1 - (z / DISC) ** 2)), 0.03]} /><meshStandardMaterial color="#334155" /></mesh>)}
    <Line points={axis} color={axisColor} lineWidth={5} />
    {handle && [-1, 1].map((s) => <mesh key={s} position={[0, s * (RING + 0.05), 0]} name="knob"><sphereGeometry args={[0.24, 16, 12]} /><meshStandardMaterial color="#0ea5e9" emissive="#0369a1" emissiveIntensity={0.5} /></mesh>)}</group>
    {handle && <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[RING, 0.055, 10, 64]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.35} transparent opacity={0.85} /></mesh>}
    <Lbl position={[labelDx, 2.35, 0]} cls="iso-polar-lbl">{label}</Lbl></group>);
}
/** The analyser grab area and its pointer logic (mouse AND finger: native pointer events in the capture phase, so the orbit camera never starts instead). */
function AnalyserDrag({ S, onBeta }) {
  const { gl, camera, controls, invalidate } = useThree(); const hit = useRef(); const drag = useRef(null); const sOnBeta = useRef(onBeta); sOnBeta.current = onBeta;
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), -X.ana), []); const ray = useMemo(() => new THREE.Raycaster(), []); const pt = useMemo(() => new THREE.Vector3(), []);
  const ndc = useCallback((e) => { const r = gl.domElement.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }, [gl]);
  const angleAt = useCallback((e) => { ray.setFromCamera(ndc(e), camera); return ray.ray.intersectPlane(plane, pt) ? angleOfPoint(pt.y, pt.z) : null; }, [camera, ndc, plane, pt, ray]);
  const over = useCallback((e) => { if (!hit.current) return false; hit.current.updateMatrixWorld(); ray.setFromCamera(ndc(e), camera); return ray.intersectObject(hit.current, false).length > 0; }, [camera, ndc, ray]);
  useEffect(() => { const el = gl.domElement;
    const down = (e) => { if (e.button !== 0 && e.pointerType === "mouse") return; if (!over(e)) return; const a = angleAt(e); if (a === null) return; e.stopImmediatePropagation(); e.preventDefault(); if (controls) controls.enabled = false; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
      drag.current = { id: e.pointerId, offset: S.beta - a }; el.style.cursor = "grabbing"; };
    const move = (e) => { const d = drag.current; if (!d) { if (e.pointerType === "mouse") el.style.cursor = over(e) ? "grab" : ""; return; } if (e.pointerId !== d.id) return; const a = angleAt(e); if (a === null) return; const b = dragBeta(a, d.offset); S.beta = b; sOnBeta.current(b); invalidate(); };
    const up = (e) => { const d = drag.current; if (!d || e.pointerId !== d.id) return; drag.current = null; if (controls) controls.enabled = true; el.style.cursor = ""; try { el.releasePointerCapture(e.pointerId); } catch { /* none */ } };
    el.addEventListener("pointerdown", down, true); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    return () => { el.removeEventListener("pointerdown", down, true); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); if (controls) controls.enabled = true; }; }, [gl, controls, over, angleAt, S, invalidate]);
  return <mesh ref={hit} position={[X.ana, 0, 0]} rotation={[0, 0, Math.PI / 2]} name="analyser-hit"><cylinderGeometry args={[RING + 0.45, RING + 0.45, 0.35, 40]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>;
}
function Detector({ S }) {
  const m = useRef(); const glow = useRef(); const beam = useRef();
  useFrame(() => { const I = intensity(S.beta, S.alpha); if (m.current) m.current.color.setRGB(0.12 + 0.88 * I, 0.12 + 0.82 * I, 0.14 + 0.45 * I);
    if (glow.current) { glow.current.material.opacity = 0.5 * I; glow.current.scale.setScalar(0.45 + 0.55 * I); glow.current.visible = I > 0.004; }
    if (beam.current) { beam.current.material.opacity = 0.32 * I; beam.current.visible = I > 0.004; beam.current.scale.set(1, 0.35 + 0.65 * Math.sqrt(I), 0.35 + 0.65 * Math.sqrt(I)); } });
  const bx = (X.ana + 0.2 + X.det - 0.1) / 2; const bl = X.det - 0.1 - (X.ana + 0.2);
  return (<group><group position={[X.det, 0, 0]}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.0, 1.0, 0.1, 36]} /><meshBasicMaterial ref={m} color="#222" /></mesh>
    <mesh ref={glow} position={[0.1, 0, 0]}><sphereGeometry args={[1.25, 24, 16]} /><meshBasicMaterial color="#fde047" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    <Lbl position={[0, -1.6, 0]} cls="iso-polar-lbl">Detector (eye)</Lbl></group>
    <mesh ref={beam} position={[bx, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.55, 0.55, bl, 24, 1, true]} /><meshBasicMaterial color="#fde047" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} /></mesh></group>);
}
function Tube({ dots, tint, rotLabel }) {
  const colors = useMemo(() => dots.map((d) => (d.plus ? "#2563eb" : "#f97316")), [dots]);
  return (<group position={[(X.t0 + X.t1) / 2, 0, 0]}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.05, 1.05, X.t1 - X.t0, 36, 1, true]} /><meshStandardMaterial color={tint} transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[(s * (X.t1 - X.t0)) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.08, 1.08, 0.1, 36]} /><meshStandardMaterial color="#94a3b8" transparent opacity={0.5} /></mesh>)}
    <group>{dots.map((d, i) => <mesh key={i} position={d.p}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color={colors[i]} /></mesh>)}</group>
    <Lbl position={[0, 1.8, 0]} cls="iso-polar-lbl">{rotLabel}</Lbl></group>);
}
function Lamp() { return (<group position={[X.lamp, 0, 0]}><mesh><sphereGeometry args={[0.5, 24, 16]} /><meshBasicMaterial color="#fde68a" /></mesh><mesh><sphereGeometry args={[0.85, 24, 16]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.22} depthWrite={false} /></mesh><Lbl position={[0, -1.3, 0]} cls="iso-polar-lbl">Light source</Lbl></group>); }

/** Camera: "front" = oblique side view (light travels left to right); "beam" = looking straight down the beam from the detector side, exactly the view of the end-on dial. */
function Rig({ apiRef, view, S }) {
  const { invalidate, camera, size, scene, gl } = useThree();
  useEffect(() => { const asp = size.width / Math.max(1, size.height);
    if (view === "beam") { camera.fov = 9; camera.updateProjectionMatrix(); const t = Math.tan((camera.fov * Math.PI) / 360); const d = Math.max(2.35 / t, 2.35 / (t * asp)); camera.position.set(d, 0, 0); camera.up.set(0, 1, 0); }
    else { camera.fov = 32; camera.updateProjectionMatrix(); const t = Math.tan((camera.fov * Math.PI) / 360); const d = Math.max(2.9 / t, 9.6 / (t * asp)) * 1.1; camera.position.copy(new THREE.Vector3(0.4, 0.42, 1).normalize().multiplyScalar(d)); camera.up.set(0, 1, 0); }
    camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); invalidate(); }, [camera, size.width, size.height, invalidate, view]);
  useEffect(() => {
    const axisOf = (name) => { const o = scene.getObjectByName(name); if (!o) return null; o.updateWorldMatrix(true, false); const q = new THREE.Quaternion(); o.getWorldQuaternion(q); const v = new THREE.Vector3(0, 1, 0).applyQuaternion(q); return { dir: v, angle: wrap180(angleOfPoint(v.y, v.z)), centre: new THREE.Vector3().setFromMatrixPosition(o.matrixWorld) }; };
    const toClient = (v) => { const p = v.clone().project(camera); const r = gl.domElement.getBoundingClientRect(); return { clientX: r.left + ((p.x + 1) / 2) * r.width, clientY: r.top + ((1 - p.y) / 2) * r.height }; };
    apiRef.current = { invalidate, direction: () => camera.position.clone().normalize().toArray(), view: () => view,
      /** Angles (deg, clockwise from vertical, mod 180) read back from the actual 3D objects: polariser, plane sheet after the tube, analyser. */
      axes: () => ({ pol: axisOf("polariser")?.angle, plane: axisOf("sheet-after")?.angle, ana: axisOf("analyser")?.angle }),
      /** The same three axes as drawn on the SCREEN (projected through the real camera), angle clockwise from vertical, mod 180. */
      screenAxes: () => { const out = {}; for (const [k, n] of [["pol", "polariser"], ["plane", "sheet-after"], ["ana", "analyser"]]) { const a = axisOf(n); if (!a) continue; const p0 = toClient(a.centre.clone().addScaledVector(a.dir, -1)); const p1 = toClient(a.centre.clone().addScaledVector(a.dir, 1)); out[k] = segAngle(p1.clientX - p0.clientX, p1.clientY - p0.clientY); } return out; },
      /** Client coordinates of the analyser's grab ring at angle theta (degrees, clockwise from vertical) and of its knob. */
      ringPoint: (theta, r = RING + 0.05) => { const [dy, dz] = planeDir(theta); return toClient(new THREE.Vector3(X.ana, dy * r, dz * r)); },
      knob: () => { const [dy, dz] = planeDir(S.beta); return toClient(new THREE.Vector3(X.ana, dy * (RING + 0.05), dz * (RING + 0.05))); } };
    return () => { apiRef.current = null; }; }, [apiRef, invalidate, camera, gl, scene, view, S]);
  return null;
}
/** S = mutable { alpha, beta, pct, t, waves, pol }; dots = sample markers [{ p: [x,y,z], plus: bool }]; labels = { rot, plane }; onBeta(deg) is called while the analyser is dragged. */
export default function PolarStage({ S, dots, tint, apiRef, animating, onBeta, onKey, view = "front", labels = {}, testId = "stage" }) {
  return (
    <GuardedFrame className="iso-stage" testId={testId} ariaLabel="3D polarimeter: light source, polariser, sample tube, analyser and detector. Left and right arrow keys turn the analyser." extraKeys={onKey} fallback="The polarimeter needs WebGL to show in 3D." noGL={<NoWebGLNotice title="3D view unavailable on this device."><p>The polarimeter is a 3D simulation and cannot run without WebGL. Try another browser or enable hardware acceleration.</p></NoWebGLNotice>}
      render={({ canvasKey, aa }) => (
        <Canvas key={canvasKey} frameloop={animating ? "always" : "demand"} dpr={[1, 2]} gl={{ antialias: aa, alpha: true }} camera={{ fov: 32, position: [1.5, 6.5, 19], near: 0.1, far: 300 }} style={{ position: "absolute", inset: 0 }}>
          <StudioLighting intensity={0.9} /><OrbitControls {...ORBIT_PROPS} target={[0, 0, 0]} /><Rig apiRef={apiRef} view={view} S={S} />
          <LabelCtx.Provider value={view !== "beam"}><Lamp />
          {UNPOLARISED_PLANES.map((a, i) => { const pass = polarisedPassed(a) > 0.995; return <Wave key={a} S={S} x0={X.lamp + 0.7} x1={X.pol - 0.12} plane={() => a} amp={(s, x) => (pass ? 0.9 : 0.9 * (1 - smooth((x - (X.pol - 1.9)) / 1.75)))} color={WAVE_COL[i]} width={2} phase={a / 22.5} />; })}
          <Polaroid S={S} x={X.pol} angleOf={(s) => s.pol ?? POL_ANGLE} label="Polariser: passes ONE plane" name="polariser" axisColor="#475569" labelDx={-1.3} />
          <Wave S={S} x0={X.pol + 0.12} x1={X.t0} plane={(s) => s.pol ?? POL_ANGLE} amp={() => 1} color={BEAM} width={4} />
          <PlaneSheet S={S} x={X.pol + 1.05} len={1.2} angleOf={(s) => s.pol ?? POL_ANGLE} name="sheet-before" label={labels.before} />
          <Tube dots={dots} tint={tint} rotLabel={labels.rot ?? "Sample tube"} />
          <Wave S={S} x0={X.t0} x1={X.t1} plane={(s, x) => (s.pol ?? POL_ANGLE) + planeAt(x, X.t0, X.t1, s.alpha)} amp={() => 1} color={BEAM} width={4} />
          <Wave S={S} x0={X.t1} x1={X.ana - 0.12} plane={(s) => (s.pol ?? POL_ANGLE) + s.alpha} amp={() => 1} color={BEAM} width={4} />
          <PlaneSheet S={S} x={X.t1 + 1.05} len={1.2} angleOf={(s) => (s.pol ?? POL_ANGLE) + s.alpha} name="sheet-after" label={labels.after} />
          <Polaroid S={S} x={X.ana} angleOf={(s) => s.beta} label="Analyser: drag to turn" color="#0ea5e9" axisColor="#0369a1" name="analyser" handle />
          <Wave S={S} x0={X.ana + 0.12} x1={X.det - 0.3} plane={(s) => s.beta} amp={(s) => amplitudeAfter(s.beta, (s.pol ?? POL_ANGLE) + s.alpha)} color={BEAM} width={4} />
          <Detector S={S} /></LabelCtx.Provider><AnalyserDrag S={S} onBeta={onBeta} />
        </Canvas>)} />);
}
export { X as POLAR_X };
