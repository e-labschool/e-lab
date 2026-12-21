import { useEffect, useRef } from "react";
import { createParticleSystem } from "../../../lib/particles/particleCore.js";
import { useReducedMotion } from "../useReducedMotion.js";

// ONE shared particle core (src/lib/particles/particleCore.js, also used by the Particle Model Visualizer) drawn on a flat 2D canvas.
// What the picture now guarantees (GS-26..GS-30):
//  - solids and liquids are CLOSE-PACKED (touching hard spheres, solid = regular lattice, liquid = touching but irregular, pooled
//    on the floor); gas particles are far apart and collide with each other and with the walls
//  - the SAME number of particles is drawn whatever the temperature; temperature sets mean kinetic energy (speed ~ sqrt T) in
//    every state, so a hotter solid vibrates harder, it does not move
//  - the canvas is sized by its container (ResizeObserver) and drawn at the device pixel ratio, so it is crisp on every screen
//  - prefers-reduced-motion: the picture advances in discrete snapshots instead of continuously
// Model units are not nm: particle diameter = 1 in a 16 x 10 box. The picture is illustrative.

const BOX = { w: 16, h: 10, d: 1 };
const ASPECT = BOX.w / BOX.h;
const TIME_SCALE = 1.8;
const N_DEFAULT = 24; // the SAME number of particles in every state
const SHRINK_AMOUNT = { solid: 0.04, liquid: 0.08, gas: 0.5 };
const T_OF = (temperature) => 100 + 4 * Math.min(100, Math.max(0, temperature)); // slider 0-100 -> 100-500 K (50 -> 300 K)

// High-contrast scientific stage palette, independent of the surrounding theme.
const COLORS = { solid: "#8297ff", liquid: "#50c7bd", gas: "#f69a76", amber: "#ffd166", line: "#6f829f", ink: "#fff4cb" };
const DESCRIPTORS = { solid: "Ordered lattice", liquid: "Close-packed, disordered", gas: "Widely spaced" };

const NAME = { solid: "solid", liquid: "liquid", gas: "gas" };
function describe(mode, n, temperature, twoSpecies, mixed, compressionFactor) {
  const arrangement = mode === "solid" ? "closely packed in a regular pattern, vibrating about fixed positions"
    : mode === "liquid" ? "closely packed but irregular, sliding past one another"
      : "far apart, moving freely and colliding with each other and the walls";
  const extra = twoSpecies ? ` Two kinds of particle, ${mixed ? "mixed" : "separated by a divider"}.` : "";
  const press = compressionFactor > 0 ? ` Compressed to ${Math.round((1 - SHRINK_AMOUNT[mode] * compressionFactor) * 100)} percent of the width.` : "";
  return `Particle picture of a ${NAME[mode]}: ${n} particles ${arrangement}. Temperature setting ${Math.round(temperature)} out of 100.${extra}${press}`;
}

export default function ParticleField({
  mode,
  paused = false,
  temperature = 50,
  particleCount,
  trackParticle = false,
  showTrail = false,
  autoTrack = false,
  highlightSpeedVariation = false,
  compressionFactor = 0,
  twoSpecies = false,
  mixed = true,
  dyeCount = 0,
  className = "",
  label,
}) {
  const reducedMotion = useReducedMotion();
  const canvasRef = useRef(null);
  const ref = useRef({ sys: null, tracked: null, trail: [], width: BOX.w, species: [], dye: new Set(), snap: 0, trailTime: -1 });
  const propsRef = useRef({});
  propsRef.current = { paused, temperature, trackParticle, showTrail, highlightSpeedVariation, compressionFactor, twoSpecies, mixed, mode, reducedMotion };

  const count = particleCount ?? N_DEFAULT;

  // (Re)build the system whenever the arrangement itself changes. Same N in every state of a scene.
  useEffect(() => {
    const sys = createParticleSystem({ n: count, dim: 2, seed: 11 + count, box: { ...BOX }, state: mode, T: T_OF(temperature) });
    const r = ref.current;
    r.sys = sys; r.width = BOX.w; r.trail = []; r.snap = 0; r.trailTime = -1;
    r.species = sys.particles.map((p) => (twoSpecies ? (p.id < count / 2 ? 0 : 1) : 0));
    if (twoSpecies) { // species 0 starts in the left half, species 1 in the right half (gas)
      sys.particles.forEach((p, i) => { const left = r.species[i] === 0; p.x = left ? 0.5 + ((p.x / BOX.w) * (BOX.w / 2 - 1)) : BOX.w / 2 + 0.5 + ((p.x / BOX.w) * (BOX.w / 2 - 1)); });
      for (let k = 0; k < 20; k++) sys.step(0.02);
    }
    r.dye = new Set();
    r.tracked = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, count, twoSpecies]);

  // Visual annotations must never rebuild the physical system. Adding solute
  // highlights existing particles, and enabling tracking follows an existing ID.
  useEffect(() => {
    const r = ref.current;
    if (!r.sys) return;
    r.dye = new Set();
    if (dyeCount > 0) {
      const cx = BOX.w / 2; const cy = 3;
      [...r.sys.particles].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, dyeCount).forEach(p => r.dye.add(p.id));
    }
  }, [mode, count, twoSpecies, dyeCount]);

  useEffect(() => {
    const r = ref.current;
    if (!r.sys) return;
    if (trackParticle && (r.tracked === null)) r.tracked = r.sys.particles[Math.floor(r.sys.particles.length / 2)]?.id ?? null;
    r.trail = []; r.trailTime = -1;
  }, [mode, count, twoSpecies, autoTrack, trackParticle, showTrail]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf; let last = performance.now(); let cssW = 0; let cssH = 0; let dpr = 1;
    const colors = COLORS;
    const fit = () => {
      const w = Math.max(40, Math.round(canvas.clientWidth || canvas.parentElement?.clientWidth || 320));
      cssW = w; cssH = Math.round(w / ASPECT); dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      canvas.style.height = `${cssH}px`;
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(canvas.parentElement ?? canvas);
    window.addEventListener("resize", fit);

    function advance(dt) {
      const R = ref.current; const p = propsRef.current; const sys = R.sys;
      if (!sys) return;
      sys.setTemperature(T_OF(p.temperature));
      // compression: the right wall moves in (gas mainly), smoothly
      const target = BOX.w * (1 - SHRINK_AMOUNT[p.mode] * p.compressionFactor);
      R.width += (target - R.width) * Math.min(1, dt * 4);
      if (Math.abs(target - R.width) < 1e-3) R.width = target;
      sys.box.w = R.width;
      sys.step(dt * TIME_SCALE);
      if (p.twoSpecies && !p.mixed) { // divider in the middle keeps the two kinds apart
        const mid = R.width / 2;
        sys.particles.forEach((q, i) => {
          if (R.species[i] === 0 && q.x > mid - 0.5) { q.x = mid - 0.5; if (q.vx > 0) q.vx = -q.vx; }
          if (R.species[i] === 1 && q.x < mid + 0.5) { q.x = mid + 0.5; if (q.vx < 0) q.vx = -q.vx; }
        });
      }
    }

    function draw() {
      const R = ref.current; const p = propsRef.current; const sys = R.sys;
      if (!sys) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      const s = cssW / BOX.w; // px per model unit
      const offX = ((BOX.w - R.width) / 2) * s;
      const toX = (x) => offX + x * s; const toY = (y) => cssH - y * s;
      // The chamber frame (and physically proportional particles) stay centered
      // when the compression slider or screen size changes.
      const wash = ctx.createLinearGradient?.(0, 0, 0, cssH);
      if (wash) { wash.addColorStop(0, "#17243c"); wash.addColorStop(1, "#0b1120"); }
      ctx.fillStyle = wash || "#101a2c"; ctx.fillRect(toX(0), 0, R.width * s, cssH);
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1.5;
      ctx.strokeRect(toX(0) + 0.75, 0.75, R.width * s - 1.5, cssH - 1.5);
      if (p.twoSpecies && !p.mixed) { ctx.beginPath(); ctx.setLineDash([5, 4]); ctx.moveTo(toX(R.width / 2), 2); ctx.lineTo(toX(R.width / 2), cssH - 2); ctx.stroke(); ctx.setLineDash([]); }
      const ps = sys.particles;
      let lowCut = 0; let highCut = 0;
      if (p.highlightSpeedVariation && p.mode === "gas") {
        const sp = ps.map((q) => Math.hypot(q.vx, q.vy)).sort((a, b) => a - b);
        lowCut = sp[Math.floor(sp.length / 3)]; highCut = sp[Math.floor((sp.length * 2) / 3)];
      }
      const rad = 0.5 * s;
      for (let i = 0; i < ps.length; i++) {
        const q = ps[i]; const x = toX(q.x); const y = toY(q.y);
        let fill = colors[p.mode];
        if (R.dye.has(q.id)) fill = colors.amber;
        else if (p.twoSpecies) fill = R.species[i] === 0 ? colors[p.mode] : colors.amber;
        else if (p.highlightSpeedVariation && p.mode === "gas") { const v = Math.hypot(q.vx, q.vy); fill = v <= lowCut ? colors.solid : v >= highCut ? colors.amber : colors.liquid; }
        if (p.trackParticle && R.tracked === q.id && p.showTrail) {
          // Store model positions, not screen pixels; no spurious trail growth
          // during a pause or a viewport resize.
          if (sys.time !== R.trailTime) {
            R.trail.push({ x: q.x, y: q.y });
            if (R.trail.length > 80) R.trail.shift();
            R.trailTime = sys.time;
          }
          ctx.beginPath(); ctx.strokeStyle = colors.amber; ctx.lineWidth = 2;
          R.trail.forEach((pt, k) => { if (k === 0) ctx.moveTo(toX(pt.x), toY(pt.y)); else ctx.lineTo(toX(pt.x), toY(pt.y)); });
          ctx.stroke();
        }
        const rr = Math.max(2, rad - 0.4);
        ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2);
        const shine = ctx.createRadialGradient?.(x - rr * .35, y - rr * .35, rr * .08, x, y, rr);
        if (shine) { shine.addColorStop(0, "#ffffff"); shine.addColorStop(.32, fill); shine.addColorStop(1, fill); }
        ctx.fillStyle = shine || fill; ctx.fill();
        ctx.lineWidth = .9; ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.stroke();
        if (p.trackParticle && R.tracked === q.id) { ctx.beginPath(); ctx.arc(x, y, rad + 3, 0, Math.PI * 2); ctx.strokeStyle = colors.ink; ctx.lineWidth = 2; ctx.stroke(); }
      }
    }

    function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      const p = propsRef.current; const R = ref.current;
      if (!p.paused) {
        if (p.reducedMotion) { R.snap += dt; if (R.snap >= 0.6) { R.snap = 0; for (let k = 0; k < 6; k++) advance(0.1); } }
        else advance(dt);
      }
      draw();
      if (R.sys) { canvas.dataset.modelTime = R.sys.time.toFixed(3); canvas.dataset.tracked = R.tracked === null ? "" : String(R.tracked); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener("resize", fit); };
  }, []);

  function handleClick(e) {
    if (!trackParticle || !ref.current.sys) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const R = ref.current; const s = canvasRef.current.clientWidth / BOX.w;
    const offX = ((BOX.w - R.width) / 2) * s;
    const cx = e.clientX - rect.left - canvasRef.current.clientLeft; const cy = e.clientY - rect.top - canvasRef.current.clientTop;
    const h = canvasRef.current.clientHeight;
    let best = null; let bd = Infinity;
    for (const q of R.sys.particles) { const d = Math.hypot(offX + q.x * s - cx, h - q.y * s - cy); if (d < bd) { bd = d; best = q.id; } }
    R.tracked = best; R.trail = []; R.trailTime = -1;
  }

  return (
    <figure className="matter-field">
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className={`block w-full rounded-md ${trackParticle ? "cursor-pointer" : ""} ${className}`}
      style={{ aspectRatio: `${BOX.w}/${BOX.h}`, height: "auto" }}
      role="img"
      aria-label={label ?? describe(mode, count, temperature, twoSpecies, mixed, compressionFactor)}
      data-testid="particle-field"
      data-mode={mode}
      data-count={count}
      data-paused={paused ? "true" : "false"}
    />
    <figcaption><span>{DESCRIPTORS[mode]}</span><span>{count} model particles{paused ? " · Paused" : ""}</span></figcaption>
    </figure>
  );
}
