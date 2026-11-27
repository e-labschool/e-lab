// ILLUSTRATIVE face-selectivity investigation (spec 14): how a planar carbocation could give unequal amounts of the two products if one face were shielded (for example
// by an ion pair).  The attack probabilities below are teaching parameters of a toy random model, NOT measured ratios, and they are never shown as numbers.
export const SHIELD_LEVELS = [{ id: "none", label: "Both faces equally open", pLower: 0.5 }, { id: "some", label: "One face partly shielded", pLower: 0.62 }, { id: "strong", label: "One face strongly shielded", pLower: 0.85 }];
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
/** Run `n` independent attacks on the carbocation.  Returns the counts of attack from the open (lower) face and from the shielded (upper) face. */
export function simulateAttacks(level, n = 20, seed = 11) { const L = SHIELD_LEVELS.find((x) => x.id === level) ?? SHIELD_LEVELS[0]; const r = rng(seed); let lower = 0; for (let i = 0; i < n; i += 1) if (r() < L.pLower) lower += 1; return { lower, upper: n - lower, n, level: L.id }; }
export const STABILITY = [
  { id: "methyl", label: "Methyl cation, CH₃⁺", groups: 0 }, { id: "primary", label: "Primary, RCH₂⁺", groups: 1 }, { id: "secondary", label: "Secondary, R₂CH⁺", groups: 2 }, { id: "tertiary", label: "Tertiary, R₃C⁺", groups: 3 },
];
export const STABILITY_NOTES = [
  "More alkyl groups on the positive carbon generally mean a more stable carbocation: alkyl groups donate electron density through the σ framework (inductive effect) and by hyperconjugation with neighbouring C–H and C–C bonds.",
  "This is a qualitative ordering for isolated carbocations. In solution, solvent stabilisation, ion pairing and the leaving group also matter, and resonance (for example allylic or benzylic) can outweigh the count of alkyl groups.",
  "Because the ordering is qualitative, no energy values are given here.",
];
