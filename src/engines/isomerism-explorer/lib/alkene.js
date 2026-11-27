import { parseSmiles } from "./smiles.js";
import { modelFromParsed } from "./model.js";
import { ezLabel, relationship, stereoDoubleBonds, doubleBondEnds } from "./stereo.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { BUILDER_GROUPS } from "../data/geometrical.js";

// ALKENE BUILDER logic (pure): choose the two groups on each double-bonded carbon.  The structure is built as a real graph, both arrangements of the groups
// are embedded in 3D, and compared by stereo identity: geometrical isomerism is DERIVED, never assumed from "there is a double bond".
const groupOf = (id) => BUILDER_GROUPS.find((x) => x.id === id);
export function buildAlkene(ids) {
  const br = (a, b) => [a, b].map((i) => groupOf(i).smi).filter(Boolean).map((x) => `(${x})`).join("");
  const smi = `C${br(ids[0], ids[1])}=C${br(ids[2], ids[3])}`; const parsed = parseSmiles(smi); const g = parsed.graph;
  const first = g.atoms.find((a) => a.el === "C"); const db = g.bonds.find((b) => b.order === 2 && (b.a === first.id || b.b === first.id)); const sub = (e, o) => neighbours(g, e).map((n) => n.other).filter((x) => x !== o)[0];
  const x = sub(db.a, db.b); const y = sub(db.b, db.a);
  const mk = (sy) => modelFromParsed({ ...parsed, dbl: { [db.id]: { a: db.a, b: db.b, sides: { [x]: 1, [y]: sy } } } });
  const m1 = mk(1); const m2 = mk(-1); const possible = stereoDoubleBonds(g).includes(db.id); const ends = doubleBondEnds(g, db.id);
  const rel = relationship(m1.graph, m1.coords, m2.graph, m2.coords);
  return { smi, graph: g, bond: db, models: [m1, m2], possible, ends, rel, labels: [m1, m2].map((m) => (possible ? ezLabel(m.graph, m.coords, db.id) : null)) };
}
