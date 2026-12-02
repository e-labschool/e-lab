// INTERMOLECULAR INTERACTIONS between chains, read from the structure.  Dispersion acts between every pair of chains; a permanent-dipole interaction needs polar bonds; a HYDROGEN BOND needs a
// donor (H bonded to N or O) on one chain and an acceptor (a carbonyl O, an N or O lone pair holder) on the other.  Only such pairs are drawn: never every pair of polar atoms.
import { nbrs, elOf } from "./chem.js";
const POLAR = new Set(["O", "N", "F", "Cl", "Br"]);
/** Per backbone segment of a chain: { i, donor, acceptor, polar }.  The donor / acceptor atoms are returned so tests can check the chemistry. */
export function segmentSites(g, an) {
  return an.interior.map((s) => { const set = new Set(s.atoms); const donors = []; const acceptors = []; let polar = false;
    for (const a of s.atoms) { const el = elOf(g, a); if (["N", "O"].includes(el)) { const hs = nbrs(g, a).filter((n) => elOf(g, n.other) === "H" && set.has(n.other)); if (hs.length) donors.push({ atom: a, h: hs[0].other }); }
      if (el === "O" && nbrs(g, a).some((n) => n.bond.order === 2)) acceptors.push({ atom: a }); // carbonyl oxygen
      if (el === "N" && nbrs(g, a).every((n) => n.bond.order === 1) && !nbrs(g, a).some((n) => elOf(g, n.other) === "C" && nbrs(g, n.other).some((m) => m.bond.order === 2 && elOf(g, m.other) === "O"))) acceptors.push({ atom: a }); // amine lone pair (not an amide N)
      if (nbrs(g, a).some((n) => POLAR.has(elOf(g, n.other)) && elOf(g, n.other) !== "H") && POLAR.has(el) === false && el === "C") polar = true; if (POLAR.has(el) && nbrs(g, a).some((n) => elOf(g, n.other) === "C")) polar = true; }
    return { i: s.i, donors, acceptors, polar }; });
}
export const kindsOf = (g, an) => { const S = segmentSites(g, an); const don = S.some((s) => s.donors.length); const acc = S.some((s) => s.acceptors.length); return { dispersion: true, dipole: S.some((s) => s.polar), hydrogenBond: don && acc, donors: S.reduce((n, s) => n + s.donors.length, 0), acceptors: S.reduce((n, s) => n + s.acceptors.length, 0) }; };
/** Pair donors of chain A with acceptors of chain B (and B's donors with A's acceptors): the nearest, one-to-one, within `reach` segment positions of the facing chain. */
export function hydrogenBonds(sitesA, sitesB, shift = 0, reach = 1) {
  const out = []; const usedB = new Set(); const usedA = new Set();
  for (const a of sitesA) { if (!a.donors.length) continue; const cand = sitesB.filter((b) => b.acceptors.length && !usedB.has(b.i) && Math.abs(b.i - (a.i + shift)) <= reach).sort((p, q) => Math.abs(p.i - (a.i + shift)) - Math.abs(q.i - (a.i + shift)))[0]; if (cand) { usedB.add(cand.i); out.push({ from: "A", donor: a.donors[0], i: a.i, j: cand.i, acceptor: cand.acceptors[0] }); } }
  for (const b of sitesB) { if (!b.donors.length) continue; const cand = sitesA.filter((a) => a.acceptors.length && !usedA.has(a.i) && Math.abs(b.i - (a.i + shift)) <= reach).sort((p, q) => Math.abs(b.i - (p.i + shift)) - Math.abs(b.i - (q.i + shift)))[0]; if (cand) { usedA.add(cand.i); out.push({ from: "B", donor: b.donors[0], i: cand.i, j: b.i, acceptor: cand.acceptors[0] }); } }
  return out;
}
