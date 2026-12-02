// The Learn list: ONE molecule per button, grouped by class, in a fixed order (the library order), then the naming-challenge activity.
import { CATEGORIES, LIBRARY } from "../data/hydrocarbonLibrary.js";

export const MINE = "__mine"; export const CHALLENGE = "__challenge";
export const LEARN_ITEMS = Object.freeze([
  ...CATEGORIES.flatMap((c) => LIBRARY.filter((m) => m.category === c.id).map((m) => ({ id: m.id, label: m.name, sub: m.common ? `also called ${m.common}` : undefined, group: c.label }))),
  { id: CHALLENGE, label: "Naming challenge", sub: "name a molecule, or build one from its name", group: "Practice" },
]);
/** "Open in Learn" adds the copy of the learner's construction at the top of the list. */
export const learnItems = (hasMine) => (hasMine ? [{ id: MINE, label: "Your construction (copy)", sub: "from Explore", group: "From Explore" }, ...LEARN_ITEMS] : LEARN_ITEMS);
