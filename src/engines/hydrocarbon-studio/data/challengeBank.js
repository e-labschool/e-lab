// Challenge bank (spec section 47): only molecules that have a VERIFIED answer (the library name) and can be built in the editor.
import { libraryEntry } from "./hydrocarbonLibrary.js";

export const LEVELS = Object.freeze([
  { id: 1, label: "Level 1", title: "Basic hydrocarbons", ids: ["methane", "ethane", "propane", "butane", "pentane", "ethene", "ethyne"] },
  { id: 2, label: "Level 2", title: "Simple branching and unsaturation", ids: ["2-methylpropane", "2-methylbutane", "but-1-ene", "but-2-ene", "pent-2-yne"] },
  { id: 3, label: "Level 3", title: "Multiple substituents", ids: ["3-methylpentane", "2,2-dimethylbutane", "2,3-dimethylbutane", "3-ethylpentane", "3-methylbut-1-ene"] },
  { id: 4, label: "Level 4", title: "Cyclic and aromatic structures", ids: ["cyclopentane", "cyclohexane", "methylcyclohexane", "methylbenzene", "ethylbenzene", "1,2-dimethylbenzene", "1,3-dimethylbenzene", "1,4-dimethylbenzene"] },
]);
export const levelById = (id) => LEVELS.find((l) => l.id === id) ?? LEVELS[0];
export const challengeItems = (levelId) => levelById(levelId).ids.map((id) => libraryEntry(id)).filter(Boolean);
