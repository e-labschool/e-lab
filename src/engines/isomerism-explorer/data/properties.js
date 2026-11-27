// VERIFIED PHYSICAL-PROPERTY DATA.  Only values that were checked against a named reputable reference appear here; a compound with no entry is shown
// with an em dash (never an estimate).  Normal boiling points refer to 1 atm (101.325 kPa).  Each entry records its source so the claim is auditable.
// Conformers have NO boiling point (they are not separately isolable); enantiomers share one entry (identical under achiral conditions).
// Shape: BOILING[id] = { c: degrees Celsius, source: "...", note?: "..." }   (id = library id; stereoisomer ids may share an entry via BOILING_ALIAS)
export const BOILING = {};
export const BOILING_ALIAS = {
  "butan-2-ol-R": "butan-2-ol", "butan-2-ol-S": "butan-2-ol", "2-chlorobutane-R": "2-chlorobutane-c", "2-chlorobutane-S": "2-chlorobutane-c",
  "2-bromobutane-R": "2-bromobutane", "2-bromobutane-S": "2-bromobutane", "lactic-R": "lactic-S", "alanine-R": "alanine-S",
};
export function boilingPoint(id) { const e = BOILING[BOILING_ALIAS[id] ?? id]; return e ?? null; }
const toC = (b) => (b.c !== undefined ? b.c : b.k - 273.15);
const r1 = (x) => Math.sign(x) * Math.round(Math.abs(x) * 10 + 1e-9) / 10;
/** "−11.2 ± 2 °C" (value converted from kelvin where the source gives kelvin), or an em dash when no verified value exists. */
export const fmtBoiling = (id) => { const b = boilingPoint(id); if (!b) return "—"; const c = r1(toC(b)); return `${c < 0 ? "−" : ""}${Math.abs(c)}${b.unc ? ` ± ${b.unc}` : ""} °C`; };
// Values verified by fetching the NIST Chemistry WebBook (SRD 69) phase-change page of the compound (Tboil, "AVG" = average of the cited values):
BOILING["2-methylpropane"] = { k: 262, unc: 2, source: "NIST Chemistry WebBook, SRD 69: isobutane, Tboil = 262 ± 2 K (average of 24 of 25 values)" };
BOILING["but-1-ene"] = { k: 266.8, unc: 0.5, source: "NIST Chemistry WebBook, SRD 69: 1-butene, Tboil = 266.8 ± 0.5 K (average of 15 of 17 values)" };
BOILING["butane"] = { k: 273, unc: 1, source: "NIST Chemistry WebBook, SRD 69: butane (CAS 106-97-8), Tboil = 273 ± 1 K (average of 33 values)" };
