import { BOND_ENTHALPY } from "../data/chemdata.js";

// Enthalpy-change ESTIMATE of an elementary step from average bond enthalpies (bonds broken - bonds formed).  Estimates only, never measured values.
export function stepEstimate(kind, X) {
  const e = BOND_ENTHALPY;
  if (kind === "hat") return { text: `C–H broken (${e["C-H"]}) − H–${X} formed (${e[`${X}-H`]})`, dH: e["C-H"] - e[`${X}-H`] };
  if (kind === "transfer") return { text: `${X}–${X} broken (${e[`${X}-${X}`]}) − C–${X} formed (${e[X === "Cl" ? "C-Cl" : "Br-C"]})`, dH: e[`${X}-${X}`] - e[X === "Cl" ? "C-Cl" : "Br-C"] };
  if (kind === "fission") return { text: `${X}–${X} broken (${e[`${X}-${X}`]})`, dH: e[`${X}-${X}`] };
  return null;
}
