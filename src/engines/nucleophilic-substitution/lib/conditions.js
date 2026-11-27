// REACTION CONDITIONS (spec 22).  Choices of substrate / nucleophile / leaving group build a CUSTOM example; solvent class and temperature are QUALITATIVE
// influences explained in words (they never change the geometry and no numbers are attached).  Unsupported combinations are named, with the reason.
import { NUCLEOPHILES, LEAVING_GROUPS } from "../data/species.js";

export const SUBSTRATES = [
  { id: "methyl", label: "Methyl", smiles: "C{X}", cls: "methyl", name: (h) => `${h}methane` },
  { id: "ethyl", label: "Primary (ethyl)", smiles: "CC{X}", cls: "primary", name: (h) => `${h}ethane` },
  { id: "isopropyl", label: "Secondary (2-propyl)", smiles: "CC(C){X}", cls: "secondary", name: (h) => `2-${h}propane` },
  { id: "tbutyl", label: "Tertiary (tert-butyl)", smiles: "CC(C)(C){X}", cls: "tertiary", name: (h) => `2-${h}-2-methylpropane` },
  { id: "chiral3", label: "Tertiary, chiral (3-methylhexyl)", smiles: "CCC[C@](C)({X})CC", cls: "tertiary", chiral: true, name: (h) => `3-${h}-3-methylhexane (one enantiomer)` },
  { id: "sec2bu", label: "Secondary, chiral (2-butyl)", smiles: "C[C@H]({X})CC", cls: "secondary", chiral: true, name: (h) => `(S)-2-${h}butane` },
];
export const SOLVENTS = [
  { id: "water", label: "Water", cls: "protic" }, { id: "ethanol", label: "Ethanol", cls: "protic" },
  { id: "acetone", label: "Acetone", cls: "aprotic" }, { id: "dmso", label: "DMSO", cls: "aprotic" },
];
export const TEMPS = [{ id: "low", label: "Lower" }, { id: "room", label: "Room temperature" }, { id: "high", label: "Higher" }];
export const NUC_IDS = Object.keys(NUCLEOPHILES); export const LG_IDS = Object.keys(LEAVING_GROUPS);

/** Is (mech, substrate, nucleophile) offered?  ok:false => the reason is shown instead of building the example. */
export function supportCheck(mech, subId) {
  const s = SUBSTRATES.find((x) => x.id === subId); if (!s) return { ok: false, reason: "Unknown substrate." };
  if (mech === "sn1" && s.cls !== "tertiary") return { ok: false, reason: `${s.label} substrates form carbocations that are too unstable for this model to present as an SN1 pathway. Try a tertiary substrate, or use the SN2 tab.` };
  if (mech === "sn2" && s.cls === "tertiary") return { ok: true, noPathway: true, note: "Tertiary: the backside is blocked, so the nucleophile can be dragged but no SN2 pathway is offered." };
  return { ok: true };
}
export const customId = (mech, sub, nuc, lg) => `custom|${mech}|${sub}|${nuc}|${lg}`;
export function customExample(id) {
  const [tag, mech, sub, nuc, lg] = id.split("|"); if (tag !== "custom") return null; const s = SUBSTRATES.find((x) => x.id === sub); const n = NUCLEOPHILES[nuc]; const L = LEAVING_GROUPS[lg]; if (!s || !n || !L || (mech !== "sn1" && mech !== "sn2")) return null;
  const chk = supportCheck(mech, sub); if (!chk.ok) return null;
  return { id, mech, label: `${s.name(L.halo)} + ${n.name} (custom)`, substrate: s.smiles.replace("{X}", lg), nuc, lg, substrateName: s.name(L.halo), productName: "the substitution product", chiral: !!s.chiral, noPathway: !!chk.noPathway, custom: true, note: "Built from the Conditions menu." };
}
/** Qualitative reading of the conditions.  Returns { lean, notes[] } -- wording is hedged; nothing numeric. */
export function adviceFor({ mech, subId, nuc, solvent, temp }) {
  const s = SUBSTRATES.find((x) => x.id === subId); const sol = SOLVENTS.find((x) => x.id === solvent); const n = NUCLEOPHILES[nuc]; const notes = [];
  if (sol.cls === "protic") notes.push(mech === "sn1" ? "A polar protic solvent tends to favour SN1: it stabilises the carbocation and the leaving group through ion–dipole interactions and hydrogen bonding." : "A polar protic solvent hydrogen-bonds to an anionic nucleophile, which tends to make it less reactive, so SN2 is usually slower than in a polar aprotic solvent.");
  else notes.push(mech === "sn2" ? "A polar aprotic solvent solvates cations well but leaves an anionic nucleophile relatively bare, which tends to speed up SN2." : "A polar aprotic solvent stabilises carbocations less well than a protic one, so SN1 tends to be less favoured.");
  if (n.charge < 0 && mech === "sn1") notes.push("A strong anionic nucleophile favours attack on the substrate itself (SN2 or elimination) over waiting for a carbocation; this SN1 view is conceptual.");
  if (n.charge === 0 && mech === "sn2") notes.push("A neutral nucleophile is usually a weaker nucleophile, so SN2 tends to be slower than with its anion.");
  notes.push(temp === "high" ? "Higher temperature generally speeds up every step; it also tends to make elimination (not modelled here) more competitive." : temp === "low" ? "Lower temperature generally slows every step." : "Room temperature is the reference condition.");
  let lean = "either"; if (s.cls === "methyl" || s.cls === "primary") lean = "sn2"; else if (s.cls === "tertiary") lean = "sn1";
  return { lean, notes, cls: s.cls };
}
