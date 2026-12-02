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

// The 3D stage of one workspace.  THREE separate gestures (spec 4.2) decided by what is under the pointer when it goes down:
//   * on a nucleophile atom      -> move the nucleophile (free in the camera plane; Shift or the Depth switch = in depth; once on the pathway = along the reaction axis)
//   * on the leaving group (SN1 ionisation) / the base (proton transfer) -> drag that handle along its constrained coordinate
//   * on any other substrate atom -> rotate the molecule (Shift or the Move switch = translate it)
//   * on the background           -> orbit / zoom / pan the CAMERA (OrbitControls)
// The camera is not part of the reaction state, so none of the camera gestures can change the reaction coordinate.
const FIT = { radius: 2.7, halfW: 4.5 }; const DEFAULT_DIR = [0.16, 0.26, 1];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

function Rig({ ctl, view, apiRef, controls, reduced, onGesture }) {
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
    const hid = view.current.hideNu ? new Set([...ctl.sys.nuAtoms, ...ctl.sys.baseAtoms]) : null; const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData?.atom && !(hid && hid.has(h.object.userData.atom))); return hit ? hit.object.userData.atom : null; }, [camera, gl, scene, view, ctl]);
  const screenOf = useCallback((id) => { const p = ctl.frame.coords[id]; if (!p) return null; const w = ctl.worldOf(p); const v = new THREE.Vector3(...w).project(camera); const r = gl.domElement.getBoundingClientRect(); return { clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height }; }, [camera, ctl, gl]);
  useEffect(() => { const screenOfFrame = (p) => { const w = ctl.worldOf(p); const v = new THREE.Vector3(...w).project(camera); const r = gl.domElement.getBoundingClientRect(); return { clientX: r.left + ((v.x + 1) / 2) * r.width, clientY: r.top + ((1 - v.y) / 2) * r.height }; };
    const api = { saveView: () => ({ pos: camera.position.toArray(), up: camera.up.toArray(), target: controls.current ? controls.current.target.toArray() : [0, 0, 0] }), restoreView: (v) => { st.current.off?.(); st.current.off = null; camera.position.set(...v.pos); camera.up.set(...v.up); if (controls.current) { controls.current.target.set(...v.target); controls.current.update(); controls.current.enabled = true; } else camera.lookAt(...v.target); invalidate(); }, basisAt, pick, screenOf, screenOfFrame, resetView: () => goTo(DEFAULT_DIR, null, false), viewAlongAxis() { const aw = ctl.dirFrame ? ctl.sub.quat : null; void aw; const z = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...ctl.sub.quat)); goTo([-z.x, -z.y, -z.z], null, false); }, viewSide() { const z = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...ctl.sub.quat)); const s = new THREE.Vector3(0, 1, 0).cross(z).normalize(); goTo([s.x, s.y + 0.15, s.z], null, false); }, camera, invalidate, goTo }; apiRef.current = api; return () => { apiRef.current = null; }; }, [basisAt, pick, screenOf, apiRef, goTo, camera, ctl, invalidate]);

  useEffect(() => { const el = gl.domElement; const sys = ctl.sys;
    const kindOf = (id) => { if (sys.nuAtoms.includes(id)) return "nu"; if (id === sys.X && ctl.lgStep >= 0 && ctl.xi <= ctl.lgStep + 1 + 1e-6) return "lg"; if (sys.baseAtoms.includes(id) && ctl.baseStep >= 0 && ctl.xi >= ctl.baseStep - 1e-6) return "base"; return "sub"; };
    const down = (e) => { if (e.button !== 0 && e.pointerType === "mouse") return; const id = pick(e.clientX, e.clientY); if (!id) return; const kind = kindOf(id); if (controls.current) controls.current.enabled = false; try { el.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer ids (tests) cannot be captured */ }
      let lx = e.clientX; let ly = e.clientY; let moved = 0; const pid = e.pointerId; if (ctl.cueDone && kind !== "sub") ctl.cueDone[kind] = true; onGesture?.({ kind, phase: "start" }); invalidate();
      const mv = (ev) => { if (ev.pointerId !== pid) return; const dx = ev.clientX - lx; const dy = ev.clientY - ly; lx = ev.clientX; ly = ev.clientY; moved += Math.abs(dx) + Math.abs(dy); const v = view.current; const wp = ctl.worldOf(kind === "nu" ? ctl.frame.coords[sys.Nu] : [0, 0, 0]); const b = basisAt(wp);
        if (kind === "nu") { if (!ctl.engaged && (ev.shiftKey || v.depthMode)) ctl.depthNu(-dy * b.worldPerPixel * 1.2, b); else ctl.dragNu(dx, dy, b); }
        else if (kind === "lg") ctl.dragHandle("lg", dx, dy, basisAt(ctl.worldOf(ctl.frame.coords[sys.X]))); else if (kind === "base") ctl.dragHandle("base", dx, dy, basisAt(ctl.worldOf(ctl.frame.coords[sys.baseAtoms[0]])));
        else if (ev.shiftKey || v.moveMode) ctl.moveSub(dx, dy, basisAt(ctl.worldOf([0, 0, 0]))); else ctl.rotateSub(dx, dy, basisAt(ctl.worldOf([0, 0, 0]))); invalidate(); };
      const up = (ev) => { if (ev && ev.pointerId !== undefined && ev.pointerId !== pid) return; el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); if (controls.current) controls.current.enabled = !st.current.off; onGesture?.({ kind, phase: "end", moved }); };
      el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); };
    const wheel = (e) => { if (ctl.engaged) { const id = pick(e.clientX, e.clientY); if (id && sys.nuAtoms.includes(id)) { e.preventDefault(); e.stopPropagation(); ctl.stepAxial("nu", e.deltaY > 0 ? 0.08 : -0.08); } return; }
      const id = pick(e.clientX, e.clientY); if (id && sys.nuAtoms.includes(id)) { e.preventDefault(); e.stopPropagation(); const wp = ctl.worldOf(ctl.frame.coords[sys.Nu]); const b = basisAt(wp); ctl.depthNu(-Math.sign(e.deltaY) * 0.25, b); invalidate(); } };
    el.addEventListener("pointerdown", down, true); el.addEventListener("wheel", wheel, { capture: true, passive: false });
    return () => { el.removeEventListener("pointerdown", down, true); el.removeEventListener("wheel", wheel, true); }; }, [gl, ctl, pick, basisAt, controls, invalidate, view, onGesture]);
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
          <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.14} rotateSpeed={0.85} zoomSpeed={0.9} screenSpacePanning />
          <CameraKeyApi apiRef={camRef} />
          <Rig ctl={ctl} view={view} apiRef={api} controls={controls} reduced={reduced} onGesture={onGesture} />
          <ReactionGroup ctl={ctl} view={view} onAtom={onAtom} />
        </Canvas>)}>
      {children}
    </GuardedFrame>
  );
}
