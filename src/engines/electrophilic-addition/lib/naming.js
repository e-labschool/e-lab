// NAMES and condensed formulas of every species of the simulation, DERIVED from the molecular graph (never typed in per reaction): alkenes by identity against the
// curated list (cis / trans from the 3D coordinates when given), haloalkanes and carbocations by the Free Radical Substitution namer, alcohols by the namer below.
// Anything it cannot name returns name = null (a name is never invented).
import { subgraphOf, neighbours } from "./chemgraph.js";
import { roleOf } from "./steps.js";
import { template, ALKENE_LIST } from "./species.js";
import { canonicalKey } from "../../isomerism-explorer/lib/canon.js";
import { formulaUnicode, formulaText, subscript } from "../../isomerism-explorer/lib/formula.js";
import { condensed } from "../../free-radical-substitution/lib/molecules.js";
import { nameHalo } from "../../free-radical-substitution/lib/naming.js";
import { nameMolecule, ROOTS, MULT } from "../../hydrocarbon-studio/lib/nomenclatureEngine.js";
import { ringCore } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { stereoInfo } from "./stereoinfo.js";
import { ezLabel, stereoDoubleBonds } from "../../isomerism-explorer/lib/stereo.js";

const SUP = (q) => (q === 0 ? "" : `${Math.abs(q) > 1 ? Math.abs(q) : ""}${q > 0 ? "⁺" : "⁻"}`);
const HALNAME = { Cl: "chloride", Br: "bromide", I: "iodide" }; const HXNAME = { Cl: "hydrogen chloride", Br: "hydrogen bromide", I: "hydrogen iodide" }; const X2NAME = { Cl: "chlorine", Br: "bromine" };
const KEYS = ALKENE_LIST.map((a) => ({ ...a, key: canonicalKey(template(a.id).graph) }));
const RING = { C6H10: ["C₆H₁₀", "cyclohexene"], "C6H11+": ["C₆H₁₁⁺", "cyclohexyl cation"], C6H11Br: ["C₆H₁₁Br", "bromocyclohexane"], C6H11Cl: ["C₆H₁₁Cl", "chlorocyclohexane"], C6H11I: ["C₆H₁₁I", "iodocyclohexane"], C6H12O: ["C₆H₁₁OH", "cyclohexanol"], C6H13O: ["C₆H₁₁OH₂⁺", "protonated cyclohexanol"], C6H10Br2: ["C₆H₁₀Br₂", "1,2-dibromocyclohexane"], C6H10Cl2: ["C₆H₁₀Cl₂", "1,2-dichlorocyclohexane"] };
function alkylName(g, root, from) { let n = 0; let prev = from; let cur = root; for (;;) { n += 1; const next = neighbours(g, cur).map((x) => x.other).filter((o) => o !== prev && g.atoms.find((a) => a.id === o).el !== "H"); if (!next.length) return `${ROOTS[n]}yl`; if (next.length > 1 || g.atoms.find((a) => a.id === next[0]).el !== "C") return null; prev = cur; cur = next[0]; } }
/** Alcohol name for an acyclic graph with exactly one O-H on a carbon chain: propan-2-ol, 2-methylpropan-2-ol ... or null. */
export function nameAlcohol(g) {
  const O = g.atoms.find((a) => a.el === "O"); if (!O) return null; const C0 = neighbours(g, O.id).map((n) => n.other).find((o) => g.atoms.find((a) => a.id === o).el === "C"); if (!C0) return null;
  const cs = new Set(g.atoms.filter((a) => a.el === "C").map((a) => a.id)); const cn = (id) => neighbours(g, id).map((n) => n.other).filter((o) => cs.has(o)); const paths = [];
  const walk = (p) => { paths.push([...p]); for (const n of cn(p[p.length - 1])) if (!p.includes(n)) { p.push(n); walk(p); p.pop(); } }; for (const c of cs) walk([c]);
  let best = null; for (const p0 of paths) { if (!p0.includes(C0)) continue; for (const p of p0.length === 1 ? [p0] : [p0, [...p0].reverse()]) { const subs = []; let ok = true;
    p.forEach((c, i) => { for (const n of cn(c)) { if (p.includes(n)) continue; const nm = alkylName(g, n, c); if (!nm) ok = false; else subs.push({ loc: i + 1, nm }); } }); if (!ok) continue;
    const key = [-p.length, p.indexOf(C0) + 1, ...subs.map((s) => s.loc).sort((a, b) => a - b)]; if (!best || key.some((v, i) => (best.key[i] ?? Infinity) !== v && v < (best.key[i] ?? Infinity) && key.slice(0, i).every((w, j) => w === best.key[j]))) best = { key, p, subs }; } }
  if (!best) return null; const n = best.p.length; const loc = best.p.indexOf(C0) + 1; const groups = new Map(); for (const s of best.subs) { if (!groups.has(s.nm)) groups.set(s.nm, []); groups.get(s.nm).push(s.loc); }
  const pre = [...groups.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([nm, locs]) => `${locs.sort((a, b) => a - b).join(",")}-${MULT[locs.length] ?? ""}${nm}`).join("-");
  const stem = n === 2 ? "ethanol" : `${ROOTS[n]}an${n === 1 ? "ol" : `-${loc}-ol`}`; return `${pre}${stem}`;
}
const swapDisplay = (sg, ids) => { // condensed formula of the carbon skeleton: I -> Br and O(H) -> Cl placeholders, swapped back in the text
  const oxy = sg.atoms.filter((a) => a.el === "O"); const hasI = sg.atoms.some((a) => a.el === "I"); const drop = new Set(); const map = new Map();
  for (const o of oxy) { for (const n of neighbours(sg, o.id)) if (sg.atoms.find((a) => a.id === n.other).el === "H") drop.add(n.other); map.set(o.id, "Cl"); }
  const g2 = { atoms: sg.atoms.filter((a) => !drop.has(a.id)).map((a) => ({ ...a, el: map.get(a.id) ?? (a.el === "I" ? "Br" : a.el), rad: 0, charge: oxy.some((o) => o.id === a.id) ? 0 : a.charge })), bonds: sg.bonds.filter((b) => !drop.has(b.a) && !drop.has(b.b)) };
  let t = condensed({ ...g2, nextAtom: 1, nextBond: 1 }); if (t == null) return null; const q = oxy.length ? sg.atoms.find((a) => a.id === oxy[0].id).charge ?? 0 : 0; const nh = oxy.length ? [...drop].length : 0; void ids;
  if (oxy.length) { const at = t.indexOf("Cl"); const end = at + 2 === t.length; const grp = nh === 2 ? [`H${subscript(2)}O${SUP(q)}`, `OH${subscript(2)}${SUP(q)}`] : ["HO", "OH"]; t = at === 0 ? t.replace("Cl", grp[0]) : end ? t.replace("Cl", grp[1]) : t.replace("Cl", `(${grp[1]})`); } if (hasI) t = t.replace(/Br/g, "I"); return t;
};
/** { formula, display, name, role, charge } of the species made of atoms `ids` of graph g (coords optional: gives cis / trans of an alkene). */
export function describe(g, ids, coords = null) {
  const sg = subgraphOf(g, ids); const role = roleOf(g, ids); const q = sg.atoms.reduce((s, a) => s + (a.charge ?? 0), 0); const formula = formulaUnicode(sg); const out = { formula, role: role.type, charge: q, ids };
  switch (role.type) {
    case "halide": return { ...out, display: `${role.X}⁻`, name: `${HALNAME[role.X]} ion` };
    case "water": return { ...out, display: "H₂O", name: "water" };
    case "hydronium": return { ...out, display: "H₃O⁺", name: "oxonium ion (the acid catalyst, often written H⁺)" };
    case "HX": return { ...out, display: `H${role.el}`, name: HXNAME[role.el] };
    case "X2": return { ...out, display: `${role.el}${subscript(2)}`, name: X2NAME[role.el] };
    case "halonium": return { ...out, display: `[${formula}]`.replace(/\]$/, "]⁺"), name: `bridged ${HALNAME[role.el].replace("ide", "onium")} ion` };
    default: break;
  }
  const ringed = ringCore(sg).size > 0; const hill = formulaText(sg) + (q > 0 ? "+" : "");
  if (role.type === "alkene") { const k = canonicalKey(sg); let hits = KEYS.filter((a) => a.key === k); if (hits.length > 1 && coords) { const db = stereoDoubleBonds(sg)[0]; const ez = db ? ezLabel(sg, coords, db) : null; hits = hits.filter((a) => (ez === "Z" ? a.id.startsWith("cis") : ez === "E" ? a.id.startsWith("trans") : true)); } if (hits.length) return { ...out, display: hits[0].label, name: hits[0].name }; }
  const stereo = (res) => { if (!coords || !res.name || q !== 0) return res; const si = stereoInfo(sg, coords); if (!si) return res; const kind = si.chirality === "meso" ? "meso compound" : si.chirality === "chiral" ? "one enantiomer (the mirror image forms equally)" : "achiral";
    const name = si.ring ? `${si.ring}-${res.name}` : res.name; return { ...res, name: `${si.descriptor}-${name}`, stereo: si, stereoText: `${si.descriptor}: ${kind}` }; };
  if (ringed) { const hit = RING[hill] ?? RING[formulaText(sg)]; return hit ? stereo({ ...out, display: hit[0], name: hit[1] }) : { ...out, display: formula, name: null }; }
  let name = null; const display = swapDisplay(sg, ids) ?? formula;
  const oxy = sg.atoms.find((a) => a.el === "O"); const hasI = sg.atoms.some((a) => a.el === "I");
  if (role.type === "cation") { const n = nameHalo(sg, role.C); name = n ? `${n.replace(/yl$/, "yl")} cation` : null; if (n === "2-methylpropan-2-yl") name = "2-methylpropan-2-yl cation (tert-butyl cation)"; }
  else if (role.type === "oxonium") { const nb = { atoms: sg.atoms.filter((a) => !role.Hs.includes(a.id)), bonds: sg.bonds.filter((b) => !role.Hs.includes(b.a) && !role.Hs.includes(b.b)) }; const hOn = { ...nb }; const full = { atoms: [...nb.atoms, ...[{ id: "hh", el: "H", charge: 0 }]], bonds: [...nb.bonds, { id: "bb", a: role.O, b: "hh", order: 1 }] }; const an = nameAlcohol({ ...hOn, ...full }); name = an ? `protonated ${an}` : null; }
  else if (oxy) name = nameAlcohol(sg);
  else if (hasI) { const g2 = { ...sg, atoms: sg.atoms.map((a) => (a.el === "I" ? { ...a, el: "Br" } : a)) }; name = nameHalo(g2)?.replace(/bromo/g, "iodo") ?? null; }
  else if (sg.atoms.some((a) => ["Cl", "Br"].includes(a.el))) name = nameHalo(sg);
  else if (sg.atoms.every((a) => a.el === "C" || a.el === "H")) { const r = nameMolecule(sg); name = r.supported ? r.name : null; }
  return stereo({ ...out, display, name });
}
