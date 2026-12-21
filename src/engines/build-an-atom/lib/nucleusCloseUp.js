import { buildNucleusLayout } from "./nucleusLayout.js";

// Countable magnification: use the original stable slots, choose a radius
// with a little separation between ALL slots, then fit the entire cluster.
// This is a diagram, not a physical packing or a nuclear-radius prediction.
export function nucleusCloseUp(protons, neutrons) {
  const items = buildNucleusLayout(protons, neutrons);
  let minDistance = Infinity;
  for (let i=0;i<items.length;i++) for (let j=i+1;j<items.length;j++) {
    minDistance = Math.min(minDistance, Math.hypot(items[i].x-items[j].x, items[i].y-items[j].y));
  }
  const radius = Math.min(6, minDistance * .44);
  const extent = Math.max(12,...items.map(p=>Math.hypot(p.x,p.y)+radius));
  const bound = extent * 1.15 + 2;
  return {items,radius,bound};
}
