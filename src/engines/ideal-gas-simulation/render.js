import { createGasTrace, drawGasObservation } from "../../components/simulation/gas-observation/motion.js";
// Canvas 2D renderer for the Ideal Gas Simulation. Pure drawing: reads the
// model (model.js) and never mutates it. Created once per canvas; holds only
// render-side caches (sprites, trail history).
import { CHAMBER, aboveScale, belowScale, scaleTicks } from "./model.js";

const WALL_H = CHAMBER.maxHeight + 15; // glass wall height (units) -- piston sits inside at max volume
const BASE_H = 12; // base plate thickness
const ROD_H = 44; // rod + handle above the piston at max volume
const PISTON_T = 11; // piston thickness
const TRAIL_LEN = 12;
const FLASH_LIFE = 0.22; // s of simulation time

const PARTICLE_COLOURS = ["#4F6BFF", "#5F63F2", "#7058EE", "#8456F0"]; // blue -> purple

export function computeLayout(cssW, cssH) {
  const padX = 40; // room for the labelled volume scale on the left
  const padY = 12;
  const totalUnits = ROD_H + WALL_H + BASE_H + 8; // +8: soft floor shadow
  const s = Math.max(0.2, Math.min((cssW - 2 * padX) / (CHAMBER.width + 12), (cssH - 2 * padY) / totalUnits));
  const top = (cssH - totalUnits * s) / 2;
  const wallTop = top + ROD_H * s;
  const floorY = wallTop + WALL_H * s;
  const x0 = (cssW - CHAMBER.width * s) / 2;
  return { s, top, wallTop, floorY, x0, x1: x0 + CHAMBER.width * s };
}

function makeSprite(colour, rPx, dpr) {
  const size = Math.max(4, Math.ceil(2 * rPx * dpr) + 2);
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  const r = size / 2 - 1;
  const grad = g.createRadialGradient(size * 0.38, size * 0.34, r * 0.1, size / 2, size / 2, r);
  grad.addColorStop(0, "rgba(255,255,255,0.98)");
  grad.addColorStop(0.22, colour);
  grad.addColorStop(1, "rgba(45,50,170,0.95)");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(30,30,100,0.35)";
  g.lineWidth = Math.max(0.5, dpr * 0.6);
  g.stroke();
  return c;
}

export function createRenderer() {
  let spriteKey = "";
  let sprites = [];
  const trails = new Map();
  const observation = createGasTrace();
  let lastTime = 0;

  function getSprites(rPx, dpr) {
    const q = Math.round(rPx * dpr * 2) / 2;
    const key = `${q}@${dpr}`;
    if (key !== spriteKey) {
      spriteKey = key;
      sprites = PARTICLE_COLOURS.map((c) => makeSprite(c, q / dpr, dpr));
    }
    return sprites;
  }

  function metal(ctx, x0, x1, stops) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
  }

  // Steel drum: body rectangle with an elliptical top face (pseudo-3D).
  function drum(ctx, xl, xr, yTop, yBottom, ery, stops, topFill) {
    const cx = (xl + xr) / 2;
    const rx = (xr - xl) / 2;
    ctx.beginPath();
    ctx.moveTo(xl, yTop);
    ctx.lineTo(xl, yBottom);
    ctx.ellipse(cx, yBottom, rx, ery, 0, Math.PI, 0, true);
    ctx.lineTo(xr, yTop);
    ctx.closePath();
    ctx.fillStyle = metal(ctx, xl, xr, stops);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, yTop, rx, ery, 0, 0, Math.PI * 2);
    ctx.fillStyle = topFill;
    ctx.fill();
    ctx.strokeStyle = "rgba(60,72,95,0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function draw(ctx, sim, { cssW, cssH, dpr, reducedMotion }) {
    const L = computeLayout(cssW, cssH);
    const { s, wallTop, floorY, x0, x1 } = L;
    const widthPx = x1 - x0;
    const cx = (x0 + x1) / 2;
    const ery = Math.max(4, widthPx * 0.045); // ellipse half-height for the 3D look
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    if (sim.time < lastTime || !sim.display.trails) trails.clear();
    lastTime = sim.time;

    const pistonY = floorY - sim.pistonH * s; // underside of the piston
    const pistonTop = pistonY - PISTON_T * s;
    const baseTop = floorY;

    // soft floor shadow / reflection
    const sh = ctx.createRadialGradient(cx, baseTop + BASE_H * s, 2, cx, baseTop + BASE_H * s, widthPx * 0.75);
    sh.addColorStop(0, "rgba(90,110,150,0.22)");
    sh.addColorStop(1, "rgba(90,110,150,0)");
    ctx.save();
    ctx.translate(0, baseTop + BASE_H * s);
    ctx.scale(1, 0.14);
    ctx.translate(0, -(baseTop + BASE_H * s));
    ctx.fillStyle = sh;
    ctx.fillRect(cx - widthPx, baseTop + BASE_H * s - widthPx, widthPx * 2, widthPx * 2);
    ctx.restore();

    // base ring (steel)
    drum(ctx, x0 - 7 * s, x1 + 7 * s, baseTop - 1, baseTop + (BASE_H - 3) * s, ery, [[0, "#6B7585"], [0.18, "#D9DEE6"], [0.45, "#9AA3B1"], [0.8, "#CBD1DA"], [1, "#5F6979"]], "#AEB7C4");

    // glass body: back wall, gas tint, floor ellipse
    ctx.fillStyle = "rgba(196,222,250,0.30)";
    ctx.fillRect(x0, wallTop, widthPx, floorY - wallTop);
    ctx.beginPath();
    ctx.ellipse(cx, floorY, widthPx / 2, ery, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(120,160,205,0.55)";
    ctx.fill();
    const tint = ctx.createLinearGradient(0, pistonY, 0, floorY);
    tint.addColorStop(0, "rgba(165,205,245,0.55)");
    tint.addColorStop(1, "rgba(140,185,235,0.5)");
    ctx.fillStyle = tint;
    ctx.fillRect(x0, pistonY, widthPx, floorY - pistonY);

    // particles, trails, forces, flashes -- clipped to the gas region
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, pistonY, widthPx, floorY - pistonY);
    ctx.clip();

    const rPx = sim.radius * s;
    const sp = getSprites(rPx, dpr);
    const parts = sim.particles;

    if (sim.display.trails && !reducedMotion) {
      const live = new Set();
      for (const p of parts) {
        live.add(p.id);
        let t = trails.get(p.id);
        if (!t) { t = []; trails.set(p.id, t); }
        if (!sim.paused) {
          t.push(p.x, p.y);
          if (t.length > TRAIL_LEN * 2) t.splice(0, 2);
        }
      }
      for (const id of trails.keys()) if (!live.has(id)) trails.delete(id);
      ctx.lineCap = "round";
      for (const p of parts) {
        const t = trails.get(p.id);
        if (!t || t.length < 4) continue;
        const n = t.length / 2;
        for (let i = 1; i < n; i++) {
          const k = i / n;
          ctx.lineWidth = Math.max(1, rPx * (0.35 + 0.9 * k));
          ctx.strokeStyle = `rgba(110,130,255,${(k * 0.32 * p.alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(x0 + t[2 * i - 2] * s, floorY - t[2 * i - 1] * s);
          ctx.lineTo(x0 + t[2 * i] * s, floorY - t[2 * i + 1] * s);
          ctx.stroke();
        }
      }
    }

    if (sim.display.forces && sim.controls.mode === "real") {
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (const pr of sim.getForcePairs()) {
        ctx.strokeStyle = `rgba(124,58,237,${(0.15 + 0.55 * pr.s).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(x0 + pr.a.x * s, floorY - pr.a.y * s);
        ctx.lineTo(x0 + pr.b.x * s, floorY - pr.b.y * s);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.drawImage(sp[p.id % sp.length], x0 + p.x * s - rPx - 1, floorY - p.y * s - rPx - 1, 2 * rPx + 2, 2 * rPx + 2);
    }
    ctx.globalAlpha = 1;

    if (sim.display.collisions && !reducedMotion) {
      for (const e of sim.events) {
        const age = sim.time - e.t;
        if (age < 0 || age > FLASH_LIFE) continue;
        const k = age / FLASH_LIFE;
        ctx.strokeStyle = e.kind === "wall" ? `rgba(234,160,20,${(0.75 * (1 - k)).toFixed(3)})` : `rgba(16,185,129,${(0.75 * (1 - k)).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2.5]);
        ctx.beginPath();
        ctx.arc(x0 + e.x * s, floorY - e.y * s, rPx * (1.1 + 1.6 * k), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    drawGasObservation(ctx, observation, sim, L, rPx, reducedMotion);
    ctx.restore();

    // glass front: bottom rim arc, side walls, gloss, top rim
    ctx.strokeStyle = "rgba(90,125,175,0.85)";
    ctx.lineWidth = Math.max(1.5, s * 1.1);
    ctx.beginPath();
    ctx.moveTo(x0, wallTop);
    ctx.lineTo(x0, floorY);
    ctx.ellipse(cx, floorY, widthPx / 2, ery, 0, Math.PI, 0, true);
    ctx.lineTo(x1, wallTop);
    ctx.stroke();
    const hl = ctx.createLinearGradient(x0, 0, x0 + widthPx * 0.22, 0);
    hl.addColorStop(0, "rgba(255,255,255,0)");
    hl.addColorStop(0.3, "rgba(255,255,255,0.6)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.fillRect(x0, wallTop, widthPx * 0.22, floorY - wallTop);
    const hr = ctx.createLinearGradient(x1 - widthPx * 0.09, 0, x1, 0);
    hr.addColorStop(0, "rgba(255,255,255,0)");
    hr.addColorStop(0.7, "rgba(255,255,255,0.35)");
    hr.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hr;
    ctx.fillRect(x1 - widthPx * 0.09, wallTop, widthPx * 0.09, floorY - wallTop);
    ctx.strokeStyle = "rgba(90,125,175,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, wallTop, widthPx / 2, ery, 0, 0, Math.PI * 2);
    ctx.stroke();

    // labelled VOLUME SCALE on the left wall: linear 0..25 / 0..100 dm3 (or decades on the log scale)
    {
      const scale = sim.display.pistonScale ?? 25;
      const fs = Math.max(10, Math.min(12.5, 10 + (s - 1) * 1.4));
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      ctx.fillStyle = "#33415F";
      ctx.strokeStyle = "#33415F";
      ctx.lineWidth = 1.2;
      for (const t of scaleTicks(scale)) {
        const y = floorY - t.h * s;
        ctx.beginPath(); ctx.moveTo(x0 - 6, y); ctx.lineTo(x0 + 1, y); ctx.stroke();
        ctx.fillText(t.label, x0 - 9, y);
      }
      ctx.textAlign = "left";
      ctx.fillStyle = "#14226B";
      ctx.fillText(`${sim.display.volumeLabel ?? "dm\u00b3"}${scale === "log" ? " (log)" : ""}`, Math.max(2, x0 - 36), wallTop - 6);
      const V = sim.state.V;
      if (aboveScale(V, scale) || belowScale(V, scale)) {
        ctx.fillStyle = "#7a4d00";
        ctx.textAlign = "left";
        ctx.fillText(aboveScale(V, scale) ? "above the drawn scale" : "piston at its stop", x1 - widthPx * 0.62, aboveScale(V, scale) ? wallTop + 10 : floorY - 6 - ery);
      }
      ctx.textBaseline = "alphabetic";
    }

    // rod (moves with the piston) then the steel piston/lid
    const rodW = Math.max(6, 11 * s);
    const rodTop = pistonTop - (ROD_H - 6) * s;
    drum(ctx, cx - rodW / 2, cx + rodW / 2, rodTop, pistonTop, rodW * 0.18, [[0, "#6B7585"], [0.3, "#F0F3F7"], [0.7, "#A2ABB8"], [1, "#5F6979"]], "#C9D0DA");
    drum(ctx, x0 + 1, x1 - 1, pistonTop, pistonY, ery, [[0, "#6F7989"], [0.14, "#E4E8EE"], [0.4, "#AEB7C4"], [0.72, "#D6DBE3"], [1, "#667082"]], "#CBD2DC");
    // re-draw the rod base over the lid's top face
    drum(ctx, cx - rodW / 2, cx + rodW / 2, pistonTop - 2 * s, pistonTop, rodW * 0.18, [[0, "#6B7585"], [0.3, "#F0F3F7"], [0.7, "#A2ABB8"], [1, "#5F6979"]], "#C9D0DA");
  }

  return { draw };
}
