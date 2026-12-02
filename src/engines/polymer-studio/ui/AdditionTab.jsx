import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanelRight, Redo2, Undo2, Plus, Minus, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Tray, LearnList, BigCaption, MiniPicture, MoleculeTools, ResetView, ModeSwitch } from "../../shared-learn-explore/index.js";
import PolyStage, { CoarseChain } from "./PolyStage.jsx";
import { Btn, Seg, Popover } from "./parts.jsx";
import { RepPanel, useAnim, pseudoAn, is3d, Chip } from "./common.jsx";
import { modelOf, monoColours, radiusOfCoords, pictureOf, qmul, qaxis, qnorm, qrot, centroid, SEL, screenExtent } from "./view.js";
import { ADDITION, additionById, buildChain, monomerGraph, template, setUnits, rebuild, chainInfo, unitCondensed, readTacticity, stereocentres, ATOMIC_MAX, MAX_UNITS } from "../lib/addition.js";
import { additionTransition, T1, T2 } from "../lib/transition.js";
import { analyseChain, condensedOf, unitText } from "../lib/repeat.js";
import { embed3d } from "../lib/embed3d.js";
import { nbrs, elOf } from "../lib/chem.js";
import * as W from "../lib/workspace.js";
import { useKept } from "./view.js";
import { MONOMER_TEXT, ADDITION_LEARN, CONSTRUCTION_NOTE, DISTRIBUTION_NOTE } from "../data/text.js";
import "../lib/library.js";

const pic = new Map();
const tilePic = (id) => { if (!pic.has(id)) { const t = template(id); pic.set(id, pictureOf(t.graph, embed3d(t.graph, { backbone: new Set([t.cc]), start: t.tail }))); } return pic.get(id); };
const anCache = new WeakMap();
const chainAn = (c) => { let a = anCache.get(c); if (!a) { a = analyseChain(c.graph, c.bb, [c.capS, c.capE]); anCache.set(c, a); } return a; };
const SHOW_UNITS = 5; // 2D drawings of longer chains are shortened to this many units (the pattern repeats)
export const bodyOfChain = (id, chain, pose) => ({ id, kind: "chain", monId: chain.monId, chain, graph: chain.graph, coords: chain.coords, pose, name: additionById(chain.monId).polymerShort });
export const bodyOfMonomer = (id, mol) => ({ id, kind: "monomer", monId: mol.mtype, mol, graph: mol.graph, coords: mol.coords, pose: undefined, name: additionById(mol.mtype).name });
const angleDeg = (a, b, c) => { const u = a.map((v, i) => v - b[i]); const w = c.map((v, i) => v - b[i]); const d = u[0] * w[0] + u[1] * w[1] + u[2] * w[2]; return (Math.acos(d / (Math.hypot(...u) * Math.hypot(...w) || 1)) * 180) / Math.PI; };
const rnd2 = (x) => x.toFixed(2);
const TACT = [{ id: "none", label: "Not set" }, { id: "iso", label: "Isotactic" }, { id: "syndio", label: "Syndiotactic" }, { id: "atactic", label: "Atactic" }];

/** The (shortened) chain used for 2D drawings of long chains, with the repeat-unit brackets on the middle unit. */
function drawable(chain) { const c = chain.n > SHOW_UNITS + 1 ? buildChain(chain.monId, SHOW_UNITS, { end: chain.end, arrangement: chain.arrangement }) : chain; return { c, shortened: c !== chain }; }
function itemsOf(bodies) {
  return bodies.map((b) => {
    if (b.kind === "monomer") return { key: b.id, graph: b.graph, an: pseudoAn(b.graph, b.mol.tail), title: b.name, sub: "monomer", condensed: MONOMER_TEXT[b.monId], note: null };
    const { c, shortened } = drawable(b.chain); const an = chainAn(c); const u = Math.min(1, c.n - 1); const a = 2 * u; const info = additionById(c.monId);
    return { key: b.id, graph: c.graph, an, title: info.polymerShort, sub: `n = ${b.chain.n}`, condensed: condensedOf(c.graph, an), brackets: [{ id: "L", cut: a, side: "L", label: "start of the repeat unit" }, { id: "R", cut: a + 2, side: "R", sub: "n", label: "end of the repeat unit" }], unitText: `[–${unitCondensed(c.monId)}–]ₙ`,
      note: shortened ? `Drawing shortened to ${SHOW_UNITS} of the ${b.chain.n} units: the same pattern repeats along the chain.` : null };
  });
}

function Info({ body, onClose }) {
  if (!body) return null; const ch = body.kind === "chain" ? body.chain : null; const m = additionById(body.monId);
  if (!ch) return (<Popover title="Information" onClose={onClose} testId="info-popover" pos="right"><p><b>{m.name}</b> is a monomer: it has a C=C double bond (one σ and one π bond).</p></Popover>);
  const i = chainInfo(ch); const tact = stereocentres(ch, false).length ? readTacticity(ch) : null; const dm = i.finiteMass - i.nTimesUnit;
  return (
    <Popover title="Information" onClose={onClose} testId="info-popover" pos="right" className="ps-info"><dl className="ps-dl" data-testid="info">
      <dt>Monomer</dt><dd>{i.monomer} · {i.monomerFormula} · {rnd2(i.monomerMass)} g/mol</dd>
      <dt>Repeat unit</dt><dd>{i.unitFormula} · {rnd2(i.unitMass)} g/mol (same atoms as the monomer: addition loses nothing)</dd>
      <dt>Units, n</dt><dd data-testid="info-n">{i.n}</dd>
      <dt>Backbone</dt><dd>{i.backbone} carbon atoms</dd>
      <dt>End groups</dt><dd>{i.endMode === "H" ? "hydrogen atoms (a saturated molecule)" : "two open connection ports ‘~’ (continuation bonds that join to more chain; they are not radicals)"}</dd>
      <dt>This finite chain</dt><dd data-testid="info-finite">{i.finiteFormula} · {rnd2(i.finiteMass)} g/mol · {i.atoms} atoms (ports are not atoms)</dd>
      <dt>n × repeat unit</dt><dd>{rnd2(i.nTimesUnit)} g/mol; the finite chain differs by {rnd2(dm)} g/mol, the end groups</dd>
      {tact && <><dt>Tacticity</dt><dd data-testid="info-tact">{ch.tact ? `${tact.label ?? String(tact.kind ?? tact)} (measured from the 3D model)` : "not set: choose it under Chain options"}</dd></>}
    </dl><p className="ps-small">{DISTRIBUTION_NOTE}</p>{ch.n > ATOMIC_MAX && <p className="ps-small">The 3D view of chains longer than {ATOMIC_MAX} units is a coarse-grained picture (one bead per unit).</p>}</Popover>);
}

export default function AdditionTab({ ctx }) {
  const { store, rep, reduced, present, test, view } = ctx; const [optOpen, setOptOpen] = useState(false);
  const [mode, setMode] = useKept(store, "add.mode", "explore"); const [ws, setWsRaw] = useKept(store, "add.ws", W.newWorkspace); const wsRef = useRef(ws); wsRef.current = ws;
  const [opts, setOpts] = useKept(store, "add.opts", { end: "H", arrangement: "head-to-tail", conf: "zigzag", tact: null });
  const [lix, setLix] = useKept(store, "add.lix", -1); const [learn, setLearn] = useKept(store, "add.learn", null);
  const [trayOpen, setTrayOpen] = useKept(store, "add.tray", true); const [info, setInfo] = useKept(store, "add.info", false);
  const [msg, setMsg] = useState(null); const [ghost, setGhost] = useState(null); const [at, setAt] = useState(null); const [anim, setAnim] = useState(null); const [target, setTarget] = useState(null);
  const A = useAnim(reduced); const apiRef = useRef(null); const boxRef = useRef(null); const dragRef = useRef(null); const animRef = useRef(null); animRef.current = anim;
  const say = (text, tone = "info") => setMsg({ text, tone });
  const setWs = (w) => { wsRef.current = w; setWsRaw(w); };
  const explore = mode === "explore";

  // ---- Learn --------------------------------------------------------------------------------------------------------------------------------------------
  const setupLearn = useCallback((ix, base = null) => { const monId = ADDITION_LEARN[ix].id; const chain = base ?? buildChain(monId, 2); const mol = monomerGraph(monId); const r = additionTransition(chain, mol); return { ix, monId, chain, mol, tr: r.transition, after: r.after, steps: base ? (learn?.steps ?? 0) + 1 : 0 }; }, [learn?.steps]);
  const pickLearn = (ix) => { A.set(0); setLix(ix); setLearn(setupLearn(ix)); setMsg(null); };
  useEffect(() => { if (!learn && lix >= 0) setLearn(setupLearn(lix)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = learn ? learn.tr.frameAt(A.t) : null;
  const learnNext = () => { if (!learn) return; A.set(0); setLearn(setupLearn(learn.ix, learn.after)); setMsg({ text: `Another ${additionById(learn.monId).short} molecule approaches the end of the chain.`, tone: "info" }); };

  // ---- Explore: bodies, animation of an incorporation ----------------------------------------------------------------------------------------------------------
  const addMonomer = useCallback((monId, pos = null) => { const mol = monomerGraph(monId); const r = W.addBody(wsRef.current, bodyOfMonomer(null, mol), pos); if (!r.ok) { say(r.message, "warn"); return null; } setWs(r.ws); say(`${additionById(monId).name} added. Drag another ${additionById(monId).short} onto it to start a chain.`, "ok"); return r; }, []);
  const makeChain = (monId, n, pose) => buildChain(monId, n, { end: opts.end, arrangement: opts.arrangement, conf: opts.conf, tact: opts.tact === "none" ? null : opts.tact });
  const makeDimer = (targetBody, removeId) => { const c = makeChain(targetBody.monId, 2); const nb = { ...bodyOfChain(`w${wsRef.current.nextId}`, c, targetBody.pose), name: additionById(c.monId).polymerShort }; setWs(W.replaceBodies(wsRef.current, [targetBody.id, removeId].filter(Boolean), [nb], { type: "start" }, nb.id)); say(`Two ${additionById(c.monId).short} units joined head-to-tail: a chain of 2 units (the C=C bonds became C–C).`, "ok"); };
  const incorporate = useCallback((chainBody, mol, removeId = null) => {
    if (animRef.current) return; const r = additionTransition(chainBody.chain, mol); const a = { tr: r.transition, after: r.after, bodyId: chainBody.id, removeId, pose: chainBody.pose };
    setAnim(a); animRef.current = a; say("A monomer joins the growing end: the C=C opens (dashed green bonds form, the amber one breaks) and the carbons become tetrahedral.");
    A.play(0, () => { const cur = wsRef.current; const body = cur.bodies.find((b) => b.id === chainBody.id); if (!body) { setAnim(null); return; } const nb = { ...bodyOfChain(body.id, r.after, body.pose) };
      setWs(W.replaceBodies(cur, [body.id, removeId].filter(Boolean), [nb], { type: "add" }, nb.id)); setAnim(null); animRef.current = null; say(`Chain is now ${r.after.n} units long. Every earlier atom kept its place.`, "ok"); });
  }, [A]);
  const selBody = W.selectedBody(ws); const selChain = selBody?.kind === "chain" ? selBody : null;
  const addUnit = () => { if (!selChain) { say("Select a chain first (tap it).", "info"); return; } if (selChain.chain.n >= MAX_UNITS) { say(`This model stops at ${MAX_UNITS} units.`, "warn"); return; } incorporate(selChain, monomerGraph(selChain.monId)); };
  const removeUnit = () => { if (!selChain || selChain.chain.n <= 1) return; const c = setUnits(selChain.chain, selChain.chain.n - 1); setWs(W.updateBody(wsRef.current, selChain.id, { chain: c, graph: c.graph, coords: c.coords })); say(`Chain is now ${c.n} unit${c.n > 1 ? "s" : ""} long.`); };
  const setN = (n) => { if (!selChain) return; const c = setUnits(selChain.chain, n); setWs(W.updateBody(wsRef.current, selChain.id, { chain: c, graph: c.graph, coords: c.coords })); say(`A chain of ${c.n} repeat unit${c.n === 1 ? "" : "s"}.`); };
  const applyOpt = (patch, text) => { const o = { ...opts, ...patch }; setOpts(o); if (selChain) { const c = rebuild(selChain.chain, { end: o.end, arrangement: o.arrangement, conf: o.conf, tact: o.tact === "none" ? null : o.tact }); setWs(W.updateBody(wsRef.current, selChain.id, { chain: c, graph: c.graph, coords: c.coords })); } say(text); };

  // ---- pointer: tile drags, targets ------------------------------------------------------------------------------------------------------------------------------
  const world = (b, p) => { const q = qrot(b.pose.quat, p); return q.map((v, i) => v + b.pose.pos[i]); };
  const findTarget = useCallback((cx, cy) => { const api = apiRef.current; if (!api) return null; let best = null;
    for (const b of wsRef.current.bodies) { const ids = b.kind === "chain" ? [b.chain.capE, b.chain.units.at(-1).end] : b.graph.atoms.filter((a) => a.el !== "H").map((a) => a.id); for (const id of ids) { const p = api.screenOf(b.id, id); if (!p) continue; const d = Math.hypot(p.clientX - cx, p.clientY - cy); if (d < 78 && (!best || d < best.d)) best = { body: b, d }; } }
    return best?.body ?? null; }, []);
  const dropMonomer = useCallback((monId, cx, cy, tapped) => {
    if (animRef.current) { say("Wait for the step to finish.", "info"); return; }
    const t = tapped ? null : findTarget(cx, cy);
    if (t && t.kind === "chain") { if (t.monId !== monId) { say(`This chain is poly(${additionById(t.monId).short}): mixing monomers would make a copolymer, which this model does not build. Drop the same monomer.`, "warn"); return; } W.select(wsRef.current, t.id); setWs(W.select(wsRef.current, t.id)); incorporate(t, monomerGraph(monId)); return; }
    if (t && t.kind === "monomer") { if (t.monId !== monId) { say("Two different monomers would make a copolymer, which this model does not build. Drop the same monomer.", "warn"); return; } const m2 = monomerGraph(monId); void m2; makeDimer(t, null); return; }
    let pos = null; if (!tapped && apiRef.current?.worldAt) { const w = apiRef.current.worldAt(cx, cy); if (w) pos = [Math.max(-8, Math.min(8, w[0])), Math.max(-4.4, Math.min(4.4, w[1])), 0]; }
    addMonomer(monId, pos);
  }, [findTarget, incorporate, addMonomer, opts]); // eslint-disable-line react-hooks/exhaustive-deps
  const sections = useMemo(() => [{ id: "mon", title: "Monomers (alkenes)", tiles: ADDITION.map((m) => { const p = tilePic(m.id); return { id: `mon-${m.id}`, data: { monId: m.id }, label: m.name, name: MONOMER_TEXT[m.id], picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={46} /> }; }) }], []);
  const inStage = (x, y) => { const el = boxRef.current; if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const hostDrag = useCallback((e, tile) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return; e.preventDefault(); const st = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; setGhost({ tile, x: e.clientX, y: e.clientY, over: false });
    const mv = (ev) => { if (ev.pointerId !== st.id) return; if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) > 6) st.moved = true; const over = st.moved && inStage(ev.clientX, ev.clientY); setGhost({ tile, x: ev.clientX, y: ev.clientY, over }); const t = over ? findTarget(ev.clientX, ev.clientY) : null; setTarget(t ? t.id : null);
      if (over) say(t ? (t.kind === "chain" ? "Release to add this monomer to the end of the chain." : "Release to join the two monomers head-to-tail.") : "Release to place this monomer on the canvas."); };
    const end = (ev, cancel) => { if (ev.pointerId !== st.id) return; window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cx); setGhost(null); setTarget(null); if (cancel) return;
      if (!st.moved) { dropMonomer(tile.data.monId, 0, 0, true); return; } if (!inStage(ev.clientX, ev.clientY)) { say("Dropped outside the canvas: nothing changed."); return; } dropMonomer(tile.data.monId, ev.clientX, ev.clientY, false); };
    const up = (ev) => end(ev, false); const cx = (ev) => end(ev, true); window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cx);
  }, [findTarget, dropMonomer]);
  const onClear = () => { if (animRef.current) return; setWs(W.clearAll(wsRef.current)); say("Canvas cleared: blank again (Undo brings it back)."); };
  const onUndo = () => { if (animRef.current) return; setWs(W.undo(wsRef.current)); say("Undone."); }; const onRedo = () => { if (animRef.current) return; setWs(W.redo(wsRef.current)); say("Redone."); };
  const del = (id) => { if (animRef.current) return; setWs(W.removeBody(wsRef.current, id)); say("Molecule removed (Undo brings it back)."); };
  const dragProp = useMemo(() => (explore ? { accepts: (p) => wsRef.current.bodies.some((b) => b.id === p.model) && !animRef.current, drag: (pick, dx, dy, ev, basis) => { const b = wsRef.current.bodies.find((x) => x.id === pick.model); if (!b) return; dragRef.current = b.id; if (wsRef.current.selected !== b.id) setWs(W.select(wsRef.current, b.id)); const k = basis.worldPerPixel;
    b.pose.pos[0] = Math.max(-9, Math.min(9, b.pose.pos[0] + (basis.right[0] * dx - basis.up[0] * dy) * k)); b.pose.pos[1] = Math.max(-5, Math.min(5, b.pose.pos[1] + (basis.right[1] * dx - basis.up[1] * dy) * k)); b.pose.pos[2] += (basis.right[2] * dx - basis.up[2] * dy) * k; apiRef.current?.invalidate?.(); },
    end: () => { const id = dragRef.current; dragRef.current = null; const b = wsRef.current.bodies.find((x) => x.id === id); if (!b || b.kind !== "monomer") return; const cen = world(b, centroid(b.coords));
      for (const o of wsRef.current.bodies) { if (o.id === b.id || o.monId !== b.monId) continue; if (o.kind === "chain") { const e = world(o, o.coords[o.chain.capE]); if (Math.hypot(...cen.map((v, i) => v - e[i])) < 3.4) { setWs(W.select(wsRef.current, o.id)); incorporate(o, b.mol, b.id); return; } } else if (Math.hypot(...cen.map((v, i) => v - world(o, centroid(o.coords))[i])) < 3.2) { makeDimer(o, b.id); return; } } } } : undefined), [explore, incorporate]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!selBody || !explore || !is3d(rep)) { setAt(null); return undefined; } let raf = 0; const loop = () => { const api = apiRef.current; const box = boxRef.current; if (api && box) { const w = world(selBody, centroid(selBody.coords)); const p = api.screenOfPoint(w); const r = box.getBoundingClientRect();
      if (p) { const x = Math.max(8, Math.min(r.width - 110, p.clientX - r.left - 26)); let low = p.clientY; for (const q of Object.values(selBody.coords)) { const s2 = api.screenOfPoint(world(selBody, q)); if (s2 && s2.clientY > low) low = s2.clientY; } const y = Math.max(70, Math.min(r.height - 64, low - r.top + 84)); setAt((o) => (o && Math.abs(o.x - x) < 1 && Math.abs(o.y - y) < 1 ? o : { x, y })); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [selBody, explore, rep]);
  const rotate = (dx, dy) => { const b = W.selectedBody(wsRef.current); const api = apiRef.current; if (!b || !api) return; const bs = api.cameraBasis(); const k = 0.012; b.pose.quat = qnorm(qmul(qaxis(bs.up, dx * k), qmul(qaxis(bs.right, dy * k), b.pose.quat))); api.invalidate?.(); };
  const onAtom = useCallback((atomId, key) => { if (explore) setWs(W.select(wsRef.current, key)); const b = wsRef.current.bodies.find((x) => x.id === key); if (b) { const el = elOf(b.graph, atomId); say(el === "*" ? "An open connection port: a continuation bond to the rest of the chain, not an unpaired electron." : `${el} atom of ${b.name}.`); } }, [explore]);
  const onEmpty = useCallback(() => { if (explore && wsRef.current.selected) setWs(W.select(wsRef.current, null)); }, [explore]);

  // ---- scene -------------------------------------------------------------------------------------------------------------------------------------------------------
  const learnModels = useMemo(() => (learn && frame ? [{ ...modelOf(`learn-${frame.phase === "product" ? "p" : "b"}`, frame.graph, frame.coords, { pos: [0, 0, 0], quat: [0, 0, 0, 1] }) }] : []), [learn, frame]);
  const animModel = anim ? modelOf(`anim-${anim.bodyId}`, A.t >= T2 ? anim.tr.afterGraph : anim.tr.beforeGraph, anim.tr.frameAt(A.t).coords, anim.pose) : null; const animFrame = anim ? anim.tr.frameAt(A.t) : null;
  const bodies = ws.bodies.filter((b) => !anim || (b.id !== anim.bodyId && b.id !== anim.removeId));
  const big = (b) => b.kind === "chain" && b.chain.n > ATOMIC_MAX;
  const exploreModels = useMemo(() => bodies.filter((b) => !big(b)).map((b) => modelOf(b.id, b.graph, b.coords, b.pose)), [ws, anim]); // eslint-disable-line react-hooks/exhaustive-deps
  const models = explore ? [...exploreModels, ...(animModel ? [animModel] : [])] : learnModels;
  const colourBy = useMemo(() => { if (!view.colourMonomer) return null; return monoColours((explore ? bodies : learn ? [{ graph: frame.graph }] : []).map((b) => b.graph)); }, [view.colourMonomer, ws, learn, frame, anim, explore]); // eslint-disable-line react-hooks/exhaustive-deps
  const styles = useMemo(() => { const o = {}; for (const m of models) { const atomHalo = new Map(colourBy ?? []); if (explore && m.key === target) for (const a of m.graph.atoms) atomHalo.set(a.id, "#16a34a"); if (explore && m.key === ws.selected) for (const a of m.graph.atoms) if (!atomHalo.has(a.id) && false) atomHalo.set(a.id, SEL); o[m.key] = { atomHalo, bondHalo: new Map(), opacity: 1 }; if (frame && !explore) for (const id of learn.tr.pi) { const bd = m.graph.bonds.find((x) => x.id === id); if (bd && frame.phase !== "product") { o[m.key].bondHalo.set(id, "#a855f7"); } } } return o; }, [models, colourBy, target, ws.selected, frame, explore, learn]); // eslint-disable-line react-hooks/exhaustive-deps
  const ghosts = explore ? animFrame?.ghosts : frame?.ghosts; const ghostModel = explore ? animModel : learnModels[0];
  const items2d = useMemo(() => (explore ? itemsOf(bodies) : learn ? itemsOf([bodyOfMonomer("m", learn.mol), bodyOfChain("c", learn.after, null)]).map((it, i) => ({ ...it, title: i ? `${additionById(learn.monId).polymerShort} after the step` : `${additionById(learn.monId).name} (monomer)`, sub: i ? `n = ${learn.after.n}` : "approaches the chain end" })) : []), [explore, ws, learn, anim]); // eslint-disable-line react-hooks/exhaustive-deps
  const ext = screenExtent;
  const small3d = bodies.filter((b) => !big(b)); const exX = explore ? Math.max(6, ...small3d.map((b) => ext(b)[0])) : 0; const exY = explore ? Math.max(3.4, ...small3d.map((b) => ext(b)[1])) : 0; const br2 = (v) => Math.ceil(v / 2) * 2;
  const learnR = learn ? radiusOfCoords(learn.after.coords) : 4;
  const fit = explore ? { radius: Math.min(16, br2(exY)), halfW: Math.min(26, br2(exX)) } : { radius: Math.min(11, Math.max(4.2, learnR * 0.85)), halfW: Math.max(7.5, Math.min(16, learnR * 1.1)) };
  const fitKey = explore ? `x-${bodies.length > 0 ? "s" : "e"}-${fit.radius}-${fit.halfW}` : `l-${lix}-${learn?.steps ?? 0}`;
  const coarse = explore ? bodies.filter(big) : [];
  const unitCount = selChain?.chain.n ?? 0; const sel2 = selChain ? W.selectedBody(ws) : null; void sel2;

  // ---- test hook ---------------------------------------------------------------------------------------------------------------------------------------------------
  useEffect(() => { test.addition = { ws: () => wsRef.current, api: () => apiRef.current, opts: () => opts, mode, setMode, learn: () => learn, lix, pickLearn, learnNext, play: () => A.play(0), setT: (t) => A.set(t), t: () => A.t, frame: () => frame, addMonomer: (id) => addMonomer(id), dropMonomer, makeDimer, incorporate, addUnit, removeUnit, setN, applyOpt, undo: onUndo, redo: onRedo, clear: onClear, selectBody: (id) => setWs(W.select(wsRef.current, id)), msg: () => msg?.text, anim: () => animRef.current, info: () => (selChain ? chainInfo(selChain.chain) : null), bodies: () => wsRef.current.bodies, setInfo, setTrayOpen, findTarget, rotate, dragProp, models: () => models.map((m) => m.key), items2d: () => items2d, step: () => ({ t: A.t, playing: A.playing }) }; });

  // ---- UI ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const left = explore
    ? <Tray title="Tray" sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={(tile) => dropMonomer(tile.data.monId, 0, 0, true)} hostDrag={hostDrag} onClear={onClear} help="Drag a monomer onto the canvas, or tap it. Drop another on a chain end to grow it." />
    : <LearnList title="Addition polymers" subtitle="one example per button" items={ADDITION_LEARN.map((x) => ({ id: x.id, label: additionById(x.id).name, sub: `→ ${additionById(x.id).polymerShort}` }))} sel={lix} onPick={pickLearn} busy={A.playing} />;
  const hint = msg?.text ?? (explore ? (anim ? "Adding a unit…" : ws.bodies.length ? "Tap a molecule to move, turn or remove it. Drag a monomer onto the end of a chain to grow it." : "Blank canvas: drag a monomer from the tray (or tap it).") : learn ? "Press Play, or scrub with Fine." : "Choose an example on the left.");
  const eq = learn ? `n ${MONOMER_TEXT[learn.monId]}  →  [–${unitCondensed(learn.monId)}–]ₙ` : "Choose an example";
  const learnFacts = learn && frame ? (() => { const tail = learn.mol.tail; const hs = nbrs(frame.graph, tail).filter((n) => elOf(frame.graph, n.other) === "H").map((n) => n.other); const ang = hs.length >= 2 ? angleDeg(frame.coords[hs[0]], frame.coords[tail], frame.coords[hs[1]]) : null; const dbl = frame.graph.bonds.some((b) => b.id === learn.mol.cc && b.order === 2);
    return { ang, dbl }; })() : null;
  const phaseLabel = frame ? ({ approach: "The monomer approaches the chain end", transition: "Bonds forming (dashed green) and breaking (dashed amber); the π bond opens", product: "Product: the carbons are now sp³ (tetrahedral)" })[frame.phase] : "";
  const learnBar = !explore && learn && (
    <div className="ps-learnbar" data-testid="ps-learnbar">
      <Btn icon={Play} onClick={() => A.play(0)} disabled={A.playing} testId="learn-play" className="ps-big44" label="Play this step">Play</Btn>
      <Btn icon={RotateCcw} onClick={() => { A.set(0); A.play(0); }} testId="learn-replay2" className="ps-big44" label="Replay from the start">Replay</Btn>
      <label className="ps-fine"><span>Fine</span><input type="range" min="0" max="1000" value={Math.round(A.t * 1000)} onChange={(e) => A.set(Number(e.target.value) / 1000)} data-testid="learn-fine" aria-label="Fine control: scrub through the step" /></label>
      <Btn icon={Plus} onClick={learnNext} disabled={A.t < 1} testId="learn-another" className="ps-big44" label="Add another unit to the chain">Add another unit</Btn>
    </div>);
  const chainOpts = (
    <Popover title="Chain options" onClose={() => setOptOpen(false)} testId="chain-options" className="ps-optmenu">
      <div className="ps-optstack">
      <Seg value={opts.end} onChange={(v) => applyOpt({ end: v }, v === "H" ? "Chain ends are hydrogen atoms." : "Chain ends are open connection ports ‘~’: continuation bonds, not radicals.")} label="End groups" testId="opt-end" options={[{ id: "H", label: "End: H" }, { id: "port", label: "End: open ports" }]} />
      <Seg value={opts.conf} onChange={(v) => applyOpt({ conf: v }, v === "zigzag" ? "Zigzag conformation (extended)." : "Coiled conformation: same molecule, different shape.")} label="Conformation" testId="opt-conf" options={[{ id: "zigzag", label: "Zigzag" }, { id: "coil", label: "Coil" }]} />
      <Seg value={opts.arrangement} onChange={(v) => applyOpt({ arrangement: v }, v === "head-to-tail" ? "Head-to-tail (the usual arrangement)." : "Alternating head-to-head and tail-to-tail arrangement.")} label="Arrangement" testId="opt-arr" options={[{ id: "head-to-tail", label: "Head-to-tail" }, { id: "alternating", label: "Head-to-head / tail-to-tail" }]} />
      <Seg value={opts.tact ?? "none"} onChange={(v) => applyOpt({ tact: v === "none" ? null : v }, "Tacticity is the arrangement of the side groups in space (configuration); it is measured from the 3D model.")} label="Tacticity" testId="opt-tact" options={TACT.map((t) => ({ ...t, disabled: t.id !== "none" && !!selChain && !stereocentres(selChain.chain, false).length, title: t.id !== "none" ? "Needs a side group on a stereogenic backbone carbon" : undefined }))} />
      </div>
    </Popover>);
  const unitsBar = explore && (
    <div className="ps-optbar" data-testid="ps-optbar">
      <div className="ps-stepper" role="group" aria-label="Chain length"><span className="ps-steplabel">Units n</span>
        <button type="button" className="ps-btn ps-big44" onClick={removeUnit} disabled={!selChain || unitCount <= 1 || !!anim} aria-label="Remove one unit" data-testid="units-minus"><Minus size={16} aria-hidden="true" /></button>
        <input type="range" min="1" max={MAX_UNITS > 100 ? 100 : MAX_UNITS} value={unitCount || 1} disabled={!selChain || !!anim} onChange={(e) => setN(Number(e.target.value))} data-testid="units-slider" aria-label="Number of repeat units" />
        <b className="ps-stepval" data-testid="units-val">{unitCount || "—"}</b>
        <button type="button" className="ps-btn ps-big44" onClick={addUnit} disabled={!selChain || !!anim} aria-label="Add one unit (animated)" data-testid="units-plus"><Plus size={16} aria-hidden="true" /> Add unit</button></div>
    </div>);
  const stage = (
    <div className="ps-stagewrap" ref={boxRef} data-le-drop="1" data-testid="ps-stagewrap">
      <PolyStage models={models} styles={styles} radius={fit.radius} halfW={fit.halfW} fitKey={fitKey} reduced={reduced} apiRef={apiRef} testId="ps-stage" className="ps-stage" ariaLabel="3D molecular model" animating={A.playing || !!anim}
        onAtom={is3d(rep) ? onAtom : undefined} onEmpty={onEmpty} drag={is3d(rep) ? dragProp : undefined} space={rep === "space"} labels={view.labels} showH ghostModel={ghostModel} ghosts={ghosts}
        extra={coarse.map((b) => <CoarseChain key={b.id} n={b.chain.n} coil={b.chain.conf === "coil"} pose={b.pose} colour="#38bdf8" />)} />
      {!is3d(rep) && items2d.length > 0 && <RepPanel items={items2d} rep={rep} selKey={explore ? ws.selected : null} onSelect={explore ? (k) => setWs(W.select(wsRef.current, k)) : undefined} onDelete={explore ? del : undefined} />}
      {explore && ws.bodies.length === 0 && <p className="le-blankmsg ps-blankmsg" data-testid="ps-blank">Blank canvas: drag a monomer from the tray</p>}
      {is3d(rep) && explore && selBody && !anim && <MoleculeTools at={at} name="molecule" onRotate={rotate} onDelete={() => del(selBody.id)} />}
      {is3d(rep) && <ResetView onClick={() => apiRef.current?.reset?.()} />}
      {coarse.length > 0 && is3d(rep) && <Chip tone="warn" testId="coarse-chip">Coarse-grained view: one bead per repeat unit (not atoms)</Chip>}
      <span className="ps-construct" data-testid="construction-chip" title={CONSTRUCTION_NOTE}>Construction model: not a spontaneous reaction</span>
    </div>);
  return (
    <div className="ps-tabbody" data-testid="tab-addition">
      {!present && (<div className="ps-toolbar" data-testid="toolbar-addition">
        <ModeSwitch mode={mode} onChange={(m) => { setMode(m); setMsg(null); }} testId="add-mode" label="Learn or Explore" />
        {explore && (<><Btn icon={Undo2} onClick={onUndo} disabled={!ws.past.length || !!anim} testId="undo" label="Undo the last change" className="ps-big44 ps-icononly" /><Btn icon={Redo2} onClick={onRedo} disabled={!ws.future.length || !!anim} testId="redo" label="Redo" className="ps-big44 ps-icononly" /></>)}
        {ctx.repSeg}
        <span className="ps-spacer" />
        {explore && <div className="ps-menuwrap"><Btn icon={SlidersHorizontal} onClick={() => setOptOpen(!optOpen)} on={optOpen} testId="chain-opts" label="Chain options: end groups, shape, arrangement, tacticity" className="ps-big44">Chain options</Btn>{optOpen && chainOpts}</div>}
        <Btn icon={PanelRight} onClick={() => setInfo(!info)} on={info} disabled={!selBody} testId="details" label={selBody ? "Information about the selected molecule" : "Information: select a molecule first"} className="ps-big44">Information</Btn>
        {ctx.optionsBtn}
      </div>)}
      <main className={"ps-main has-left" + (explore && !trayOpen ? " tray-closed" : "") + (present ? " is-present" : "")} data-testid="ps-main">
        {!present && left}
        <div className="ps-center">
          {!explore && <BigCaption inline title={eq} caption={learn ? `${additionById(learn.monId).name} → ${additionById(learn.monId).polymer}. ${ADDITION_LEARN[learn.ix].why}` : "Pick an example on the left: each button shows one monomer joining a growing chain."} />}
          {!explore && learnBar}
          {unitsBar}
          <div className="ps-ws" data-testid="ps-workspace">{stage}
            <div className="ps-bottom">
              {!explore && learn && learnFacts && <div className="ps-facts" data-testid="learn-facts"><b>{phaseLabel}.</b> C=C of the monomer: {learnFacts.dbl ? "σ + π (double bond)" : "σ only (single bond)"}; H–C–H angle at the CH₂ carbon in this model ≈ {learnFacts.ang ? Math.round(learnFacts.ang) : "—"}°. Chain: {learn.chain.n} units → {learn.after.n}.</div>}
              <div className={"ps-msg" + (msg?.tone ? ` is-${msg.tone}` : "")} role="status" aria-live="polite" data-testid="ps-msg">{hint}</div>
            </div>
          </div>
        </div>
      </main>
      {info && !present && <Info body={selBody} onClose={() => setInfo(false)} />}
      {ghost && (<div className={"le-ghost" + (ghost.over ? " is-over" : "")} style={{ left: ghost.x, top: ghost.y }} data-testid="tray-ghost" aria-hidden="true"><span className="le-ghost-pic">{ghost.tile.picture}</span><span>{ghost.tile.label}</span></div>)}
    </div>);
}
