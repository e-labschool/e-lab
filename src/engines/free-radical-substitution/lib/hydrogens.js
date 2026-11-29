// HYDROGEN ENVIRONMENTS (selectivity, spec 20).  Hydrogens are classified by the CARBON they are bonded to (never by where they appear on the screen):
// methyl (carbon with no carbon neighbour: methane, halomethanes), primary (1 carbon neighbour), secondary (2), tertiary (3).  Constitutional equivalence uses the
// automorphism orbits of the heavy-atom graph (isomerism-explorer canon.js), so "equivalent" means "related by the symmetry of the connectivity".
import { equivalenceClasses } from "../../isomerism-explorer/lib/canon.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { nameSpecies } from "./naming.js";

export const CLASS_LABEL = ["methyl", "primary", "secondary", "tertiary"];
export const hostCarbon = (g, h) => neighbours(g, h).map((n) => n.other).find((o) => g.atoms.find((a) => a.id === o).el === "C") ?? null;
export const carbonCount = (g, c) => neighbours(g, c).filter((n) => g.atoms.find((a) => a.id === n.other).el === "C").length;
/** Class of ONE hydrogen: { carbon, nC, label } or null when it is not on a carbon. */
export function classifyHydrogen(g, h) { const c = hostCarbon(g, h); if (!c) return null; const nC = carbonCount(g, c); return { carbon: c, nC, label: CLASS_LABEL[Math.min(3, nC)] }; }
/** The constitutional product of replacing hydrogen h by halogen X (same atom id for the new halogen: the atom is the hydrogen's slot). */
export function substituted(g, h, X) { return { ...g, atoms: g.atoms.map((a) => (a.id === h ? { ...a, el: X } : a)) }; }
/**
 * Environments of an alkane / halogenoalkane graph: [{ key, label, count, hydrogens, carbons, product, productName, radicalName }] ordered by class (primary first).
 * `count` = number of constitutionally equivalent hydrogens.
 */
export function hydrogenEnvironments(g, X = "Cl") {
  const orb = equivalenceClasses(g); const hs = g.atoms.filter((a) => a.el === "H" && hostCarbon(g, a.id)); const byOrbit = new Map();
  for (const h of hs) { const c = hostCarbon(g, h.id); const key = String(orb.get(c)); if (!byOrbit.has(key)) byOrbit.set(key, { key, hydrogens: [], carbons: new Set() }); const e = byOrbit.get(key); e.hydrogens.push(h.id); e.carbons.add(c); }
  const out = [...byOrbit.values()].map((e) => { const h0 = e.hydrogens[0]; const cl = classifyHydrogen(g, h0); const sg = substituted(g, h0, X); const rad = { ...g, atoms: g.atoms.filter((a) => a.id !== h0).map((a) => (a.id === cl.carbon ? { ...a, rad: 1 } : a)), bonds: g.bonds.filter((b) => b.a !== h0 && b.b !== h0) };
    return { key: e.key, label: cl.label, nC: cl.nC, count: e.hydrogens.length, hydrogens: e.hydrogens, carbons: [...e.carbons], product: sg, productName: nameSpecies(sg), radicalName: nameSpecies(rad) }; });
  return out.sort((a, b) => a.nC - b.nC || a.key.localeCompare(b.key));
}
/** Illustrative product proportions: weight = (number of equivalent hydrogens) x (relative reactivity per hydrogen of its class); normalised to 100 %. */
export function productProportions(envs, relReactivity) {
  const w = envs.map((e) => e.count * (relReactivity[e.label] ?? 1)); const tot = w.reduce((s, x) => s + x, 0) || 1;
  return envs.map((e, i) => ({ env: e, weight: w[i], percent: (100 * w[i]) / tot }));
}
