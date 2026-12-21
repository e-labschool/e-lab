import { useEffect, useId, useRef, useState } from "react";
import { electronPositionsOnShell } from "../lib/electronPositions.js";
import { shellCapacity } from "../lib/atomState.js";

// ---- Container-aware layout ------------------------------------------
// Every geometric quantity below (padding, centre, outer radius, ring
// spacing, nucleus size, electron dot size) is DERIVED from the actual
// measured pixel size of the panel this visualization renders into, via
// ResizeObserver -- never a fixed viewBox scaled up/down with CSS
// transform/zoom. The SVG's viewBox is set to those exact measured
// pixel dimensions (1 viewBox unit === 1 CSS pixel), so every cx/cy/r fed
// into electronPositionsOnShell() is a real, final on-screen coordinate,
// not something later stretched by the browser. This is what keeps
// electrons mathematically exact on their shell circumference at any
// size: resizing recomputes cx, cy and r and re-derives positions from
// them, it never visually stretches an already-laid-out result.
const PADDING_MIN = 18;
const PADDING_MAX = 38;
function useElementSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const box = entry.contentBoxSize?.[0];
      const width = box ? box.inlineSize : entry.contentRect.width;
      const height = box ? box.blockSize : entry.contentRect.height;
      setSize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

// Nucleus glow strengthens briefly (a conceptual visual cue only -- no
// fabricated atomic-radius numbers are ever displayed) whenever the
// outermost shell has just disappeared entirely.
function Nucleus({ cx, cy, r, fontSize, label, pulse, glowId }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + Math.max(8, r * 0.4)} fill={`url(#${glowId})`} className={pulse ? "ie-nucleus-pulse" : ""} data-glow-r={r + Math.max(8, r * 0.4)} />
      <circle cx={cx} cy={cy} r={r} fill="#0d1a33" stroke="#5ad1ff" strokeWidth="1.5" />
      <text x={cx} y={cy + fontSize * 0.34} textAnchor="middle" fontSize={fontSize} fontWeight="700" fill="#eaf6ff">{label}</text>
    </g>
  );
}

function ShellRing({ n, occupancy, cx, cy, r, electronR, isTarget, departingIndex = -1 }) {
  const positions = electronPositionsOnShell(occupancy, r, cx, cy);
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={isTarget ? "#fbc66b" : "#7192ba"} strokeWidth={isTarget?1.8:1} strokeDasharray="3 5" />
      {positions.map((p, i) => i === departingIndex ? null : (
        <circle key={i} data-ie-electron="bound" cx={p.x} cy={p.y} r={electronR} fill="#5ad1ff" stroke="#eaf6ff" strokeWidth="0.75">
          <title>{`Shell n=${n}, electron ${i + 1} of ${occupancy}`}</title>
        </circle>
      ))}
    </g>
  );
}

// The one animated electron mid-removal: travels from its ring position
// radially outward past the outermost drawn ring, then fades -- only
// AFTER it has clearly left. Reduced-motion uses a much shorter,
// non-travelling opacity transition instead, but reaches the exact same
// end state; the workspace controller commits the electron removal.
function RemovingElectron({ index, occupancyAtRemoval, cx, cy, r, electronR, flightDistance, reducedMotion }) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setActive(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const positions = electronPositionsOnShell(occupancyAtRemoval, r, cx, cy);
  const start = positions[index] ?? positions[positions.length - 1];
  if (!start) return null;
  const outR = r + flightDistance;
  const endX = cx + outR * Math.cos(start.angle);
  const endY = cy + outR * Math.sin(start.angle);

  return (
    <circle
      data-ie-electron="departing"
      cx={start.x}
      cy={start.y}
      r={active ? electronR + 1.5 : electronR}
      fill="#ffd166"
      stroke="#fff3d6"
      strokeWidth="1"
      style={{
        transformBox: "fill-box",
        transformOrigin: "center",
        transition: reducedMotion ? "opacity 220ms ease-out" : "transform 650ms cubic-bezier(.3,.6,.3,1), opacity 650ms ease-in 250ms",
        transform: active && !reducedMotion ? `translate(${endX - start.x}px, ${endY - start.y}px)` : "translate(0,0)",
        opacity: active ? 0 : 1,
      }}
    />
  );
}

/** The single hero atom visualization. `atomState` is `deriveAtomState()`
 * output (single source of truth). `removing` (optional) describes an
 * in-flight removal animation: { shell, indexInShell, occupancyAtRemoval }.
 *
 * Fills whatever panel it's placed in (h-full w-full) and recomputes its
 * entire geometry from that panel's real measured size, so the atom
 * genuinely dominates the available central visualization area on any
 * viewport, in fullscreen, and as shells appear/disappear -- never a
 * small fixed-size diagram floating in unused space. */
export default function AtomVisualization({ atomState, removing, reducedMotion, innerShellPulse, revealTarget = false }) {
  const containerRef = useRef(null);
  const glowId=`ie-glow-${useId().replace(/:/g,"")}`;
  const measured = useElementSize(containerRef);
  // Sensible fallback for the very first paint, before ResizeObserver's
  // first callback lands -- replaced within a frame by the real size.
  const W = measured.width > 0 ? measured.width : 360;
  const H = measured.height > 0 ? measured.height : 300;

  const shellEntries = Object.entries(atomState.shells).map(([n, occ]) => [Number(n), occ]).sort((a, b) => a[0] - b[0]);
  const shellNumbers = shellEntries.map(([n]) => n);
  // Ring radii are fixed by the NEUTRAL atom: removing electrons never re-spaces the rings, so a cation (Mg2+) is visibly smaller than its atom.
  const ringCount = Math.max(atomState.neutralMaxShell ?? 1, shellNumbers.length ? Math.max(...shellNumbers) : 1, 1);

  const padding = Math.max(PADDING_MIN, Math.min(PADDING_MAX, Math.min(W, H) * 0.09));
  const cx = W / 2;
  const cy = H / 2;
  // Fixed radii from the neutral species at the current canvas dimensions.
  // The compact shell key lives outside the SVG, leaving the full canvas for the atom.
  const maxRadius = Math.max(16,Math.min(W/2-padding,H/2-padding));
  const firstRingR = ringCount===1 ? maxRadius*.9 : maxRadius / (ringCount + 0.75);
  const ringGap = ringCount > 1 ? (maxRadius - firstRingR) / (ringCount - 1) : 0;
  const nucleusR = Math.min(firstRingR * 0.55, maxRadius * 0.22);
  const nucleusFontSize = Math.max(13, Math.min(20, nucleusR * 0.62));
  const electronR = Math.max(4, Math.min(8, maxRadius * 0.045));
  const flightDistance = Math.max(50, maxRadius * 0.22);

  function shellRadius(n) {
    return firstRingR + (n - 1) * ringGap;
  }

  return (
    <div className="flex h-full w-full flex-col items-center">
      <div ref={containerRef} className="relative min-h-0 w-full flex-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-full w-full"
          role="img"
          aria-label={`Atom diagram: ${atomState.speciesSymbol}, ${atomState.electronCount} electrons`}
        >
          <defs>
            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#5ad1ff" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#5ad1ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          {shellEntries.map(([n, occ]) => (
            <ShellRing key={n} n={n} occupancy={occ} cx={cx} cy={cy} r={shellRadius(n)} electronR={electronR} isTarget={removing?.shell === n || revealTarget && atomState.nextShell===n} departingIndex={removing?.shell===n?removing.indexInShell:-1} />
          ))}
          <Nucleus cx={cx} cy={cy} r={nucleusR} fontSize={nucleusFontSize} label={`+${atomState.element.atomicNumber}`} pulse={innerShellPulse} glowId={glowId} />
          {removing && (
            <RemovingElectron
              index={removing.indexInShell}
              occupancyAtRemoval={removing.occupancyAtRemoval}
              cx={cx}
              cy={cy}
              r={shellRadius(removing.shell)}
              electronR={electronR}
              flightDistance={flightDistance}
              reducedMotion={reducedMotion}
            />
          )}
        </svg>
      </div>
      <div className="flex shrink-0 flex-wrap justify-center gap-1.5" data-testid="ie-shell-key">
        {shellEntries.map(([n,occ])=><span key={n} className={`rounded-md border px-2 py-1 text-xs ${revealTarget&&atomState.nextShell===n?"border-[#fbc66b] text-[#ffdd99]":"border-[#536d91] text-[#c6d9f4]"}`}>n={n} · {occ}/{shellCapacity(n)}</span>)}
      </div>
      <p className="mt-1 shrink-0 text-center text-[11px] leading-snug text-[#b0c8e7]">Schematic shells; fixed scale for the selected element. Empty outer shells disappear. Not electron trajectories.</p>
      <style>{`
        .ie-nucleus-pulse { animation: ie-pulse 900ms ease-out 1; }
        @keyframes ie-pulse { 0% { opacity: 0.9; } 60% { opacity: 0.25; } 100% { opacity: 0.55; } }
        @media (prefers-reduced-motion: reduce) { .ie-nucleus-pulse { animation: none; } }
      `}</style>
    </div>
  );
}
