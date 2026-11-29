// The model-kit pieces.  A tile is "an atom plus the stick that joins it to the molecule".
export const ORDER_WORD = ["", "single", "double", "triple"];
export const TILES = [
  { id: "c1", el: "C", order: 1, label: "Carbon with a single bond", caption: "C", sub: "single" },
  { id: "c2", el: "C", order: 2, label: "Carbon with a double bond (C=C)", caption: "C=C", sub: "double" },
  { id: "c3", el: "C", order: 3, label: "Carbon with a triple bond (C≡C)", caption: "C≡C", sub: "triple" },
  { id: "h1", el: "H", order: 1, label: "Hydrogen with a single bond", caption: "H", sub: "hydrogen" },
];
export const tilesFor = (mode) => (mode === "manual" ? TILES : TILES.filter((t) => t.el !== "H"));
