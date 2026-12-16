import { emptyMolecule, addAtom, bondAtoms, setElement, removeAtom, formula, problems, sameMolecule, cleanMolecule, implicitH, GRID } from "../src/lib/molecule.js";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("  ok  ", m); } else { fail++; console.log("  FAIL", m); } };
// build a chain of n carbons, optional element list
const chain = (els, orders = [], flip = false, ox = 0) => { let m = emptyMolecule(); els.forEach((el, i) => { m = addAtom(m, el, ox + (flip ? (els.length - i) : i) * GRID, (i % 2) * 15); }); for (let i = 0; i < els.length - 1; i++) { const a = m.atoms[i].id, b = m.atoms[i + 1].id; m = bondAtoms(m, a, b); for (let k = 1; k < (orders[i] ?? 1); k++) m = bondAtoms(m, a, b); } return m; };
const ethanol = chain(["C", "C", "O"]); ok(formula(ethanol) === "C2H6O", `ethanol skeleton -> ${formula(ethanol)}`);
const propene = chain(["C", "C", "C"], [1, 2]); ok(formula(propene) === "C3H6", `propene -> ${formula(propene)}`);
const ethyne = chain(["C", "C"], [3]); ok(formula(ethyne) === "C2H2", `ethyne (triple bond) -> ${formula(ethyne)}`);
const acid = chain(["C", "C", "O"], [1, 2]); let acid2 = addAtom(acid, "O", 2 * GRID, 60); acid2 = bondAtoms(acid2, acid2.atoms[1].id, acid2.atoms.at(-1).id); ok(formula(acid2) === "C2H4O2", `ethanoic acid -> ${formula(acid2)}`);
ok(sameMolecule(ethanol, chain(["O", "C", "C"], [], true, 300)), "same molecule drawn the other way round, elsewhere on the page");
ok(!sameMolecule(chain(["C", "C", "O"]), chain(["C", "O", "C"])), "ethanol is not methoxymethane (same atoms, different connection)");
ok(!sameMolecule(chain(["C", "C", "C"], [1, 2]), chain(["C", "C", "C"], [2, 1]) ) === false, "propene drawn with the double bond at either end is the same molecule");
ok(!sameMolecule(chain(["C", "C", "C"], [1, 1]), propene), "propane differs from propene (bond order matters)");
ok(!sameMolecule(chain(["C", "C", "Cl"]), chain(["C", "C", "Br"])), "chloro and bromo differ");
// explicit hydrogens equal implied ones
let eth = chain(["C", "C"]); let withH = eth; const [c1, c2] = eth.atoms.map((a) => a.id); [[c1, -1, 0], [c1, -1, 1], [c1, 0, -1], [c2, 1, 0], [c2, 1, 1], [c2, 0, 2]].forEach(([c, dx, dy], i) => { withH = addAtom(withH, "H", eth.atoms[c === c1 ? 0 : 1].x + dx * GRID, eth.atoms[0].y + dy * GRID + i * 7 + 100 * i); withH = bondAtoms(withH, c, withH.atoms.at(-1).id); });
ok(withH.atoms.length === 8 && formula(withH) === "C2H6" && sameMolecule(withH, eth), "ethane drawn with all six H atoms equals the skeletal ethane");
let over = chain(["C", "C"], [3]); for (const [x, y] of [[0, 80], [60, 80]]) { over = addAtom(over, "C", x, y); over = bondAtoms(over, over.atoms[0].id, over.atoms.at(-1).id); } ok(problems(over).some((p) => /C can only make 4/.test(p)), "five bonds on a carbon is flagged");
let loose = addAtom(ethanol, "N", 300, 300); ok(problems(loose).some((p) => /not joined/.test(p)), "a loose atom is flagged");
ok(problems(emptyMolecule())[0] === "Nothing drawn yet.", "empty drawing says so");
ok(implicitH(ethanol, ethanol.atoms[2]) === 1 && implicitH(ethanol, ethanol.atoms[0]) === 3, "OH has one H, CH3 has three");
// ring: cyclohexane vs hexane
let ring = emptyMolecule(); for (let i = 0; i < 6; i++) ring = addAtom(ring, "C", 100 + 50 * Math.cos(i * Math.PI / 3), 100 + 50 * Math.sin(i * Math.PI / 3)); for (let i = 0; i < 6; i++) ring = bondAtoms(ring, ring.atoms[i].id, ring.atoms[(i + 1) % 6].id);
ok(formula(ring) === "C6H12" && !sameMolecule(ring, chain(["C", "C", "C", "C", "C", "C"])), "cyclohexane is C6H12 and is not hexane");
let ring2 = emptyMolecule(); for (let i = 0; i < 6; i++) ring2 = addAtom(ring2, "C", 400 + 60 * Math.cos(i * Math.PI / 3 + 1), 400 + 60 * Math.sin(i * Math.PI / 3 + 1)); for (let i = 0; i < 6; i++) ring2 = bondAtoms(ring2, ring2.atoms[(i + 2) % 6].id, ring2.atoms[(i + 3) % 6].id);
ok(sameMolecule(ring, ring2), "a ring numbered and drawn differently is still the same ring");
ok(cleanMolecule({ atoms: [{ id: 1, el: "Xx", x: 0, y: 0 }, { id: 2, el: "C", x: 1, y: 1 }], bonds: [{ a: 1, b: 2, order: 1 }, { a: 2, b: 2, order: 1 }] }).bonds.length === 0, "stored junk is cleaned (unknown element, self-bond)");
ok(cleanMolecule("nope") === null && cleanMolecule(null) === null, "non-drawings return null");
const removed = removeAtom(ethanol, ethanol.atoms[1].id); ok(removed.atoms.length === 2 && removed.bonds.length === 0, "removing an atom removes its bonds");
let cyc = bondAtoms(ethanol, ethanol.atoms[0].id, ethanol.atoms[1].id); ok(cyc.bonds.find((b) => b.a === ethanol.atoms[0].id).order === 2, "clicking a bond again makes it double");
console.log(`\nmolecule: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
