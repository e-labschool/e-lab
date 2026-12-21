import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Brackets, PanelRight, Redo2, Undo2, Plus, Minus, Scissors, SlidersHorizontal } from "lucide-react";
import { Tray, LearnList, NextBar, MiniPicture, MoleculeTools, ResetView, ModeSwitch } from "../../shared-learn-explore/index.js";
import PolyStage, { CoarseChain } from "./PolyStage.jsx";
import StageOverlay from "./StageOverlay.jsx";
import StepBar from "./StepBar.jsx";
import ReactionTimeline from "./ReactionTimeline.jsx";
import useUnitTools, { chainLikeOf } from "./useUnitTools.js";
import { overlayFromScene, stepState, visibleGhosts, worldOf, focusPoint, shiftPose, FOCUS_FIT } from "./sceneItems.js";
import { Btn, Seg, Popover } from "./parts.jsx";
import { RepPanel, useAnim, pseudoAn, is3d, Chip } from "./common.jsx";
import { modelOf, monoColours, radiusOfCoords, pictureOf, qmul, qaxis, qnorm, qrot, centroid, screenExtent, useKept, withoutAtoms } from "./view.js";
import { ADDITION, additionById, buildChain, monomerGraph, template, setUnits, rebuild, chainInfo, unitCondensed, MAX_UNITS, ATOMIC_MAX } from "../lib/addition.js";
import { additionTransition, additionDimerTransition } from "../lib/transition.js";
import { additionScene, captionOf, noteFor } from "../lib/bondAnim.js";
import { analyseChain, condensedOf } from "../lib/repeat.js";
import { repeatUnitView } from "../lib/unitView.js";
import { subgraph, formulaU } from "../lib/chem.js";
import { embed3d } from "../lib/embed3d.js";
import * as W from "../lib/workspace.js";
import { MONOMER_TEXT, ADDITION_LEARN, CONSTRUCTION_NOTE, DISTRIBUTION_NOTE } from "../data/text.js";
import "../lib/library.js";

const ID_POSE = { pos: [0, 0, 0], quat: [0, 0, 0, 1] };
const pic = new Map();
const tilePic = (id) => { if (!pic.has(id)) { const t = template(id); pic.set(id, pictureOf(t.graph, embed3d(t.graph, { backbone: new Set([t.cc]), start: t.tail }))); } return pic.get(id); };
const anCache = new WeakMap();
const chainAn = (c) => { let a = anCache.get(c); if (!a) { a = analyseChain(c.graph, c.bb, [c.capS, c.capE]); anCache.set(c, a); } return a; };
const SHOW_UNITS = 5; // 2D drawings of longer chains are shortened to this many units (the pattern repeats)
export const bodyOfChain = (id, chain, pose) => ({ id, kind: "chain", monId: chain.monId, chain, graph: chain.graph, coords: chain.coords, pose, name: additionById(chain.monId).polymerShort });
export const bodyOfMonomer = (id, mol) => ({ id, kind: "monomer", monId: mol.mtype, mol, graph: mol.graph, coords: mol.coords, pose: undefined, name: additionById(mol.mtype).name });
const rnd2 = (x) => x.toFixed(2);
const BUSY = "A step is waiting: press Polymerise to play it (or Cancel to put the molecules back).";

/** The (shortened) chain used for 2D drawings of long chains. */
function drawable(chain) { const c = chain.n > SHOW_UNITS + 1 ? buildChain(chain.monId, SHOW_UNITS, { end: chain.end, arrangement: chain.arrangement }) : chain; return { c, shortened: c !== chain }; }
const firstHeavy = (g) => g.atoms.find((a) => a.el !== "H")?.id ?? g.atoms[0].id;
/** 2D items: one card per molecule.  With "Repeating unit" on, the unit is bracketed and tinted on the drawing; with "Find monomer(s)" on, the monomer found is drawn as an extra card. */
function itemsOf(bodies, { unitOn = false, splitFor = null } = {}) {
  const out = [];
  for (const b of bodies) {
    if (b.kind === "monomer") { out.push({ key: b.id, graph: b.graph, an: pseudoAn(b.graph, b.mol.tail), title: b.name, sub: "monomer", condensed: MONOMER_TEXT[b.monId], note: null }); continue; }
    const { c, shortened } = drawable(b.chain); const an = chainAn(c); const info = additionById(c.monId);
    const it = { key: b.id, graph: c.graph, an, title: info.polymerShort, sub: `n = ${b.chain.n}`, condensed: condensedOf(c.graph, an), note: shortened ? `Drawing shortened to ${SHOW_UNITS} of the ${b.chain.n} units: the same pattern repeats along the chain.` : null };
    if (unitOn || splitFor === b.id) { const u = repeatUnitView(chainLikeOf({ kind: "chain", chain: c, graph: c.graph, coords: c.coords }), "addition");
      if (u.ok) { it.brackets = [{ id: "L", cut: u.a, side: "L", label: "start of the repeat unit" }, { id: "R", cut: u.b, side: "R", sub: "n", label: "end of the repeat unit" }]; it.tint = new Map(u.atoms.map((id) => [id, "#7c3aed"])); it.unitText = `[–${unitCondensed(c.monId)}–]ₙ  ·  repeat unit ${u.formula}`; } }
    out.push(it);
    if (splitFor === b.id) { const mg = monomerGraph(c.monId); out.push({ key: `${b.id}-found`, found: true, graph: mg.graph, an: pseudoAn(mg.graph, mg.tail), title: `Monomer found: ${info.name}`, sub: formulaU(mg.graph), condensed: MONOMER_TEXT[c.monId], note: "C–C between the two carbons of the unit becomes C=C again; the side groups stay." }); }
  }
  return out;
}

function Info({ body, onClose }) {
  if (!body) return null; const ch = body.kind === "chain" ? body.chain : null; const m = additionById(body.monId);
  if (!ch) return (<Popover title="Information" onClose={onClose} testId="info-popover" pos="right"><p><b>{m.name}</b> is a monomer: it has a C=C double bond (one σ and one π bond).</p></Popover>);
  const i = chainInfo(ch);
  return (
    <Popover title="Information" onClose={onClose} testId="info-popover" pos="right" className="ps-info"><dl className="ps-dl" data-testid="info">
      <dt>Monomer</dt><dd>{i.monomer} · {i.monomerFormula} · {rnd2(i.monomerMass)} g/mol</dd>
      <dt>Repeat unit</dt><dd>{i.unitFormula} · {rnd2(i.unitMass)} g/mol (same atoms as the monomer: addition loses nothing)</dd>
      <dt>Units, n</dt><dd data-testid="info-n">{i.n}</dd>
      <dt>Backbone</dt><dd>{i.backbone} carbon atoms</dd>
      <dt>End groups</dt><dd>{i.endMode === "H" ? "hydrogen atoms (a saturated molecule)" : "two open connection ports ‘~’ (continuation bonds that join to more chain; they are not radicals)"}</dd>
      <dt>This finite chain</dt><dd data-testid="info-finite">{i.finiteFormula} · {rnd2(i.finiteMass)} g/mol · {i.atoms} atoms (ports are not atoms)</dd>
    </dl><p className="ps-small">{DISTRIBUTION_NOTE}</p>{ch.n > ATOMIC_MAX && <p className="ps-small">The 3D view of chains longer than {ATOMIC_MAX} units is a coarse-grained picture (one bead per unit).</p>}</Popover>);
}

export default function AdditionTab({ ctx }) {
  const { store, rep, reduced, present, test, view, setRep } = ctx; const [optOpen, setOptOpen] = useState(false);
  const [mode, setMode] = useKept(store, "add.mode", "explore"); const [ws, setWsRaw] = useKept(store, "add.ws", W.newWorkspace); const wsRef = useRef(ws); wsRef.current = ws;
  const [opts, setOpts] = useKept(store, "add.opts", { end: "H", conf: "zigzag" }); const [radical, setRadical] = useKept(store, "add.radical", false); const radicalRef = useRef(radical); radicalRef.current = radical;
  const [lix, setLix] = useKept(store, "add.lix", -1); const [learn, setLearn] = useKept(store, "add.learn", null); const learnRef = useRef(learn); learnRef.current = learn;
  const [trayOpen, setTrayOpen] = useKept(store, "add.tray", true); const [info, setInfo] = useKept(store, "add.info", false);
  const [msg, setMsg] = useState(null); const [ghost, setGhost] = useState(null); const [at, setAt] = useState(null); const [anim, setAnim] = useState(null); const [target, setTarget] = useState(null);
  const A = useAnim(reduced, 4800); const tRef = useRef(0); tRef.current = A.t; const apiRef = useRef(null); const boxRef = useRef(null); const dragRef = useRef(null); const animRef = useRef(null); animRef.current = anim; const autoPlay = useRef(false);
  const say = (text, tone = "info") => setMsg({ text, tone });
  const setWs = (w) => { wsRef.current = w; setWsRaw(w); };
  const explore = mode === "explore"; const tools = useUnitTools({ store, kind: "addition", ws, reduced, busy: !!anim }); const toolsRef = useRef(tools); toolsRef.current = tools;
  const need3d = () => { if (!is3d(rep)) { setRep("3d"); } };

  // ---- Learn ------------------------------------------------------------------------------------------------------------------------------------------------------
  const setupLearn = useCallback((ix, base = null) => { const monId = ADDITION_LEARN[ix].id; const chain = base ?? buildChain(monId, 2); const mol = monomerGraph(monId); const r = additionTransition(chain, mol); return { ix, monId, chain, mol, tr: r.transition, after: r.after, steps: base ? (learn?.steps ?? 0) + 1 : 0 }; }, [learn?.steps]);
  /** Learn: ONE step = one example.  Next / Back / the list all call go(i): the example is set up and plays at once (pressing Next while it plays jumps to its end and moves on). */
  const go = (ix) => { need3d(); A.set(0); setLix(ix); setLearn(setupLearn(ix)); setMsg(null); autoPlay.current = true; };
  const pickLearn = go;
  useEffect(() => { if (!learn && lix >= 0) setLearn(setupLearn(lix)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (autoPlay.current && learn) { autoPlay.current = false; A.play(0); } }, [learn]); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = learn ? learn.tr.frameAt(A.t) : null;
  const replayLearn = () => { A.set(0); A.play(0); };
  const learnNext = () => { if (lix + 1 < ADDITION_LEARN.length) go(lix + 1); else go(0); };
  // ---- Explore: stage a step, press Polymerise, commit it ----------------------------------------------------------------------------------------------------------
  const addMonomer = useCallback((monId, pos = null) => { const mol = monomerGraph(monId); const r = W.addBody(wsRef.current, bodyOfMonomer(null, mol), pos); if (!r.ok) { say(r.message, "warn"); return null; } setWs(r.ws); say(`${additionById(monId).name} added. Bring another ${additionById(monId).short} next to it (or to a chain end), then press Polymerise.`, "ok"); return r; }, []);
  const stage = useCallback((a, text) => { setAnim(a); animRef.current = a; A.set(0); need3d(); say(text); }, [A, rep]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = useCallback((a) => {
    const cur = wsRef.current; const base = cur.bodies.find((b) => b.id === a.bodyId); setAnim(null); animRef.current = null; A.set(0); if (!base) return;
    if (a.kind === "growth") { const nb = bodyOfChain(base.id, a.after, base.pose); setWs(W.replaceBodies(cur, [base.id, ...a.removeIds], [nb], { type: "add" }, nb.id)); say(`Chain is now ${a.after.n} units long. Every earlier atom kept its place.`, "ok"); }
    else { const nb = bodyOfChain(`w${cur.nextId}`, a.after, a.pose); setWs(W.replaceBodies(cur, [base.id, ...a.removeIds], [nb], { type: "start" }, nb.id)); say("Two units joined head-to-tail: a chain of 2 units (both C=C bonds became C–C).", "ok"); }
  }, [A]);
  const stageGrowth = useCallback((chainBody, mol, removeIds = []) => {
    if (animRef.current) { say(BUSY, "info"); return; } const r = additionTransition(chainBody.chain, mol);
    stage({ kind: "growth", tr: r.transition, after: r.after, bodyId: chainBody.id, removeIds, pose: chainBody.pose }, "A monomer is at the end of the chain. Press Polymerise to see the bonds change.");
  }, [stage]);
  const stageDimer = useCallback((first, second) => { // first / second: { id (body id or null), mol, pose }
    if (animRef.current) { say(BUSY, "info"); return; } const r = additionDimerTransition(first.mol, second.mol, { end: opts.end });
    stage({ kind: "dimer", tr: r.transition, after: r.after, bodyId: first.id, removeIds: [second.id].filter(Boolean), pose: first.pose }, "Two monomers are side by side. Press Polymerise to see the bonds change.");
  }, [stage, opts.end]);
  const polymerise = useCallback(() => { const a = animRef.current; if (!a) return; if (A.playing) return; if (A.t >= 0.999) { commit(a); return; } const from = A.t; say("Watch the electrons: the π bond opens and the new σ bond forms."); A.play(from, () => commit(a)); }, [A, commit]);
  const cancel = useCallback(() => { if (!animRef.current) return; A.stop(); A.set(0); setAnim(null); animRef.current = null; say("Cancelled: the molecules are back where they were."); }, [A]);
  const pause = () => { A.stop(); };
  const selBody = W.selectedBody(ws); const selChain = selBody?.kind === "chain" ? selBody : null;
  const addUnit = () => { if (!selChain) { say("Select a chain first (tap it).", "info"); return; } if (selChain.chain.n >= MAX_UNITS) { say(`This model stops at ${MAX_UNITS} units.`, "warn"); return; } if (selChain.chain.n >= ATOMIC_MAX) { say(`Beyond ${ATOMIC_MAX} units the chain is drawn as beads: no bonds to animate. Use the slider for longer chains.`, "info"); return; } stageGrowth(selChain, monomerGraph(selChain.monId)); };
  const removeUnit = () => { if (!selChain || selChain.chain.n <= 1) return; const c = setUnits(selChain.chain, selChain.chain.n - 1); setWs(W.updateBody(wsRef.current, selChain.id, { chain: c, graph: c.graph, coords: c.coords })); say(`Chain is now ${c.n} unit${c.n > 1 ? "s" : ""} long.`); };
  const setN = (n) => { if (!selChain) return; const c = setUnits(selChain.chain, n); setWs(W.updateBody(wsRef.current, selChain.id, { chain: c, graph: c.graph, coords: c.coords })); say(`A chain of ${c.n} repeat unit${c.n === 1 ? "" : "s"}.`); };
  const applyOpt = (patch, text) => { const o = { ...opts, ...patch }; setOpts(o); if (selChain) { const c = rebuild(selChain.chain, { end: o.end, conf: o.conf }); setWs(W.updateBody(wsRef.current, selChain.id, { chain: c, graph: c.graph, coords: c.coords })); } say(text); };

  // ---- pointer: tile drags, targets ------------------------------------------------------------------------------------------------------------------------
  const world = (b, p) => qrot(b.pose.quat, p).map((v, i) => v + b.pose.pos[i]);
  const findTarget = useCallback((cx, cy) => { const api = apiRef.current; if (!api) return null; let best = null;
    for (const b of wsRef.current.bodies) { const ids = b.kind === "chain" ? [b.chain.capE, b.chain.units.at(-1).end] : b.graph.atoms.filter((a) => a.el !== "H").map((a) => a.id); for (const id of ids) { const p = api.screenOf(b.id, id); if (!p) continue; const d = Math.hypot(p.clientX - cx, p.clientY - cy); if (d < 78 && (!best || d < best.d)) best = { body: b, d }; } }
    return best?.body ?? null; }, []);
  const dropMonomer = useCallback((monId, cx, cy, tapped) => {
    if (animRef.current) { say(BUSY, "info"); return; }
    const t = tapped ? null : findTarget(cx, cy);
    if (t && t.kind === "chain") { if (t.monId !== monId) { say(`This chain is poly(${additionById(t.monId).short}): mixing monomers would make a copolymer, which this model does not build. Drop the same monomer.`, "warn"); return; } if (t.chain.n >= ATOMIC_MAX) { say(`Beyond ${ATOMIC_MAX} units the chain is drawn as beads: no bonds to animate.`, "info"); return; } setWs(W.select(wsRef.current, t.id)); stageGrowth(t, monomerGraph(monId)); return; }
    if (t && t.kind === "monomer") { if (t.monId !== monId) { say("Two different monomers would make a copolymer, which this model does not build. Drop the same monomer.", "warn"); return; } stageDimer({ id: t.id, mol: t.mol, pose: t.pose }, { id: null, mol: monomerGraph(monId) }); return; }
    let pos = null; if (!tapped && apiRef.current?.worldAt) { const w = apiRef.current.worldAt(cx, cy); if (w) pos = [Math.max(-8, Math.min(8, w[0])), Math.max(-4.4, Math.min(4.4, w[1])), 0]; }
    addMonomer(monId, pos);
  }, [findTarget, stageGrowth, stageDimer, addMonomer]);
  const sections = useMemo(() => [{ id: "mon", title: "Monomers (alkenes)", tiles: ADDITION.map((m) => { const p = tilePic(m.id); return { id: `mon-${m.id}`, data: { monId: m.id }, label: m.name, name: MONOMER_TEXT[m.id], picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={46} /> }; }) }], []);
  const inStage = (x, y) => { const el = boxRef.current; if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const hostDrag = useCallback((e, tile) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return; e.preventDefault(); const st = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; setGhost({ tile, x: e.clientX, y: e.clientY, over: false });
    const mv = (ev) => { if (ev.pointerId !== st.id) return; if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) > 6) st.moved = true; const over = st.moved && inStage(ev.clientX, ev.clientY); setGhost({ tile, x: ev.clientX, y: ev.clientY, over }); const t = over ? findTarget(ev.clientX, ev.clientY) : null; setTarget(t ? t.id : null);
      if (over) say(t ? (t.kind === "chain" ? "Release to bring this monomer to the end of the chain." : "Release to bring the two monomers together.") : "Release to place this monomer on the canvas."); };
    const end = (ev, cancelled) => { if (ev.pointerId !== st.id) return; window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cx); setGhost(null); setTarget(null); if (cancelled) return;
      if (!st.moved) { dropMonomer(tile.data.monId, 0, 0, true); return; } if (!inStage(ev.clientX, ev.clientY)) { say("Dropped outside the canvas: nothing changed."); return; } dropMonomer(tile.data.monId, ev.clientX, ev.clientY, false); };
    const up = (ev) => end(ev, false); const cx = (ev) => end(ev, true); window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cx);
  }, [findTarget, dropMonomer]);
  const onClear = () => { if (animRef.current) return; tools.reset(); setWs(W.clearAll(wsRef.current)); say("Canvas cleared: blank again (Undo brings it back)."); };
  const onUndo = () => { if (animRef.current) return; setWs(W.undo(wsRef.current)); say("Undone."); }; const onRedo = () => { if (animRef.current) return; setWs(W.redo(wsRef.current)); say("Redone."); };
  const del = (id) => { if (animRef.current) return; setWs(W.removeBody(wsRef.current, id)); say("Molecule removed (Undo brings it back)."); };
  const dragProp = useMemo(() => (explore ? { accepts: (p) => wsRef.current.bodies.some((b) => b.id === p.model) && !animRef.current, drag: (pick, dx, dy, ev, basis) => { const b = wsRef.current.bodies.find((x) => x.id === pick.model); if (!b) return; dragRef.current = b.id; if (wsRef.current.selected !== b.id) setWs(W.select(wsRef.current, b.id)); const k = basis.worldPerPixel;
    b.pose.pos[0] = Math.max(-9, Math.min(9, b.pose.pos[0] + (basis.right[0] * dx - basis.up[0] * dy) * k)); b.pose.pos[1] = Math.max(-5, Math.min(5, b.pose.pos[1] + (basis.right[1] * dx - basis.up[1] * dy) * k)); b.pose.pos[2] += (basis.right[2] * dx - basis.up[2] * dy) * k; apiRef.current?.invalidate?.(); },
    end: () => { const id = dragRef.current; dragRef.current = null; const b = wsRef.current.bodies.find((x) => x.id === id); if (!b || b.kind !== "monomer") return; const cen = world(b, centroid(b.coords));
      for (const o of wsRef.current.bodies) { if (o.id === b.id || o.monId !== b.monId) continue; if (o.kind === "chain") { const e = world(o, o.coords[o.chain.capE]); if (Math.hypot(...cen.map((v, i) => v - e[i])) < 3.4) { setWs(W.select(wsRef.current, o.id)); stageGrowth(o, b.mol, [b.id]); return; } } else if (Math.hypot(...cen.map((v, i) => v - world(o, centroid(o.coords))[i])) < 3.2) { stageDimer({ id: o.id, mol: o.mol, pose: o.pose }, { id: b.id, mol: b.mol }); return; } } } } : undefined), [explore, stageGrowth, stageDimer]);
  useEffect(() => { if (!selBody || !explore || !is3d(rep)) { setAt(null); return undefined; } let raf = 0; const loop = () => { const api = apiRef.current; const box = boxRef.current; if (api && box) { const w = world(selBody, centroid(selBody.coords)); const p = api.screenOfPoint(w); const r = box.getBoundingClientRect();
      if (p) { const x = Math.max(8, Math.min(r.width - 110, p.clientX - r.left - 26)); let low = p.clientY; for (const q of Object.values(selBody.coords)) { const s2 = api.screenOfPoint(world(selBody, q)); if (s2 && s2.clientY > low) low = s2.clientY; } const y = Math.max(70, Math.min(r.height - 64, low - r.top + 84)); setAt((o) => (o && Math.abs(o.x - x) < 1 && Math.abs(o.y - y) < 1 ? o : { x, y })); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [selBody, explore, rep]);
  const rotate = (dx, dy) => { const b = W.selectedBody(wsRef.current); const api = apiRef.current; if (!b || !api) return; const bs = api.cameraBasis(); const k = 0.012; b.pose.quat = qnorm(qmul(qaxis(bs.up, dx * k), qmul(qaxis(bs.right, dy * k), b.pose.quat))); api.invalidate?.(); };
  const onAtom = useCallback((atomId, key) => { if (explore) setWs(W.select(wsRef.current, key)); const b = wsRef.current.bodies.find((x) => x.id === key); if (b) { const a = b.graph.atoms.find((x) => x.id === atomId); say(a?.el === "*" ? "An open connection port: a continuation bond to the rest of the chain, not an unpaired electron." : `${a?.el} atom of ${b.name}.`); } }, [explore]);
  const onEmpty = useCallback(() => { if (explore && wsRef.current.selected) setWs(W.select(wsRef.current, null)); }, [explore]);

  // ---- scene -------------------------------------------------------------------------------------------------------------------------------------------------------
  const stepTr = explore ? anim?.tr : learn?.tr; const basePose = explore ? anim?.pose : ID_POSE; const focusOn = explore && !!anim && anim.kind === "growth" && anim.after.n >= 4; const fp = focusOn ? focusPoint(anim.tr, basePose) : null; const stepPose = shiftPose(basePose ?? ID_POSE, fp); const poseRef = useRef(stepPose); poseRef.current = stepPose; const stepScene = stepTr ? additionScene(stepTr, A.t, { radical }) : null; const hide = stepScene?.hideAtoms ?? [];
  const animFrame = anim ? anim.tr.frameAt(A.t) : null; const animModel = anim ? modelOf(`anim-${anim.bodyId ?? "new"}`, withoutAtoms(animFrame.graph, hide), animFrame.coords, stepPose) : null;
  const learnModels = useMemo(() => (learn && frame ? [modelOf(`learn-${frame.phase === "product" ? "p" : "b"}`, withoutAtoms(frame.graph, hide), frame.coords, ID_POSE)] : []), [learn, frame, radical]); // eslint-disable-line react-hooks/exhaustive-deps
  const bodies = ws.bodies.filter((b) => !anim || (b.id !== anim.bodyId && !anim.removeIds.includes(b.id)));
  const big = (b) => b.kind === "chain" && b.chain.n > ATOMIC_MAX;
  const exploreModels = useMemo(() => bodies.filter((b) => !big(b)).map((b) => { const sm = tools.splitModel(b); return modelOf(b.id, sm?.graph ?? b.graph, sm?.coords ?? b.coords, b.pose); }), [ws, anim, tools.showSplit, tools.showSplit ? tools.S.t : 0, tools.split]); // eslint-disable-line react-hooks/exhaustive-deps
  const models = explore ? [...exploreModels, ...(animModel ? [animModel] : [])] : learnModels;
  const colourBy = useMemo(() => { if (!view.colourMonomer) return null; return monoColours((explore ? bodies : learn ? [{ graph: frame.graph }] : []).map((b) => b.graph)); }, [view.colourMonomer, ws, learn, frame, anim, explore]); // eslint-disable-line react-hooks/exhaustive-deps
  const styles = useMemo(() => { const o = {}; for (const m of models) { const atomHalo = new Map(colourBy ?? []); const bondHalo = new Map(); if (explore && m.key === target) for (const a of m.graph.atoms) atomHalo.set(a.id, "#16a34a");
    const h = explore && !anim ? tools.haloFor({ id: m.key }) : null; if (h) for (const [k, v] of h.atomHalo) atomHalo.set(k, v);
    if (stepTr && (m.key.startsWith("anim") || m.key.startsWith("learn"))) for (const id of stepTr.pi) bondHalo.set(id, "#a855f7");
    o[m.key] = { atomHalo, bondHalo, opacity: 1 }; } return o; }, [models, colourBy, target, ws.selected, explore, anim, tools.showSplit, tools.showUnit, tools.unit]); // eslint-disable-line react-hooks/exhaustive-deps
  const rawGhosts = explore ? (animFrame?.ghosts ?? (tools.showSplit ? tools.frame.ghosts : null)) : frame?.ghosts;
  const ghosts = visibleGhosts(rawGhosts, hide); const ghostModel = explore ? (animModel ?? (tools.showSplit ? models.find((m) => m.key === tools.body?.id) : null)) : learnModels[0];
  const items2d = useMemo(() => (explore ? itemsOf(bodies, { unitOn: tools.showUnit, splitFor: tools.showSplit ? tools.body?.id : null }) : learn ? itemsOf([bodyOfMonomer("m", learn.mol), bodyOfChain("c", learn.after, null)]).map((it, i) => ({ ...it, title: i ? `${additionById(learn.monId).polymerShort} after the step` : `${additionById(learn.monId).name} (monomer)`, sub: i ? `n = ${learn.after.n}` : "approaches the chain end" })) : []), [explore, ws, learn, anim, tools.showUnit, tools.showSplit]); // eslint-disable-line react-hooks/exhaustive-deps
  const small3d = bodies.filter((b) => !big(b)); const exX = explore ? Math.max(6, ...small3d.map((b) => screenExtent(b)[0])) : 0; const exY = explore ? Math.max(3.4, ...small3d.map((b) => screenExtent(b)[1])) : 0; const br2 = (v) => Math.ceil(v / 2) * 2;
  const learnR = learn ? radiusOfCoords(learn.after.coords) : 4;
  const fit = focusOn ? FOCUS_FIT : explore ? { radius: Math.min(16, br2(exY)), halfW: Math.min(26, br2(exX)) } : { radius: Math.min(11, Math.max(3.4, learnR * 0.62)), halfW: Math.max(6, Math.min(16, learnR * 0.95)) };
  const fitKey = focusOn ? `f-${anim.bodyId}-${anim.after.n}` : explore ? `x-${bodies.length > 0 ? "s" : "e"}-${fit.radius}-${fit.halfW}` : `l-${lix}-${learn?.steps ?? 0}`;
  const coarse = explore ? bodies.filter(big) : [];
  const unitCount = selChain?.chain.n ?? 0;
  const getItems = () => { const tr = animRef.current?.tr ?? (!exploreRef.current ? learnRef.current?.tr : null); if (tr) { const pose = animRef.current ? poseRef.current : ID_POSE; return overlayFromScene(additionScene(tr, tRef.current, { radical: radicalRef.current }), pose); } return exploreRef.current ? toolsRef.current.overlayItems() : []; };
  const exploreRef = useRef(explore); exploreRef.current = explore;
  const stepOn = explore ? !!anim : !!learn; const sState = stepState(A.t, A.playing);
  const goLabel = !explore ? "Next" : sState === "playing" ? "Polymerising…" : sState === "paused" ? "Continue" : sState === "done" ? "Finish" : "Polymerise";
  const radicalAllowed = stepScene?.kind === "growth";

  // ---- test hook ---------------------------------------------------------------------------------------------------------------------------------------------------
  useEffect(() => { test.addition = { ws: () => wsRef.current, api: () => apiRef.current, opts: () => opts, mode, setMode, learn: () => learn, lix, pickLearn, learnNext, play: () => A.play(0), setT: (t) => A.set(t), t: () => A.t, frame: () => frame, addMonomer: (id) => addMonomer(id), dropMonomer, stageDimer, stageGrowth, polymerise, cancel, addUnit, removeUnit, setN, applyOpt, undo: onUndo, redo: onRedo, clear: onClear, selectBody: (id) => setWs(W.select(wsRef.current, id)), msg: () => msg?.text, anim: () => animRef.current, info: () => (selChain ? chainInfo(selChain.chain) : null), bodies: () => wsRef.current.bodies, setInfo, setTrayOpen, findTarget, rotate, dragProp, models: () => models.map((m) => m.key), items2d: () => items2d, step: () => ({ t: A.t, playing: A.playing, state: sState }), scene: () => stepScene, tools: () => tools, radical, setRadical, overlayItems: getItems }; });

  // ---- UI ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const left = explore
    ? <Tray title="Tray" sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={(tile) => dropMonomer(tile.data.monId, 0, 0, true)} hostDrag={hostDrag} onClear={onClear} help="Drag a monomer onto the canvas, or tap it. Drop another on a chain end, then press Polymerise." />
    : <LearnList title="Addition polymers" subtitle="one example per button" items={ADDITION_LEARN.map((x) => ({ id: x.id, label: additionById(x.id).name, sub: `→ ${additionById(x.id).polymerShort}` }))} sel={lix} onPick={pickLearn} busy={A.playing} />;
  const hint = msg?.text ?? (explore ? (anim ? "Press Polymerise." : ws.bodies.length ? "Tap a molecule to move, turn or remove it. Drag a monomer onto the end of a chain, then press Polymerise." : "Blank canvas: drag a monomer from the tray (or tap it).") : learn ? "Press Next to play the step." : "Choose an example on the left.");
  const eq = learn ? `n ${MONOMER_TEXT[learn.monId]}  →  [–${unitCondensed(learn.monId)}–]ₙ` : "Choose an example";
  const stepBar = explore && stepOn && stepScene && (
    <StepBar learn={!explore} state={sState} t={A.t} caption={captionOf(stepScene, A.t)} note={noteFor(stepScene)} goLabel={goLabel} goHint="Polymerise: play the step"
      onGo={polymerise} onPause={pause} onScrub={(t) => A.set(t)} onCancel={explore ? cancel : null} onReplay={() => { A.set(0); A.play(0, explore ? () => commit(animRef.current) : null); }} radical={radical} onRadical={setRadical} radicalAllowed={radicalAllowed} />);
  const chainOpts = (
    <Popover title="Chain options" onClose={() => setOptOpen(false)} testId="chain-options" className="ps-optmenu">
      <div className="ps-optstack">
      <Seg value={opts.end} onChange={(v) => applyOpt({ end: v }, v === "H" ? "Chain ends are hydrogen atoms." : "Chain ends are open connection ports ‘~’: continuation bonds, not radicals.")} label="End groups" testId="opt-end" options={[{ id: "H", label: "End: H" }, { id: "port", label: "End: open ports ~" }]} />
      <Seg value={opts.conf} onChange={(v) => applyOpt({ conf: v }, v === "zigzag" ? "Zigzag shape (extended)." : "Coiled shape: same molecule, different shape.")} label="Shape" testId="opt-conf" options={[{ id: "zigzag", label: "Zigzag" }, { id: "coil", label: "Coil" }]} />
      </div>
    </Popover>);
  const unitsBar = explore && !anim && (
    <div className="ps-optbar" data-testid="ps-optbar">
      <div className="ps-stepper" role="group" aria-label="Chain length"><span className="ps-steplabel">Units n</span>
        <button type="button" className="ps-btn ps-big44" onClick={removeUnit} disabled={!selChain || unitCount <= 1} aria-label="Remove one unit" data-testid="units-minus"><Minus size={16} aria-hidden="true" /></button>
        <input type="range" min="1" max={MAX_UNITS > 100 ? 100 : MAX_UNITS} value={unitCount || 1} disabled={!selChain} onChange={(e) => setN(Number(e.target.value))} data-testid="units-slider" aria-label="Number of repeat units" />
        <b className="ps-stepval" data-testid="units-val">{unitCount || "—"}</b>
        <button type="button" className="ps-btn ps-big44" onClick={addUnit} disabled={!selChain} aria-label="Add one monomer to the end of the chain" data-testid="units-plus"><Plus size={16} aria-hidden="true" /> Add monomer</button></div>
    </div>);
  const unitChip = (tools.showUnit || tools.showSplit) && !anim && (
    <div className="ps-unitchip" data-testid="unit-strip">{tools.showSplit
      ? <span><b>Monomer found:</b> {tools.split.fragments.map((f) => `${f.name} ${f.formula}`).join(" · ")}. The C–C σ bond between the two carbons of the unit is C=C again; both bonds to the neighbours are cut.</span>
      : <span><b>Repeating unit:</b> {additionById(tools.body.monId).name === "" ? "" : `[–${unitCondensed(tools.body.monId)}–]ₙ`} · {tools.unit.formula} · the same atoms as one monomer (addition loses nothing).</span>}</div>);
  const stageEl = (
    <div className="ps-stagewrap" ref={boxRef} data-le-drop="1" data-testid="ps-stagewrap">
      <PolyStage models={models} styles={styles} radius={fit.radius} halfW={fit.halfW} fitKey={fitKey} reduced={reduced} apiRef={apiRef} testId="ps-stage" className="ps-stage" ariaLabel="3D molecular model" animating={A.playing || !!anim || tools.S.playing}
        onAtom={is3d(rep) ? onAtom : undefined} onEmpty={onEmpty} drag={is3d(rep) ? dragProp : undefined} space={view.space} labels={view.labels} showH ghostModel={ghostModel} ghosts={ghosts}
        extra={coarse.map((b) => <CoarseChain key={b.id} n={b.chain.n} coil={b.chain.conf === "coil"} pose={b.pose} colour="#38bdf8" />)} />
      {!is3d(rep) && items2d.length > 0 && <RepPanel items={items2d} rep={rep} selKey={explore ? ws.selected : null} onSelect={explore ? (k) => setWs(W.select(wsRef.current, k)) : undefined} onDelete={explore ? del : undefined} />}
      {is3d(rep) && <StageOverlay apiRef={apiRef} boxRef={boxRef} getItems={getItems} active={stepOn || tools.showUnit || tools.showSplit} />}
      {explore && ws.bodies.length === 0 && <p className="le-blankmsg ps-blankmsg" data-testid="ps-blank">Blank canvas: drag a monomer from the tray</p>}
      {is3d(rep) && explore && selBody && !anim && <MoleculeTools at={at} name="molecule" onRotate={rotate} onDelete={() => del(selBody.id)} />}
      {is3d(rep) && <ResetView onClick={() => apiRef.current?.reset?.()} />}
      {coarse.length > 0 && is3d(rep) && <Chip tone="warn" testId="coarse-chip">Coarse-grained view: one bead per repeat unit (not atoms)</Chip>}
      {unitChip}
      <span className="ps-construct" data-testid="construction-chip" title={CONSTRUCTION_NOTE}>Construction model: not a spontaneous reaction</span>
    </div>);
  const toggleUnit = () => { if (tools.unitOn || tools.canUnit) tools.toggleUnit(); else say(tools.blocked, "warn"); };
  const toggleSplit = () => { if (tools.splitOn || tools.canSplit) { if (!tools.splitOn) need3d(); tools.toggleSplit(); } else say(tools.blocked, "warn"); };
  return (
    <div className="ps-tabbody" data-testid="tab-addition">
      {!present && (<div className="ps-toolbar" data-testid="toolbar-addition">
        <ModeSwitch mode={mode} onChange={(m) => { setMode(m); setMsg(null); }} testId="add-mode" label="Learn or Explore" />
        {explore && (<><Btn icon={Undo2} onClick={onUndo} disabled={!ws.past.length || !!anim} testId="undo" label="Undo the last change" className="ps-big44 ps-icononly" /><Btn icon={Redo2} onClick={onRedo} disabled={!ws.future.length || !!anim} testId="redo" label="Redo" className="ps-big44 ps-icononly" /></>)}
        {ctx.repSeg}
        <span className="ps-spacer" />
        {!explore && learn && <label className="ps-fine"><span>Fine</span><input type="range" min="0" max="1000" value={Math.round(A.t * 1000)} onChange={(e) => A.set(Number(e.target.value) / 1000)} data-testid="step-fine" aria-label="Scrub the animation" /></label>}
        {!explore && radicalAllowed && <Btn onClick={() => setRadical(!radical)} on={radical} testId="step-radical" aria-pressed={!!radical} label="Show the free-radical mechanism for this step" className="ps-big44">Radical mechanism</Btn>}
        {explore && <Btn icon={Brackets} onClick={toggleUnit} on={tools.unitOn} testId="unit-toggle" aria-pressed={!!tools.unitOn} label="Show the repeating unit of the polymer" className="ps-big44">Repeating unit</Btn>}
        {explore && <Btn icon={Scissors} onClick={toggleSplit} on={tools.splitOn} testId="monomer-toggle" aria-pressed={!!tools.splitOn} label="Find the monomer: split the repeating unit back into its monomer" className="ps-big44">Find monomer</Btn>}
        {explore && <div className="ps-menuwrap"><Btn icon={SlidersHorizontal} onClick={() => setOptOpen(!optOpen)} on={optOpen} testId="chain-opts" label="Chain options: end groups and shape" className="ps-big44">Chain options</Btn>{optOpen && chainOpts}</div>}
        <Btn icon={PanelRight} onClick={() => setInfo(!info)} on={info} disabled={!selBody} testId="details" label={selBody ? "Information about the selected molecule" : "Information: select a molecule first"} className="ps-big44 ps-icononly" />
        {ctx.optionsBtn}
      </div>)}
      <main className={"ps-main has-left" + (explore && !trayOpen ? " tray-closed" : "") + (present ? " is-present" : "")} data-testid="ps-main">
        {!present && left}
        <div className="ps-center le-center">
          {unitsBar}
          <div className="ps-ws le-fill" data-testid="ps-workspace">{stageEl}
            {explore && <div className="ps-bottom"><div className={"ps-msg" + (msg?.tone ? ` is-${msg.tone}` : "")} role="status" aria-live="polite" data-testid="ps-msg">{hint}</div></div>}
          </div>
          {stepBar}
          {stepOn && stepTr && <ReactionTimeline transition={stepTr} t={A.t} playing={A.playing} onScrub={(t) => { need3d(); A.set(t); }} onPlay={explore ? null : () => { need3d(); A.play(A.t >= 0.999 ? 0 : A.t); }} onPause={A.stop} units={explore ? (anim?.after ? `${anim.after.n - 1} + 1 → ${anim.after.n}` : null) : learn ? `${learn.chain.n} + 1 → ${learn.after.n}` : null} />}
          {!explore && <NextBar index={lix} total={ADDITION_LEARN.length} busy={A.playing} title={learn ? eq : undefined} caption={learn && stepScene ? `${captionOf(stepScene, A.t)}${radical ? ` ${noteFor(stepScene)}` : ` ${additionById(learn.monId).name} → ${additionById(learn.monId).polymer}.`}` : undefined} endHint="That was the last example. Try Explore: bring two monomers together and press Polymerise."
            onNext={learnNext} onBack={() => go(Math.max(0, lix - 1))} onReplay={replayLearn} onFinish={() => { setMode("explore"); setMsg(null); }} testId="ps-nextbar" />}
        </div>
      </main>
      {info && !present && <Info body={selBody} onClose={() => setInfo(false)} />}
      {ghost && (<div className={"le-ghost" + (ghost.over ? " is-over" : "")} style={{ left: ghost.x, top: ghost.y }} data-testid="tray-ghost" aria-hidden="true"><span className="le-ghost-pic">{ghost.tile.picture}</span><span>{ghost.tile.label}</span></div>)}
    </div>);
}
