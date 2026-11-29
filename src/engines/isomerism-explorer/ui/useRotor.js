import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { addTicker } from "../lib/clock.js";
import { coordsAt, findRotor } from "../lib/conformer.js";
import { wrap360 } from "../lib/vec.js";
import { makeDesc } from "./desc.js";

/** The ONE authoritative torsion state of a rotor (angle in degrees + spin mode).  Every view reads `angle` / `desc`; nothing else owns an angle.
 *  The molecule's coordinates are rebuilt from the reference on every change (lib/conformer.js), so there is no cumulative drift. */
export function useRotor(kind, { apiRefs = [], onFrame } = {}) {
  const rotor = useMemo(() => findRotor(kind), [kind]);
  const start = rotor.R.reset;
  const [angle, setAngleState] = useState(start); const [mode, setMode] = useState("idle"); const [speed, setSpeed] = useState(60); const [dir, setDir] = useState(1);
  const ref = useRef({ angle: start, speed: 60, dir: 1 }); const subs = useRef(new Set()); const desc = useMemo(() => makeDesc("rot", { graph: rotor.graph, coords: coordsAt(rotor, start) }), [rotor, start]);
  const apisRef = useRef(apiRefs); apisRef.current = apiRefs; const off = useRef(null); const onF = useRef(onFrame); onF.current = onFrame;
  // `soft` updates (the spin ticker) refresh React state at most about 10 times a second (layout-affecting text must not change every frame); the angle ref, the 3D
  // coordinates and every subscriber (the SVG diagrams) are updated on EVERY frame, so motion stays smooth while the page layout stays still.
  const lastSet = useRef(0);
  const apply = useCallback((a, soft = false, dt = 0) => { ref.current.angle = a; desc.coords = coordsAt(rotor, a); for (const r of apisRef.current) r.current?.invalidate?.(); onF.current?.(a); for (const f of subs.current) f();
    if (soft) { lastSet.current += dt; if (lastSet.current >= 0.099) { lastSet.current = 0; setAngleState(a); } } else { lastSet.current = 0; setAngleState(a); } }, [rotor, desc]);
  const stop = useCallback(() => { off.current?.(); off.current = null; }, []);
  const run = useCallback(() => { stop(); off.current = addTicker((dt) => { apply(wrap360(ref.current.angle + ref.current.dir * ref.current.speed * dt), true, dt); }); }, [apply, stop]);
  useEffect(() => () => stop(), [stop]);
  const spin = useCallback(() => { setMode("spinning"); run(); }, [run]);
  const pause = useCallback(() => { stop(); setMode("paused"); setAngleState(ref.current.angle); }, [stop]);
  const resume = useCallback(() => { setMode("spinning"); run(); }, [run]);
  const reset = useCallback(() => { stop(); setMode("idle"); apply(start); }, [stop, apply, start]);
  const setAngle = useCallback((a) => { if (off.current) { stop(); setMode("paused"); } apply(wrap360(a)); }, [apply, stop]);
  const changeSpeed = useCallback((v) => { ref.current.speed = v; setSpeed(v); }, []); const changeDir = useCallback((v) => { ref.current.dir = v; setDir(v); }, []);
  const subscribe = useCallback((f) => { subs.current.add(f); return () => subs.current.delete(f); }, []);
  return { rotor, desc, angle, subscribe, mode, speed, dir, spin, pause, resume, reset, setAngle, setSpeed: changeSpeed, setDir: changeDir, angleNow: () => ref.current.angle };
}

/** The live torsion for a small child component (Newman diagram, energy marker): re-renders it on every frame without re-rendering the page. */
export function useLiveAngle(R) { return useSyncExternalStore(R.subscribe, R.angleNow, R.angleNow); }
