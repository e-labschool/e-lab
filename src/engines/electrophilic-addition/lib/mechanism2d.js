// 2D MECHANISM FRAMES, generated from the recorded elementary steps (Scene.events / a complex's plan): reactant row and product row of displayed formulas, with the curly arrows of
// the step.  Frame schema: src/engines/shared-mechanism/frame.js.  The frames only READ the model, so opening the drawer or viewing another step never changes the 3D state.
import { components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { finalise, bboxOfSpecies, shift, DEG } from "../../shared-mechanism/frame.js";
import { layoutSpecies, orient } from "./layout2d.js";
import { describe } from "./naming.js";
import { KIND_LABEL } from "./scene.js";
import { positionsAt } from "./morph.js";
import { subgraphOf } from "./chemgraph.js";

export const KIND_NOTE = {
  protonation: "The π electrons are an electron-pair donor. They form a new C–H bond to the δ+ hydrogen; the H–X bonding pair leaves with the halogen. A carbocation forms (a teaching intermediate).",
  halonium: "The π electrons attack one halogen atom of X–X; the X–X pair leaves with the other halogen (X⁻). A lone pair of the attacked halogen also bonds to the second carbon in this elementary step: a three-membered, bridged halonium ion (no open carbocation).",
  capture: "A lone pair of the nucleophile forms a bond to the carbocation carbon (its empty p orbital).",
  opening: "A halide attacks a bridge carbon from the side OPPOSITE the bridging halogen; the C–X+ bond to the bridge breaks. The two halogens end up on opposite sides: anti addition.",
  transfer: "A water molecule removes H⁺ from the protonated alcohol: the alcohol is neutral and H₃O⁺, the catalyst, is regenerated.",
};
const SITES = { protonation: (s) => [s.Ca, s.H], halonium: (s) => [s.Ca, s.Xn], capture: (s) => [s.C, s.Nu], opening: (s) => [s.Catt, s.Nu], transfer: (s) => [s.H, s.Oa] };
const GAP = 1.35;
function placeRow(items, role) { let x = 0; const out = []; items.forEach((it, i) => { if (i > 0) { out.push({ type: "plus", x0: x + (GAP + 0.6)/2 - .25, x1: x + (GAP + 0.6)/2 + .25, y: 0 }); x += GAP + 0.6; } const bb = bboxOfSpecies(it.d); const dx = x - bb.x0; out.push({ type: "species", role, d: shift(it.d, dx, 0), bb: { x0: bb.x0 + dx, x1: bb.x1 + dx, y0: bb.y0, y1: bb.y1 } }); x += bb.x1 - bb.x0; }); return out; }
const dirTo = (a, b) => ((Math.atan2(b.y - a.y, b.x - a.x) / DEG) + 360) % 360;
const nearest = (list, deg) => (list.length ? [...list].sort((p, q) => Math.min(Math.abs(p - deg), 360 - Math.abs(p - deg)) - Math.min(Math.abs(q - deg), 360 - Math.abs(q - deg)))[0] : deg);
/** One frame from a step record { graph0, graph1, X0, X1, arrows, spec, kind, title }.  note overrides the generic note of the kind. */
export function frameOf(rec, { id, note = null, title = null } = {}) {
  const g0 = rec.graph0; const g1 = rec.graph1; const spec = rec.spec; const [sA, sB] = SITES[rec.kind](spec);
  const comps0 = components(g0); const ofAtom = (a) => comps0.find((c) => c.includes(a)); const idsA = ofAtom(sA); const idsB = ofAtom(sB);
  const reactD = idsA === idsB ? [{ ids: idsA, d: layoutSpecies(g0, idsA, { X: rec.X0 }) }] : [{ ids: idsA, d: orient(layoutSpecies(g0, idsA, { X: rec.X0 }), sA, 0) }, { ids: idsB, d: orient(layoutSpecies(g0, idsB, { X: rec.X0 }), sB, 180) }];
  const rank = (ids) => Math.min(...ids.map((x) => reactD.findIndex((r) => r.ids.includes(x))).filter((i) => i >= 0), 9);
  const prodD = components(g1).sort((a, b) => rank(a) - rank(b)).map((ids) => ({ ids, d: layoutSpecies(g1, ids, { X: rec.X1 }) }));
  const rows = [placeRow(reactD, "reactant"), placeRow(prodD, "product")]; const pos = {}; for (const r of reactD) for (const a of r.d.atoms) pos[a.id] = a;
  const arrows = rec.arrows.map((ar, i) => { const conv = (e, other, isTo) => { if (e.type === "bond") return { type: "bond", a: e.a, b: e.b }; const me = pos[e.atom]; const oth = other.type === "bond" ? pos[other.a === e.atom ? other.b : other.a] : pos[other.atom]; const toward = oth ? dirTo(me, oth) : 0; const lps = me.lp ?? [];
      if (e.type === "lp") return { type: "lp", atom: e.atom, deg: nearest(lps, toward) }; const away = (toward + 180) % 360; const c0 = (away + 40) % 360; const c1 = (away + 320) % 360; const upish = Math.sin(c0 * DEG) >= Math.sin(c1 * DEG) ? c0 : c1; return isTo ? { type: "atom", atom: e.atom, side: upish } : { type: "lp", atom: e.atom, deg: lps.length ? nearest(lps, upish) : upish }; };
    return { id: ar.id, kind: "full", from: conv(ar.from, ar.to), to: conv(ar.to, ar.from, true), bend: i % 2 ? -1 : 1, text: ar.text, electrons: 2 }; });
  // the bonds whose TWO electrons the figure draws (shared-mechanism BondDots): a curly arrow from a BOND to an ATOM is a heterolytic fission (the pair goes to that atom); from a lone pair to an atom a bond FORMS (the pair comes from the donor)
  const be = rec.arrows.flatMap((ar) => (ar.from?.type === "bond" && ar.to?.type === "atom" ? [{ a: ar.from.a, b: ar.from.b, mode: "heterolytic", to: ar.to.atom, kind: "break" }] : ar.from?.type === "lp" && ar.to?.type === "atom" ? [{ a: ar.from.atom, b: ar.to.atom, mode: "heterolytic", to: ar.from.atom, kind: "form" }] : []));
  const eq = (g, groups, X) => groups.map((ids) => describe(g, ids, X).display).join(" + "); const f = { id: id ?? `${rec.kind}`, title: title ?? KIND_LABEL[rec.kind] ?? rec.title, note: note ?? KIND_NOTE[rec.kind], equation: `${eq(g0, reactD.map((r) => r.ids), rec.X0)} → ${eq(g1, prodD.map((r) => r.ids), rec.X1)}`, rows, arrows, arrowRow: 0, kind: rec.kind, conserved: rec.conserved, be };
  return finalise([f])[0];
}
/** Frames of a list of recorded events (Learn lessons and the Explore session). */
export function framesFromEvents(events, notes = []) { return events.map((ev, i) => frameOf(ev, { id: `s${i + 1}-${ev.kind}`, note: notes[i] ?? null, title: `Step ${i + 1}: ${KIND_LABEL[ev.kind]}` })); }
/** The frame of an ENGAGED complex (its plan), before it is committed. */
export function frameOfComplex(entry, scene, i) { const plan = entry.plan; const sg0 = subgraphOf(scene.graph, plan.atoms); const sg1 = subgraphOf(plan.product, plan.atoms);
  return frameOf({ graph0: sg0, graph1: sg1, X0: positionsAt(plan.morph, 0), X1: positionsAt(plan.morph, 1), arrows: plan.arrows, spec: plan, kind: plan.kind, conserved: plan.conserved?.all }, { id: `cx${i}-${plan.kind}`, title: `${KIND_LABEL[plan.kind]} (in progress)` }); }
