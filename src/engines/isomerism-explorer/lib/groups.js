// FUNCTIONAL GROUPS and substitution classes, all detected on the GRAPH (a changed graph changes the group; names are never attached to a drawing).
import { getAtom, neighbours, hydrogensOn } from "../../hydrocarbon-studio/lib/molecularGraph.js";
const el = (g, id) => getAtom(g, id).el;
const nbs = (g, id) => neighbours(g, id);
const carbonN = (g, id) => nbs(g, id).filter((n) => el(g, n.other) === "C");
/** [{ name, atoms: [ids], bonds: [ids], centre }] */
export function functionalGroups(g) {
  const out = []; const bondIds = (ids) => g.bonds.filter((b) => ids.includes(b.a) && ids.includes(b.b)).map((b) => b.id);
  const add = (name, atoms, centre) => out.push({ name, atoms, bonds: bondIds(atoms), centre });
  for (const a of g.atoms) {
    if (a.el === "C") {
      const dO = nbs(g, a.id).find((n) => n.bond.order === 2 && el(g, n.other) === "O");
      if (dO) {
        const singles = nbs(g, a.id).filter((n) => n !== dO && n.bond.order === 1);
        const oN = singles.find((n) => el(g, n.other) === "O"); const nN = singles.find((n) => el(g, n.other) === "N");
        if (oN && hydrogensOn(g, oN.other).length === 1) add("carboxylic acid", [a.id, dO.other, oN.other, ...hydrogensOn(g, oN.other)], a.id);
        else if (oN) add("ester", [a.id, dO.other, oN.other], a.id);
        else if (nN) add("amide", [a.id, dO.other, nN.other], a.id);
        else if (hydrogensOn(g, a.id).length >= 1) add("aldehyde", [a.id, dO.other, ...hydrogensOn(g, a.id)], a.id);
        else add("ketone", [a.id, dO.other], a.id);
      }
    }
    if (a.el === "O") {
      const cs = carbonN(g, a.id); const hs = hydrogensOn(g, a.id); const carbonyl = cs.some((n) => nbs(g, n.other).some((m) => m.bond.order === 2 && el(g, m.other) === "O"));
      if (!carbonyl && cs.length === 1 && hs.length === 1) add("alcohol", [a.id, ...hs], cs[0].other);
      if (!carbonyl && cs.length === 2) add("ether", [a.id], a.id);
    }
    if (a.el === "N") { const cs = carbonN(g, a.id); const amide = cs.some((n) => nbs(g, n.other).some((m) => m.bond.order === 2 && el(g, m.other) === "O")); if (cs.length >= 1 && !amide) add("amine", [a.id, ...hydrogensOn(g, a.id)], a.id); }
    if (["F", "Cl", "Br", "I"].includes(a.el)) { const c = carbonN(g, a.id)[0]; if (c) add("halogenoalkane", [a.id], c.other); }
  }
  for (const b of g.bonds) { if (el(g, b.a) === "C" && el(g, b.b) === "C" && b.order === 2) add("alkene", [b.a, b.b]); if (b.order === 3 && el(g, b.a) === "C" && el(g, b.b) === "C") add("alkyne", [b.a, b.b]); }
  // benzene ring: six carbons in a ring with alternating single / double bonds
  return out;
}
export const groupNames = (g) => [...new Set(functionalGroups(g).map((x) => x.name))].filter((n) => n !== "alkene" || true);
/** Primary / secondary / tertiary classification.  Alcohols and halogenoalkanes: by the number of carbon atoms bonded to the carbon that carries the
 *  group; amines: by the number of carbon-containing groups on the nitrogen.  Returns [{ group, kind, centre, carbons: [ids], atoms: [group atoms] }]. */
export function substitutionClasses(g) {
  const out = []; const word = (n) => (n <= 1 ? "primary" : n === 2 ? "secondary" : "tertiary");
  for (const grp of functionalGroups(g)) {
    if (grp.name === "alcohol" || grp.name === "halogenoalkane") { const cs = carbonN(g, grp.centre).map((n) => n.other).filter((id) => !grp.atoms.includes(id)); out.push({ group: grp.name, kind: word(cs.length), centre: grp.centre, carbons: cs, atoms: grp.atoms }); }
    if (grp.name === "amine") { const cs = carbonN(g, grp.centre).map((n) => n.other); out.push({ group: "amine", kind: word(cs.length), centre: grp.centre, carbons: cs, atoms: grp.atoms }); }
  }
  return out;
}
/** For an ether R-O-R': the number of carbons on each side of the oxygen (metamerism). */
export function etherSides(g) {
  const eth = functionalGroups(g).find((x) => x.name === "ether"); const o = eth ? getAtom(g, eth.centre) : null; if (!o) return null;
  const side = (start) => { const seen = new Set([o.id, start]); const st = [start]; let n = 0; while (st.length) { const x = st.pop(); if (el(g, x) === "C") n += 1; for (const nb of nbs(g, x)) if (!seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } } return n; };
  return carbonN(g, o.id).map((n) => side(n.other)).sort((a, b) => a - b);
}
