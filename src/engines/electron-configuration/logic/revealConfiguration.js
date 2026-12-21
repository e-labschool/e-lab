// Pure reveal projection of a FINAL ground-state configuration, not an
// independent Aufbau calculator. The visual count is the same for every
// representation. Exceptions/ions keep their already-verified occupancies.
import { distributeElectronsInOrbitals, SUBSHELL_LETTERS } from "./buildConfiguration.js";

export function configurationReveal(config, count) {
  const shown = Math.max(0, Math.min(config.electrons, Math.trunc(count) || 0));
  let left = shown;
  const occupations = new Map();
  const filling = config.subshellsFillingOrder.map(s => {
    const electrons = Math.min(s.electrons, left);
    left -= electrons;
    occupations.set(`${s.n}-${s.l}`, electrons);
    return {...s,electrons};
  });
  const rows = config.orbitals.map(s => {
    const electrons = occupations.get(`${s.n}-${s.l}`) ?? 0;
    return {...s,electrons,orbitals:distributeElectronsInOrbitals(s.l,electrons)};
  });
  const shells = [];
  for (const s of filling) if(s.electrons > 0) {
    while(shells.length<s.n) shells.push(0);
    shells[s.n-1] += s.electrons;
  }
  const text = filling.filter(s=>s.electrons>0).map(s=>`${s.n}${SUBSHELL_LETTERS[s.l]}${String(s.electrons).replace(/\d/g,d=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[d])}`).join(" ") || "—";
  const boundaries = [0]; for (const s of config.subshellsFillingOrder) boundaries.push(boundaries.at(-1)+s.electrons);
  const current = filling.findLast(s=>s.electrons>0) ?? null;
  return { shown, rows, shells, text, boundaries, current };
}

// Transition-metal valence highlighting refers to the neutral element's
// ns/(n-1)d manifold, even when its ns subshell is empty in the cation.
export function valenceKeysFor(config) {
  const block = config.element.block;
  const n = (block === "d" || block === "f")
    ? config.element.period
    : Math.max(1,...config.subshellsDisplayOrder.map(s=>s.n));
  return new Set(config.subshellsDisplayOrder.filter(s => {
    if (block === "s" || block === "p") return s.n === n;
    if (block === "d") return (s.n===n && s.l===0)||(s.n===n-1 && s.l===2);
    return (s.n===n && s.l===0)||(s.n===n-1 && s.l===2)||(s.n===n-2 && s.l===3);
  }).map(s=>`${s.n}-${s.l}`));
}
