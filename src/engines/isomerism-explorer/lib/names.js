// NAME LOOKUP BY IDENTITY.  A structure is named only when its canonical key matches a curated library entry (names are data) or, for acyclic
// alkanes, when Hydrocarbon Studio's nomenclature engine names it (verified by the tests against the library).  Otherwise null: a name is never invented.
import { EXAMPLES } from "../data/examples.js";
import { parseSmiles } from "./smiles.js";
import { canonicalKey } from "./canon.js";
import { enumerateAlkanes } from "./enumerate.js";
import { nameMolecule } from "../../hydrocarbon-studio/lib/nomenclatureEngine.js";
let table = null;
function build() {
  table = new Map();
  for (const e of Object.values(EXAMPLES)) { const k = canonicalKey(parseSmiles(e.smi).graph); if (k && !table.has(k)) table.set(k, e.name); }
  for (let n = 1; n <= 8; n += 1) for (const g of enumerateAlkanes(n)) { const k = canonicalKey(g); if (!table.has(k)) { const r = nameMolecule(g); if (r.supported) table.set(k, r.name); } }
}
export function nameOf(graph) { if (!table) build(); const k = canonicalKey(graph); return k ? table.get(k) ?? null : null; }
export const entryIdByKey = (key) => { for (const e of Object.values(EXAMPLES)) if (canonicalKey(parseSmiles(e.smi).graph) === key) return e.id; return null; };
