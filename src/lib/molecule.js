// Structure model for the "draw a molecule" answer box.  A drawing is { atoms:[{id,el,x,y}], bonds:[{a,b,order}] } where the
// atom carbon "C" is drawn as a bare vertex (skeletal formula) and hydrogens are IMPLIED from the usual valence unless an
// H atom is drawn explicitly.  Everything here is plain data + maths so it can be tested without a browser.
export const ELEMENTS = Object.freeze(["C", "H", "O", "N", "S", "F", "Cl", "Br", "I", "P"]);
const VALENCE = { C: 4, H: 1, O: 2, N: 3, S: 2, F: 1, Cl: 1, Br: 1, I: 1, P: 3 };
export const MAX_ATOMS = 40;
export const GRID = 40; // snap distance in drawing units: one bond is one grid step

export const emptyMolecule = () => ({ atoms: [], bonds: [] });
export const isMolecule = (m) => Boolean(m) && typeof m === "object" && Array.isArray(m.atoms) && Array.isArray(m.bonds);
const nextId = (m) => m.atoms.reduce((n, a) => Math.max(n, a.id), 0) + 1;

export function addAtom(m, el, x, y) {
  if (!VALENCE[el] || m.atoms.length >= MAX_ATOMS) return m;
  const near = m.atoms.find((a) => Math.hypot(a.x - x, a.y - y) < GRID * 0.45);
  if (near) return m; // never stack two atoms
  return { ...m, atoms: [...m.atoms, { id: nextId(m), el, x: Math.round(x), y: Math.round(y) }] };
}
export const setElement = (m, id, el) => (VALENCE[el] ? { ...m, atoms: m.atoms.map((a) => (a.id === id ? { ...a, el } : a)) } : m);
export const moveAtom = (m, id, x, y) => ({ ...m, atoms: m.atoms.map((a) => (a.id === id ? { ...a, x: Math.round(x), y: Math.round(y) } : a)) });
export function removeAtom(m, id) {
  return { atoms: m.atoms.filter((a) => a.id !== id), bonds: m.bonds.filter((b) => b.a !== id && b.b !== id) };
}
const findBond = (m, a, b) => m.bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
/** First click makes a single bond; clicking the same pair again cycles single -> double -> triple -> single. */
export function bondAtoms(m, a, b) {
  if (a === b || !m.atoms.some((x) => x.id === a) || !m.atoms.some((x) => x.id === b)) return m;
  const hit = findBond(m, a, b);
  if (!hit) return { ...m, bonds: [...m.bonds, { a, b, order: 1 }] };
  return cycleBond(m, hit);
}
export const cycleBond = (m, bond) => ({ ...m, bonds: m.bonds.map((x) => (x === bond || (x.a === bond.a && x.b === bond.b) ? { ...x, order: (x.order % 3) + 1 } : x)) });
export const removeBond = (m, bond) => ({ ...m, bonds: m.bonds.filter((x) => !(x.a === bond.a && x.b === bond.b)) });

const bondSum = (m, id) => m.bonds.reduce((n, b) => n + (b.a === id || b.b === id ? b.order : 0), 0);
/** Hydrogens an atom carries without being drawn: valence minus bonds (never negative). */
export const implicitH = (m, atom) => (atom.el === "H" ? 0 : Math.max(0, VALENCE[atom.el] - bondSum(m, atom.id)));
/** Plain-language problems (an atom with too many bonds, a loose fragment). Empty = a sensible molecule. */
export function problems(m) {
  const out = [];
  if (!m.atoms.length) return ["Nothing drawn yet."];
  for (const a of m.atoms) if (bondSum(m, a.id) > VALENCE[a.el]) out.push(`${a.el} can only make ${VALENCE[a.el]} bond${VALENCE[a.el] === 1 ? "" : "s"}, but one has ${bondSum(m, a.id)}.`);
  if (components(m).length > 1) out.push("The drawing has pieces that are not joined together.");
  return out;
}
function components(m) {
  const seen = new Set(), comps = [];
  for (const a of m.atoms) {
    if (seen.has(a.id)) continue;
    const stack = [a.id], c = [];
    while (stack.length) { const id = stack.pop(); if (seen.has(id)) continue; seen.add(id); c.push(id); for (const b of m.bonds) { if (b.a === id) stack.push(b.b); else if (b.b === id) stack.push(b.a); } }
    comps.push(c);
  }
  return comps;
}
/** Molecular formula in Hill order (C, H, then A-Z), counting implied hydrogens. "C2H6O". */
export function formula(m) {
  const count = {};
  for (const a of m.atoms) { count[a.el] = (count[a.el] ?? 0) + 1; if (a.el !== "H") count.H = (count.H ?? 0) + implicitH(m, a); }
  const keys = Object.keys(count).filter((k) => count[k] > 0).sort((p, q) => (p === "C" ? -1 : q === "C" ? 1 : p === "H" ? -1 : q === "H" ? 1 : p.localeCompare(q)));
  return keys.map((k) => k + (count[k] > 1 ? count[k] : "")).join("");
}

// ---- sameness: do two drawings show the same molecule, whatever way they were laid out? ----
// Explicit H atoms are folded into implied hydrogens first, so "CH3-CH3" drawn with every H equals the bare skeletal ethane.
function heavy(m) {
  const hAtoms = new Set(m.atoms.filter((a) => a.el === "H").map((a) => a.id));
  const atoms = m.atoms.filter((a) => !hAtoms.has(a.id));
  const bonds = m.bonds.filter((b) => !hAtoms.has(b.a) && !hAtoms.has(b.b));
  const hCount = (id) => m.bonds.reduce((n, b) => n + ((b.a === id && hAtoms.has(b.b)) || (b.b === id && hAtoms.has(b.a)) ? b.order : 0), 0);
  const sub = { atoms, bonds };
  // an atom's hydrogens = valence - its heavy-atom bonds (so drawn and implied H agree)
  return { atoms: atoms.map((a) => ({ ...a, h: hAtoms.size && hCount(a.id) > 0 ? hCount(a.id) : implicitH(sub, a) })), bonds };
}
export function sameMolecule(p, q) {
  if (!isMolecule(p) || !isMolecule(q)) return false;
  const A = heavy(p), B = heavy(q);
  if (A.atoms.length !== B.atoms.length || A.bonds.length !== B.bonds.length || !A.atoms.length) return false;
  const adj = (G) => { const m = new Map(G.atoms.map((a) => [a.id, []])); for (const b of G.bonds) { m.get(b.a)?.push([b.b, b.order]); m.get(b.b)?.push([b.a, b.order]); } return m; };
  const ad = adj(A), bd = adj(B);
  const sig = (G, d, a) => `${a.el}${a.h}:${(d.get(a.id) ?? []).map(([, o]) => o).sort().join("")}`;
  const sa = new Map(A.atoms.map((a) => [a.id, sig(A, ad, a)])), sb = new Map(B.atoms.map((a) => [a.id, sig(B, bd, a)]));
  const hist = (s) => [...s.values()].sort().join("|");
  if (hist(sa) !== hist(sb)) return false;
  const aIds = A.atoms.map((a) => a.id), map = new Map(), used = new Set();
  const order = (() => { const seen = new Set(), out = []; const visit = (id) => { if (seen.has(id)) return; seen.add(id); out.push(id); for (const [n] of ad.get(id)) visit(n); }; aIds.forEach(visit); return out; })();
  const orderOf = (x, y) => (ad.get(x).find(([n]) => n === y) ?? [null, 0])[1];
  const orderOfB = (x, y) => (bd.get(x).find(([n]) => n === y) ?? [null, 0])[1];
  function place(i) {
    if (i === order.length) return true;
    const a = order[i];
    for (const b of B.atoms) {
      if (used.has(b.id) || sa.get(a) !== sb.get(b.id)) continue;
      let ok = true;
      for (const [x, bId] of map) if (orderOf(a, x) !== orderOfB(b.id, bId)) { ok = false; break; }
      if (!ok) continue;
      map.set(a, b.id); used.add(b.id);
      if (place(i + 1)) return true;
      map.delete(a); used.delete(b.id);
    }
    return false;
  }
  return place(0);
}

/** Drawing coordinates -> a tight viewBox with margin, for the read-only viewer. */
export function viewBoxOf(m, pad = 36) {
  if (!m.atoms.length) return { x: 0, y: 0, w: 200, h: 120 };
  const xs = m.atoms.map((a) => a.x), ys = m.atoms.map((a) => a.y);
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  return { x: x0, y: y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
}
/** Clean up anything stored (JSON from the database or an import) into a safe molecule, or null. */
export function cleanMolecule(raw) {
  if (!isMolecule(raw)) return null;
  const atoms = raw.atoms.filter((a) => a && Number.isFinite(a.id) && VALENCE[a.el] && Number.isFinite(a.x) && Number.isFinite(a.y)).slice(0, MAX_ATOMS).map((a) => ({ id: a.id, el: a.el, x: a.x, y: a.y }));
  const ids = new Set(atoms.map((a) => a.id));
  const bonds = raw.bonds.filter((b) => b && ids.has(b.a) && ids.has(b.b) && b.a !== b.b && [1, 2, 3].includes(b.order)).map((b) => ({ a: b.a, b: b.b, order: b.order }));
  return { atoms, bonds };
}
