// QUALITATIVE orbital sketches (spec 19.5): lobes are ellipsoids placed from the live geometry; they are NOT computed orbitals and carry no energies or coefficients.
// Phase colours (teal = + phase, amber = - phase) are deliberately different from anything used for charge.  Each lobe: { id, orbital, c, dir, half, rad, phase }.
import { add, scale, sub, norm, len, cross } from "../../isomerism-explorer/lib/vec.js";
import { stepIndexAt, localT } from "./geometry.js";

export const PHASE_COLORS = { plus: "#0d9488", minus: "#d97706" };
export const ORBITAL_LABELS = { donor: "Donor orbital: the filled lone-pair orbital on the nucleophile", sigmaStar: "σ* C–X: the empty antibonding orbital, with a node between C and X (phases alternate)", p: "Empty p orbital on the carbocation carbon, above and below the plane" };

/** Which orbitals are meaningful at xi, and where their lobes sit (frame coordinates). `coords` = ctl.frame.coords. */
export function orbitalLobes(sys, path, xi, coords) {
  const k = Math.min(stepIndexAt(path, xi), path.N - 1); const t = localT(path, xi, k); const s = path.steps[k]; const out = []; const C = coords[sys.C];
  const axisDir = (a, b) => norm(sub(coords[b], coords[a]));
  const donor = () => { const N = coords[sys.Nu]; const d = norm(sub(C, N)); out.push({ id: "donor", orbital: "donor", c: add(N, scale(d, 0.55)), dir: d, half: 0.62, rad: 0.38, phase: "plus" }); out.push({ id: "donor-back", orbital: "donor", c: add(N, scale(d, -0.3)), dir: d, half: 0.22, rad: 0.22, phase: "minus" }); };
  const sigma = () => { const X = coords[sys.X]; const d = axisDir(sys.C, sys.X); const L = len(sub(X, C));
    out.push({ id: "sig-back", orbital: "sigmaStar", c: add(C, scale(d, -0.62)), dir: d, half: 0.66, rad: 0.4, phase: "plus" });
    out.push({ id: "sig-mid-c", orbital: "sigmaStar", c: add(C, scale(d, L * 0.3)), dir: d, half: 0.3, rad: 0.26, phase: "minus" });
    out.push({ id: "sig-mid-x", orbital: "sigmaStar", c: add(C, scale(d, L * 0.72)), dir: d, half: 0.34, rad: 0.3, phase: "plus" });
    out.push({ id: "sig-x", orbital: "sigmaStar", c: add(C, scale(d, L + 0.5)), dir: d, half: 0.5, rad: 0.36, phase: "minus" });
    return { node: add(C, scale(d, L * 0.5)), dir: d }; };
  const pLobes = () => { const [a, b, c3] = sys.retained.map((r) => coords[r.id]); let n = norm(cross(sub(b, a), sub(c3, a))); if (n[2] < 0) n = scale(n, -1);
    out.push({ id: "p-up", orbital: "p", c: add(C, scale(n, 0.85)), dir: n, half: 0.85, rad: 0.45, phase: "plus" }); out.push({ id: "p-down", orbital: "p", c: add(C, scale(n, -0.85)), dir: n, half: 0.85, rad: 0.45, phase: "minus" }); };
  let node = null;
  if (s.kind === "sn2") { if (t < 0.85) { donor(); } node = sigma(); }
  else if (s.kind === "ionise") { if (t > 0.94) pLobes(); else node = sigma(); }
  else if (s.kind === "capture") { if (t < 0.4) pLobes(); donor(); }
  return { lobes: out, node, step: k };
}
