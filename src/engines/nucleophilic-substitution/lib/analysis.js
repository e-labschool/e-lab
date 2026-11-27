// ANALYSIS on real coordinates: approach geometry of the nucleophilic atom, van der Waals exclusion, backside STERIC ACCESSIBILITY, signed volume,
// configuration (CIP via the Isomerism Explorer code).  Everything is derived from atom positions, never from a canned message.
import { elementStyle } from "../../shared-3d/elementStyle.js";
import { add, dot, len, norm, sub, scale, cross, qAxisAngle, qRotate } from "../../isomerism-explorer/lib/vec.js";
import { rsLabel, stereocentres, priorities, cipRank } from "../../isomerism-explorer/lib/stereo.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { R_START } from "./geometry.js";

export const vdw = (el) => elementStyle(el).vdw;
/** Contact distance below which two non-bonded atoms repel in the free-exploration phase (a fraction of the van der Waals sum: a contact, not a hard wall). */
export const CONTACT_K = 0.78;
export const contactDistance = (elA, elB) => CONTACT_K * (vdw(elA) + vdw(elB));
/** Approach of the nucleophilic ATOM (not the molecular centre) to the reacting carbon C (origin of the frame; the leaving group lies on +z). */
export function approachOf(p) {
  const r = len(p); const cos = r < 1e-9 ? 0 : p[2] / r; const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI; // Nu-C-X angle
  const cls = angle >= 150 ? "backside" : angle >= 120 ? "oblique" : angle >= 60 ? "side" : "frontside";
  return { r, angle, cls };
}
export const BACKSIDE_MIN_ANGLE = 150; // Nu-C-X angle at or above which the approach region (a cone about the backside axis, half-angle 30 degrees) is entered
/** Is the nucleophilic atom inside the approach region?  face: -1 backside (SN2 / SN1 lower face), +1 the leaving-group side of a planar carbocation. */
export function inApproachRegion(p, { either = false } = {}) {
  const a = approachOf(p); if (a.r > R_START || a.r < 1.0) return null;
  if (a.angle >= BACKSIDE_MIN_ANGLE) return { face: -1, ...a };
  if (either && a.angle <= 180 - BACKSIDE_MIN_ANGLE) return { face: 1, ...a };
  return null;
}

/** The exclusion test: every atom of the (free) nucleophile against every atom of the substrate.  Returns the corrected nucleophile origin and the contacts. */
export function resolveContacts(subAtoms, nuLocal, pos, quatRotate, skip = new Set()) {
  let p = pos.slice(); const contacts = [];
  for (let it = 0; it < 6; it += 1) {
    let moved = false;
    for (const n of nuLocal) { const q = add(p, quatRotate(n.local)); for (const a of subAtoms) { if (skip.has(a.id)) continue; const d = sub(q, a.pos); const L = len(d); const dm = contactDistance(n.el, a.el);
      if (L < dm) { const u = L < 1e-9 ? [0, 0, -1] : scale(d, 1 / L); p = add(p, scale(u, dm - L)); moved = true; contacts.push({ with: a.id, el: a.el }); } } }
    if (!moved) break;
  }
  return { pos: p, contacts };
}

/** STERIC ACCESSIBILITY of the backside approach (spec 7.6).  For a CONFORMER of the substrate, the fraction of a cone of directions (half-angle 30 degrees about the backside axis)
 *  along which a probe atom (oxygen-sized) can pass the entry shell (3.2, 2.8 and 2.4 angstrom from the carbon) without overlapping any substrate atom (contact distance =
 *  0.6 x (van der Waals sum), from the REAL atom positions).  Averaged over 60 pseudo-random rotamers (rotations about every acyclic single bond beyond the reacting
 *  carbon, seeded so it is reproducible), because one frozen conformer would make the answer depend on an arbitrary torsion.  A RELATIVE geometric measure of how open the
 *  backside is, NOT a rate and NOT experimental: the real rate ordering of, for example, neopentyl is larger than this rigid-probe model suggests. */
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function randomRotamer(sys, rnd) {
  const c = { ...sys.ref }; const seen = new Set([sys.C, sys.X]); const q = []; for (const r of sys.retained) { seen.add(r.id); q.push([sys.C, r.id]); }
  while (q.length) {
    const [p, x] = q.shift(); const kids = neighbours(sys.graph, x).filter((n) => n.other !== p && !seen.has(n.other));
    if (kids.length) { const Q = qAxisAngle(sub(c[x], c[p]), rnd() * 2 * Math.PI); const side = new Set(); const st = kids.map((k) => k.other);
      while (st.length) { const y = st.pop(); if (side.has(y)) continue; side.add(y); for (const n of neighbours(sys.graph, y)) if (n.other !== x && !side.has(n.other)) st.push(n.other); }
      for (const y of side) c[y] = add(c[x], qRotate(Q, sub(c[y], c[x]))); }
    for (const k of kids) { seen.add(k.other); q.push([x, k.other]); }
  }
  return c;
}
export function stericAccessibility(sys, { probe = "O", halfAngle = 45, samples = 300, rotamers = 60, depths = [3.6, 3.0, 2.6], k = 0.8, weighted = true, skipAlphaH = true } = {}) {
  if (sys.__steric?.key === `${probe}${halfAngle}${samples}${rotamers}${depths}${k}${weighted}${skipAlphaH}`) return sys.__steric.value;
  const ids = sys.graph.atoms.filter((a) => !sys.nuAtoms.includes(a.id) && !sys.baseAtoms.includes(a.id) && a.id !== sys.C && a.id !== sys.X && !(skipAlphaH && a.el === "H" && neighbours(sys.graph, sys.C).some((n) => n.other === a.id))); const cosMax = Math.cos((halfAngle * Math.PI) / 180); const golden = Math.PI * (3 - Math.sqrt(5));
  const rnd = rng(7); let total = 0;
  const dirs = Array.from({ length: samples }, (_, i) => { const cz = 1 - ((i + 0.5) / samples) * (1 - cosMax); const sz = Math.sqrt(1 - cz * cz); const ph = i * golden; return [sz * Math.cos(ph), sz * Math.sin(ph), -cz]; }); const wts = dirs.map((d) => (weighted ? -d[2] : 1)); const wsum = wts.reduce((a, b) => a + b, 0);
  for (let s = 0; s < rotamers; s += 1) {
    const c = s === 0 ? sys.ref : randomRotamer(sys, rnd); const atoms = ids.map((a) => ({ pos: c[a.id], d: k * (vdw(a.el) + vdw(probe)) })); let free = 0;
    for (let di = 0; di < dirs.length; di += 1) { const dir = dirs[di]; let ok = true; for (const r of depths) { const p = scale(dir, r); for (const a of atoms) if (len(sub(p, a.pos)) < a.d) { ok = false; break; } if (!ok) break; } if (ok) free += wts[di]; }
    total += free / wsum;
  }
  const value = total / rotamers; sys.__steric = { key: `${probe}${halfAngle}${samples}${rotamers}${depths}${k}${weighted}${skipAlphaH}`, value }; return value;
}
export const signedVolume = (c, centre, ids) => { const [a, b, d] = ids.map((id) => sub(c[id], c[centre])); return dot(a, cross(b, d)); };
/** Signed volume of the three retained substituents about the reacting carbon: positive / negative = the two senses of the tetrahedron, ~0 = planar. */
export const retainedVolume = (sys, coords) => signedVolume(coords, sys.C, sys.retained.map((r) => r.id));

/** Configuration labels from coordinates + a graph of a given state (CIP rules 1a/1b of the Isomerism Explorer; ties are reported as null, never guessed). */
export function configurationOf(graph, coords, centre) { const nb = neighbours(graph, centre); if (nb.length !== 4) return null; return rsLabel({ ...graph }, coords, centre); }
export { stereocentres, priorities, cipRank };
