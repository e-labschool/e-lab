// Mirror / superimpose the two saved SN1 products, REUSING the Isomerism Explorer's rigid fit (Horn/Kabsch, proper rotations only), mirror reflection and stereo identity.
// Atom ids persist through the whole simulation, so the correspondence between the two products is exact (no symmetry guessing).  The fit uses the stereocentre and its four
// attached atoms (the part that carries the configuration; chain conformation would only add noise).  The verdict comes from relationship(); the fit numbers are evidence.
import { superimpose, applySuperposition } from "../../isomerism-explorer/lib/align.js";
import { mirrorCoords, relationship } from "../../isomerism-explorer/lib/optical.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";

export function compareProducts(a, b, centre) {
  const core = [centre, ...neighbours(a.graph, centre).map((n) => n.other)]; const ids = core.filter((id) => a.coords[id] && b.coords[id]);
  const P = ids.map((id) => b.coords[id]); const PM = mirrorCoords(Object.fromEntries(ids.map((id) => [id, b.coords[id]])), [1, 0, 0], 0); const Q = ids.map((id) => a.coords[id]);
  const perms = (arr) => (arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map((r) => [x, ...r])));
  let direct = superimpose(P, Q); const rel0 = relationship(a.graph, a.coords, b.graph, b.coords);
  if (rel0 === "identical") { // identical compounds: equivalent groups may be matched in any order (symmetry), so take the best correspondence among same-element neighbours
    const els = (id) => a.graph.atoms.find((x) => x.id === id).el; const nb = ids.slice(1);
    for (const pm of perms(nb)) { if (!pm.every((id, i) => els(id) === els(nb[i]))) continue; const t = superimpose([b.coords[centre], ...pm.map((id) => b.coords[id])], Q); if (t.rmsd < direct.rmsd) direct = t; } } const mirrored = superimpose(ids.map((id) => PM[id]), Q); const rel = relationship(a.graph, a.coords, b.graph, b.coords);
  const move = (fit, coords, mirror) => { const out = {}; for (const id of Object.keys(coords)) { const p = mirror ? mirrorCoords({ [id]: coords[id] })[id] : coords[id]; out[id] = applySuperposition(fit, p); } return out; };
  return { relation: rel, ids, rmsdDirect: direct.rmsd, rmsdMirrored: mirrored.rmsd, detDirect: direct.det, movedDirect: () => move(direct, b.coords, false), movedMirrored: () => move(mirrored, b.coords, true),
    verdict: rel === "identical" ? "Superimposable: the two products are the same compound." : rel === "enantiomers" ? "Not superimposable as they are, but the mirror image of one superimposes on the other: enantiomers." : "Different compounds." };
}
