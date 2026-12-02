// ELECTRON OVERLAYS (conceptual accounting, spec 23).  Markers are NOT classical electrons following trajectories: they show where the bonding pairs, lone pairs and
// unpaired electrons are ALLOCATED, computed every frame from the real atom coordinates so they stay attached while a molecule is rotated.  During an elementary
// step the electrons that change role travel along the same single-electron movements that the fishhook arrows show.
//   layout: a halogen-like atom (0 or 1 bond) has four tetrahedral slots; slot 0 points along the bond (or along the FORMER bond after fission); a carbon radical
//   carries its unpaired electron on the axis of the singly occupied p orbital.
import { lonePairsR } from "../../../lib/reactions/radical.js";
import { neighbours } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { qRotate, add, sub, scale, norm, len, dot, cross, rotate } from "../../isomerism-explorer/lib/vec.js";
import { radicalAxis } from "./geom.js";
import { BALL_R } from "../data/chemdata.js";

const TC = -1 / 3; const TS = Math.sqrt(8) / 3; // cos / sin of the tetrahedral angle 109.47 deg
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const radius = (el) => BALL_R[el] ?? 0.4;
const perpTo = (a, ref) => { let p = sub(ref, scale(a, dot(ref, a))); if (len(p) < 0.25) p = sub([0, 0, 1], scale(a, a[2])); if (len(p) < 0.25) p = sub([1, 0, 0], scale(a, a[0])); return norm(p); };
const slotDirs = (axis, ref) => { const p = perpTo(axis, ref); const out = [axis]; for (let k = 0; k < 3; k += 1) out.push(norm(add(scale(axis, TC), scale(rotate(p, axis, (k * 2 * Math.PI) / 3), TS)))); return out; };

/** Reference vectors per atom: the pose of its body (free) or the scene axes (engaged). */
function refOf(scene, id) { const b = scene.bodyOfAtom(id); return b ? qRotate(b.quat, [0, 1, 0]) : [0, 1, 0]; }
function slot0Of(scene, id, coords, g) {
  const nb = neighbours(g, id); if (nb.length) return norm(sub(coords[nb[0].other], coords[id]));
  const b = scene.bodyOfAtom(id); if (b?.slots?.[id]) return norm(qRotate(b.quat, b.slots[id])); return b ? norm(qRotate(b.quat, [0, 0, 1])) : [0, 0, 1];
}
/** Position of the k-th electron "site" of an atom: kind "unpaired" | "lone" (index i = 0..) for the graph `g` (reactant or product) at the current coordinates. */
export function sitePos(scene, id, kind, g, coords, i = 0) {
  const a = g.atoms.find((x) => x.id === id); const R = radius(a.el) + 0.2; const nb = neighbours(g, id);
  if (a.el === "C" && kind === "unpaired" && nb.length === 3) { const ax = radicalAxis(coords, id, nb.map((n) => n.other)); return add(coords[id], scale(ax, 0.72)); }
  const axis = slot0Of(scene, id, coords, g); const slots = slotDirs(axis, refOf(scene, id)); const hasBond = nb.length > 0; let idx = 0;
  if (kind === "unpaired") idx = hasBond ? 1 : 0; else idx = hasBond ? 1 + i : (a.rad ? 1 + i : i);
  return add(coords[id], scale(slots[Math.min(3, idx)] ?? axis, R));
}
const pairOffset = (a, b, coords, scene) => { const d = norm(sub(coords[b], coords[a])); return scale(perpTo(d, refOf(scene, a)), 0.1); };
const mid = (a, b, coords) => scale(add(coords[a], coords[b]), 0.5);

/** All markers: [{ id, kind: "bond" | "lone" | "unpaired" | "moving", pos, atom? }] for the scene as displayed now. */
export function electronMarkers(scene) {
  const f = scene.frame; const g = scene.displayGraph(); const co = f.coords; const out = []; const skipBond = new Set(); const skipUnpaired = new Set();
  scene.cxs.forEach((e, ci) => { const fi = f.cxs[ci]; if (!fi || e.xi <= 0.001 || e.xi >= 0.999) return; const cx = e.cx; const gp = fi.g;
    for (const br of cx.step.breaking ?? []) skipBond.add(key(br.a, br.b)); for (const [a, b] of cx.step.forming ?? []) skipBond.add(key(a, b));
    cx.moves.forEach((m, mi) => { const s0 = m.from.type === "bond" ? add(mid(m.from.a, m.from.b, co), scale(pairOffset(m.from.a, m.from.b, co, scene), (m.end ?? m.to.atom) === (m.from.a < m.from.b ? m.from.a : m.from.b) ? 1 : -1)) : sitePos(scene, m.from.atom, "unpaired", cx.graph, co);
      let d0;
      if (m.to.type === "bond") d0 = add(mid(m.to.a, m.to.b, co), scale(pairOffset(m.to.a, m.to.b, co, scene), m.end === (m.to.a < m.to.b ? m.to.a : m.to.b) ? 1 : -1));
      else if (m.kind === "full") d0 = sitePos(scene, m.to.atom, "lone", e.product, co, 0); else d0 = sitePos(scene, m.to.atom, "unpaired", e.product, co);
      if (m.from.type === "radical") skipUnpaired.add(m.from.atom); if (m.to.type === "atom" && m.kind !== "full") skipUnpaired.add(m.to.atom);
      if (m.from.type === "bond") { skipUnpaired.add(m.from.a); skipUnpaired.add(m.from.b); } if (m.kind === "full") skipUnpaired.add(m.to.atom);
      const t = Math.min(1, Math.max(0, (gp - 0.0) / 1)); const s = t * t * (3 - 2 * t); const p = add(s0, scale(sub(d0, s0), s)); if (m.kind === "full") { const o = pairOffset(m.from.a, m.from.b, co, scene); out.push({ id: `mv${ci}-${mi}a`, kind: "moving", pos: add(p, scale(o, 0.6)), atom: null, full: true, c: 0, ci, fromBond: m.from.type === "bond" }, { id: `mv${ci}-${mi}b`, kind: "moving", pos: sub(p, scale(o, 0.6)), atom: null, full: true, c: 1, ci, fromBond: m.from.type === "bond" }); } else out.push({ id: `mv${ci}-${mi}`, kind: "moving", pos: p, atom: null, full: false, ci, fromBond: m.from.type === "bond", c: m.from.type === "bond" ? ((m.end ?? m.to.atom) === (m.from.a < m.from.b ? m.from.a : m.from.b) ? 0 : 1) : 0 }); }); });
  const live = new Map(f.bonds.map((b) => [key(b.a, b.b), b]));
  for (const [k, b] of live) { if (skipBond.has(k) || b.p < 0.999 || b.forming) continue; const [a, c] = k.split("|"); const m = mid(a, c, co); const o = pairOffset(a, c, co, scene); out.push({ id: `bp-${k}-0`, kind: "bond", pos: add(m, o), c: 0 }, { id: `bp-${k}-1`, kind: "bond", pos: sub(m, o), c: 1 }); }
  // an electron keeps its colour after a fission: the two bonding electrons are orange and blue, so after homolysis each atom holds one colour and after heterolysis one atom holds both
  const done = scene.cxs.filter((e) => e.cx.kind === "fission" && e.xi >= 0.999); const unpairedC = {}; const heteroTo = new Set();
  for (const e of done) { if (e.cx.spec.mode === "heterolytic") heteroTo.add(e.cx.spec.to); else e.cx.sites.forEach((id, i) => { unpairedC[id] = i; }); }
  for (const a of g.atoms) {
    const nb = neighbours(g, a.id); const lp = a.el === "H" ? 0 : lonePairsR(g, a.id); const R = radius(a.el) + 0.2;
    if (lp > 0) { const axis = slot0Of(scene, a.id, co, g); const slots = slotDirs(axis, refOf(scene, a.id)); const start = nb.length ? 1 : a.rad ? 1 : 0;
      for (let i = 0; i < lp; i += 1) { const d = slots[Math.min(3, start + i)]; const c = add(co[a.id], scale(d, R)); const o = scale(perpTo(d, refOf(scene, a.id)), 0.1); const fresh = heteroTo.has(a.id) && i === lp - 1; out.push({ id: `lp-${a.id}-${i}-0`, kind: "lone", pos: add(c, o), atom: a.id, ...(fresh ? { c: 0 } : {}) }, { id: `lp-${a.id}-${i}-1`, kind: "lone", pos: sub(c, o), atom: a.id, ...(fresh ? { c: 1 } : {}) }); } }
    if ((a.rad ?? 0) > 0 && !skipUnpaired.has(a.id)) out.push({ id: `ue-${a.id}`, kind: "unpaired", pos: sitePos(scene, a.id, "unpaired", g, co), atom: a.id, ...(unpairedC[a.id] != null ? { c: unpairedC[a.id] } : {}) });
  }
  return out;
}
/** Curved-arrow descriptions in world coordinates for the engaged complexes (and for a step at rest): fishhook (one electron) or full-headed (a pair). */
export function arrowSpecs(scene) {
  const f = scene.frame; const co = f.coords; const res = [];
  scene.cxs.forEach((e, ci) => { const cx = e.cx; cx.moves.forEach((m, mi) => {
    const from = m.from.type === "bond" ? mid(m.from.a, m.from.b, co) : sitePos(scene, m.from.atom, "unpaired", cx.graph, co);
    let to; if (m.to.type === "bond") to = mid(m.to.a, m.to.b, co); else if (m.kind === "full") to = sitePos(scene, m.to.atom, "lone", e.product, co, 0); else to = sitePos(scene, m.to.atom, "unpaired", e.product, co);
    res.push({ id: `arrow${ci}-${mi}`, kind: m.kind, from, to, text: m.text, electrons: m.electrons, cx: ci }); }); });
  return res;
}

/**
 * The bonds whose TWO bonding electrons are drawn by the shared <BondElectrons/> (shared-3d): the breaking bond of every engaged step (homolytic fission, heterolytic fission, the C-H /
 * X-X bond of a propagation step), the forming bond of a recombination run backwards (the two electrons come together), and the bond that broke in the LAST completed step (dots stay beside
 * the atoms).  Returns [{ id, A, B, mode, to: "a" | "b", t, rA, rB, atoms: [a, b], kind }] in world coordinates.
 */
export function bondElectronBonds(scene) {
  const f = scene.frame; const co = f.coords; const out = []; const R = (id) => radius(scene.attrs(id)?.el ?? "C"); const engaged = new Set();
  const mk = (id, a, b, mode, toId, t, kind, ci = null) => { const A = co[a]; const B = co[b]; if (!A || !B) return; out.push({ id, ci, A, B, mode: mode ?? "homolytic", to: toId === a ? "a" : "b", t, rA: R(a), rB: R(b), atoms: [a, b], kind }); };
  scene.cxs.forEach((e, ci) => { const fi = f.cxs[ci]; if (!fi) return; const gp = Math.max(0, Math.min(1, fi.g ?? e.xi)); const st = e.cx.step;
    for (const br of st.breaking ?? []) { mk(`brk${ci}-${br.a}-${br.b}`, br.a, br.b, br.mode, br.to, gp, e.cx.kind, ci); engaged.add(br.a); engaged.add(br.b); }
    if (e.cx.kind === "recombine" && e.xi > 0.001 && e.xi < 0.999) for (const [a, b] of st.forming ?? []) mk(`frm${ci}-${a}-${b}`, a, b, "homolytic", null, 1 - gp, e.cx.kind, ci); });
  const last = scene.events.at(-1);
  if (last?.step?.breaking && !scene.cxs.length) for (const br of last.step.breaking) { if (!engaged.has(br.a) && co[br.a] && co[br.b]) mk(`done-${last.seq}-${br.a}-${br.b}`, br.a, br.b, br.mode, br.to, 1, last.kind); }
  return out;
}
