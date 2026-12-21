// Orthographic teaching views. Orthonormal bases preserve metric distances within
// the viewing plane; projected angles are explicitly not 3D bond angles.
const norm = (v) => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a.reduce((s,x,i)=>s+x*b[i],0);
const normal = norm([1.4, 0.85, 2.2]);
const right = norm(cross([0,1,0], normal));
export const PLANES = {
  oblique: { right, up: cross(normal, right), label: "Angled" },
  xy: { right: [1,0,0], up: [0,1,0], label: "XY" },
  xz: { right: [1,0,0], up: [0,0,1], label: "XZ" },
  yz: { right: [0,1,0], up: [0,0,1], label: "YZ" },
};
export function makeProjectionPlane(direction, upHint=[0,1,0]) {
  const normal=norm(direction);
  const upAxis=Math.abs(dot(normal,upHint))>.94?[1,0,0]:upHint;
  const right=norm(cross(upAxis,normal));
  return {right,up:cross(normal,right)};
}
export function project(v, plane = "oblique") {
  const {right, up} = (typeof plane==="object"?plane:PLANES[plane]) ?? PLANES.oblique;
  return [dot(v,right), -dot(v,up), dot(v,cross(right,up))];
}
export function planeDirection(theta, plane = "oblique") {
  const {right, up} = PLANES[plane] ?? PLANES.oblique;
  return right.map((v,i)=>v*Math.cos(theta)-up[i]*Math.sin(theta));
}
