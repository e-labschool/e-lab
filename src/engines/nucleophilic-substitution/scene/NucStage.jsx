import { useCallback, useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import GuardedFrame from "../../shared-3d/GuardedFrame.jsx";
import StudioLighting from "../../shared-3d/StudioLighting.jsx";
import CameraKeyApi from "../../shared-3d/CameraKeyApi.jsx";
import { NoWebGLNotice } from "../../shared-3d/StageShell.jsx";
import ReactionGroup from "./ReactionGroup.jsx";
import { addTicker, ease } from "../lib/clock.js";
import { ORBIT_PROPS, pickMolecule } from "../../shared-3d/pointerModel.js";
import { attachMoleculeGestures } from "../../shared-3d/moleculeGestures.js";
import { BALL_R } from "../../isomerism-explorer/scene/MolModel.jsx";

// The 3D stage of one workspace.  POINTER MODEL (shared: shared-3d/pointerModel.js + moleculeGestures.js):
//   * press on ANY part of the nucleophile / the substrate / the base (atom, bond, silhouette) and drag -> MOVE that molecule in the camera plane (once the nucleophile is on the
//     pathway it moves along the reaction axis; the leaving group of an SN1 substrate and the base are the reaction handles)
//   * press on empty canvas and drag -> orbit the whole view;  wheel / pinch -> zoom;  right / middle / Shift drag or two fingers -> pan
//   * turning a molecule is done with the turn handle that appears when it is tapped (selected)
// The camera is not part of the reaction state, so none of the camera gestures can change the reaction coordinate.
const FIT = { radius: 2.7, halfW: 4.5 }; const DEFAULT_DIR = [0.16, 0.26, 1];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

function Rig({ ctl, view, apiRef, controls, reduced, onGesture, onAtom }) {
  const { camera, gl, size, scene, invalidate } = useThree(); const st = useRef({ off: null });
  const dist = useCallback(() => { const t = Math.tan((camera.fov * Math.PI) / 360); const asp = size.width / Math.max(1, size.height); return Math.max(FIT.radius / t, FIT.halfW / (t * asp)) * 1.05 + 2.2; }, [camera, size.width, size.height]);
  const goTo = useCallback((dirv, up, instant) => {
    st.current.off?.(); const d = dist(); const to = unit(dirv).map((x) => x * d); const from = camera.position.toArray(); const upTo = up ?? [0, 1, 0];
    const done = () => { camera.position.set(...to); camera.up.set(...upTo); camera.lookAt(0, 0, 0); camera.near = 0.1; camera.far = 200; camera.updateProjectionMatrix(); if (controls.current) { controls.current.target.set(0, 0, 0); controls.current.minDistance = 4; controls.current.maxDistance = d * 3; controls.current.update(); controls.current.enabled = true; } invalidate(); };
    if (instant || reduced) { done(); return; } let t = 0; if (controls.current) controls.current.enabled = false;
    st.current.off = addTicker((dt) => { t += dt / 0.6; const k = ease(t); camera.position.set(...from.map((f, i) => f + (to[i] - f) * k)); camera.lookAt(0, 0, 0); invalidate(); if (t >= 1) { st.current.off?.(); st.current.off = null; done(); } });
  }, [camera, controls, dist, invalidate, reduced]);
  useEffect(() => { goTo(DEFAULT_DIR, null, true); }, [goTo, size.width, size.height]);
  useEffect(() => ctl.subscribe(() => invalidate()), [ctl, invalidate]);
  useEffect(() => { invalidate(); }, [view, invalidate]);

  const basisAt = useCallback((wp) => { const f = new THREE.Vector3(); camera.getWorldDirection(f); const up = camera.up.clone().normalize(); const right = f.clone().cross(up).normalize(); const u2 = right.clone().cross(f).normalize();
    const depth = Math.max(1, new THREE.Vector3(...wp).sub(camera.position).dot(f)); return { forward: f.toArray(), right: right.toArray(), up: u2.toArray(), worldPerPixel: (2 * Math.tan((camera.fov * Math.PI) / 360) * depth) / Math.max(1, size.height) }; }, [camera, size.height]);
  const pick = useCallback((cx, cy) => { const r = gl.domElement.getBoundingClientRect(); const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const hid = view.current.hideNu ? new Set([...ctl.sys.nuAtoms, ...ctl.sys.baseAtoms]) : null; const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData?.atom && !(hid && hid.has(h.object.userData.atom)));
    if (hit) return hit.object.userData.atom;
    const m = pickMolecule({ origin: ray.ray.origin.toArray(), dir: ray.ray.direction.toArray() }, moleculesOf(ctl, hid)); return m ? m.atom : null; }, [camera, gl, scene, view, ctl]); // ANY part of a molecule (atom, bond, silhouette) grabs it
  const screenOf = useCallback((id) => { const p = ctl.frame.coords[id]; if (!p) return null; const w = ctl.worldOf(p); const v = new THREE.Vector3(...w).project(camera); const r = gl.domElement.getBoundingClientRect(); return { clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height }; }, [camera, ctl, gl]);
  useEffect(() => { const screenOfFrame = (p) => { const w = ctl.worldOf(p); const v = new THREE.Vector3(...w).project(camera); const r = gl.domElement.getBoundingClientRect(); return { clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height }; };
    const api = { saveView: () => ({ pos: camera.position.toArray(), up: camera.up.toArray(), target: controls.current ? controls.current.target.toArray() : [0, 0, 0] }), restoreView: (v) => { st.current.off?.(); st.current.off = null; camera.position.set(...v.pos); camera.up.set(...v.up); if (controls.current) { controls.current.target.set(...v.target); controls.current.update(); controls.current.enabled = true; } else camera.lookAt(...v.target); invalidate(); }, basisAt, pick, screenOf, screenOfFrame, resetView: () => goTo(DEFAULT_DIR, null, false), viewAlongAxis() { const aw = ctl.dirFrame ? ctl.sub.quat : null; void aw; const z = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...ctl.sub.quat)); goTo([-z.x, -z.y, -z.z], null, false); }, viewSide() { const z = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...ctl.sub.quat)); const s = new THREE.Vector3(0, 1, 0).cross(z).normalize(); goTo([s.x, s.y + 0.15, s.z], null, false); }, camera, invalidate, goTo }; apiRef.current = api; return () => { apiRef.current = null; }; }, [basisAt, pick, screenOf, apiRef, goTo, camera, ctl, invalidate]);

  const cbs = useRef({ onGesture, onAtom: onAtom }); cbs.current = { onGesture, onAtom: onAtom }; // callbacks via a ref: a re-render during a drag must not detach the gesture in progress
  useEffect(() => { const sys = ctl.sys;
    const kindOf = (id) => { if (sys.nuAtoms.includes(id)) return "nu"; if (id === sys.X && ctl.lgStep >= 0 && ctl.xi <= ctl.lgStep + 1 + 1e-6) return "lg"; if (sys.baseAtoms.includes(id) && ctl.baseStep >= 0 && ctl.xi >= ctl.baseStep - 1e-6) return "base"; return "sub"; };
    return attachMoleculeGestures({ el: gl.domElement, getControls: () => controls.current, invalidate, canEnableControls: () => !st.current.off, isLocked: () => !!view.current.locked,
      pick: (cx, cy) => { const id = pick(cx, cy); return id ? { atom: id, kind: kindOf(id) } : null; },
      onStart: (h) => { if (ctl.cueDone && h.kind !== "sub") ctl.cueDone[h.kind] = true; cbs.current.onGesture?.({ kind: h.kind, phase: "start" }); },
      // translation in the camera plane for the nucleophile AND the substrate; the leaving group / base are the reaction handles (constrained coordinate).  The camera is untouched.
      onDrag: (dx, dy, h) => { const kind = h.kind; const b0 = basisAt(ctl.worldOf(kind === "nu" ? ctl.frame.coords[sys.Nu] : [0, 0, 0]));
        if (kind === "nu") ctl.dragNu(dx, dy, b0); else if (kind === "lg") ctl.dragHandle("lg", dx, dy, basisAt(ctl.worldOf(ctl.frame.coords[sys.X]))); else if (kind === "base") ctl.dragHandle("base", dx, dy, basisAt(ctl.worldOf(ctl.frame.coords[sys.baseAtoms[0]]))); else ctl.moveSub(dx, dy, b0); },
      onEnd: ({ moved, hit }) => { if (moved < 4) cbs.current.onAtom?.(hit.atom); cbs.current.onGesture?.({ kind: hit.kind, phase: "end", moved }); } }); }, [gl, ctl, pick, basisAt, controls, invalidate, view]);
  return null;
}

export default function NucStage({ ctl, view, apiRef, testId = "ns-stage", reduced = false, onAtom, onGesture, keyExtra, className = "ns-stage", children }) {
  const controls = useRef(null); const own = useRef(null); const api = apiRef ?? own;
  return (
    <GuardedFrame className={className} testId={testId} ariaLabel="3D model of the reacting molecules. Drag the nucleophile to move it, drag a molecule to rotate it, drag the background to rotate the view." extraKeys={keyExtra}
      fallback="Nucleophilic Substitution needs WebGL to show the molecules in 3D. Please try another browser or device; no flat substitute is shown."
      noGL={<NoWebGLNotice title="3D view unavailable on this device."><p>This simulation only works with real 3D models, so it cannot run without WebGL. Try another browser or enable hardware acceleration.</p></NoWebGLNotice>}
      render={({ canvasKey, aa, camRef }) => (
        <Canvas key={canvasKey} frameloop="demand" dpr={[1, 2]} gl={{ antialias: aa, alpha: true, powerPreference: "default" }} camera={{ fov: 32, position: [2, 3, 14] }} style={{ position: "absolute", inset: 0 }}>
          <StudioLighting intensity={0.85} />
          <OrbitControls ref={controls} {...ORBIT_PROPS} />
          <CameraKeyApi apiRef={camRef} />
          <Rig ctl={ctl} view={view} apiRef={api} controls={controls} reduced={reduced} onGesture={onGesture} onAtom={onAtom} />
          <ReactionGroup ctl={ctl} view={view} onAtom={onAtom} />
        </Canvas>)}>
      {children}
    </GuardedFrame>
  );
}

/** The molecules of the workspace for the shared hit test (world coordinates): the substrate, the nucleophile and the proton acceptor (when shown). */
export function moleculesOf(ctl, hidden = null) {
  const sys = ctl.sys; const f = ctl.frame; const el = new Map(sys.graph.atoms.map((a) => [a.id, a.el])); const groups = [["sub", (id) => !sys.nuAtoms.includes(id) && !sys.baseAtoms.includes(id)], ["nu", (id) => sys.nuAtoms.includes(id)], ["base", (id) => sys.baseAtoms.includes(id)]];
  return groups.map(([gid, pred]) => { const ids = Object.keys(f.coords).filter((id) => pred(id) && !(hidden && hidden.has(id))); const set = new Set(ids);
    return { id: gid, atoms: ids.map((id) => ({ id, pos: ctl.worldOf(f.coords[id]), r: (BALL_R[el.get(id)] ?? 0.4) + 0.05 })), bonds: (f.bonds ?? []).filter((b) => set.has(b.a) && set.has(b.b)).map((b) => [b.a, b.b]) }; }).filter((m) => m.atoms.length);
}
