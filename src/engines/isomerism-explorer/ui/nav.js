// Navigation data.  Exactly TWO primary categories; the side navigation shows the sub-investigations of the selected category only.
// `ready` items are fully implemented; `pending` items are listed transparently as not yet available (no dead buttons: they are not buttons).
export const CATEGORIES = [{ id: "structural", label: "Structural Isomerism" }, { id: "stereo", label: "Stereoisomerism" }];
export const NAV = {
  structural: {
    items: [
      { id: "intro", label: "Start here", sub: "Same formula, same compound?" },
      { id: "chain", label: "Chain Isomerism" },
      { id: "position", label: "Position Isomerism" },
      { id: "functional", label: "Functional Group Isomerism" },
      { id: "ring", label: "Ring–Chain Isomerism" },
    ],
    further: { label: "Further Exploration", items: [{ id: "metamerism", label: "Metamerism" }, { id: "tautomerism", label: "Tautomerism" }] },
    pending: [],
  },
  stereo: {
    items: [
      { id: "conformational", label: "Conformational Isomerism", subs: [{ id: "ethane", label: "Ethane" }, { id: "butane", label: "Butane" }, { id: "cyclohexane", label: "Cyclohexane" }] },
      { id: "geometrical", label: "Geometrical Isomerism", subs: [{ id: "rotation", label: "Single vs double bond" }, { id: "cistrans", label: "Cis / trans" }, { id: "conditions", label: "When is it possible?" }, { id: "ez", label: "E / Z" }, { id: "cyclic", label: "In rings" }] },
      { id: "optical", label: "Optical Isomerism and Chirality", subs: [{ id: "mirror", label: "Mirror images" }, { id: "centres", label: "Find the stereocentres" }, { id: "build", label: "Build a chiral centre" }, { id: "rs", label: "R / S" }, { id: "multi", label: "Several centres, meso" }, { id: "activity", label: "Optical activity" }] },
    ],
    further: null,
    pending: ["Epimers", "Anomers", "Fischer projections", "Haworth projections", "Axial chirality and atropisomerism", "Allenes", "Restricted rotation in biphenyls"],
  },
};
export const DEFAULT_INV = { structural: "intro", stereo: "conformational" };
export const findCategory = (inv) => (Object.keys(NAV).find((c) => NAV[c].items.some((i) => i.id === inv) || NAV[c].further?.items.some((i) => i.id === inv)) ?? "structural");
