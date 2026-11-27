// QUALITATIVE energy profiles (spec 21).  Heights are relative, dimensionless and only encode the ORDERING taught qualitatively: no activation energy, rate constant
// or enthalpy is asserted.  The curve is a monotone cubic through minima (integer xi) and maxima (k + 0.5), so the marker is a pure function of the one xi.
import { pchip } from "../../../lib/reactions/pchip.js";

/** Returns { N, points: [{xi, e, kind, label}], curve(xi), peaks: [{xi, label}], minima, rdsStep } for a pathway. */
export function buildProfile(sys, path) {
  const kinds = path.steps.map((s) => s.kind); const pts = []; let e = 0;
  const add = (xi, h, kind, label) => pts.push({ xi, e: h, kind, label });
  const nuc = sys.nuc; const ion = nuc.charge < 0;
  if (sys.mech === "sn2") {
    add(0, 0.0, "min", "Reactants"); add(0.5, 1.0, "ts", "Transition state ‡"); add(1, ion ? -0.25 : -0.1, "min", sys.baseSpec ? "Protonated product" : "Products");
    if (kinds[1] === "proton") { add(1.5, 0.15, "ts", "Proton-transfer transition state ‡"); add(2, -0.4, "min", "Final products"); }
  } else {
    add(0, 0.0, "min", "Reactants"); add(0.5, 1.0, "ts", "First transition state ‡"); add(1, 0.55, "min", "Carbocation intermediate");
    add(1.5, 0.72, "ts", "Second transition state ‡"); add(2, ion ? -0.2 : 0.3, "min", ion ? "Products" : "Protonated product");
    if (kinds[2] === "proton") { add(2.5, 0.42, "ts", "Proton-transfer transition state ‡"); add(3, -0.25, "min", "Final products"); }
  }
  void e; const f = pchip(pts.map((p) => p.xi), pts.map((p) => p.e));
  return { N: path.N, points: pts, curve: (xi) => f(Math.max(0, Math.min(path.N, xi))), peaks: pts.filter((p) => p.kind === "ts"), minima: pts.filter((p) => p.kind === "min"), rdsStep: sys.mech === "sn1" ? 0 : null,
    note: sys.mech === "sn2" ? "One step, one barrier: bond making and bond breaking happen together." : "Two (or three) steps: the carbocation is an intermediate, a real minimum between two barriers. Heights are qualitative." };
}
