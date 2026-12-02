// IUPAC NOMENCLATURE for Functional Group Studio -- derived from the molecular graph, never looked up from a table of answers.
//
// SCOPE (anything else returns { supported:false, reason } and gets NO name; the formula and the recognised groups are still shown):
//   one connected molecule of C H O N F Cl Br I with at most ONE ring (a benzene ring or a saturated carbocycle) and at most ONE C=C or C#C;
//   principal characteristic group (suffix): carboxylic acid > ester > acyl chloride/halide > amide > nitrile > aldehyde > ketone > alcohol/phenol > amine;
//   prefixes: alkyl (saturated, any branching), fluoro/chloro/bromo/iodo, hydroxy, amino (-NH2 only), alkoxy, oxo (a C=O of the parent chain);
//   esters (alkyl alkanoate, also benzoate / cycloalkanecarboxylate), ethers (alkoxyalkane), N-substituted amines and amides (N-alkyl);
//   benzene derivatives: phenol, aniline, benzoic acid, benzaldehyde, benzonitrile, benzamide, benzoyl chloride, other ring substituents as prefixes.
//   NOT covered: rings as substituents (phenyl, cyclohexyl), several rings, heterocycles, more than one multiple bond, acid anhydrides, enols, prefix forms such as
//   carboxy / cyano / carbamoyl / acyloxy, N-substituted amino prefixes, several esters, stereochemical descriptors.
//
// RULES (classic IUPAC 1979/1993 rules as taught, consistent with Hydrocarbon Studio's engine, which names every pure hydrocarbon):
//   principal group = the most senior group present (the others become prefixes);  the parent contains the principal group carbons (the carbon of -COOH, -CHO, -CN,
//   -CONH2, -COCl is part of the parent chain);  then: most multiple bonds in the chain, longest chain, most substituents; numbering: lowest locants to the principal groups,
//   then multiple bonds, then all prefixes together, then the prefix cited first alphabetically.
import { recogniseGroups, principalGroups } from "../../../lib/functional-groups/index.js";
import { nameMolecule as nameHydrocarbon, ROOTS, MULT } from "../../hydrocarbon-studio/lib/nomenclatureEngine.js";
import { bondBetween, elementOf, neighbours, ringCount, monocycle } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { validateGraph } from "./mol.js";

class Unsupported extends Error {}
const no = (m) => { throw new Unsupported(m); };
const BIS = { 2: "bis", 3: "tris", 4: "tetrakis", 5: "pentakis", 6: "hexakis" };
const HALO = { F: "fluoro", Cl: "chloro", Br: "bromo", I: "iodo" };
const isHal = (e) => e in HALO;
const cmpArr = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i += 1) { const x = a[i] ?? Infinity; const y = b[i] ?? Infinity; if (x !== y) return x - y; } return 0; };
const alphaKey = (name) => name.replace(/^[^a-z]+/, "");
const locNum = (l) => (l === "N" ? -1 : l);
const capital = (s) => s.replace(/[a-z]/, (c) => c.toUpperCase());
const uniq = (a) => [...new Set(a)];
export const displayName = capital;

/** Prefix text for substituents [{locant, name, complex}]: alphabetical, grouped, multiplied; locants omitted when `omit`. */
function prefixOf(subs, omit = false) {
  if (!subs.length) return "";
  const groups = new Map(); for (const s of subs) { const k = `${s.name}|${s.complex ? 1 : 0}`; if (!groups.has(k)) groups.set(k, { name: s.name, complex: s.complex, locants: [] }); groups.get(k).locants.push(s.locant); }
  const list = [...groups.values()].sort((a, b) => { const x = alphaKey(a.name); const y = alphaKey(b.name); return x < y ? -1 : x > y ? 1 : 0; });
  const parts = list.map((g) => { const locs = g.locants.sort((a, b) => locNum(a) - locNum(b)).join(","); const n = g.locants.length; const noLoc = omit && g.locants.every((l) => l !== "N");
    const body = g.complex ? (n > 1 ? `${BIS[n] ?? ""}(${g.name})` : `(${g.name})`) : `${MULT[n] ?? ""}${g.name}`; return { text: noLoc ? body : `${locs}-${body}`, noLoc }; });
  return parts.reduce((acc, p, i) => (i === 0 ? p.text : `${acc}${p.noLoc && parts[i - 1].noLoc ? "" : "-"}${p.text}`), "");
}
const alphaLocants = (subs) => [...subs].sort((a, b) => { const x = alphaKey(a.name); const y = alphaKey(b.name); return x < y ? -1 : x > y ? 1 : locNum(a.locant) - locNum(b.locant); }).map((s) => s.locant).filter((l) => l !== "N");

/** Alternative accepted spellings of an alkyl group name (older / common styles). */
const ALKYL_ALT = { "1-methylethyl": ["propan-2-yl", "isopropyl"], "1-methylpropyl": ["butan-2-yl", "sec-butyl"], "2-methylpropyl": ["isobutyl"], "1,1-dimethylethyl": ["tert-butyl", "2-methylpropan-2-yl"], "2-methylbutyl": [], "3-methylbutyl": ["isopentyl"] };
const alkoxyAlt = (name) => (ALKYL_ALT[name.replace(/oxy$/, "yl").replace(/(meth|eth|prop|but)oxy$/, "$1yl")] ?? []).map((a) => a.replace(/yl$/, "yloxy").replace(/^(propan-2-yl)oxy$/, "$1oxy")).concat(name === "1-methylethoxy" ? ["isopropoxy"] : []);
const COMMON = { "ethanoic acid": "acetic acid", "methanoic acid": "formic acid", ethanal: "acetaldehyde", methanal: "formaldehyde", propanone: "acetone", ethanamide: "acetamide", ethanenitrile: "acetonitrile", "ethanoyl chloride": "acetyl chloride", ethoxyethane: "diethyl ether", "propan-2-ol": "isopropanol", "ethane-1,2-diol": "ethylene glycol", "propane-1,2,3-triol": "glycerol", "2-aminoethanoic acid": "glycine", "2-hydroxypropanoic acid": "lactic acid", "ethyl ethanoate": "ethyl acetate", "methyl ethanoate": "methyl acetate", "ethanedioic acid": "oxalic acid", "butanedioic acid": "succinic acid", "hexanedioic acid": "adipic acid", aniline: "phenylamine", "methylbenzene": "toluene", "propanone ": "dimethyl ketone", "methoxymethane": "dimethyl ether" };

const TERMINAL = new Set(["carboxylic acid", "ester", "acyl chloride", "acyl halide", "amide", "nitrile", "aldehyde"]);
const SUFFIX = { "carboxylic acid": "oic acid", ester: "oate", "acyl chloride": "oyl chloride", "acyl halide": "oyl halide", amide: "amide", nitrile: "nitrile", aldehyde: "al", ketone: "one", alcohol: "ol", phenol: "ol", amine: "amine" };
const EXO = { "carboxylic acid": "carboxylic acid", ester: "carboxylate", "acyl chloride": "carbonyl chloride", "acyl halide": "carbonyl halide", amide: "carboxamide", nitrile: "carbonitrile", aldehyde: "carbaldehyde" };
const BENZ = { "carboxylic acid": "benzoic acid", ester: "benzoate", "acyl chloride": "benzoyl chloride", amide: "benzamide", nitrile: "benzonitrile", aldehyde: "benzaldehyde" };
const ALLOWED_PREFIX = new Set(["alcohol", "phenol", "ether", "halogenoalkane", "halogenoarene", "halogenoalkene", "ketone", "aldehyde", "alkene", "alkyne", "aromatic ring", "amine"]);

function context(g, groups) {
  const atomGroup = new Map(); for (const gr of groups) for (const id of [...gr.core, ...gr.atoms]) if (!atomGroup.has(id) || gr.type === "aromatic ring" === false) atomGroup.set(id, atomGroup.get(id) && gr.type === "aromatic ring" ? atomGroup.get(id) : gr);
  const C = new Set(g.atoms.filter((a) => a.el === "C").map((a) => a.id)); const seen = new Set(); const fragments = [];
  for (const id of C) { if (seen.has(id)) continue; const set = new Set([id]); const st = [id]; seen.add(id); while (st.length) { const x = st.pop(); for (const n of neighbours(g, x)) if (C.has(n.other) && !seen.has(n.other)) { seen.add(n.other); set.add(n.other); st.push(n.other); } } fragments.push(set); }
  const fragOf = new Map(); fragments.forEach((f, i) => f.forEach((id) => fragOf.set(id, i)));
  const ring = ringCount(g) === 1 ? monocycle(g) : null;
  const cn = (id) => neighbours(g, id).filter((n) => C.has(n.other)).map((n) => n.other);
  const ctx = { g, groups, atomGroup, fragments, fragOf, ring, cn, memo: new Map() };
  ctx.alkyl = (root, from) => alkyl(ctx, root, from);
  return ctx;
}

/** Name an acyclic, saturated, pure C/H branch (an alkyl group) rooted at `root` (= C1 of the group) hanging off `from`; null when it is anything else. */
function alkyl(ctx, root, from) {
  const { g, memo } = ctx; const key = `${root}<${from}`; if (memo.has(key)) return memo.get(key);
  const atoms = []; const seen = new Set([from, root]); const st = [root]; let pure = true;
  while (st.length) { const x = st.pop(); atoms.push(x);
    for (const n of neighbours(g, x)) { if (n.other === from && x === root) continue; if (n.other === from) { pure = false; continue; } const e = elementOf(g, n.other);
      if (e === "H") continue; if (e !== "C" || n.bond.order !== 1 || n.bond.aromatic) { pure = false; continue; } if (seen.has(n.other)) { if (!st.includes(n.other) && !atoms.includes(n.other)) pure = false; else if (atoms.includes(n.other) && x !== n.other) { /* cycle check below */ } continue; } seen.add(n.other); st.push(n.other); } }
  if (pure) { const e = g.bonds.filter((b) => atoms.includes(b.a) && atoms.includes(b.b)).length; if (e !== atoms.length - 1) pure = false; }
  if (!pure || atoms.length > 12) { memo.set(key, null); return null; }
  const nb = (id, prev) => neighbours(g, id).filter((n) => elementOf(g, n.other) === "C" && n.other !== prev).map((n) => n.other);
  const paths = []; const walk = (id, prev, acc) => { const kids = nb(id, prev); if (!kids.length) paths.push([...acc]); for (const k of kids) { acc.push(k); walk(k, id, acc); acc.pop(); } }; walk(root, from, [root]);
  let best = null;
  for (const p of paths) { const onPath = new Set(p); const subs = [];
    p.forEach((id, i) => { const prev = i === 0 ? from : p[i - 1]; for (const k of nb(id, prev)) if (!onPath.has(k)) subs.push({ locant: i + 1, root: k, from: id }); });
    const named = subs.map((s) => ({ ...s, ...alkyl(ctx, s.root, s.from) }));
    const k2 = [-p.length, -named.length, ...named.map((s) => s.locant).sort((a, b) => a - b), -1, ...alphaLocants(named)];
    if (!best || cmpArr(k2, best.key) < 0) best = { key: k2, path: p, named }; }
  const res = { name: `${prefixOf(best.named)}${ROOTS[best.path.length]}yl`, complex: best.named.length > 0, atoms, path: best.path, length: best.path.length }; memo.set(key, res); return res;
}
const alkoxyOf = (s) => ({ name: /(^|[^a-z])(meth|eth|prop|but)yl$/.test(s.name) && !/pent|hex/.test(s.name.slice(-6)) ? s.name.replace(/yl$/, "oxy") : `${s.name}oxy`, complex: s.complex, atoms: s.atoms });
const isPhenyl = (ctx, root, from) => { const { g } = ctx; if (!ctx.ring || !ctx.ring.includes(root) || ctx.ring.length !== 6 || !g.bonds.some((b) => b.aromatic)) return false; const fr = ctx.fragments[ctx.fragOf.get(root)]; return fr.size === 6 && ctx.ring.every((id) => neighbours(g, id).every((n) => n.other === from || elementOf(g, n.other) === "H" || ctx.ring.includes(n.other))); };

// ---------------------------------------------------------------------------------------------------------------------------------------
export function nameMolecule(g) {
  const v = validateGraph(g); if (!v.ok) return unsupported("The structure is not complete yet (every atom needs its full set of bonds, in one connected molecule).", "incomplete");
  try {
    if (g.atoms.every((a) => a.el === "C" || a.el === "H")) { const r = nameHydrocarbon(g); return r.supported ? fromHydrocarbon(g, r) : unsupported(r.reason); }
    return nameGeneral(g);
  } catch (e) { if (e instanceof Unsupported) return unsupported(e.message); throw e; }
}
const unsupported = (reason, code = "unsupported") => ({ supported: false, name: null, display: null, alternates: [], reason, code, steps: [] });
const NOTE = "Automatic naming is not available for this structure";
export const unsupportedMessage = (r) => `${NOTE}: ${r.reason}${/[.!?]$/.test(r.reason) ? "" : "."} Its molecular formula and functional groups are still shown.`;

function fromHydrocarbon(g, r) {
  const alts = uniq([r.nameExplicit, r.nameOld]).filter((x) => x && x !== r.name); if (COMMON[r.name]) alts.push(COMMON[r.name]);
  const steps = r.steps.map((s) => ({ ...s, atoms: s.id === "parent" ? r.parent.atoms : s.id === "substituents" ? r.substituents.flatMap((x) => x.atoms) : s.id === "multiple" && r.multi ? r.multi.atoms : s.id === "name" ? g.atoms.filter((a) => a.el === "C").map((a) => a.id) : r.parent.atoms }));
  return { supported: true, name: r.name, display: capital(r.name), alternates: alts, reason: null, kind: r.kind, steps, principal: null, parent: { atoms: r.parent.atoms, length: r.parent.length, ring: !!r.parent.ring }, numberOf: r.numberOf, substituents: r.substituents.map((s) => ({ locant: s.locant, name: s.name, atoms: s.atoms })), engine: "hydrocarbon" };
}

function scope(g, groups) {
  const els = new Set(g.atoms.map((a) => a.el)); for (const e of els) if (!["C", "H", "O", "N", "F", "Cl", "Br", "I"].includes(e)) no(`the element ${e} is outside the supported set`);
  for (const b of g.bonds) { const A = elementOf(g, b.a); const B = elementOf(g, b.b); if (A === "H" || B === "H") continue; const pair = [A, B].sort().join("");
    if (b.order >= 2 && !b.aromatic && !["CC", "CO", "CN"].includes(pair)) no("an unusual multiple bond is present");
    if (!["CC", "CO", "CN", "CF", "CCl", "BrC", "CI"].includes(pair) && !(["CBr"].includes(pair))) no(`a ${A}–${B} bond (peroxide, hydrazine, N–O or halogen–heteroatom bond) is outside the supported set`); }
  if (g.atoms.filter((a) => a.el === "C").length > 20) no("it has more than 20 carbon atoms");
  if (ringCount(g) > 1) no("it has more than one ring");
  if (ringCount(g) === 1) { const r = monocycle(g); if (!r) no("the ring is not a simple monocycle"); if (r.some((id) => elementOf(g, id) !== "C")) no("the ring contains a heteroatom (heterocycles such as epoxides or lactones are not covered)");
    if (r.length < 3 || r.length > 8) no("only rings of 3 to 8 carbons are covered"); const rb = r.map((id, i) => bondBetween(g, id, r[(i + 1) % r.length])); const arom = rb.every((b) => b.aromatic); if (!arom && rb.some((b) => b.aromatic || b.order > 1)) no("cycloalkenes and partly unsaturated rings are not covered"); if (arom && r.length !== 6) no("only benzene is covered as an aromatic ring"); }
  const mult = g.bonds.filter((b) => !b.aromatic && b.order > 1 && elementOf(g, b.a) === "C" && elementOf(g, b.b) === "C"); if (mult.length > 1) no("it has more than one C=C or C≡C bond (dienes, enynes ...)");
  for (const gr of groups) { if (gr.type === "enol") no("an –OH on a C=C carbon is an enol, which is not covered"); if (gr.type === "acid anhydride") no("acid anhydrides are not covered"); }
  for (const a of g.atoms) if (a.el === "C" && neighbours(g, a.id).some((n) => n.bond.order === 2 && elementOf(g, n.other) === "O") && !groups.some((gr) => gr.core.includes(a.id))) no("this carbonyl compound (a carbonate, carbamate, urea ...) is outside the supported groups");
  for (const gr of groups) if (!ALLOWED_PREFIX.has(gr.type) && !TERMINAL.has(gr.type) && gr.type !== "ester") no(`${gr.type} is not covered`);
}

export function nameGeneral(g) {
  const groups = recogniseGroups(g); scope(g, groups); const ctx = context(g, groups); const P = principalGroups(groups);
  if (P.type === "ester") return nameEster(ctx, P);
  const specs = [];
  if (!P.type) { if (ctx.fragments.length === 1) specs.push({ frag: 0, principal: [] }); else ctx.fragments.forEach((f, i) => specs.push({ frag: i, principal: [] })); }
  else if (P.type === "amine") {
    if (P.groups.length === 1) for (const c of P.groups[0].context) specs.push({ frag: ctx.fragOf.get(c), principal: [{ type: "amine", group: P.groups[0], carbon: c, nsubs: P.groups[0].context.filter((x) => x !== c).map((x) => ({ root: x, from: P.groups[0].hetero })) }] });
    else { if (P.groups.some((x) => x.context.length !== 1)) no("several amine groups with N-substituents"); const fr = uniq(P.groups.map((x) => ctx.fragOf.get(x.context[0]))); if (fr.length > 1) no("the amine groups are in different parts of the molecule"); specs.push({ frag: fr[0], principal: P.groups.map((x) => ({ type: "amine", group: x, carbon: x.context[0], nsubs: [] })) }); }
  } else {
    const items = P.groups.map((gr) => ({ type: P.type, group: gr, carbon: gr.carbon, nsubs: P.type === "amide" ? gr.nSubstituents.map((x) => ({ root: x, from: gr.hetero })) : [] }));
    if (P.type === "amide" && P.groups.length > 1 && items.some((x) => x.nsubs.length)) no("several amides with N-substituents");
    const fr = uniq(items.map((x) => ctx.fragOf.get(x.carbon))); if (fr.length > 1) no("the principal groups are in different parts of the molecule");
    specs.push({ frag: fr[0], principal: items });
  }
  const results = []; let firstErr = null;
  for (const sp of specs) { try { results.push(buildParent(ctx, sp)); } catch (e) { if (!(e instanceof Unsupported)) throw e; firstErr ??= e; } }
  if (!results.length) throw firstErr;
  results.sort((a, b) => a.outer[0] - b.outer[0] || a.outer[1] - b.outer[1] || cmpArr(a.key, b.key));
  const best = results[0]; const ties = results.filter((r) => r.outer[0] === best.outer[0] && r.outer[1] === best.outer[1] && cmpArr(r.key, best.key) === 0);
  if (ties.some((t) => t.name !== best.name)) no("two parts of the molecule are equally senior parents and the choice between them is not automated");
  if (results.length < specs.length && specs.length > 1 && !best) no("parent selection");
  return finishName(ctx, best, P);
}

function nameEster(ctx, P) {
  const { g } = ctx; if (P.groups.length > 1) no("it contains more than one ester group");
  const gr = P.groups[0]; const acylC = gr.carbon; const alkoxC = gr.alkoxyCarbon;
  if (ctx.fragOf.get(acylC) === ctx.fragOf.get(alkoxC)) no("a ring ester (lactone) is not covered");
  const alk = ctx.alkyl(alkoxC, gr.hetero); const phen = !alk && isPhenyl(ctx, alkoxC, gr.hetero);
  if (!alk && !phen) no("the alcohol-derived part of the ester must be a plain alkyl group or phenyl");
  const aname = alk ? alk.name : "phenyl"; const alts = alk ? ALKYL_ALT[alk.name] ?? [] : [];
  const spec = { frag: ctx.fragOf.get(acylC), principal: [{ type: "ester", group: gr, carbon: acylC, nsubs: [] }] };
  const r = buildParent(ctx, spec);
  const name = `${aname} ${r.name}`;
  const res = finishName(ctx, { ...r, name, alternatesExtra: [...alts.map((a) => `${a} ${r.name}`), ...(r.nameExplicit && r.nameExplicit !== r.name ? [`${aname} ${r.nameExplicit}`] : [])] }, P);
  res.ester = { alkyl: aname, acyl: r.name, acylAtoms: [...ctx.fragments[ctx.fragOf.get(acylC)], ...gr.core.filter((x) => x === gr.core[1])], alkylAtoms: alk ? alk.atoms : [...ctx.fragments[ctx.fragOf.get(alkoxC)]], linkO: gr.hetero, carbonylC: acylC };
  res.steps = buildSteps(ctx, { ...r, name, ester: res.ester, P, kind: "ester" });
  return res;
}

function finishName(ctx, r, P) {
  const alts = uniq([...(r.nameExplicit && r.nameExplicit !== r.name ? [r.nameExplicit] : []), ...(r.alternatesExtra ?? [])]).filter((x) => x !== r.name);
  if (COMMON[r.name]) alts.push(COMMON[r.name]); if (r.name === "aniline") alts.push("benzenamine");
  return { supported: true, name: r.name, display: capital(r.name), alternates: alts, reason: null, kind: r.ring ? "ring" : "chain", steps: r.steps ?? buildSteps(ctx, { ...r, P }), principal: P.type ? { type: P.type, rank: P.groups[0].rank, atoms: P.groups.flatMap((x) => x.atoms) } : null,
    parent: { atoms: r.order, length: r.order.length, ring: !!r.ring }, numberOf: new Map(r.order.map((id, i) => [id, i + 1])), substituents: r.subs.map((s) => ({ locant: s.locant, name: s.name, atoms: s.atoms })), engine: "functional-groups" };
}

// ---- parent construction -------------------------------------------------------------------------------------------------------------
function collectSubs(ctx, c, parentSet, consumed, locant, bad) {
  const { g } = ctx; const subs = [];
  for (const { other: n, bond } of neighbours(g, c)) {
    if (parentSet.has(n) || consumed.has(n)) continue; const el = elementOf(g, n); if (el === "H") continue;
    if (el === "C") { const s = ctx.alkyl(n, c); if (!s) { bad.push("a branch that contains a ring, a heteroatom or a multiple bond would need a complex substituent name"); continue; } subs.push({ locant, kind: "alkyl", name: s.name, complex: s.complex, atoms: s.atoms, root: n, attach: c }); continue; }
    if (isHal(el)) { subs.push({ locant, kind: "halo", name: HALO[el], complex: false, atoms: [n], attach: c }); continue; }
    const gr = ctx.atomGroup.get(n);
    if (el === "O") {
      if (bond.order === 2) { if (gr && (gr.type === "ketone" || gr.type === "aldehyde")) subs.push({ locant, kind: "oxo", name: "oxo", complex: false, atoms: [n], attach: c }); else bad.push(`the ${gr?.type ?? "carbonyl"} group would need a prefix form that is not covered`); continue; }
      if (gr && (gr.type === "alcohol" || gr.type === "phenol")) { subs.push({ locant, kind: "hydroxy", name: "hydroxy", complex: false, atoms: gr.atoms, attach: c }); continue; }
      if (gr && gr.type === "ether") { const other = gr.context.find((x) => x !== c); const s = ctx.alkyl(other, n); if (!s) { bad.push("an ether whose other side is not a plain alkyl group"); continue; } const ox = alkoxyOf(s); subs.push({ locant, kind: "alkoxy", name: ox.name, complex: ox.complex, atoms: [n, ...s.atoms], attach: c }); continue; }
      bad.push(`the ${gr?.type ?? "oxygen"} group would need a prefix form that is not covered`); continue;
    }
    if (el === "N") { if (gr && gr.type === "amine" && gr.context.length === 1 && bond.order === 1) { subs.push({ locant, kind: "amino", name: "amino", complex: false, atoms: gr.atoms, attach: c }); continue; } bad.push(gr?.type === "amine" ? "an N-substituted amino group would need a prefix such as methylamino" : `the ${gr?.type ?? "nitrogen"} group would need a prefix form that is not covered`); continue; }
  }
  return subs;
}
const nsubItems = (ctx, principal) => principal.flatMap((p) => p.nsubs.map((n) => { const s = ctx.alkyl(n.root, n.from); if (!s) no("an N-substituent that is not a plain alkyl group"); return { locant: "N", kind: "nsub", name: s.name, complex: s.complex, atoms: s.atoms }; }));

function buildParent(ctx, spec) {
  const F = ctx.fragments[spec.frag]; const hasRing = ctx.ring && ctx.ring.some((id) => F.has(id));
  const consumed = new Set(spec.principal.flatMap((p) => [...p.group.atoms, ...p.group.core])); for (const p of spec.principal) if (p.type === "amine" || p.type === "amide") for (const n of p.nsubs) consumed.add(n.from);
  if (hasRing) {
    const ringSet = new Set(ctx.ring); const ok = spec.principal.every((p) => (TERMINAL.has(p.type) ? (ringSet.has(p.carbon) ? false : ctx.cn(p.carbon).filter((x) => !ringSet.has(x)).length === 0 && ctx.cn(p.carbon).length === 1) : ringSet.has(p.carbon)));
    if (!ok) no("a ring attached to a chain would have to be named as a substituent (phenyl, cyclohexyl ...), which is not covered");
    return buildRing(ctx, spec, consumed);
  }
  return buildChain(ctx, spec, F, consumed);
}

function suffixPieces(principal, L, hasMb, hasSubs, ringBase = false) {
  const n = principal.length; const type = principal[0]?.type ?? null; if (!type) return null; const sfx = SUFFIX[type]; const terminal = TERMINAL.has(type);
  return { n, type, sfx, terminal };
}

function buildChain(ctx, spec, F, consumed) {
  const { g } = ctx; const principal = spec.principal; const nP = principal.length; const type = principal[0]?.type ?? null; const terminal = type ? TERMINAL.has(type) : false;
  const ids = [...F]; const cnF = (id) => ctx.cn(id).filter((x) => F.has(x));
  const leaves = ids.filter((id) => cnF(id).length <= 1); const paths = [];
  if (ids.length === 1) paths.push([ids[0]]);
  else for (let i = 0; i < leaves.length; i += 1) { const s = leaves[i]; const parent = new Map([[s, null]]); const q = [s]; while (q.length) { const x = q.shift(); for (const y of cnF(x)) if (!parent.has(y)) { parent.set(y, x); q.push(y); } }
    for (let j = i + 1; j < leaves.length; j += 1) { const p = []; for (let x = leaves[j]; x !== null; x = parent.get(x)) p.push(x); p.reverse(); paths.push(p); } }
  const mbBonds = g.bonds.filter((b) => !b.aromatic && b.order > 1 && elementOf(g, b.a) === "C" && elementOf(g, b.b) === "C");
  const nsubs = nsubItems(ctx, principal); const evaluated = [];
  for (const p0 of paths) for (const rev of [false, true]) {
    if (p0.length === 1 && rev) continue; const p = rev ? [...p0].reverse() : p0; const pos = new Map(p.map((id, i) => [id, i + 1])); const L = p.length;
    const prLoc = principal.map((x) => pos.get(x.carbon)); if (prLoc.some((x) => x === undefined)) continue;
    if (terminal && !prLoc.every((x) => x === 1 || x === L)) continue; if (terminal && nP === 1 && prLoc[0] !== 1) continue; if (terminal && nP > 2) continue; if (terminal && nP === 2 && (prLoc[0] === prLoc[1])) continue;
    const bad = []; const subs = []; const parentSet = new Set(p); p.forEach((id, i) => subs.push(...collectSubs(ctx, id, parentSet, consumed, i + 1, bad)));
    const mb = mbBonds.filter((b) => pos.has(b.a) && pos.has(b.b) && Math.abs(pos.get(b.a) - pos.get(b.b)) === 1).map((b) => ({ loc: Math.min(pos.get(b.a), pos.get(b.b)), order: b.order, bond: b }));
    if (mbBonds.length > mb.length) bad.push("an unsaturated branch (a vinyl or alkynyl group) would need a complex substituent name");
    const all = [...subs, ...nsubs]; const locs = subs.map((s) => s.locant).sort((a, b) => a - b);
    evaluated.push({ p, L, prLoc: [...prLoc].sort((a, b) => a - b), subs: all, bad, mb, key: [-mb.length, -L, -subs.length, ...[...prLoc].sort((a, b) => a - b), ...mb.map((m) => m.loc), -1, ...locs, -1, ...alphaLocants(subs)] });
  }
  if (!evaluated.length) no(nP > 1 && !terminal ? "the principal groups cannot all lie on one chain" : "the principal group cannot lie on a parent chain in this arrangement (a prefix form such as hydroxymethyl or carboxy would be needed)");
  evaluated.sort((a, b) => cmpArr(a.key, b.key)); const best = evaluated[0];
  if (best.bad.length) no(best.bad[0]);
  // does every group of the molecule belong to the name?  (a non-principal carbonyl must be inside the parent chain)
  const { p, L, mb, subs } = best; const root = ROOTS[L]; const mbx = mb[0] ?? null;
  const hasSuffix = nP > 0; const hasSubsOther = subs.length > 0;
  const showMb = mbx ? (hasSuffix ? L >= 3 : L >= 3 || subs.length > 0 && L >= 3) : false;
  const stem = (explicitLocs) => `${root}${mbx ? `${showMb || (explicitLocs && L >= 3) ? `-${mbx.loc}-` : ""}${mbx.order === 2 ? "en" : "yn"}` : "an"}`;
  const omitPrefixLocs = L === 1 || (L === 2 && !hasSuffix && subs.filter((x) => x.locant !== "N").length === 1);
  const prefix = (omit) => prefixOf(subs, omit);
  const build = (explicit) => {
    const pre = prefix(omitPrefixLocs); const st = stem(explicit);
    if (!hasSuffix) return `${pre}${st}e`;
    const sfx = SUFFIX[type]; const mult = nP > 1 ? MULT[nP] : ""; const word = `${mult}${sfx}`; const vowel = /^[aeiou]/.test(word);
    if (terminal) { const suffixText = type === "acyl chloride" ? word.replace("oyl chloride", nP > 1 ? "oyl dichloride" : "oyl chloride") : word; return `${pre}${st}${vowel ? "" : "e"}${suffixText}`; }
    const locsText = prLocText(best.prLoc, nP, L, type, subs, mbx, explicit);
    if (!locsText) return `${pre}${st}${vowel ? "" : "e"}${word}`;
    return `${pre}${st}${vowel ? "" : "e"}-${locsText}-${word}`;
  };
  const name = build(false); const explicit = build(true);
  return { ring: false, name, nameExplicit: explicit !== name ? explicit : null, key: best.key, outer: [1, -L], order: p, subs, mb, principal, L, prLoc: best.prLoc, terminal, type, hasSuffix, mbx, root, evaluated: evaluated.slice(0, 4), consumed };
}
function prLocText(prLoc, n, L, type, subs, mbx, explicit) {
  if (explicit) return prLoc.join(",");
  if (n === 1 && !mbx && (L === 1 || (L === 2 && (type === "alcohol" || type === "amine")) || (L === 3 && type === "ketone" && !subs.length))) return "";
  return prLoc.join(",");
}

function buildRing(ctx, spec, consumed) {
  const { g } = ctx; const ring = ctx.ring; const n = ring.length; const ringSet = new Set(ring); const principal = spec.principal; const nP = principal.length; const type = principal[0]?.type ?? null; const terminal = type ? TERMINAL.has(type) : false;
  const aromatic = ring.every((id, i) => bondBetween(g, id, ring[(i + 1) % n]).aromatic); const nsubs = nsubItems(ctx, principal);
  const prAtom = (p) => (ringSet.has(p.carbon) ? p.carbon : ctx.cn(p.carbon)[0]);
  const evaluated = [];
  for (let start = 0; start < n; start += 1) for (const dir of [1, -1]) {
    const locOf = (id) => ((((ring.indexOf(id) - start) * dir) % n) + n) % n + 1; const bad = []; const subs = [];
    ring.forEach((id) => subs.push(...collectSubs(ctx, id, ringSet, consumed, locOf(id), bad)));
    const prLoc = principal.map((p) => locOf(prAtom(p))).sort((a, b) => a - b); const locs = subs.map((s) => s.locant).sort((a, b) => a - b);
    evaluated.push({ start, dir, bad, subs: [...subs, ...nsubs], prLoc, key: [...prLoc, -1, ...locs, -1, ...alphaLocants(subs)], order: ring.map((_, k) => ring[(((start + k * dir) % n) + n) % n]) });
  }
  evaluated.sort((a, b) => cmpArr(a.key, b.key)); const best = evaluated[0]; if (best.bad.length) no(best.bad[0]);
  const subs = best.subs; const ringSubs = subs.filter((s) => s.locant !== "N");
  const base = aromatic ? "benzene" : `cyclo${ROOTS[n]}ane`; let name; let explicit = null;
  const total = ringSubs.length + (nP ? nP : 0);
  if (!nP) { const pre = prefixOf(subs, subs.length === 1); name = `${pre}${base}`; }
  else {
    const sfx = SUFFIX[type]; const retained = nP === 1 && aromatic;
    const loc = best.prLoc.join(",");
    const needLocs = !(nP === 1 && !ringSubs.length) && true; const pre = prefixOf(subs);
    if (terminal) {
      if (nP === 1 && aromatic) name = `${pre}${BENZ[type] ?? no(`benzene with ${type}`)}`; else { const word = nP > 1 ? `${MULT[nP]}${EXO[type]}`.replace("dicarbonyl chloride", "dicarbonyl dichloride") : EXO[type]; name = `${pre}${base}${nP > 1 ? `-${loc}-` : ""}${word}`; }
    } else if (retained && (type === "alcohol" || type === "phenol")) { name = `${pre}phenol`; explicit = `${pre}benzen-1-ol`; explicit = null; }
    else if (retained && type === "amine") name = `${pre}aniline`;
    else { const word = `${nP > 1 ? MULT[nP] : ""}${sfx}`; const vowel = /^[aeiou]/.test(word); const stem = base.replace(/e$/, ""); name = nP > 1 ? `${pre}${stem}e-${loc}-${word}` : `${pre}${stem}${vowel ? "" : "e"}${word}`; if (nP === 1 && ringSubs.length) explicit = `${pre}${stem}${vowel ? "" : "e"}-${loc}-${word}`; if (nP === 1 && !ringSubs.length && !aromatic) explicit = `${stem}${vowel ? "" : "e"}-1-${word}`.replace(/^/, pre); void needLocs; }
  }
  void total;
  return { ring: true, name, nameExplicit: explicit, key: best.key, outer: [0, -n], order: best.order, subs, mb: [], principal, L: n, prLoc: best.prLoc, terminal, type, hasSuffix: nP > 0, mbx: null, root: base, aromatic, evaluated: evaluated.slice(0, 4), consumed };
}

// ---- guided steps (each carries the atoms to highlight) --------------------------------------------------------------------------
const GROUP_NAME = (t) => ({ "carboxylic acid": "carboxylic acid (–COOH)", ester: "ester (–COO–)", "acyl chloride": "acyl chloride (–COCl)", amide: "amide (–CONH–)", nitrile: "nitrile (–C≡N)", aldehyde: "aldehyde (–CHO)", ketone: "ketone (>C=O)", alcohol: "alcohol (–OH)", phenol: "phenol (–OH on a ring)", amine: "amine (–NH₂, –NHR, –NR₂)" }[t] ?? t);
function buildSteps(ctx, r) {
  const { g, groups } = ctx; const P = r.P; const out = []; const others = groups.filter((x) => !P.groups.includes(x) && x.type !== "aromatic ring" && x.type !== "alkene" && x.type !== "alkyne");
  const carbonsAll = g.atoms.filter((a) => a.el === "C").map((a) => a.id);
  if (r.kind === "ester") {
    const e = r.ester;
    out.push({ id: "principal", title: "Find the ester linkage", text: "An ester contains the carbonyl carbon bonded to an oxygen that is bonded to another carbon: –C(=O)–O–C. It is named in TWO parts, never as one chain: alkyl alkanoate.", atoms: [e.carbonylC, ...P.groups[0].core] });
    out.push({ id: "alkyl", title: "Name the alcohol-derived group", text: `The carbon group on the single-bond oxygen comes from the alcohol. It is named as an alkyl group: ${e.alkyl}.`, atoms: e.alkylAtoms });
    out.push({ id: "acyl", title: "Name the acid-derived part", text: `The carbon group on the carbonyl carbon comes from the acid. The carbonyl carbon is C1 of that chain, so it counts. The part is named ${e.acyl} (the -oic acid ending becomes -oate).`, atoms: e.acylAtoms });
    out.push({ id: "name", title: "Assemble the name", text: `${e.alkyl} + ${e.acyl} = ${r.name}. Write the alkyl name first, then a space, then the alkanoate.`, atoms: [...e.alkylAtoms, ...e.acylAtoms, e.linkO] }); return out;
  }
  const p = r.order; const L = r.L; const hasP = !!P.type;
  if (hasP) { const rest = others.map((x) => x.type); out.push({ id: "principal", title: "Identify the principal group", text: `The principal characteristic group is the ${GROUP_NAME(P.type)}. It decides the ending of the name${rest.length ? `; the other group${rest.length > 1 ? "s" : ""} (${uniq(rest).join(", ")}) ${rest.length > 1 ? "are" : "is"} named as prefix${rest.length > 1 ? "es" : ""} because it ranks lower. Order of seniority used here: acid, ester, acyl chloride, amide, nitrile, aldehyde, ketone, alcohol, amine.` : "."}`, atoms: P.groups.flatMap((x) => x.atoms) }); }
  else out.push({ id: "principal", title: "Identify the principal group", text: "There is no characteristic group that gives a suffix, so the name is built from a hydrocarbon parent with prefixes (halo, alkoxy ...).", atoms: others.flatMap((x) => x.atoms) });
  const carbonNote = hasP && r.terminal ? ` The carbon of the ${P.type === "nitrile" ? "–C≡N" : P.type === "aldehyde" ? "–CHO" : P.type === "carboxylic acid" ? "–COOH" : P.type === "amide" ? "–CONH₂" : "–COCl"} group is counted as part of the parent chain (C1).` : "";
  if (r.ring) out.push({ id: "parent", title: "Choose the parent ring", text: `The ring is the parent: ${r.aromatic ? "benzene" : `cyclo${ROOTS[L]}ane`}, ${L} ring carbons.${hasP ? (r.terminal ? " The principal group sits on a carbon outside the ring, so it is named as a carboxylic acid / carbaldehyde ... of the ring." : " The principal group is attached directly to the ring.") : ""}`, atoms: p });
  else out.push({ id: "parent", title: "Choose the parent chain", text: `${hasP ? "The parent chain must contain the principal group" : "Take the longest carbon chain"}${r.mbx ? " and the multiple bond" : ""}${hasP ? ", and then be the longest such chain" : ""}: ${L} carbon${L > 1 ? "s" : ""}, root ${r.root}-.${carbonNote}`, atoms: p });
  out.push({ id: "numbering", title: "Number the parent", text: L === 1 ? "A one-carbon parent needs no numbering." : `${hasP && !r.terminal ? `Number from the end that gives the principal group the lowest locant (${r.prLoc.join(",")}). ` : r.terminal ? "The carbon of the principal group is C1. " : ""}${r.mbx ? `The ${r.mbx.order === 2 ? "double" : "triple"} bond then gets the lowest locant (${r.mbx.loc}). ` : ""}${r.subs.some((s) => s.locant !== "N") ? "Then the prefixes together get the lowest locants (compare the sets at the first point of difference). A tie is broken by the prefix that comes first alphabetically." : ""}`.trim() || "Number to give the lowest locants.", atoms: p });
  out.push({ id: "substituents", title: "Name the prefixes", text: r.subs.length ? `${r.subs.map((s) => `${s.name} on ${s.locant === "N" ? "N" : `C${s.locant}`}`).join(", ")}. Alphabetical order ignores di-, tri-; N- locants refer to the nitrogen.` : "Nothing else is attached to the parent.", atoms: r.subs.flatMap((s) => s.atoms) });
  out.push({ id: "name", title: "Assemble the name", text: `${r.name}`, atoms: carbonsAll });
  return out;
}
export const acceptedNames = (r) => (r?.supported ? [r.name, ...r.alternates] : []);
