// Presentation-only observation of one existing model particle. No forces,
// sampling of new particles or thermodynamic state changes.
export const MOTION_RATES = [1, .5, .25];
export const motionRate = (value) => MOTION_RATES.includes(value) ? value : 1;
export const nextMotionRate = (value) => MOTION_RATES[(MOTION_RATES.indexOf(motionRate(value)) + 1) % MOTION_RATES.length];

export function createGasTrace() {
  let id = null, points = [], last = -Infinity;
  return {
    sample(particles, time, enabled) {
      if (!enabled || time < last) { id = null; points = []; last = -Infinity; }
      if (!enabled) return null;
      const eligible = (p) => p.alpha > .4 && p.fade >= 0;
      const p = particles.find((p) => p.id === id && eligible(p)) ?? particles.find(eligible);
      if (!p) { id = null; points = []; last = -Infinity; return null; }
      if (p.id !== id) { id = p.id; points = []; last = -Infinity; }
      if (time > last + 1e-8) {
        points = [...points.filter((v) => v.t >= time - .8).slice(-23), { x: p.x, y: p.y, t: time }];
        last = time;
      }
      return { particle: p, points };
    },
  };
}

// Canvas coordinates use y down, whereas both gas models use y up.
// Length is a bounded visual guide, not a calibrated speed scale.
export function arrowFor(p, scale, radius) {
  const speed = Math.hypot(p.vx, p.vy);
  if (!Number.isFinite(speed) || speed < 1e-9) return null;
  const len = Math.max(radius * 2 + 6, Math.min(44, speed * scale * .10 + 10));
  return { dx: p.vx / speed * len, dy: -p.vy / speed * len };
}

export function drawGasObservation(ctx, trace, sim, { x0, floorY, s }, rPx, reducedMotion) {
  const sample = trace.sample(sim.particles, sim.time, sim.display.observeParticle);
  if (!sample) return;
  const { particle: p, points } = sample;
  const x = x0 + p.x * s, y = floorY - p.y * s;
  ctx.save();
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  if (!reducedMotion && points.length > 1) {
    ctx.beginPath();
    points.forEach((q, i) => { const px = x0 + q.x * s, py = floorY - q.y * s; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.stroke();
  }
  // White halo + dark amber outline remain visible on pale blue and glass.
  ctx.beginPath(); ctx.arc(x, y, rPx + 4, 0, Math.PI * 2);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2.5; ctx.stroke();
  const a = arrowFor(p, s, rPx);
  if (a) {
    const angle = Math.atan2(a.dy, a.dx), ex = x + a.dx, ey = y + a.dy;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey);
    ctx.moveTo(ex - 7 * Math.cos(angle - .5), ey - 7 * Math.sin(angle - .5)); ctx.lineTo(ex, ey); ctx.lineTo(ex - 7 * Math.cos(angle + .5), ey - 7 * Math.sin(angle + .5));
    ctx.stroke();
  }
  ctx.restore();
}
