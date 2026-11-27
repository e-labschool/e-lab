// 2D LAYOUT for the fully displayed and skeletal formulas.  Both are generated from the graph by one placement engine:
//   displayed: right-angle (orthogonal) layout, every C and H labelled, every bond drawn (C-H too); a child that would collide with
//              something already placed is pushed outward (longer bond) until it fits, so labels and bonds never overlap.
//   skeletal:  line-angle layout, carbons implied at vertices and ends, hydrogens omitted; zig-zag chains, 120 deg at branch points,
//              90 deg cross at quaternary carbons, 180 deg at sp carbons.
// Rings are regular polygons (benzene gets an aromatic circle, not alternating double bonds).  Output is pure data in "math"
// coordinates (y up, bond = 1.0); the SVG components flip y and scale.
import { elementOf, getAtom, neighbours, monocycle, components, heavyNeighbours } from "./molecularGraph.js";
import { nameMolecule } from "./nomenclatureEngine.js";
import { backbone } from "./backbone.js";
import { remainingValency } from "./valencyValidator.js";
import { hybridisation } from "./geometryEngine.js";

const rad = (d) => (d * Math.PI) / 180;
const LENGTHS = [1, 1.3, 1.6, 1.95, 2.3, 2.7, 3.1, 3.6];

export function layoutFormula(g, style, naming = null) {
  const skeletal = style === "skeletal"; const minD = skeletal ? 0.6 : 0.86;
  const r = naming ?? nameMolecule(g); const comps = components(g);
  const visible = (id) => !skeletal || elementOf(g, id) !== "H";
  const out = { style, atoms: [], bonds: [], rings: [], stubs: [], bbox: null, singleCarbon: false };
  let xOff = 0;
  const carbonsOnly = g.atoms.filter((a) => a.el === "C").length;
  if (skeletal && carbonsOnly === 1 && comps.length === 1) { out.singleCarbon = true; const id = g.atoms.find((a) => a.el === "C").id; out.atoms.push({ id, el: "C", x: 0, y: 0 }); out.bbox = { minX: -0.6, maxX: 0.6, minY: -0.6, maxY: 0.6 }; return out; }
  const ringAll = monocycle(g);

  for (const comp of comps) {
    const ring = ringAll && comp.includes(ringAll[0]) ? (r.supported && r.parent.ring ? r.parent.atoms : ringAll) : null;
    const pos = new Map(); const pts = []; const order = []; const orderOf = new Map(g.atoms.map((a, i) => [a.id, i]));
    const memoD = new Map(); const memoS = new Map();
    const kidsOf = (id, from) => neighbours(g, id).map((n) => n.other).filter((o) => o !== from && visible(o) && !(ring && ring.includes(id) && ring.includes(o)));
    const depth = (id, from) => { const k = `${id}<${from}`; if (memoD.has(k)) return memoD.get(k); const v = elementOf(g, id) === "H" ? 0 : 1 + Math.max(0, ...kidsOf(id, from).map((x) => depth(x, id))); memoD.set(k, v); return v; };
    const size = (id, from) => { const k = `${id}<${from}`; if (memoS.has(k)) return memoS.get(k); const v = (elementOf(g, id) === "H" ? 0 : 1) + kidsOf(id, from).reduce((s, x) => s + size(x, id), 0); memoS.set(k, v); return v; };
    const ranked = (ids, from) => [...ids].sort((a, b) => (elementOf(g, a) === "H") - (elementOf(g, b) === "H") || depth(b, from) - depth(a, from) || size(b, from) - size(a, from) || orderOf.get(a) - orderOf.get(b));
    const ctx = { nodes: 0, ignore: false };
    const segDist = (p, a, b) => { const abx = b[0] - a[0]; const aby = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby || 1))); return Math.hypot(p[0] - a[0] - t * abx, p[1] - a[1] - t * aby); };
    const collides = (q, parentPos) => { if (ctx.ignore) return false; for (const p of pts) { if (Math.hypot(p[0] - q[0], p[1] - q[1]) < minD) return true; if (p !== parentPos && segDist(p, parentPos, q) < minD * 0.45) return true; } return false; };
    const mark = () => order.length;
    const rollback = (m) => { while (order.length > m) { const id = order.pop(); pos.delete(id); pts.pop(); } };

    function place(id, p) { pos.set(id, p); pts.push(p); order.push(id); }
    function childPlan(id, from, theta, sgn, root) {
      const kids = ranked(kidsOf(id, from), id); const plan = [];
      if (!kids.length) return plan;
      if (!skeletal) { const slots = [theta, theta + 90, theta - 90, ...(root ? [theta + 180] : [])]; kids.forEach((k, i) => plan.push({ k, angle: slots[i] ?? theta + 45 * i, sgn: 1, straight: i === 0 })); return plan; }
      const hyb = hybridisation(g, id); const c = kids.length;
      if (hyb === "sp" && c === 1) return [{ k: kids[0], angle: theta, sgn, straight: true }];
      if (c === 1) return [{ k: kids[0], angle: theta + sgn * 60, sgn: -sgn, straight: true }];
      if (c === 2) return [{ k: kids[0], angle: theta + sgn * 60, sgn: -sgn, straight: true }, { k: kids[1], angle: theta - sgn * 60, sgn, straight: false }];
      if (c === 3) return [{ k: kids[0], angle: theta, sgn, straight: true }, { k: kids[1], angle: theta + 90, sgn: 1, straight: false }, { k: kids[2], angle: theta - 90, sgn: -1, straight: false }];
      return kids.map((k, i) => ({ k, angle: theta + 90 * i, sgn: 1, straight: i === 0 }));
    }
    function build(id, from, p, theta, sgn, root = false) {
      ctx.nodes += 1; if (ctx.nodes > 20000) ctx.ignore = true;
      place(id, p);
      const plan = childPlan(id, from, theta, sgn, root); const sideFirst = [...plan.filter((x) => !x.straight), ...plan.filter((x) => x.straight)];
      let ok = true;
      for (const c of sideFirst) ok = placeChild(c.k, id, p, c.angle, c.sgn) && ok;
      return ok;
    }
    /** Place child k at the first bond length where its WHOLE subtree fits; a subtree that cannot fit anywhere is force-placed at 1.0. */
    function placeChild(k, from, p, angle, sgn, offs = [0]) {
      const cands = []; for (const L of LENGTHS) for (const o of offs) cands.push({ L, o, cost: (L - 1) + (Math.abs(o) / 30) * 0.45 });
      cands.sort((x, y) => x.cost - y.cost);
      for (const { L, o } of cands) {
        const a = angle + o; const q = [p[0] + L * Math.cos(rad(a)), p[1] + L * Math.sin(rad(a))]; const m = mark();
        if (!collides(q, p)) { if (build(k, from, q, a, sgn)) return true; }
        rollback(m);
      }
      const q = [p[0] + Math.cos(rad(angle)), p[1] + Math.sin(rad(angle))]; const was = ctx.ignore; ctx.ignore = true; build(k, from, q, angle, sgn); ctx.ignore = was; return false;
    }

    if (ring) {
      const n = ring.length; const R = 1 / (2 * Math.sin(Math.PI / n)); const info = [];
      ring.forEach((id, i) => { const a = 90 - (360 / n) * i; place(id, [R * Math.cos(rad(a)), R * Math.sin(rad(a))]); info.push(a); });
      const exo = ring.map((id, i) => {
        const a = info[i]; const kids = ranked(kidsOf(id, null), id); const heavy = kids.filter((k) => elementOf(g, k) !== "H").length;
        const angles = kids.length === 1 ? [a] : kids.length === 2 ? (heavy === 1 ? [a, a + 62] : [a + 36, a - 36]) : kids.map((_, j) => a + 36 * (j - (kids.length - 1) / 2));
        const offs = kids.map((k) => (elementOf(g, k) === "H" ? (heavy === 1 && kids.length === 2 ? [0, 22, -22, -50, 50, -80, 80] : [0, 18, -18, 36, -36]) : [0]));
        return { id, kids, angles, offs };
      });
      for (const pass of [false, true]) for (const e of exo) e.kids.forEach((k, j) => { if ((elementOf(g, k) === "H") === pass) placeChild(k, e.id, pos.get(e.id), e.angles[j], 1, e.offs[j]); });
      const aromatic = ring.every((id, i) => neighbours(g, id).find((x) => x.other === ring[(i + 1) % n])?.bond.aromatic);
      out._ringRec = { atomIds: ring, cx: 0, cy: 0, r: R * 0.62, aromatic };
    } else {
      const path = backbone(g, comp, comps.length === 1 ? r : null); const root = path[0] ?? comp.find((id) => elementOf(g, id) !== "H") ?? comp[0];
      // Re-order so the drawing backbone continues "straight" at every atom: boost the next path atom's rank by pretending it is deepest.
      for (let i = 0; i < path.length - 1; i += 1) { memoD.set(`${path[i + 1]}<${path[i]}`, 1e6 - i); }
      if (skeletal) build(root, null, [0, 0], -30, 1, true); else build(root, null, [0, 0], 0, 1, true);
    }
    // bounding / shift
    const ids = comp.filter(visible); const xs = ids.map((id) => pos.get(id)?.[0] ?? 0); const minX = Math.min(...xs); const maxX = Math.max(...xs);
    const shift = xOff - minX + (out.atoms.length ? 0 : 0);
    for (const id of ids) { const p = pos.get(id) ?? [0, 0]; out.atoms.push({ id, el: getAtom(g, id).el, x: p[0] + shift, y: p[1] }); }
    if (out._ringRec) { out.rings.push({ ...out._ringRec, cx: out._ringRec.cx + shift }); delete out._ringRec; }
    xOff += maxX - minX + 2.6;
  }
  const at = new Map(out.atoms.map((a) => [a.id, a]));
  for (const b of g.bonds) if (at.has(b.a) && at.has(b.b)) out.bonds.push({ id: b.id, a: b.a, b: b.b, order: b.order, aromatic: b.aromatic, ring: !!ringAll && ringAll.includes(b.a) && ringAll.includes(b.b) });
  // open valences (Manual mode): a short dashed stub pointing away from the neighbours
  for (const a of out.atoms) {
    if (a.el !== "C" && a.el !== "H") continue; const rem = remainingValency(g, a.id); if (rem <= 0) continue;
    const nb = heavyNeighbours(g, a.id).map((n) => at.get(n.other)).filter(Boolean);
    let dx = 0; let dy = 0; for (const n of nb) { dx += a.x - n.x; dy += a.y - n.y; } const l = Math.hypot(dx, dy) || 1; if (!nb.length) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
    for (let i = 0; i < Math.min(rem, 3); i += 1) { const ang = Math.atan2(dy, dx) + (i - (Math.min(rem, 3) - 1) / 2) * 0.9; out.stubs.push({ atom: a.id, x1: a.x, y1: a.y, x2: a.x + 0.55 * Math.cos(ang), y2: a.y + 0.55 * Math.sin(ang) }); }
  }
  const xs = out.atoms.map((a) => a.x); const ys = out.atoms.map((a) => a.y);
  out.bbox = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  return out;
}
/** Smallest distance between two atom positions of a layout: tests assert this stays above the label size. */
export function minAtomSeparation(layout) { let m = Infinity; const a = layout.atoms; for (let i = 0; i < a.length; i += 1) for (let j = i + 1; j < a.length; j += 1) m = Math.min(m, Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y)); return m; }
