import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const ref = useRef({ angle: start, speed: 60, dir: 1 }); const desc = useMemo(() => makeDesc("rot", { graph: rotor.graph, coords: coordsAt(rotor, start) }), [rotor, start]);
  const apisRef = useRef(apiRefs); apisRef.current = apiRefs; const off = useRef(null); const onF = useRef(onFrame); onF.current = onFrame;
  const apply = useCallback((a) => { ref.current.angle = a; desc.coords = coordsAt(rotor, a); setAngleState(a); for (const r of apisRef.current) r.current?.invalidate?.(); onF.current?.(a); }, [rotor, desc]);
  const stop = useCallback(() => { off.current?.(); off.current = null; }, []);
  const run = useCallback(() => { stop(); off.current = addTicker((dt) => { apply(wrap360(ref.current.angle + ref.current.dir * ref.current.speed * dt)); }); }, [apply, stop]);
  useEffect(() => () => stop(), [stop]);
  const spin = useCallback(() => { setMode("spinning"); run(); }, [run]);
  const pause = useCallback(() => { stop(); setMode("paused"); }, [stop]);
  const resume = useCallback(() => { setMode("spinning"); run(); }, [run]);
  const reset = useCallback(() => { stop(); setMode("idle"); apply(start); }, [stop, apply, start]);
  const setAngle = useCallback((a) => { if (off.current) { stop(); setMode("paused"); } apply(wrap360(a)); }, [apply, stop]);
  const changeSpeed = useCallback((v) => { ref.current.speed = v; setSpeed(v); }, []); const changeDir = useCallback((v) => { ref.current.dir = v; setDir(v); }, []);
  return { rotor, desc, angle, mode, speed, dir, spin, pause, resume, reset, setAngle, setSpeed: changeSpeed, setDir: changeDir, angleNow: () => ref.current.angle };
}
