import { useCallback, useEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import GuardedFrame from "../../shared-3d/GuardedFrame.jsx";
import StudioLighting from "../../shared-3d/StudioLighting.jsx";
import CameraKeyApi from "../../shared-3d/CameraKeyApi.jsx";
import { NoWebGLNotice } from "../../shared-3d/StageShell.jsx";
import { addTicker, ease } from "../lib/clock.js";
import MolModel, { BALL_R } from "./MolModel.jsx";
import { ORBIT_PROPS, pickMolecule } from "../../shared-3d/pointerModel.js";
import { attachMoleculeGestures } from "../../shared-3d/moleculeGestures.js";

// The 3D stage: ONE <Canvas> with N molecule models, an orbit camera (camera movement is NOT molecule movement) and optional FIXED views
// (Sawhorse / Newman / side / end-on) reached by a smooth camera blend.  view = { id, dir: [x,y,z] (from the target towards the camera), up, lock }.
export const FREE_DIR = [0.12, 0.2, 1];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

function Rig({ view, radius, halfW, fitKey, reduced, apiRef, controls, models, onDragModel }) {
  const { camera, size, invalidate, gl, scene } = useThree(); const state = useRef({ key: null, view: null, off: null });
  const distFor = useCallback((r) => { const t = Math.tan((camera.fov * Math.PI) / 360); const asp = size.width / Math.max(1, size.height); return Math.max(r / t, halfW / (t * asp)) * 1.06 + r * 0.45; }, [camera, size.width, size.height, halfW]);
  const goTo = useCallback((dir, up, instant) => {
    state.current.off?.(); const d = distFor(radius); const to = unit(dir).map((x) => x * d); const from = camera.position.toArray(); const upFrom = camera.up.toArray(); const upTo = up ?? [0, 1, 0];
    const done = () => { camera.position.set(...to); camera.up.set(...upTo); camera.lookAt(0, 0, 0); camera.near = 0.1; camera.far = Math.max(80, d * 8); camera.updateProjectionMatrix(); if (controls.current) { controls.current.target.set(0, 0, 0); controls.current.minDistance = 2; controls.current.maxDistance = d * 4; controls.current.update(); controls.current.enabled = true; } invalidate(); };
    if (instant || reduced) { done(); return; } let t = 0; if (controls.current) controls.current.enabled = false;
    state.current.off = addTicker((dt) => { t += dt / 0.7; const k = ease(t); const p = from.map((f, i) => f + (to[i] - f) * k); const u = upFrom.map((f, i) => f + (upTo[i] - f) * k); camera.position.set(...p); camera.up.set(...u).normalize(); camera.lookAt(0, 0, 0); invalidate(); if (t >= 1) { state.current.off?.(); state.current.off = null; done(); } });
  }, [camera, controls, distFor, invalidate, radius, reduced]);
  useEffect(() => { const k = `${fitKey}|${view?.id ?? "free"}`; const first = state.current.key === null; if (state.current.key === k) return; const prevView = state.current.view; state.current.key = k; state.current.view = view?.id ?? "free";
    goTo(view?.dir ?? FREE_DIR, view?.up, first || (prevView === (view?.id ?? "free"))); }, [fitKey, view, goTo]);
  useEffect(() => { if (controls.current) { const locked = !!view?.lock; controls.current.enableRotate = !locked; controls.current.enablePan = !locked; } }, [view, controls]);
  useEffect(() => { const api = {
    invalidate, reset() { goTo(view?.dir ?? FREE_DIR, view?.up, false); },
    direction: () => camera.position.clone().normalize().toArray(),
    distance: () => camera.position.length(),
    screenOf(key, atomId) { const m = models.find((x) => x.key === key); if (!m) return null; const p = m.coords[atomId]; if (!p) return null;
      const v = new THREE.Vector3(...p).applyQuaternion(new THREE.Quaternion(...m.pose.quat)).add(new THREE.Vector3(...m.pose.pos)).project(camera); const r = gl.domElement.getBoundingClientRect();
      return { clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height, depth: v.z }; },
    screenOfPoint(p) { const v = new THREE.Vector3(...p).project(camera); const r = gl.domElement.getBoundingClientRect(); return { clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height, depth: v.z }; },
    worldAt(clientX, clientY) { const r = gl.domElement.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera); const n = new THREE.Vector3(); camera.getWorldDirection(n); const hit = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(n, 0), hit) ? hit.toArray() : null; },
    cameraBasis() { const f = new THREE.Vector3(); camera.getWorldDirection(f); const up = camera.up.clone().normalize(); const right = f.clone().cross(up).normalize(); const u2 = right.clone().cross(f).normalize(); return { forward: f.toArray(), right: right.toArray(), up: u2.toArray(), worldPerPixel: (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.length()) / size.height }; },
    pickModel(clientX, clientY) { const r = gl.domElement.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera); const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData?.atom); return hit ? { model: hit.object.userData.model, atom: hit.object.userData.atom } : null; },
  }; apiRef.current = api; return () => { if (apiRef.current === api) apiRef.current = null; }; }, [apiRef, camera, gl, goTo, invalidate, models, scene, size.height, view]);
  // POINTER MODEL (shared-3d/pointerModel.js + moleculeGestures.js): press ANY part of a molecule (atom, bond, silhouette) and drag -> onDragModel moves THAT molecule in the camera plane;
  // press empty canvas and drag -> OrbitControls orbits the whole view; wheel / pinch zoom; right / middle / Shift drag or two fingers pan.  The camera never touches molecule state.
  const live = useRef({ models, onDragModel }); live.current = { models, onDragModel }; // read through a ref: selecting a molecule re-renders the host (new `models` array) and must NOT detach the gesture that is in progress
  const hasDrag = !!onDragModel;
  useEffect(() => { if (!hasDrag) return undefined; const el = gl.domElement; const moleculesOf = () => live.current.models.map((m) => { const q = new THREE.Quaternion(...m.pose.quat); const P = new THREE.Vector3(...m.pose.pos); const ids = Object.keys(m.coords); const set = new Set(ids);
      return { id: m.key, atoms: ids.map((id) => { const a = m.graph.atoms.find((x) => x.id === id); return { id, pos: new THREE.Vector3(...m.coords[id]).applyQuaternion(q).add(P).toArray(), r: (BALL_R[a?.el] ?? 0.4) + 0.05 }; }), bonds: m.graph.bonds.filter((b) => set.has(b.a) && set.has(b.b)).map((b) => [b.a, b.b]) }; });
    return attachMoleculeGestures({ el, getControls: () => controls.current, invalidate, canEnableControls: () => !state.current.off,
      pick: (cx, cy) => { const r = el.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
        const h = pickMolecule({ origin: ray.ray.origin.toArray(), dir: ray.ray.direction.toArray() }, moleculesOf()); if (!h) return null; const pk = { model: h.molId, atom: h.atom, kind: h.kind }; return live.current.onDragModel.accepts(pk) ? pk : null; },
      onDrag: (dx, dy, pk, ev) => live.current.onDragModel.drag(pk, dx, dy, ev, apiRef.current.cameraBasis()), onEnd: () => live.current.onDragModel.end?.() }); }, [gl, camera, hasDrag, apiRef, controls, invalidate]);
  return null;
}

/** models: [{ key, graph, coords, pose: {pos, quat}, ...MolModel props via `style` }]  Extra 3D (planes, orbitals) go in `scene3d`. */
export default function MolStage({ models, styles = {}, view, radius = 4, halfW, fitKey = "x", reduced = false, apiRef, testId, ariaLabel = "3D molecular model", className = "iso-stage", onAtom, onBond, scene3d, showH = true, space = false, labels = false, drag, onEmpty, animating = false, caption, product = "Isomerism Explorer" }) {
  const own = useRef(null); const inner = apiRef ?? own; const controls = useRef(null);
  const keyed = useMemo(() => models, [models]);
  return (
    <GuardedFrame className={className} testId={testId} ariaLabel={ariaLabel} fallback={`${product} needs WebGL to show molecules in 3D. Please try another browser or device; no flat substitute is shown.`} noGL={<NoWebGLNotice title="3D view unavailable on this device.">
      <p>The {product} only works with real 3D models, so it cannot run without WebGL. Try another browser or enable hardware acceleration.</p></NoWebGLNotice>}
      render={({ canvasKey, aa, camRef }) => (
        <Canvas key={canvasKey} frameloop={animating ? "always" : "demand"} dpr={[1, 2]} gl={{ antialias: aa, alpha: true, powerPreference: "default" }} camera={{ fov: 32, position: [2, 3, 12] }} style={{ position: "absolute", inset: 0 }} onPointerMissed={() => onEmpty?.()}>
          <StudioLighting intensity={0.85} />
          <OrbitControls ref={controls} {...ORBIT_PROPS} />
          <CameraKeyApi apiRef={camRef} />
          <Rig view={view} radius={radius} halfW={halfW ?? radius} fitKey={fitKey} reduced={reduced} apiRef={inner} controls={controls} models={keyed} onDragModel={drag} />
          {keyed.map((m) => <MolModel key={m.key} desc={m} space={space} showH={showH} labels={labels} onAtom={onAtom} onBond={onBond} {...(styles[m.key] ?? {})} />)}
          {scene3d}
        </Canvas>)}>
      {caption}
    </GuardedFrame>
  );
}
