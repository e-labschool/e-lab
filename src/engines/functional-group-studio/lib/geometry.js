// 3D coordinates for Functional Group Studio: the Isomerism Explorer's embedder (idealised local geometry per atom environment), applied to the
// molecular graph.  Local geometry comes from the bonding of each atom (see isomerism-explorer/lib/embed.js hybOf):
//   sp3 carbon tetrahedral | C=O and C=C carbons trigonal planar | nitrile and alkyne carbons linear | oxygen bent | amine nitrogen pyramidal |
//   AMIDE nitrogen trigonal planar (lone pair delocalised) | aromatic ring planar.
// IDEALISED EDUCATIONAL MODEL (typical textbook bond lengths, ideal angles); nothing here is an experimental or optimised structure.
import { embed, hybOf } from "../../isomerism-explorer/lib/embed.js";
import { principalRotation, applyRotation } from "../../hydrocarbon-studio/lib/viewAlign.js";
import { monocycle } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { angleDeg } from "../../hydrocarbon-studio/lib/vec3.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";

const cache = new WeakMap();
/** Aligned coordinates { [atomId]: [x, y, z] } (longest axis left-right, flattest side to the camera; rings face the camera tilted a little). */
export function coordsFor(g) {
  let c = cache.get(g); if (c) return c;
  let coords = embed({ graph: g }, {}); const ring = monocycle(g);
  if (ring) { const rs = new Set(ring); const R = principalRotation({ atoms: g.atoms.filter((a) => rs.has(a.id)), bonds: [] }, coords); const t = Math.PI / 6; const co = Math.cos(t); const si = Math.sin(t); const o = {};
    for (const id of Object.keys(coords)) { const q = applyRotation(R, coords[id]); o[id] = [q[0], q[1] * co - q[2] * si, q[1] * si + q[2] * co]; } coords = o; }
  else { const R = principalRotation(g, coords); const o = {}; for (const id of Object.keys(coords)) o[id] = applyRotation(R, coords[id]); coords = o; }
  cache.set(g, coords); return coords;
}
export const bondAngle = (g, coords, centre, a, b) => angleDeg(coords[a], coords[centre], coords[b]);
/** Angles (degrees) at an atom between each pair of its neighbours. */
export function anglesAt(g, coords, id) { const nb = neighbours(g, id); const out = []; for (let i = 0; i < nb.length; i += 1) for (let j = i + 1; j < nb.length; j += 1) out.push(bondAngle(g, coords, id, nb[i].other, nb[j].other)); return out; }
export { hybOf };
/** Radius (scene units) enclosing the model. */
export const radiusOf = (coords) => { const v = Object.values(coords); return v.length ? Math.max(1.4, ...v.map((p) => Math.hypot(p[0], p[1], p[2]))) : 2; };
