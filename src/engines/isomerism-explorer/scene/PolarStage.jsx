import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import GuardedFrame from "../../shared-3d/GuardedFrame.jsx";
import StudioLighting from "../../shared-3d/StudioLighting.jsx";
import { NoWebGLNotice } from "../../shared-3d/StageShell.jsx";
import { intensity, planeAt, planeDir } from "../lib/polar.js";

// A 3D POLARIMETER laid out along the x axis: lamp, polariser, sample tube, analyser, detector.  All numbers come from one mutable state object `S`
// { alpha, beta, pct, t, waves } owned by the investigation; every frame the waves, the analyser disc and the detector brightness are recomputed from it.
// Light is drawn as sine waves whose plane of vibration is shown by the direction of the wiggle: unpolarised light vibrates in every plane, plane-polarised in one.
const X = { lamp: -7, pol: -4.6, t0: -2.6, t1: 2.6, ana: 4.6, det: 7.1 }; const A0 = 0.55; const K = 5.2; const OMEGA = 5;
const SEG = 90;
function Wave({ S, x0, x1, plane, amp, color, width = 2.6, phase = 0 }) {
  const ref = useRef(); const init = useMemo(() => Array.from({ length: SEG + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / SEG, 0, 0]), [x0, x1]);
  useFrame(() => { const l = ref.current; if (!l) return; const a = amp(S); l.visible = S.waves && a > 0.01; if (!l.visible) return; const arr = new Float32Array((SEG + 1) * 3);
    for (let i = 0; i <= SEG; i += 1) { const x = x0 + ((x1 - x0) * i) / SEG; const [dy, dz] = planeDir(plane(S, x)); const taper = Math.min(1, i / 6) * Math.min(1, (SEG - i) / 6); const w = a * Math.sin(K * x - OMEGA * S.t + phase) * taper; arr[i * 3] = x; arr[i * 3 + 1] = w * dy; arr[i * 3 + 2] = w * dz; }
    l.geometry.setPositions(arr); });
  return <Line ref={ref} points={init} color={color} lineWidth={width} />;
}
function Polaroid({ S, x, angleOf, label, color = "#64748b" }) {
  const g = useRef(); useFrame(() => { if (g.current) g.current.rotation.x = -(angleOf(S) * Math.PI) / 180; }); // clockwise for an observer at +x is a negative rotation about +x
  return (<group position={[x, 0, 0]}><group ref={g}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.35, 1.35, 0.12, 40]} /><meshStandardMaterial color={color} transparent opacity={0.35} roughness={0.5} /></mesh>
    {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((z) => <mesh key={z} position={[0, 0, z]}><boxGeometry args={[0.15, 2.5 * Math.sqrt(Math.max(0.05, 1 - (z / 1.35) ** 2)), 0.035]} /><meshStandardMaterial color="#1e293b" /></mesh>)}</group>
    <Html position={[0, 1.85, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="iso-polar-lbl">{label}</span></Html></group>);
}
function Detector({ S }) { const m = useRef(); useFrame(() => { if (m.current) { const I = intensity(S.beta, S.alpha); m.current.color.setRGB(0.1 + 0.9 * I, 0.1 + 0.9 * I, 0.1 + 0.8 * I * 0.9); } });
  return (<group position={[X.det, 0, 0]}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.0, 1.0, 0.1, 36]} /><meshBasicMaterial ref={m} color="#222" /></mesh><Html position={[0, -1.5, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="iso-polar-lbl">Detector (eye)</span></Html></group>); }
function Tube({ S, dots, tint }) {
  const g = useRef(); const colors = useMemo(() => dots.map((d) => (d.plus ? "#2563eb" : "#f97316")), [dots]);
  return (<group position={[(X.t0 + X.t1) / 2, 0, 0]}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.05, 1.05, X.t1 - X.t0, 36, 1, true]} /><meshStandardMaterial color={tint} transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[(s * (X.t1 - X.t0)) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.08, 1.08, 0.1, 36]} /><meshStandardMaterial color="#94a3b8" transparent opacity={0.5} /></mesh>)}
    <group ref={g}>{dots.map((d, i) => <mesh key={i} position={d.p}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color={colors[i]} /></mesh>)}</group>
    <Html position={[0, -1.6, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="iso-polar-lbl">Sample tube</span></Html></group>);
}
function Lamp() { return (<group position={[X.lamp, 0, 0]}><mesh><sphereGeometry args={[0.5, 24, 16]} /><meshBasicMaterial color="#fde68a" /></mesh><mesh><sphereGeometry args={[0.8, 24, 16]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.2} depthWrite={false} /></mesh><Html position={[0, -1.3, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span className="iso-polar-lbl">Light source</span></Html></group>); }
function Rig({ apiRef }) { const { invalidate, camera, size } = useThree();
  useEffect(() => { const t = Math.tan((camera.fov * Math.PI) / 360); const asp = size.width / Math.max(1, size.height); const d = Math.max(2.5 / t, 8.4 / (t * asp)) * 1.08; const dir = new THREE.Vector3(0.1, 0.3, 1).normalize(); camera.position.copy(dir.multiplyScalar(d)); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); invalidate(); }, [camera, size.width, size.height, invalidate]);
  useEffect(() => { apiRef.current = { invalidate, direction: () => camera.position.clone().normalize().toArray() }; return () => { apiRef.current = null; }; }, [apiRef, invalidate, camera]); return null; }
/** S = mutable { alpha, beta, pct, t, waves }; dots = sample markers [{ p: [x,y,z], plus: bool }]. */
export default function PolarStage({ S, dots, tint, apiRef, animating, testId = "stage" }) {
  const unpol = [0, 30, 60, 90, 120, 150];
  return (
    <GuardedFrame className="iso-stage" testId={testId} ariaLabel="3D polarimeter: light source, polariser, sample tube, analyser and detector" fallback="The polarimeter needs WebGL to show in 3D." noGL={<NoWebGLNotice title="3D view unavailable on this device."><p>The polarimeter is a 3D simulation and cannot run without WebGL. Try another browser or enable hardware acceleration.</p></NoWebGLNotice>}
      render={({ canvasKey, aa }) => (
        <Canvas key={canvasKey} frameloop={animating ? "always" : "demand"} dpr={[1, 2]} gl={{ antialias: aa, alpha: true }} camera={{ fov: 32, position: [1.5, 6.5, 19], near: 0.1, far: 200 }} style={{ position: "absolute", inset: 0 }}>
          <StudioLighting intensity={0.9} /><OrbitControls makeDefault enableDamping dampingFactor={0.14} target={[0, 0, 0]} /><Rig apiRef={apiRef} />
          <Lamp />
          {unpol.map((a) => <Wave key={a} S={S} x0={X.lamp + 0.8} x1={X.pol - 0.2} plane={() => a} amp={() => A0 * 0.8} color="#f59e0b" width={1.8} phase={a / 30} />)}
          <Polaroid S={S} x={X.pol} angleOf={() => 0} label="Polariser" />
          <Wave S={S} x0={X.pol + 0.2} x1={X.t0} plane={() => 0} amp={() => A0} color="#eab308" />
          <Tube S={S} dots={dots} tint={tint} />
          <Wave S={S} x0={X.t0} x1={X.t1} plane={(s, x) => planeAt(x, X.t0, X.t1, s.alpha)} amp={() => A0} color="#eab308" />
          <Wave S={S} x0={X.t1} x1={X.ana - 0.2} plane={(s) => s.alpha} amp={() => A0} color="#eab308" />
          <Polaroid S={S} x={X.ana} angleOf={(s) => s.beta} label="Analyser" color="#0ea5e9" />
          <Wave S={S} x0={X.ana + 0.2} x1={X.det - 0.3} plane={(s) => s.beta} amp={(s) => A0 * Math.abs(Math.cos(((s.beta - s.alpha) * Math.PI) / 180))} color="#eab308" />
          <Detector S={S} />
        </Canvas>)} />);
}
export { X as POLAR_X };
