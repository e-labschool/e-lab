// SHARED "BondElectrons" MODEL: the TWO bonding electrons of ONE bond, drawn as two big dots ON the bond and animated when the bond breaks (or, run backwards, forms).
// Pure maths (3D positions; the 2D mechanism figure calls it with z = 0), shared by every organic reaction simulation so 2D and 3D always agree.
//
//   homolytic   t: 0 -> 1   the two dots start side by side at the bond centre, then SEPARATE: one travels to each atom (one electron each: two radicals)
//   heterolytic t: 0 -> 1   both dots travel TOGETHER (as a pair) to ONE atom `to` ("a" | "b"): that atom keeps the pair (lone pair, charge -), the other is left with +
// Forming a bond is the same animation played backwards (pass t = 1 - progress).  Dot 0 is always amber, dot 1 always blue, so the two electrons stay distinguishable
// by colour AND by position (dot 0 is on the A side of the pair, dot 1 on the B side).
export const BE_COLORS = ["#f59e0b", "#2563eb"];
export const BE_NAMES = ["amber electron", "blue electron"];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = (a) => Math.hypot(a[0], a[1], a[2]); const unit = (a) => { const l = len(a) || 1; return mul(a, 1 / l); }; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Dot radius for a bond of length L (dot diameter = 0.22 L, clamped so the dots stay readable from the back of a classroom but never swamp a long bond). */
export const dotRadius = (L) => Math.max(0.12, Math.min(0.2, 0.11 * L));

/**
 * State of the two electrons of the bond A-B at progress t.
 *   A, B   atom centres [x, y, z]            rA, rB  drawn radii of the two atoms (the dots rest just outside them)      t  0 (intact) .. 1 (broken)
 *   mode   "homolytic" | "heterolytic"        to      heterolytic only: which atom takes the pair ("a" | "b")            view  the camera's forward direction (the arriving pair sits side by side ACROSS the bond in the screen plane; default [0,0,-1])
 * Returns { stage: "intact" | "separating" | "separated", mode, to, t, radius, dots: [{ id: 0 | 1, pos, color, atom: "a" | "b" | null }], charges: { a, b } }.
 * `atom` is the atom a dot belongs to once it has arrived (null while it is on the bond); `charges` is the formal charge change of each atom after the fission.
 */
export function bondElectronState({ A, B, mode = "homolytic", to = "b", t = 0, rA = 0.4, rB = 0.4, view = [0, 0, -1] }) {
  const L = len(sub(B, A)) || 1; const u = unit(sub(B, A)); const R = dotRadius(L); const s = smooth(t);
  const lo = rA; const hi = L - rB; const mid = Math.max(lo, Math.min(hi, (lo + hi) / 2)); const d0 = R * 1.05; // on the bond: touching, side by side along the axis, centred
  let perp = cross(u, view); if (len(perp) < 0.2) perp = cross(u, [0, 1, 0]); perp = unit(perp);
  const onAxis = (x) => add(A, mul(u, x)); const start = [onAxis(mid - d0), onAxis(mid + d0)];
  let end; let atoms;
  if (mode === "heterolytic") { const atTo = to === "a" ? onAxis(lo + R * 0.15) : onAxis(hi - R * 0.15); const side = mul(perp, R * 1.1); end = [add(atTo, mul(side, -1)), add(atTo, side)]; if (to === "a") end = [end[1], end[0]]; atoms = [to, to]; }
  else { end = [onAxis(lo + R * 0.15), onAxis(hi - R * 0.15)]; atoms = ["a", "b"]; }
  const stage = t <= 0.001 ? "intact" : t >= 0.999 ? "separated" : "separating";
  const dots = [0, 1].map((i) => ({ id: i, pos: add(start[i], mul(sub(end[i], start[i]), s)), color: BE_COLORS[i], atom: stage === "separated" ? atoms[i] : null }));
  const charges = mode === "heterolytic" ? (stage === "separated" ? { a: to === "a" ? -1 : 1, b: to === "b" ? -1 : 1 } : { a: 0, b: 0 }) : { a: 0, b: 0 };
  return { stage, mode, to: mode === "heterolytic" ? to : null, t, radius: R, dots, charges };
}
