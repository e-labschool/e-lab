import { useCallback, useEffect, useRef, useState } from "react";
import { addTicker } from "../lib/clock.js";

/** ONE authoritative phase (0..1) of an "attempt rotation" cycle.  Everything shown (ethane rotation angle, ethene twist, gauges, messages) is derived from
 *  `phase`.  loop = repeat until paused; otherwise one cycle then back to idle.  Pause stops at the exact phase; Resume continues from it. */
export function useAttempt({ seconds, loop, apply }) {
  const [phase, setPhase] = useState(0); const [mode, setMode] = useState("idle"); const [shown, setShown] = useState(false);
  const st = useRef({ phase: 0 }); const off = useRef(null); const ap = useRef(apply); ap.current = apply;
  const set = useCallback((p) => { st.current.phase = p; setPhase(p); ap.current?.(p); if (p > 0.3 && p < 0.9) setShown(true); }, []);
  const stop = useCallback(() => { off.current?.(); off.current = null; }, []);
  const run = useCallback(() => { stop(); off.current = addTicker((dt) => { let n = st.current.phase + dt / seconds; if (n >= 1) { if (loop) n -= 1; else { set(0); stop(); setMode("idle"); return; } } set(n); }); }, [loop, seconds, set, stop]);
  useEffect(() => () => stop(), [stop]);
  return {
    phase, mode, shown,
    start: () => { setMode("running"); set(0); run(); }, pause: () => { stop(); setMode("paused"); }, resume: () => { setMode("running"); run(); },
    reset: () => { stop(); setMode("idle"); setShown(false); set(0); }, setPhase: (p) => { if (off.current) { stop(); setMode("paused"); } set(Math.min(0.999, Math.max(0, p))); },
    phaseNow: () => st.current.phase,
  };
}
