// REDOX BASICS -- pure model, no React.  R3.2.1-R3.2.4 (oxidation states, redox, half-equations); Cambridge 9701 topic 6 / 24.
// Oxidation states are stored per atom group and CHECKED by code (sum of states = charge); electron counts, agents and balancing steps are all computed.

const g = (el, n, os) => ({ el, n, os });
const sp = (f, groups, q = 0) => ({ f, groups, q });
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
export const sup = (q) => (q === 0 ? "" : `${Math.abs(q) === 1 ? "" : Math.abs(q)}${q > 0 ? "⁺" : "⁻"}`.replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]));
export const fmtOs = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");

export const REACTIONS = [
  { id: "cuo-h2", name: "CuO + H₂", sub: "reduction by hydrogen",
    left: [{ c: 1, s: sp("CuO", [g("Cu", 1, 2), g("O", 1, -2)]) }, { c: 1, s: sp("H₂", [g("H", 2, 0)]) }],
    right: [{ c: 1, s: sp("Cu", [g("Cu", 1, 0)]) }, { c: 1, s: sp("H₂O", [g("H", 2, 1), g("O", 1, -2)]) }] },
  { id: "mg-o2", name: "Mg + O₂", sub: "burning a metal",
    left: [{ c: 2, s: sp("Mg", [g("Mg", 1, 0)]) }, { c: 1, s: sp("O₂", [g("O", 2, 0)]) }],
    right: [{ c: 2, s: sp("MgO", [g("Mg", 1, 2), g("O", 1, -2)]) }] },
  { id: "fe2o3-co", name: "Fe₂O₃ + CO", sub: "the blast furnace",
    left: [{ c: 1, s: sp("Fe₂O₃", [g("Fe", 2, 3), g("O", 3, -2)]) }, { c: 3, s: sp("CO", [g("C", 1, 2), g("O", 1, -2)]) }],
    right: [{ c: 2, s: sp("Fe", [g("Fe", 1, 0)]) }, { c: 3, s: sp("CO₂", [g("C", 1, 4), g("O", 2, -2)]) }] },
  { id: "mno4-fe2", name: "MnO₄⁻ + Fe²⁺", sub: "acidified permanganate",
    left: [{ c: 1, s: sp("MnO₄⁻", [g("Mn", 1, 7), g("O", 4, -2)], -1) }, { c: 5, s: sp("Fe²⁺", [g("Fe", 1, 2)], 2) }, { c: 8, s: sp("H⁺", [g("H", 1, 1)], 1) }],
    right: [{ c: 1, s: sp("Mn²⁺", [g("Mn", 1, 2)], 2) }, { c: 5, s: sp("Fe³⁺", [g("Fe", 1, 3)], 3) }, { c: 4, s: sp("H₂O", [g("H", 2, 1), g("O", 1, -2)]) }] },
  { id: "cl2-kbr", name: "Cl₂ + KBr", sub: "halogen displacement",
    left: [{ c: 1, s: sp("Cl₂", [g("Cl", 2, 0)]) }, { c: 2, s: sp("KBr", [g("K", 1, 1), g("Br", 1, -1)]) }],
    right: [{ c: 2, s: sp("KCl", [g("K", 1, 1), g("Cl", 1, -1)]) }, { c: 1, s: sp("Br₂", [g("Br", 2, 0)]) }] },
];
export const reactionById = (id) => REACTIONS.find((r) => r.id === id) ?? REACTIONS[0];

/** Sum of (atoms x oxidation state) in one formula unit: must equal the species' charge. */
export const osSum = (s) => s.groups.reduce((a, x) => a + x.n * x.os, 0);
export const equationText = (rx) => { const side = (a) => a.map(({ c, s }) => `${c === 1 ? "" : c}${s.f}`).join(" + "); return `${side(rx.left)} → ${side(rx.right)}`; };

const countAtoms = (side) => { const m = {}; for (const { c, s } of side) for (const x of s.groups) m[x.el] = (m[x.el] ?? 0) + c * x.n; return m; };
const countCharge = (side) => side.reduce((a, { c, s }) => a + c * s.q, 0);
export function isBalanced(rx) { const a = countAtoms(rx.left); const b = countAtoms(rx.right); const els = new Set([...Object.keys(a), ...Object.keys(b)]); return [...els].every((e) => a[e] === b[e]) && countCharge(rx.left) === countCharge(rx.right); }

/** What changed?  Per element: the oxidation state on the left against the right.  Electrons come from atoms x change. */
export function analyse(rx) {
  const stateOf = (side) => { const m = {}; for (const { s } of side) for (const x of s.groups) (m[x.el] ??= new Set()).add(x.os); return m; };
  const L = stateOf(rx.left); const R = stateOf(rx.right); const atoms = countAtoms(rx.left);
  const changes = [];
  for (const el of Object.keys(L)) {
    if (L[el].size !== 1 || R[el]?.size !== 1) continue; // every element in these reactions has one state per side
    const from = [...L[el]][0]; const to = [...R[el]][0]; if (from === to) continue;
    changes.push({ el, from, to, dir: to > from ? "ox" : "re", atoms: atoms[el], e: Math.abs(to - from) * atoms[el], perAtom: Math.abs(to - from) });
  }
  const ox = changes.filter((x) => x.dir === "ox"); const re = changes.filter((x) => x.dir === "re");
  const holder = (el, side) => side.find(({ s }) => s.groups.some((x) => x.el === el))?.s.f;
  return {
    changes, electrons: ox.reduce((a, x) => a + x.e, 0), electronsGained: re.reduce((a, x) => a + x.e, 0),
    oxidised: ox, reduced: re,
    reducingAgent: ox.map((x) => holder(x.el, rx.left)), oxidisingAgent: re.map((x) => holder(x.el, rx.left)),
  };
}

// ---------- half-equation balancer ----------
const S = (f, el, q = 0) => ({ f, el, q });
export const H2O = S("H₂O", { H: 2, O: 1 }); export const HP = S("H⁺", { H: 1 }, 1); export const OHM = S("OH⁻", { O: 1, H: 1 }, -1); export const EM = S("e⁻", {}, -1);
const SP = {
  MnO4: S("MnO₄⁻", { Mn: 1, O: 4 }, -1), Mn2: S("Mn²⁺", { Mn: 1 }, 2), Cr2O7: S("Cr₂O₇²⁻", { Cr: 2, O: 7 }, -2), Cr3: S("Cr³⁺", { Cr: 1 }, 3),
  Fe2: S("Fe²⁺", { Fe: 1 }, 2), Fe3: S("Fe³⁺", { Fe: 1 }, 3), SO3: S("SO₃²⁻", { S: 1, O: 3 }, -2), SO4: S("SO₄²⁻", { S: 1, O: 4 }, -2),
  H2O2: S("H₂O₂", { H: 2, O: 2 }), O2: S("O₂", { O: 2 }), MnO2: S("MnO₂", { Mn: 1, O: 2 }), I: S("I⁻", { I: 1 }, -1), I2: S("I₂", { I: 2 }),
};
export const HALVES = [
  { id: "mno4-mn2", name: "MnO₄⁻ → Mn²⁺", medium: "acid", from: SP.MnO4, to: SP.Mn2, partner: "fe2-fe3" },
  { id: "cr2o7-cr3", name: "Cr₂O₇²⁻ → Cr³⁺", medium: "acid", from: SP.Cr2O7, to: SP.Cr3, partner: "fe2-fe3" },
  { id: "fe2-fe3", name: "Fe²⁺ → Fe³⁺", medium: "acid", from: SP.Fe2, to: SP.Fe3, partner: "mno4-mn2" },
  { id: "so3-so4", name: "SO₃²⁻ → SO₄²⁻", medium: "acid", from: SP.SO3, to: SP.SO4, partner: "mno4-mn2" },
  { id: "h2o2-o2", name: "H₂O₂ → O₂", medium: "acid", from: SP.H2O2, to: SP.O2, partner: "mno4-mn2" },
  { id: "mno4-mno2", name: "MnO₄⁻ → MnO₂", medium: "alkaline", from: SP.MnO4, to: SP.MnO2, partner: "i-i2" },
  { id: "i-i2", name: "I⁻ → I₂", medium: "alkaline", from: SP.I, to: SP.I2, partner: "mno4-mno2" },
];
export const halfById = (id) => HALVES.find((h) => h.id === id) ?? HALVES[0];

const gcd = (a, b) => (b ? gcd(b, a % b) : a); const lcm = (a, b) => (a * b) / gcd(a, b);
export const countSide = (side) => { const el = {}; let q = 0; for (const { sp: x, c } of side) { for (const [k, v] of Object.entries(x.el)) el[k] = (el[k] ?? 0) + c * v; q += c * x.q; } return { el, q }; };
const merge = (side) => { const out = []; for (const t of side) { const f = out.find((o) => o.sp.f === t.sp.f); if (f) f.c += t.c; else out.push({ ...t }); } return out; };
const order = (side) => [...side].sort((a, b) => (a.sp === EM) - (b.sp === EM));
/** Merge like terms on a side and cancel species that appear on both sides. */
export function simplify(st) {
  const L = merge(st.L); const R = merge(st.R);
  for (const l of L) { const r = R.find((x) => x.sp.f === l.sp.f); if (r) { const net = l.c - r.c; l.c = Math.max(net, 0); r.c = Math.max(-net, 0); } }
  return { L: order(L.filter((t) => t.c > 0)), R: order(R.filter((t) => t.c > 0)) };
}
export const sideText = (side) => side.map(({ c, sp: x }) => `${c === 1 ? "" : c}${x.f}`).join(" + ");
export const stateText = (st) => `${sideText(st.L)} → ${sideText(st.R)}`;
export const stateBalanced = (st) => { const a = countSide(st.L); const b = countSide(st.R); const els = new Set([...Object.keys(a.el), ...Object.keys(b.el)]); return [...els].every((e) => (a.el[e] ?? 0) === (b.el[e] ?? 0)) && a.q === b.q; };
export const coefOf = (side, f) => side.find((t) => t.sp.f === f)?.c ?? 0;

/**
 * The balancing steps for one half-equation, in the order students are taught them.  Each step says what to add (answer, side, species),
 * and carries the state after it is done.  Alkaline solutions are balanced as for acid, then H⁺ is converted to water with OH⁻.
 */
export function solve(half) {
  let st = { L: [{ sp: half.from, c: 1 }], R: [{ sp: half.to, c: 1 }] };
  const steps = [{ id: "skeleton", title: "Write the skeleton", ask: null, answer: null, state: st, note: `${half.from.f} → ${half.to.f}` }];
  const key = Object.keys(half.from.el).find((e) => e !== "O" && e !== "H" && half.to.el[e]);
  if (key) {
    const a = half.from.el[key]; const b = half.to.el[key]; const m = lcm(a, b);
    st = { L: [{ sp: half.from, c: m / a }], R: [{ sp: half.to, c: m / b }] };
    const cL = m / a; const cR = m / b; const left = cL >= cR;
    steps.push({ id: "atoms", title: `Balance ${key}`, ask: cL === 1 && cR === 1 ? null : `What number goes in front of ${left ? half.from.f : half.to.f} to balance ${key}?`, answer: cL === 1 && cR === 1 ? null : Math.max(cL, cR), side: left ? "left" : "right", state: st, note: cL === 1 && cR === 1 ? `${key} is already balanced.` : `${key}: ${m} on each side` });
  } else steps.push({ id: "atoms", title: "Atoms other than O and H", ask: null, answer: null, state: st, note: "There are none, so go straight on." });
  let cnt = countSide(st.L); let cr = countSide(st.R); const dO = (cnt.el.O ?? 0) - (cr.el.O ?? 0);
  if (dO !== 0) st = dO > 0 ? { L: st.L, R: [...st.R, { sp: H2O, c: dO }] } : { L: [...st.L, { sp: H2O, c: -dO }], R: st.R };
  steps.push({ id: "oxygen", title: "Balance O with H₂O", ask: dO === 0 ? null : "How many H₂O must be added?", answer: dO === 0 ? null : Math.abs(dO), side: dO > 0 ? "right" : "left", state: st, note: dO === 0 ? "O is already balanced." : `${Math.abs(dO)}H₂O on the ${dO > 0 ? "right" : "left"}` });
  st = simplify(st); cnt = countSide(st.L); cr = countSide(st.R); const dH = (cnt.el.H ?? 0) - (cr.el.H ?? 0);
  if (dH !== 0) st = dH > 0 ? { L: st.L, R: [...st.R, { sp: HP, c: dH }] } : { L: [...st.L, { sp: HP, c: -dH }], R: st.R };
  steps.push({ id: "hydrogen", title: "Balance H with H⁺", ask: dH === 0 ? null : "How many H⁺ must be added?", answer: dH === 0 ? null : Math.abs(dH), side: dH > 0 ? "right" : "left", state: st, note: dH === 0 ? "H is already balanced." : `${Math.abs(dH)}H⁺ on the ${dH > 0 ? "right" : "left"}` });
  if (half.medium === "alkaline" && dH !== 0) {
    const n = Math.abs(dH); const hSide = dH > 0 ? "R" : "L";
    const t = { L: [...st.L, { sp: OHM, c: n }], R: [...st.R, { sp: OHM, c: n }] };
    const w = { ...t, [hSide]: [...t[hSide], { sp: H2O, c: n }] }; // n H⁺ + n OH⁻ → n H₂O on the side that had H⁺
    w[hSide] = w[hSide].filter((x) => x.sp !== HP); w[hSide] = w[hSide].filter((x) => !(x.sp === OHM && x === t[hSide].find((y) => y.sp === OHM)));
    st = simplify(w);
    steps.push({ id: "alkaline", title: "Alkaline: swap H⁺ for OH⁻", ask: "How many OH⁻ are added to BOTH sides?", answer: n, state: st, note: `add ${n}OH⁻ to both sides; ${n}H⁺ + ${n}OH⁻ → ${n}H₂O; cancel water` });
  }
  st = simplify(st); const a = countSide(st.L); const b = countSide(st.R); const dq = a.q - b.q;
  if (dq !== 0) st = dq > 0 ? { L: [...st.L, { sp: EM, c: dq }], R: st.R } : { L: st.L, R: [...st.R, { sp: EM, c: -dq }] };
  st = { L: order(st.L), R: order(st.R) };
  steps.push({ id: "charge", title: "Balance charge with e⁻", ask: "How many electrons must be added?", answer: Math.abs(dq), side: dq > 0 ? "left" : "right", state: st, note: `charge ${a.q} on the left, ${b.q} on the right: add ${Math.abs(dq)}e⁻` });
  return steps;
}
export const finalState = (half) => { const s = solve(half); return s[s.length - 1].state; };
export const electronsOf = (st) => Math.max(coefOf(st.L, "e⁻"), coefOf(st.R, "e⁻"));
export const isReduction = (st) => coefOf(st.L, "e⁻") > 0;

/** Combine a reduction half with an oxidation half: scale to the same electrons, add, cancel. */
export function combine(halfA, halfB) {
  const a = finalState(halfA); const b = finalState(halfB);
  const [red, oxd] = isReduction(a) ? [a, b] : [b, a];
  const nr = electronsOf(red); const no = electronsOf(oxd); const m = lcm(nr, no);
  const scale = (st, k) => ({ L: st.L.map((t) => ({ ...t, c: t.c * k })), R: st.R.map((t) => ({ ...t, c: t.c * k })) });
  const sr = scale(red, m / nr); const so = scale(oxd, m / no);
  const total = simplify({ L: [...sr.L, ...so.L], R: [...sr.R, ...so.R] });
  return { reductionX: m / nr, oxidationX: m / no, electrons: m, overall: total, text: stateText(total), balanced: stateBalanced(total) && !total.L.concat(total.R).some((t) => t.sp === EM) };
}
