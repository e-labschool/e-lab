// Visual-only helpers. All positions and velocities come from the existing
// particleCore; the trail and arrow never change the underlying physics.
export const CORE_BOX = Object.freeze({ w: 12, h: 12, d: 12 });
export const PARTICLE_COUNT = 96;
export const TRAIL_CAP = 72;
export const TRACK_COLOR = "#ffe08a";
export function createMotionTrace() {
  let id = null, last = -Infinity, points = [];
  return {
    reset() { id = null; last = -Infinity; points = []; },
    sample(p, time) {
      if (!p) return [];
      if (id !== p.id || time < last) { id = p.id; last = -Infinity; points = []; }
      if (time - last >= 1 / 40) {
        points.push({ x: p.x, y: p.y, z: p.z, time });
        last = time;
        points = points.filter(pt => time - pt.time <= 1.6).slice(-TRAIL_CAP);
      }
      return points;
    },
  };
}
// Model-unit direction and a bounded illustrative length, not a calibrated
// displacement, speed scale or force arrow.
export function velocityVector(p) {
  const speed = Math.hypot(p.vx, p.vy, p.vz || 0);
  if (speed < 1e-6 || !Number.isFinite(speed)) return { x: 0, y: 0, z: 0, length: 0 };
  const length = Math.min(2.1, .35 * speed + .45);
  return { x: p.vx / speed, y: p.vy / speed, z: (p.vz || 0) / speed, length };
}
export const CHAMBER_CORNERS = [
  [0,0,0], [12,0,0], [12,12,0], [0,12,0],
  [0,0,12], [12,0,12], [12,12,12], [0,12,12],
].map(([x,y,z]) => ({x,y,z}));
export const CHAMBER_EDGES = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
// Orthographic view of the SAME 3D coordinates. A modest yaw and pitch make
// the depth of a close-packed lattice apparent even without WebGL.
export function projectPoint(p) {
  const az = .48, el = .32;
  const x = p.x - CORE_BOX.w / 2, y = p.y - CORE_BOX.h / 2, z = p.z - CORE_BOX.d / 2;
  const horizontal = x * Math.cos(az) - z * Math.sin(az);
  const depth0 = x * Math.sin(az) + z * Math.cos(az);
  return { x: horizontal, y: -(y * Math.cos(el) - depth0 * Math.sin(el)), depth: depth0 * Math.cos(el) + y * Math.sin(el) };
}
export function projectionTransform(w, h) {
  const pts = CHAMBER_CORNERS.map(projectPoint);
  const xMax = Math.max(...pts.map(p => Math.abs(p.x)));
  const yMax = Math.max(...pts.map(p => Math.abs(p.y)));
  const scale = Math.max(1, Math.min((w - 24) / (2 * xMax + 1), (h - 24) / (2 * yMax + 1)));
  return { scale, point: p => { const q = projectPoint(p); return { x: w / 2 + q.x * scale, y: h / 2 + q.y * scale, depth: q.depth }; } };
}
