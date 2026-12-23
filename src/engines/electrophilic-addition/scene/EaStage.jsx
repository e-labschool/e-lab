import { useCallback, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import GuardedFrame from "../../shared-3d/GuardedFrame.jsx";
import StudioLighting from "../../shared-3d/StudioLighting.jsx";
import CameraKeyApi from "../../shared-3d/CameraKeyApi.jsx";
import { NoWebGLNotice } from "../../shared-3d/StageShell.jsx";
import EaGroup from "./EaGroup.jsx";
import { addTicker, ease } from "../lib/anim.js";
import { ORBIT_PROPS, pickMolecule } from "../../shared-3d/pointerModel.js";
import { attachMoleculeGestures } from "../../shared-3d/moleculeGestures.js";
import { components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { BALL_R } from "../../isomerism-explorer/scene/MolModel.jsx";

// The 3D stage of one workspace.  POINTER MODEL (shared: shared-3d/pointerModel.js + moleculeGestures.js):
//   * press on ANY part of a molecule (atom, bond, silhouette) and drag -> MOVE that molecule in the camera plane (an engaged reagent moves along the approach = xi)
//   * press on empty canvas and drag -> orbit the whole view;  wheel / pinch -> zoom;  right / middle / Shift drag or two fingers -> pan
// The camera is not part of the reaction state, so none of the camera gestures can change the reaction coordinate; tapping only selects.
const DEFAULT_DIR = [0.12, 0.2, 1]; const TARGET = [0, 1.0, 0]; // the working area is a little above the origin (the reagent comes in from above)
const FIT_DEFAULT = { radius: 3.8, halfW: 6.4 };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

function Rig({ scene, view, apiRef, controls, reduced, onGesture, fit, autoFit }) {
  const { camera, gl, size, scene: three, invalidate } = useThree(); const st = useRef({ off: null });
  const framing = useCallback(() => {
    const points = autoFit ? Object.values(scene.frame.coords) : [];
    if (!points.length) return { target: autoFit ? [0,0,0] : TARGET, ...fit };
    const target = [0,1,2].map(i => (Math.min(...points.map(p => p[i])) + Math.max(...points.map(p => p[i]))) / 2);
    // A bounding sphere fits regardless of orientation, even in a narrow canvas.
    const r = Math.max(1.65, ...points.map(p => Math.hypot(...p.map((v,i) => v-target[i])) + 0.8));
    return { target, radius: r, halfW: r };
  }, [scene, fit, autoFit]);
  const goTo = useCallback((dirv, instant) => {
    st.current.off?.(); st.current.off = null;
    const { target, radius, halfW } = framing();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const asp = size.width / Math.max(1, size.height);
    const d = Math.max(radius / t, halfW / (t * Math.max(.1, asp))) * 1.12 + 2.2;
    const to = unit(dirv).map((x, i) => x * d + target[i]); const from = camera.position.toArray();
    const done = () => { camera.position.set(...to); camera.up.set(0, 1, 0); camera.lookAt(...target); camera.near = 0.1; camera.far = Math.max(200, d * 5); camera.updateProjectionMatrix(); if (controls.current) { controls.current.target.set(...target); controls.current.minDistance = 4; controls.current.maxDistance = d * 3; controls.current.update(); controls.current.enabled = true; } invalidate(); };
    if (instant || reduced) { done(); return; } let progress = 0; if (controls.current) controls.current.enabled = false;
    st.current.off = addTicker((dt) => { progress += dt / 0.6; const k = ease(progress); camera.position.set(...from.map((f, i) => f + (to[i] - f) * k)); camera.lookAt(...target); invalidate(); if (progress >= 1) { st.current.off?.(); st.current.off = null; done(); } });
  }, [camera, controls, framing, invalidate, reduced, size.width, size.height]);
  useEffect(() => { goTo(DEFAULT_DIR, true); }, [goTo, size.width, size.height]);
  useEffect(() => scene.subscribe(() => invalidate()), [scene, invalidate]);
  useFrame(() => { scene.viewTick?.(); });
  const basisAt = useCallback((wp) => { const f = new THREE.Vector3(); camera.getWorldDirection(f); const up = camera.up.clone().normalize(); const right = f.clone().cross(up).normalize(); const u2 = right.clone().cross(f).normalize();
    const depth = Math.max(1, new THREE.Vector3(...wp).sub(camera.position).dot(f)); return { forward: f.toArray(), right: right.toArray(), up: u2.toArray(), worldPerPixel: (2 * Math.tan((camera.fov * Math.PI) / 360) * depth) / Math.max(1, size.height) }; }, [camera, size.height]);
  const pick = useCallback((cx, cy) => { const r = gl.domElement.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(three.children, true).find((h) => h.object.visible && h.object.userData?.atom); if (hit) return { atom: hit.object.userData.atom ?? null, uv: null, kind: "atom" };
    const m = pickMolecule({ origin: ray.ray.origin.toArray(), dir: ray.ray.direction.toArray() }, moleculesOf(scene)); return m ? { atom: m.atom, uv: null, kind: m.kind } : null; }, [camera, gl, three, scene]); // ANY part of a molecule (atom, bond, silhouette) grabs the molecule
  const worldAt = useCallback((cx, cy) => { const r = gl.domElement.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera); const f = new THREE.Vector3(); camera.getWorldDirection(f); const plane = new THREE.Plane(f.clone().negate(), 0); const out = new THREE.Vector3(); return ray.ray.intersectPlane(plane, out) ? out.toArray() : [0, 0, 0]; }, [camera, gl]);
  const screenOf = useCallback((p) => { const v = new THREE.Vector3(...p).project(camera); const r = gl.domElement.getBoundingClientRect(); return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height, clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height }; }, [camera, gl]);
  useEffect(() => { apiRef.current = { basisAt, pick, screenOf, worldAt, fitScene: () => goTo(DEFAULT_DIR, true), resetView: () => goTo(DEFAULT_DIR, false), saveView: () => ({ pos: camera.position.toArray(), target: controls.current ? controls.current.target.toArray() : [0, 0, 0] }), restoreView: (s) => { camera.position.set(...s.pos); if (controls.current) { controls.current.target.set(...s.target); controls.current.update(); } invalidate(); } }; return () => { apiRef.current = null; }; }, [apiRef, basisAt, pick, screenOf, worldAt, goTo, camera, controls, invalidate]);
  const cbs = useRef({ onGesture, onAtom: null }); cbs.current = { onGesture, onAtom: null }; // callbacks via a ref: a re-render during a drag must not detach the gesture in progress
  useEffect(() => attachMoleculeGestures({ el: gl.domElement, getControls: () => controls.current, pick, invalidate, canEnableControls: () => !st.current.off, isLocked: () => !!view.current.locked,
    onStart: (h) => { scene.cancelAnim(); scene.selectMol(h.atom); cbs.current.onGesture?.({ phase: "start", ...h }); },
    onDrag: (dx, dy, h) => { const wp = scene.frame.coords[h.atom] ?? [0, 0, 0]; scene.dragAtom(h.atom, dx, dy, basisAt(wp)); }, // translation in the camera plane; the camera is untouched
    onEnd: ({ moved, hit: h }) => { scene.endDrag(); if (moved < 4) scene.selectMol(h.atom); cbs.current.onGesture?.({ phase: "end", moved, ...h }); },
    onBackgroundTap: () => scene.selectMol(null) }), [gl, scene, pick, basisAt, controls, invalidate, view]);
  return null;
}

export default function EaStage({ scene, view, apiRef, testId = "ea-stage", reduced = false, onGesture, keyExtra, fit = FIT_DEFAULT, autoFit = false, children }) {
  const controls = useRef(null); const own = useRef(null); const api = apiRef ?? own;
  return (
    <GuardedFrame className="ea-stage" testId={testId} ariaLabel="3D model of the molecules. Drag a molecule to move it, drag empty space to rotate the view, use the wheel or a pinch to zoom." extraKeys={keyExtra}
      fallback="Electrophilic Addition needs WebGL to show the molecules in 3D. Please try another browser or device; no flat substitute is shown."
      noGL={<NoWebGLNotice title="3D view unavailable on this device."><p>This simulation only works with real 3D models, so it cannot run without WebGL. Try another browser or enable hardware acceleration.</p></NoWebGLNotice>}
      render={({ canvasKey, aa, camRef }) => (
        <Canvas key={canvasKey} frameloop="demand" dpr={[1, 2]} gl={{ antialias: aa, alpha: true, powerPreference: "default" }} camera={{ fov: 32, position: [2, 3, 16] }} style={{ position: "absolute", inset: 0 }}>
          <StudioLighting intensity={0.85} />
          <OrbitControls ref={controls} {...ORBIT_PROPS} />
          <CameraKeyApi apiRef={camRef} />
          <Rig scene={scene} view={view} apiRef={api} controls={controls} reduced={reduced} onGesture={onGesture} fit={fit} autoFit={autoFit} />
          <EaGroup scene={scene} view={view} />
        </Canvas>)}>
      {children}
    </GuardedFrame>);
}

/** The molecules on the canvas for the shared hit test: connected components of the displayed graph at the current coordinates. */
function moleculesOf(scene) {
  const g = scene.displayGraph(); const co = scene.frame.coords; const el = new Map(g.atoms.map((a) => [a.id, a.el]));
  return components(g).map((ids) => { const set = new Set(ids); return { id: ids[0], atoms: ids.filter((id) => co[id]).map((id) => ({ id, pos: co[id], r: (BALL_R[el.get(id)] ?? 0.4) + 0.05 })), bonds: g.bonds.filter((b) => set.has(b.a) && set.has(b.b)).map((b) => [b.a, b.b]) }; });
}
export { moleculesOf };
