// VERIFIED NAME TABLE: canonical identity key -> verified name.  The keys are COMPUTED from the library graphs (so an equivalent build
// made in the editor, in any atom order, gets the same verified name); the names are the human-checked library names.  The table
// never contains a name for a structure that is not in the library; those are named (or not) by the nomenclature engine only.
import { LIBRARY, libraryGraph } from "./hydrocarbonLibrary.js";
import { canonicalKey } from "../lib/molecularIdentity.js";

const byKey = new Map();
for (const m of LIBRARY) { const k = canonicalKey(libraryGraph(m.id)); if (k && !byKey.has(k)) byKey.set(k, m); }
export const verifiedEntryForKey = (key) => (key ? byKey.get(key) ?? null : null);
export const VERIFIED_COUNT = byKey.size;
export const NAMING_UNAVAILABLE = "Valid construction — automatic naming is not available for this structure yet.";
