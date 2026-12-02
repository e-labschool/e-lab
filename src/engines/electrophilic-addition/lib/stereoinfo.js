// STEREOCHEMICAL ANALYSIS of a product computed from its 3D coordinates (CIP labels, chirality, cis / trans on a ring) with the Isomerism Explorer library: nothing is typed per outcome.
import { stereocentres, rsLabel, chiralityOf, ringCisTrans, ringFaces } from "../../isomerism-explorer/lib/stereo.js";
import { neighbours } from "./chemgraph.js";
import { ringCore } from "../../hydrocarbon-studio/lib/molecularGraph.js";

const carbonOrder = (g, cs) => { // the stereocentres in order along the carbon chain (acyclic): locants counted from the end that gives the lower numbers
  const isC = (id) => g.atoms.find((a) => a.id === id).el === "C"; const all = g.atoms.filter((a) => a.el === "C").map((a) => a.id); const cn = (id) => neighbours(g, id).map((n) => n.other).filter(isC);
  const ends = all.filter((id) => cn(id).length <= 1); if (!ends.length) return null; const walk = (start) => { const p = [start]; let prev = null; let cur = start; for (;;) { const nx = cn(cur).filter((o) => o !== prev); if (nx.length !== 1) break; prev = cur; cur = nx[0]; p.push(cur); } return p; };
  const p = walk(ends[0]); if (p.length !== all.length) return null; const loc = (path) => cs.map((c) => path.indexOf(c) + 1).sort((a, b) => a - b); const a = loc(p); const b = loc([...p].reverse()); const best = a.join() <= b.join() ? p : [...p].reverse(); return cs.map((c) => ({ atom: c, locant: best.indexOf(c) + 1 })).sort((x, y) => x.locant - y.locant);
};
/** { centres: [{ atom, locant, label }], descriptor: "(2R,3R)", chirality: "chiral" | "meso" | "achiral", ring: "cis" | "trans" | null } or null when the species has no stereocentre. */
export function stereoInfo(g, coords) {
  const cs = stereocentres(g); if (!cs.length) return null; const ringy = ringCore(g).size > 0; let ordered;
  if (ringy) { const faces = ringFaces(g, coords); const inRing = cs.filter((c) => faces?.has(c)); const order = inRing; ordered = order.map((c, i) => ({ atom: c, locant: i + 1 })); } else ordered = carbonOrder(g, cs) ?? cs.map((c) => ({ atom: c, locant: null })); // a branched chain: no locant is invented (the label stays unnumbered)
  const centres = ordered.map((o) => ({ ...o, label: rsLabel(g, coords, o.atom) })); if (centres.some((c) => !c.label)) return null;
  const descriptor = `(${centres.map((c) => `${c.locant ?? ""}${c.label}`).join(",")})`; const chirality = chiralityOf(g, coords); let ring = null; if (ringy && centres.length === 2) ring = ringCisTrans(g, coords, centres[0].atom, centres[1].atom);
  return { centres, descriptor, chirality, ring };
}
