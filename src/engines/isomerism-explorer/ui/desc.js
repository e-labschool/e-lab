// Model descriptors: plain mutable objects the 3D stage reads every frame (see scene/MolModel.jsx).
import { newPose } from "../lib/manip.js";
export function makeDesc(key, model, pose = newPose()) { return { key, graph: model.graph, coords: model.coords, pose, model }; }
/** A view of a descriptor with its OWN position at the origin (for stages that show one molecule each); orientation stays shared with the original. */
export function centredView(desc) { return { get key() { return desc.key; }, get graph() { return desc.graph; }, get coords() { return desc.coords; }, get model() { return desc.model; }, pose: { get pos() { return [0, 0, 0]; }, get quat() { return desc.pose.quat; } } }; }
/** Side-by-side poses for several models: no overlap whatever their size (x extent of each model + a gap).  Returns { poses, halfW, halfH }. */
export function layoutRow(models, gap = 1.8) {
  const ext = models.map((m) => { const xs = Object.values(m.coords).map((p) => p[0]); const ys = Object.values(m.coords).map((p) => Math.hypot(p[1], p[2])); return { w: Math.max(...xs) - Math.min(...xs) + 1.2, mid: (Math.max(...xs) + Math.min(...xs)) / 2, h: Math.max(...ys) + 0.6 }; });
  const total = ext.reduce((s, e) => s + e.w, 0) + gap * (ext.length - 1); let x = -total / 2; const poses = [];
  for (const e of ext) { poses.push(newPose([x + e.w / 2 - e.mid, 0, 0])); x += e.w + gap; }
  return { poses, halfW: total / 2 + 0.4, halfH: Math.max(2.2, ...ext.map((e) => e.h)) };
}
/** A second descriptor that reads everything (coordinates, pose) from `desc` live, under its own key: lets two stages (Dual View) show the SAME molecule state. */
export function aliasDesc(desc, key) { return { key, get graph() { return desc.graph; }, get coords() { return desc.coords; }, get model() { return desc.model; }, get pose() { return desc.pose; } }; }
/** Like aliasDesc but with its OWN pose (position / orientation), so the same coordinates can be shown at different places in different stages. */
export function posedAlias(desc, key, pose) { return { key, get graph() { return desc.graph; }, get coords() { return desc.coords; }, get model() { return desc.model; }, pose }; }
