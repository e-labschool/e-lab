// FUNCTIONAL-GROUP RECOGNITION from the molecular graph.  Context-aware: a group is decided from the element, bond orders, neighbours,
// aromaticity and attached hydrogens of the atoms involved, never from a drawing or a name.
//   * the OH of a carboxylic acid belongs to the acid, it is not a second (alcohol) group;  the C=O of an ester / amide / acyl chloride is part of that group (not a ketone);
//   * the ester oxygen is part of the ester (not an ether);  the nitrogen of an amide is part of the amide (not an amine);
//   * OH on an aromatic ring is a PHENOL, OH on a C=C carbon an ENOL (neither is an alcohol);  C#N is a NITRILE (not an alkyne);
//   * a halogen on the carbonyl carbon is an ACYL halide (not a halogenoalkane); a halogen on an aromatic / C=C carbon is a halogenoarene / halogenoalkene.
// The result also lists STRUCTURAL FEATURES (every C=O, every O-H, every C=C ...), which are submotifs, not classes.
import { bondIdsAmong, bondOf, carbonylO, elOf, hasCC2, heavyNbrs, hydrogensOn, isAromaticAtom, isCarbonylC, isHalogen, nbrs, uniq } from "./graph.js";

/** Metadata of every recognised group type.  rank = seniority as the PRINCIPAL characteristic group (lower = senior; null = never a suffix). */
export const GROUP_TYPES = Object.freeze({
  "carboxylic acid": { series: "Carboxylic acids", rank: 1, suffix: "-oic acid", prefix: "carboxy-", feature: "–COOH: a carbonyl carbon bonded to an –OH" },
  "acid anhydride": { series: "Acid anhydrides", rank: 2, suffix: "-oic anhydride", prefix: null, feature: "–C(=O)–O–C(=O)–" },
  ester: { series: "Esters", rank: 3, suffix: "alkyl -oate", prefix: "alkoxycarbonyl-", feature: "–C(=O)–O–C: a carbonyl carbon bonded to an alkoxy oxygen" },
  "acyl chloride": { series: "Acyl chlorides", rank: 4, suffix: "-oyl chloride", prefix: "chlorocarbonyl-", feature: "–C(=O)Cl" },
  "acyl halide": { series: "Acyl halides", rank: 4, suffix: "-oyl halide", prefix: null, feature: "–C(=O)X" },
  amide: { series: "Amides", rank: 5, suffix: "-amide", prefix: "carbamoyl-", feature: "–C(=O)–N: a carbonyl carbon bonded to nitrogen" },
  nitrile: { series: "Nitriles", rank: 6, suffix: "-nitrile", prefix: "cyano-", feature: "–C≡N" },
  aldehyde: { series: "Aldehydes", rank: 7, suffix: "-al", prefix: "oxo- / formyl-", feature: "–CHO: a carbonyl carbon bonded to hydrogen" },
  ketone: { series: "Ketones", rank: 8, suffix: "-one", prefix: "oxo-", feature: ">C=O: a carbonyl carbon bonded to two carbons" },
  alcohol: { series: "Alcohols", rank: 9, suffix: "-ol", prefix: "hydroxy-", feature: "–OH on a saturated (sp³) carbon" },
  phenol: { series: "Phenols", rank: 9, suffix: "-ol (phenol)", prefix: "hydroxy-", feature: "–OH directly on an aromatic ring" },
  amine: { series: "Amines", rank: 10, suffix: "-amine", prefix: "amino-", feature: "nitrogen bonded to carbon (and not to a carbonyl carbon)" },
  enol: { series: "Enols", rank: null, suffix: null, prefix: "hydroxy-", feature: "–OH on a C=C carbon (not an alcohol)" },
  alkene: { series: "Alkenes", rank: null, suffix: "-ene", prefix: null, feature: "C=C" },
  alkyne: { series: "Alkynes", rank: null, suffix: "-yne", prefix: null, feature: "C≡C" },
  ether: { series: "Ethers", rank: null, suffix: null, prefix: "alkoxy-", feature: "C–O–C: an oxygen bonded to two carbons (neither is a carbonyl carbon)" },
  halogenoalkane: { series: "Halogenoalkanes", rank: null, suffix: null, prefix: "fluoro- / chloro- / bromo- / iodo-", feature: "C–X on a saturated carbon" },
  halogenoarene: { series: "Halogenoarenes", rank: null, suffix: null, prefix: "halo-", feature: "halogen directly on an aromatic ring" },
  halogenoalkene: { series: "Halogenoalkenes", rank: null, suffix: null, prefix: "halo-", feature: "halogen on a C=C carbon" },
  "aromatic ring": { series: "Aromatic hydrocarbons (arenes)", rank: null, suffix: null, prefix: null, feature: "a planar ring with delocalised π electrons" },
});
export const GROUP_ORDER = Object.keys(GROUP_TYPES);

const mk = (g, type, o) => ({ type, series: GROUP_TYPES[type].series, rank: GROUP_TYPES[type].rank, label: type[0].toUpperCase() + type.slice(1), ...o, bonds: o.bonds ?? bondIdsAmong(g, o.atoms) });
const bondIds = (g, pairs) => pairs.map(([a, b]) => bondOf(g, a, b)?.id).filter(Boolean);
const carbonsOf = (g, id, except = []) => nbrs(g, id).filter((n) => elOf(g, n.other) === "C" && !except.includes(n.other)).map((n) => n.other);

/** Every functional group of the molecule: [{ id, type, series, rank, label, atoms (highlight), core (heavy atoms of the group itself), context (heavy atoms it is attached to), bonds, carbon, hetero, ... }]. */
export function recogniseGroups(g) {
  const out = []; let n = 0; const add = (type, o) => { n += 1; out.push(mk(g, type, { id: `g${n}`, context: [], ...o })); };
  const handledO = new Set(); const handledN = new Set(); const handledX = new Set();
  // ---- carbonyl-containing groups (decided by the substituents of the carbonyl carbon) ----
  for (const a of g.atoms) {
    if (a.el !== "C" || !isCarbonylC(g, a.id)) continue;
    const O = carbonylO(g, a.id); const subs = nbrs(g, a.id).filter((x) => x.other !== O).map((x) => ({ id: x.other, el: elOf(g, x.other), bond: x.bond }));
    const H = subs.filter((s) => s.el === "H"); const Cs = subs.filter((s) => s.el === "C"); const Os = subs.filter((s) => s.el === "O" && s.bond.order === 1); const Ns = subs.filter((s) => s.el === "N" && s.bond.order === 1); const Xs = subs.filter((s) => isHalogen(s.el));
    const cCtx = Cs.map((s) => s.id);
    if (Os.length === 1 && subs.length === 2) {
      const oid = Os[0].id; const oH = hydrogensOn(g, oid); const oC = carbonsOf(g, oid, [a.id]); const other = subs.find((s) => s.id !== oid);
      if (oH.length === 1 && (other.el === "C" || other.el === "H")) { handledO.add(oid); add("carboxylic acid", { atoms: [a.id, O, oid, oH[0]], core: [a.id, O, oid], context: cCtx, bonds: bondIds(g, [[a.id, O], [a.id, oid], [oid, oH[0]]]), carbon: a.id, hetero: oid }); continue; }
      if (oH.length === 0 && oC.length === 1 && (other.el === "C" || other.el === "H")) {
        handledO.add(oid);
        if (isCarbonylC(g, oC[0])) { handledO.add(oid); add("acid anhydride", { atoms: [a.id, O, oid, oC[0], carbonylO(g, oC[0])], core: [a.id, O, oid, oC[0], carbonylO(g, oC[0])], context: cCtx, bonds: bondIds(g, [[a.id, O], [a.id, oid], [oid, oC[0]], [oC[0], carbonylO(g, oC[0])]]), carbon: a.id, hetero: oid }); }
        else add("ester", { atoms: [a.id, O, oid], core: [a.id, O, oid], context: [...cCtx, oC[0]], bonds: bondIds(g, [[a.id, O], [a.id, oid]]), carbon: a.id, hetero: oid, acylCarbon: cCtx[0] ?? null, alkoxyCarbon: oC[0] });
        continue;
      }
    }
    if (Ns.length === 1 && subs.length === 2 && (subs.find((s) => s.id !== Ns[0].id).el === "C" || subs.find((s) => s.id !== Ns[0].id).el === "H")) {
      const N = Ns[0].id; handledN.add(N); const nh = hydrogensOn(g, N); const nc = carbonsOf(g, N, [a.id]);
      add("amide", { atoms: [a.id, O, N, ...nh], core: [a.id, O, N], context: [...cCtx, ...nc], bonds: bondIds(g, [[a.id, O], [a.id, N], ...nh.map((h) => [N, h])]), carbon: a.id, hetero: N, nSubstituents: nc }); continue;
    }
    if (Xs.length === 1 && subs.length === 2 && (subs.find((s) => s.id !== Xs[0].id).el === "C" || subs.find((s) => s.id !== Xs[0].id).el === "H")) {
      const X = Xs[0]; handledX.add(X.id); add(X.el === "Cl" ? "acyl chloride" : "acyl halide", { atoms: [a.id, O, X.id], core: [a.id, O, X.id], context: cCtx, bonds: bondIds(g, [[a.id, O], [a.id, X.id]]), carbon: a.id, hetero: X.id, halogen: X.el }); continue;
    }
    if (subs.length === 2 && H.length >= 1 && Cs.length + H.length === 2) { const h = H[0].id; add("aldehyde", { atoms: [a.id, O, h], core: [a.id, O], context: cCtx, bonds: bondIds(g, [[a.id, O], [a.id, h]]), carbon: a.id, hetero: O }); continue; }
    if (subs.length === 2 && Cs.length === 2) { add("ketone", { atoms: [a.id, O], core: [a.id, O], context: cCtx, bonds: bondIds(g, [[a.id, O]]), carbon: a.id, hetero: O }); continue; }
    // any other carbonyl derivative (carbonates, carbamates, ureas, ketenes ...) is left unclassified on purpose: it still appears under the structural features.
  }
  // ---- nitriles and alkynes ----
  for (const b of g.bonds) {
    if (b.order !== 3) continue; const ea = elOf(g, b.a); const eb = elOf(g, b.b);
    if ((ea === "C" && eb === "N") || (ea === "N" && eb === "C")) { const c = ea === "C" ? b.a : b.b; const N = ea === "C" ? b.b : b.a; const cc = carbonsOf(g, c); if (cc.length === 1) add("nitrile", { atoms: [c, N], core: [c, N], context: cc, bonds: [b.id], carbon: c, hetero: N }); handledN.add(N); }
    else if (ea === "C" && eb === "C") add("alkyne", { atoms: [b.a, b.b], core: [b.a, b.b], bonds: [b.id] });
  }
  // ---- C=C (not aromatic) ----
  for (const b of g.bonds) if (b.order === 2 && !b.aromatic && elOf(g, b.a) === "C" && elOf(g, b.b) === "C") add("alkene", { atoms: [b.a, b.b], core: [b.a, b.b], bonds: [b.id] });
  // ---- oxygen: alcohol / phenol / enol / ether ----
  for (const a of g.atoms) {
    if (a.el !== "O" || handledO.has(a.id)) continue; const hv = heavyNbrs(g, a.id); const hs = hydrogensOn(g, a.id);
    if (nbrs(g, a.id).some((x) => x.bond.order === 2)) continue; // carbonyl oxygen (already part of its group)
    if (hs.length === 1 && hv.length === 1 && elOf(g, hv[0].other) === "C") {
      const c = hv[0].other; const type = isAromaticAtom(g, c) ? "phenol" : hasCC2(g, c) ? "enol" : "alcohol";
      add(type, { atoms: [a.id, hs[0]], core: [a.id], context: [c], bonds: bondIds(g, [[c, a.id], [a.id, hs[0]]]), carbon: c, hetero: a.id });
    } else if (hs.length === 0 && hv.length === 2 && hv.every((x) => elOf(g, x.other) === "C") && !hv.some((x) => isCarbonylC(g, x.other))) {
      add("ether", { atoms: [a.id], core: [a.id], context: hv.map((x) => x.other), bonds: bondIds(g, hv.map((x) => [a.id, x.other])), hetero: a.id });
    }
  }
  // ---- nitrogen: amine ----
  for (const a of g.atoms) {
    if (a.el !== "N" || handledN.has(a.id)) continue; const cs = carbonsOf(g, a.id); const hs = hydrogensOn(g, a.id); const hv = heavyNbrs(g, a.id);
    if (!cs.length || hv.length !== cs.length) continue; // N bonded to O / N / halogen: not an amine
    if (nbrs(g, a.id).some((x) => x.bond.order !== 1)) continue; // imines etc.
    if (cs.some((c) => isCarbonylC(g, c))) continue; // would be an amide (decided above)
    add("amine", { atoms: [a.id, ...hs], core: [a.id], context: cs, bonds: bondIds(g, [...cs.map((c) => [a.id, c]), ...hs.map((h) => [a.id, h])]), hetero: a.id, subtype: cs.some((c) => isAromaticAtom(g, c)) ? "aryl" : "alkyl" });
  }
  // ---- halogens on carbon ----
  for (const a of g.atoms) {
    if (!isHalogen(a.el) || handledX.has(a.id)) continue; const hv = heavyNbrs(g, a.id); if (hv.length !== 1 || elOf(g, hv[0].other) !== "C") continue; const c = hv[0].other;
    const type = isAromaticAtom(g, c) ? "halogenoarene" : hasCC2(g, c) ? "halogenoalkene" : nbrs(g, c).some((x) => x.bond.order === 3) ? null : "halogenoalkane";
    if (type) add(type, { atoms: [a.id], core: [a.id], context: [c], bonds: bondIds(g, [[c, a.id]]), carbon: c, hetero: a.id, halogen: a.el });
  }
  // ---- benzene ring: six aromatic carbons joined in a ring ----
  const ring = aromaticSixRings(g); ring.forEach((r) => add("aromatic ring", { atoms: r, core: r, bonds: bondIdsAmong(g, r).filter((id) => bondOf(g, ...endsOf(g, id)).aromatic) }));
  // stable order: by the position of the first atom of each group in the graph, then by type
  const pos = new Map(g.atoms.map((x, i) => [x.id, i])); out.sort((p, q) => Math.min(...p.core.map((i) => pos.get(i))) - Math.min(...q.core.map((i) => pos.get(i))) || GROUP_ORDER.indexOf(p.type) - GROUP_ORDER.indexOf(q.type));
  out.forEach((x, i) => { x.id = `g${i + 1}`; });
  return out;
}
const endsOf = (g, bondId) => { const b = g.bonds.find((x) => x.id === bondId); return [b.a, b.b]; };
function aromaticSixRings(g) {
  const arom = g.atoms.filter((a) => a.el === "C" && isAromaticAtom(g, a.id)).map((a) => a.id); if (arom.length < 6) return [];
  const set = new Set(arom); const seen = new Set(); const rings = [];
  for (const start of arom) { if (seen.has(start)) continue; const comp = []; const st = [start]; seen.add(start);
    while (st.length) { const x = st.pop(); comp.push(x); for (const nb of nbrs(g, x)) if (nb.bond.aromatic && set.has(nb.other) && !seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } }
    if (comp.length === 6 && comp.every((id) => nbrs(g, id).filter((nb) => nb.bond.aromatic).length === 2)) rings.push(comp); }
  return rings;
}

/** Structural features (submotifs): every carbonyl, hydroxyl, C=C, C≡C, C–O single bond ... regardless of the class they belong to. */
export function structuralFeatures(g) {
  const out = []; let n = 0; const add = (kind, label, atoms) => { n += 1; out.push({ id: `f${n}`, kind, label, atoms, bonds: bondIdsAmong(g, atoms) }); };
  for (const a of g.atoms) { if (a.el === "C" && isCarbonylC(g, a.id)) add("carbonyl", "C=O (carbonyl)", [a.id, carbonylO(g, a.id)]);
    if (a.el === "O") { const h = hydrogensOn(g, a.id); if (h.length) add("hydroxyl", "O–H (hydroxyl)", [a.id, h[0]]); }
    if (a.el === "N") { const h = hydrogensOn(g, a.id); if (h.length) add("n-h", "N–H", [a.id, ...h]); } }
  for (const b of g.bonds) { if (b.order === 2 && !b.aromatic && elOf(g, b.a) === "C" && elOf(g, b.b) === "C") add("c=c", "C=C", [b.a, b.b]); if (b.order === 3) add(elOf(g, b.a) === "C" && elOf(g, b.b) === "C" ? "c#c" : "c#n", elOf(g, b.a) === "C" && elOf(g, b.b) === "C" ? "C≡C" : "C≡N", [b.a, b.b]); }
  return out;
}

/** Whole-molecule summary: the groups, the structural features, the compound CLASS (series of the senior group, "Alkanes" for a saturated hydrocarbon ...) and the principal characteristic group. */
export function analyseMolecule(g) {
  const groups = recogniseGroups(g); const features = structuralFeatures(g);
  const els = new Set(g.atoms.map((a) => a.el)); const hydrocarbon = [...els].every((e) => e === "C" || e === "H");
  const principal = principalGroups(groups);
  const ring = g.atoms.length ? hasRing(g) : false;
  const sat = !g.bonds.some((b) => b.order > 1);
  const classes = uniq(groups.filter((x) => x.type !== "aromatic ring" || hydrocarbon).map((x) => x.series));
  let compoundClass = principal.groups.length ? principal.groups[0].series : groups.find((x) => x.type === "alkyne") ? "Alkynes" : groups.find((x) => x.type === "alkene") ? "Alkenes" : groups.find((x) => x.type === "ether") ? "Ethers" : groups.find((x) => x.type === "halogenoalkane") ? "Halogenoalkanes" : groups[0]?.series ?? null;
  if (hydrocarbon && !groups.length && g.atoms.length) compoundClass = ring ? "Cycloalkanes" : "Alkanes";
  if (hydrocarbon && groups.some((x) => x.type === "aromatic ring")) compoundClass = "Aromatic hydrocarbons (arenes)";
  return { groups, features, hydrocarbon, saturated: sat, ring, classes, compoundClass, principal };
}
/** Principal characteristic group (the one that decides the suffix): the group type of lowest rank, plus every other group of the molecule. */
export function principalGroups(groups) {
  const ranked = groups.filter((x) => x.rank != null); if (!ranked.length) return { type: null, groups: [], others: groups };
  const best = Math.min(...ranked.map((x) => x.rank)); const top = ranked.filter((x) => x.rank === best);
  const type = top[0].type; const same = top.filter((x) => x.type === type);
  return { type, groups: same, others: groups.filter((x) => !same.includes(x)) };
}
/** Is there a ring (cycle) among the heavy atoms? */
export function hasRing(g) {
  const heavy = g.atoms.filter((a) => a.el !== "H"); if (heavy.length < 3) return false;
  const ids = new Set(heavy.map((a) => a.id)); const e = g.bonds.filter((b) => ids.has(b.a) && ids.has(b.b)).length;
  const seen = new Set(); let comps = 0; for (const a of heavy) { if (seen.has(a.id)) continue; comps += 1; const st = [a.id]; seen.add(a.id); while (st.length) { const x = st.pop(); for (const nb of heavyNbrs(g, x)) if (!seen.has(nb.other)) { seen.add(nb.other); st.push(nb.other); } } }
  return e - heavy.length + comps > 0;
}
