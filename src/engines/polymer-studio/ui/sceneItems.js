import { qrot } from "./view.js";
// Converts a bond-level scene (lib/bondAnim.js, coordinates of the animated model) into overlay primitives in WORLD coordinates (what the stage layer projects), and names the state of a step.
export const worldOf = (pose, p) => qrot(pose.quat, p).map((v, i) => v + pose.pos[i]);
export function overlayFromScene(scene, pose) {
  const W = (p) => worldOf(pose, p); const out = [];
  for (const a of scene.arrows) out.push({ type: "arrow", id: a.id, kind: a.kind, from: W(a.from), to: W(a.to), side: a.side });
  for (const d of scene.dots) out.push({ type: "dot", id: d.id, n: d.n, p: W(d.p), along: d.along.map(W), off: d.off, lift: d.lift });
  for (const l of scene.labels) out.push({ type: "label", id: l.id, p: W(l.p), text: l.text, tone: l.tone, lift: l.lift });
  return out;
}
/** The centre of the bonds that change in a step (world coordinates at t = 0): the camera frames THIS, so the reacting groups stay big even on a long chain. */
export function focusPoint(tr, pose) {
  const c = tr.frameAt(0).coords; const ids = [...(tr.forming ?? []), ...(tr.breaking ?? [])].flat(); const pts = ids.map((id) => c[id]).filter(Boolean); if (!pts.length) return null;
  return worldOf(pose, [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length));
}
export const shiftPose = (pose, w) => (w ? { pos: pose.pos.map((v, i) => v - w[i]), quat: pose.quat } : pose);
export const FOCUS_FIT = { radius: 3.4, halfW: 6 };
/** staged (waiting at t = 0) | playing | paused (0 < t < 1) | done (t = 1) */
export const stepState = (t, playing) => (playing ? "playing" : t >= 0.999 ? "done" : t > 0.001 ? "paused" : "staged");
/** Ghost pairs without the ones that touch a hidden atom. */
export const visibleGhosts = (g, hide) => (!g || !hide?.length ? g : { forming: g.forming.filter((x) => !x.pair.some((id) => hide.includes(id))), breaking: g.breaking.filter((x) => !x.pair.some((id) => hide.includes(id))) });
