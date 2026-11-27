// SPECIES DATA of the Nucleophilic Substitution simulation: nucleophiles, leaving groups and bond-length tables.
// Geometry here is an IDEALISED EDUCATIONAL model (standard textbook bond lengths and angles), NOT an optimised or measured structure.
// Each nucleophile carries two small local geometries in its BODY FRAME (nucleophilic atom at the origin, +z = the direction of the donated electron
// pair, i.e. towards the carbon being attacked):  `free` (the isolated species) and `bonded` (the same atoms once the nucleophilic atom has formed its
// new bond to carbon at +z).  The reaction engine interpolates DIRECTION and LENGTH between the two (never raw Cartesian lerp), so every O-H / N-H bond
// keeps its length while the group relaxes.  `charge` is the formal charge of the species; the nucleophilic atom's charge rises by +1 on bonding.
const D2R = Math.PI / 180;
const dir = (polarDeg, azDeg, len) => { const t = polarDeg * D2R; const f = azDeg * D2R; return [len * Math.sin(t) * Math.cos(f), len * Math.sin(t) * Math.sin(f), len * Math.cos(t)]; };

export const NUCLEOPHILES = Object.freeze({
  hydroxide: { id: "hydroxide", name: "hydroxide ion", formula: "OH⁻", attackText: "HO", charge: -1, nucAtom: "n1", nucEl: "O", product: "alcohol",
    atoms: [{ id: "n1", el: "O", charge: -1 }, { id: "n2", el: "H", charge: 0 }], bonds: [["n1", "n2", 1]],
    free: { n1: [0, 0, 0], n2: [0, 0, -0.96] }, bonded: { n1: [0, 0, 0], n2: dir(108.5, 0, 0.96) },
    lonePairsFree: 3, bondLength: 1.43, note: "The oxygen atom donates one of its three lone pairs." },
  water: { id: "water", name: "water", formula: "H₂O", attackText: "H₂O", charge: 0, nucAtom: "n1", nucEl: "O", product: "oxonium",
    atoms: [{ id: "n1", el: "O", charge: 0 }, { id: "n2", el: "H", charge: 0 }, { id: "n3", el: "H", charge: 0 }], bonds: [["n1", "n2", 1], ["n1", "n3", 1]],
    free: { n1: [0, 0, 0], n2: dir(127.75, 0, 0.96), n3: dir(127.75, 180, 0.96) }, bonded: { n1: [0, 0, 0], n2: dir(109.5, 58.5, 0.97), n3: dir(109.5, -58.5, 0.97) },
    lonePairsFree: 2, bondLength: 1.50, note: "Neutral nucleophile: oxygen donates one of its two lone pairs and becomes positively charged." },
  ammonia: { id: "ammonia", name: "ammonia", formula: "NH₃", attackText: "H₃N", charge: 0, nucAtom: "n1", nucEl: "N", product: "ammonium",
    atoms: [{ id: "n1", el: "N", charge: 0 }, { id: "n2", el: "H", charge: 0 }, { id: "n3", el: "H", charge: 0 }, { id: "n4", el: "H", charge: 0 }],
    bonds: [["n1", "n2", 1], ["n1", "n3", 1], ["n1", "n4", 1]],
    free: { n1: [0, 0, 0], n2: dir(111.9, 0, 1.01), n3: dir(111.9, 120, 1.01), n4: dir(111.9, 240, 1.01) },
    bonded: { n1: [0, 0, 0], n2: dir(109.5, 0, 1.02), n3: dir(109.5, 120, 1.02), n4: dir(109.5, 240, 1.02) }, lonePairsFree: 1, bondLength: 1.47, note: "Neutral nucleophile: nitrogen donates its lone pair and becomes positively charged." },
  cyanide: { id: "cyanide", name: "cyanide ion", formula: "CN⁻", attackText: "NC", charge: -1, nucAtom: "n1", nucEl: "C", product: "nitrile",
    atoms: [{ id: "n1", el: "C", charge: -1 }, { id: "n2", el: "N", charge: 0 }], bonds: [["n1", "n2", 3]],
    free: { n1: [0, 0, 0], n2: [0, 0, -1.16] }, bonded: { n1: [0, 0, 0], n2: [0, 0, -1.16] }, lonePairsFree: 1, bondLength: 1.46, note: "Carbon is the attacking atom (a nitrile forms, extending the carbon chain)." },
});

/** The base that takes a proton after a neutral nucleophile has attacked (a second molecule of the same kind in solution): same body geometry. */
export const BASE_OF = Object.freeze({ water: "water", ammonia: "ammonia" });
export const PROTON_ACCEPTOR = Object.freeze({
  water: { name: "water", conj: "oxonium ion", conjFormula: "H₃O⁺", el: "O" },
  ammonia: { name: "ammonia", conj: "ammonium ion", conjFormula: "NH₄⁺", el: "N" },
});

/** Leaving groups: C-X length in the reactant (educational standard values) and names. */
export const LEAVING_GROUPS = Object.freeze({
  I: { el: "I", name: "iodide ion", halo: "iodo", bondLength: 2.14 },
  Br: { el: "Br", name: "bromide ion", halo: "bromo", bondLength: 1.94 },
  Cl: { el: "Cl", name: "chloride ion", halo: "chloro", bondLength: 1.77 },
});
