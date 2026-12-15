import { getLiveSimulations } from "../data/simulationCatalogue.js";
import { getAllConcepts } from "../data/concepts/index.js";

/** Round DOWN to a clean step so the page never over-claims: 27 -> "25+", 31 -> "30+". */
export function floorPlus(n, step = 5) {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < step) return String(n);
  return `${Math.floor(n / step) * step}+`;
}

/** Shown for now (held at 20+). Set to null to go back to the automatic count (currently 35+). */
export const SIMS_LABEL_OVERRIDE = "20+";

/** Counts read from the real data, so the welcome page grows by itself as simulations and concepts are published. */
export function welcomeStats() {
  const sims = getLiveSimulations().length;
  const concepts = getAllConcepts().length;
  return { sims, simsLabel: SIMS_LABEL_OVERRIDE ?? floorPlus(sims), concepts, conceptsLabel: floorPlus(concepts) };
}
