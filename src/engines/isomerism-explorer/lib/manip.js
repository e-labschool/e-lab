// WHOLE-MOLECULE MANIPULATION (rotation and translation of a molecule as a rigid body).  This is NOT camera movement and NOT internal bond rotation:
// the molecule's pose changes, its coordinates, configuration and conformation do not.  Pure maths on quaternions / vectors; the camera basis is
// supplied by the stage (right / up / forward unit vectors in world space).
import { add, qAxisAngle, qMul, qNorm, qRotate, scale, norm, cross } from "./vec.js";
export const newPose = (pos = [0, 0, 0], quat = [0, 0, 0, 1]) => ({ pos: [...pos], quat: [...quat] });
/** Trackball-style rotation: a horizontal drag turns the molecule about the screen-vertical axis, a vertical drag about the screen-horizontal axis. */
export function dragRotate(quat, dx, dy, basis, speed = 0.011) { return qNorm(qMul(qAxisAngle(basis.up, dx * speed), qMul(qAxisAngle(basis.right, dy * speed), quat))); }
/** Rotation about a world axis by `deg` (the optional X / Y / Z controls). */
export const rotateAxis = (quat, axis, deg) => qNorm(qMul(qAxisAngle(axis, (deg * Math.PI) / 180), quat));
export const WORLD_AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
/** Translation from a drag: "free" moves in the screen plane, "depth" along the view direction, "x" / "y" / "z" along a world axis (projected on the screen). */
export function dragMove(pos, dx, dy, basis, mode = "free") {
  const k = basis.worldPerPixel ?? 0.01; const screen = add(scale(basis.right, dx * k), scale(basis.up, -dy * k));
  if (mode === "free") return add(pos, screen);
  if (mode === "depth") return add(pos, scale(basis.forward, -dy * k * 1.5));
  const ax = WORLD_AXES[mode]; if (!ax) return pos;
  const sx = ax[0] * basis.right[0] + ax[1] * basis.right[1] + ax[2] * basis.right[2]; const sy = ax[0] * basis.up[0] + ax[1] * basis.up[1] + ax[2] * basis.up[2]; // screen direction of the axis
  const t = (dx * sx - dy * sy) * k / Math.max(0.15, sx * sx + sy * sy); return add(pos, scale(ax, t));
}
/** World position of a local point of a posed molecule. */
export const toWorld = (pose, p) => add(pose.pos, qRotate(pose.quat, p));
/** All local coordinates in world space. */
export function worldCoords(coords, pose) { const out = {}; for (const id of Object.keys(coords)) out[id] = toWorld(pose, coords[id]); return out; }
export { norm, cross };
