import radicals from "./radicals.js";
import nucleophilic from "./nucleophilic.js";
import electrophilic from "./electrophilic.js";
// Master decks. Bundled for now; they move to the database (with access control) when the security phase happens.
export const MASTER_DECKS = [radicals, nucleophilic, electrophilic];
export const masterById = (id) => MASTER_DECKS.find((d) => d.id === id) ?? null;
