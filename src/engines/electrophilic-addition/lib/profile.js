// QUALITATIVE energy profile of a sequence of elementary steps: the SHAPE only (barrier up to each transition state, a well for every intermediate).  No energies are given or implied:
// the heights below are drawing parameters of a sketch, never data.  Marker position = (completed steps + the current xi) / number of steps, the same xi as the 3D scene.
const SHAPE = { protonation: [1.0, 0.55], halonium: [0.78, 0.3], capture: [0.72, -0.4], opening: [0.62, -0.5], transfer: [0.12, -0.3] };
export function buildProfile(kinds) {
  const n = kinds.length; if (!n) return null; const pts = [{ x: 0, y: 0, label: "reactants" }];
  kinds.forEach((k, i) => { let [ts, end] = SHAPE[k] ?? [0.8, 0]; if (k === "capture" && kinds[i + 1] === "transfer") end = 0.05; const last = i === n - 1; pts.push({ x: (i + 0.5) / n, y: ts, label: "TS", kind: k, ts: true }); pts.push({ x: (i + 1) / n, y: end, label: last ? "products" : (k === "halonium" ? "bridged ion" : k === "capture" ? "protonated alcohol" : "intermediate"), kind: k, last }); });
  const curve = (x) => { for (let i = 0; i < pts.length - 1; i += 1) { const a = pts[i]; const b = pts[i + 1]; if (x <= b.x + 1e-9) { const t = (x - a.x) / (b.x - a.x || 1); const s = (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2; return a.y + (b.y - a.y) * s; } } return pts[pts.length - 1].y; };
  return { n, pts, curve, kinds };
}
