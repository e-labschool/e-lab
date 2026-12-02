import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanelRight, Play, Plus, RotateCcw, Redo2, Undo2, Droplets } from "lucide-react";
import { Tray, LearnList, BigCaption, MiniPicture, MoleculeTools, ResetView, ModeSwitch } from "../../shared-learn-explore/index.js";
import PolyStage from "./PolyStage.jsx";
import { Btn, Popover } from "./parts.jsx";
import { RepPanel, useAnim, pseudoAn, is3d, Chip } from "./common.jsx";
import { modelOf, monoColours, radiusOfCoords, pictureOf, qmul, qaxis, qnorm, qrot, centroid, SEL, useKept, screenExtent } from "./view.js";
import { CONDENSATION, condensationById, findSites, checkJoin, join, makeMonomer, makeSmall, counter, linkagesOf, hydrolyse, SITE_LABEL, bodyInfo, buildPolymer } from "../lib/condensation.js";
import { condensationTransition, T2 } from "../lib/transition.js";
import { analyseChain, condensedOf } from "../lib/repeat.js";
import { counts, formulaU, sameCounts, elOf } from "../lib/chem.js";
import * as W from "../lib/workspace.js";
import { CONDENSATION_LEARN } from "../data/text.js";
import "../lib/library.js";

const SITE_COL = { acid: "#f97316", alcohol: "#3b82f6", amine: "#a855f7", "acyl-chloride": "#16a34a" };
const HYD = "#f59e0b";
const SECTIONS = [["Diols and hydroxy acids", ["ethane-1,2-diol", "2-hydroxypropanoic-acid"]], ["Diacids", ["butanedioic-acid", "benzene-1,4-dicarboxylic-acid", "hexanedioic-acid"]], ["Diamines and amino acids", ["hexane-1,6-diamine", "aminoethanoic-acid"]], ["Diacyl chlorides", ["hexanedioyl-dichloride", "benzene-1,4-dicarbonyl-dichloride"]], ["Chain stoppers (one group)", ["ethanol", "ethanoic-acid", "ethylamine"]]];
const pic = new Map();
const tilePic = (id) => { if (!pic.has(id)) { const m = makeMonomer(id); pic.set(id, pictureOf(m.graph, m.coords)); } return pic.get(id); };
const anOf = (b) => (b.kind === "mol" && b.bb?.length ? analyseChain(b.graph, b.bb, b.ends) : pseudoAn(b.graph, b.graph.atoms.find((a) => a.el !== "H")?.id ?? b.graph.atoms[0].id));
const anCache = new WeakMap(); const anMemo = (b) => { let a = anCache.get(b.graph); if (!a) { a = anOf(b); anCache.set(b.graph, a); } return a; };
const rnd2 = (x) => x.toFixed(2);
const small = (kind) => (kind === "hcl" ? "hydrogen chloride, HCl" : "water, H₂O");
function itemsOf(bodies) { return bodies.map((b) => { const an = anMemo(b); return { key: b.id, graph: b.graph, an, title: b.name, sub: formulaU(b.graph), condensed: b.kind === "mol" && b.bb?.length ? condensedOf(b.graph, an) : formulaU(b.graph), note: null }; }); }
const mkBody = (m, pose) => ({ ...m, pose: pose ?? { pos: [0, 0, 0], quat: [0, 0, 0, 1] } });
/** Sequentially join monomer ids (first compatible sites), as the interactive builder does; returns the current product body. */
function assemble(ids) { let cur = makeMonomer(ids[0]); for (let i = 1; i < ids.length; i += 1) { const nxt = makeMonomer(ids[i]); const pr = firstPair(cur, nxt); if (!pr) throw new Error("no compatible sites"); const r = join(cur, pr[0], nxt, pr[1]); if (!r.ok) throw new Error(r.message); cur = r.product; } return cur; }
function firstPair(A, B) { for (const x of findSites(A.graph)) for (const y of findSites(B.graph)) if (checkJoin(x, y).ok) return [x, y]; return null; }
const hist = (r) => ({ type: "join", rule: r.rule, byproduct: r.byproductName, bond: r.link.bond, acylMono: r.link.acylMono, nucMono: r.link.nucMono });

function Info({ body, ws, onClose }) {
  const c = counter(ws.bodies, ws.history); const i = body?.kind === "mol" ? bodyInfo(body) : null;
  return (<Popover title="Information" onClose={onClose} testId="info-popover" className="ps-info"><dl className="ps-dl" data-testid="info">
    {i && <><dt>Selected</dt><dd>{body.name} · {i.formula} · {rnd2(i.mass)} g/mol · {i.atoms} atoms</dd></>}
    <dt>Monomers used</dt><dd data-testid="info-monomers">{c.monomers}</dd>
    <dt>Ester / amide links</dt><dd data-testid="info-links">{c.ester} ester, {c.amide} amide (counted from the structures) = {c.linkagesHistory} (counted from the history) {c.consistent ? "✓" : "✗"}</dd>
    <dt>Water released</dt><dd>{c.waterReleased} (hydrolysis has used {c.waterConsumed})</dd><dt>HCl released</dt><dd>{c.hclReleased}</dd>
    <dt>Molecules</dt><dd>{c.molecules} (monomers − links = {c.acyclicRule}, no rings)</dd>
  </dl><p className="ps-small">The by-product is a real molecule made of atoms from the reactants. Net transformation only: the step-by-step mechanism is not shown.</p></Popover>);
}

export default function CondensationTab({ ctx }) {
  const { store, rep, reduced, present, test, view } = ctx;
  const [mode, setMode] = useKept(store, "con.mode", "explore"); const [ws, setWsRaw] = useKept(store, "con.ws", W.newWorkspace); const wsRef = useRef(ws); wsRef.current = ws;
  const [lix, setLix] = useKept(store, "con.lix", -1); const [learn, setLearn] = useKept(store, "con.learn", null);
  const [trayOpen, setTrayOpen] = useKept(store, "con.tray", true); const [info, setInfo] = useKept(store, "con.info", false); const [hydro, setHydro] = useKept(store, "con.hydro", false);
  const [msg, setMsg] = useState(null); const [ghost, setGhost] = useState(null); const [at, setAt] = useState(null); const [anim, setAnim] = useState(null); const [pending, setPending] = useState(null); const [target, setTarget] = useState(null);
  const A = useAnim(reduced); const apiRef = useRef(null); const boxRef = useRef(null); const dragRef = useRef(null); const animRef = useRef(null); animRef.current = anim; const pendRef = useRef(null); pendRef.current = pending;
  const say = (text, tone = "info") => setMsg({ text, tone }); const setWs = (w) => { wsRef.current = w; setWsRaw(w); }; const explore = mode === "explore";

  // ---- Learn -------------------------------------------------------------------------------------------------------------------------------------------------------
  const setupLearn = useCallback((ix, k = null, base = null) => {
    const ex = CONDENSATION_LEARN[ix]; const kk = k ?? ex.k; const cur = base ?? assemble(ex.ids.slice(0, kk)); const nid = ex.ids[kk]; if (!nid) return { ix, cur, done: true, kk };
    const nxt = makeMonomer(nid); const pr = firstPair(cur, nxt); const r = condensationTransition(cur, pr[0], nxt, pr[1]); return { ix, cur, nxt, kk, tr: r.transition, res: r.result, done: false };
  }, []);
  const pickLearn = (ix) => { A.set(0); setLix(ix); setLearn(setupLearn(ix)); setMsg(null); };
  const learnAnother = () => { if (!learn || learn.done || !learn.res) return; A.set(0); setLearn(setupLearn(learn.ix, learn.kk + 1, learn.res.product)); };
  const frame = learn?.tr ? learn.tr.frameAt(A.t) : null;

  // ---- Explore: join, hydrolyse ----------------------------------------------------------------------------------------------------------------------------------------
  const startJoin = useCallback((Abody, sA, Bbody, sB, removeIds) => {
    if (animRef.current) return; const r = condensationTransition(Abody, sA, Bbody, sB); if (!r.ok) { say(r.message, "warn"); return; }
    const a = { tr: r.transition, res: r.result, bodyId: Abody.id, removeIds, pose: Abody.pose, Bbody }; setAnim(a); animRef.current = a; setPending(null);
    say(`${r.message}. Dashed green bonds form, dashed amber bonds break; the by-product is a real molecule built from atoms of the reactants.`);
    A.play(0, () => { const cur = wsRef.current; const pose = Abody.pose; const prod = mkBody(r.result.product, { pos: [...pose.pos], quat: [...pose.quat] });
      const sc = r.result.byproduct.coords; const cen = centroid(sc); const lc = {}; for (const [id, p] of Object.entries(sc)) lc[id] = p.map((v, i) => v - cen[i]); const sp = qrot(pose.quat, cen).map((v, i) => v + pose.pos[i]);
      const sb = mkBody({ ...r.result.byproduct, coords: lc }, { pos: sp, quat: [...pose.quat] });
      const remove = [Abody.id, ...removeIds.filter((x) => x !== Abody.id)]; setWs(W.replaceBodies(cur, remove, [prod, sb], hist(r.result), prod.id)); setAnim(null); animRef.current = null;
      say(`Ester/amide link formed (${r.result.rule}); ${small(r.result.byproductName === "hydrogen chloride" ? "hcl" : "water")} released. Atoms in = atoms out.`, "ok"); });
  }, [A]);
  const addMonomerBody = (id, pos = null) => { const m = makeMonomer(id); const r = W.addBody(wsRef.current, mkBody(m), pos); if (!r.ok) { say(r.message, "warn"); return null; } setWs(r.ws); say(`${condensationById(id).name} added: ${findSites(m.graph).map((s) => SITE_LABEL[s.type]).join(" and ")}. Tap one of its reactive groups, then a group on another molecule; or drag another monomer onto a group.`, "ok"); return r; };
  const addWater = (pos = null) => { const r = W.addBody(wsRef.current, mkBody(makeSmall("water")), pos); if (!r.ok) { say(r.message, "warn"); return; } setWs(r.ws); say("Water added: it is the second reactant for hydrolysis (turn Hydrolysis on and tap an ester or amide link)."); };
  const worldOf = (b, p) => qrot(b.pose.quat, p).map((v, i) => v + b.pose.pos[i]);
  const siteAtoms = (b) => (b.kind === "mol" ? findSites(b.graph) : []);
  const joinNewMonomerTo = (Tbody, siteT, id) => { const m = makeMonomer(id); const sites = findSites(m.graph); let pair = null; let why = null; for (const s of sites) { const c = checkJoin(siteT, s, false); if (c.ok) { pair = s; break; } why = c.message; } if (!pair) { say(why ?? "No compatible group on that monomer.", "warn"); return false; } startJoin(Tbody, siteT, mkBody(m), pair, []); return true; };
  const siteOfTap = (b, atomId) => siteAtoms(b).find((s) => s.atoms.includes(atomId)) ?? null;
  const onAtom = useCallback((atomId, key) => {
    const b = wsRef.current.bodies.find((x) => x.id === key); if (!b || animRef.current) return; setWs(W.select(wsRef.current, key));
    if (hydro) { const L = linkagesOf(b).find((l) => l.atoms.includes(atomId)); if (!L) { say("Hydrolysis: tap an ester or amide link on a chain (the highlighted C(=O)–O or C(=O)–N).", "info"); return; }
      const water = wsRef.current.bodies.find((x) => x.kind === "water"); if (!water) { say("Hydrolysis needs a water molecule: add the Water tile to the canvas first.", "warn"); return; }
      const r = hydrolyse(b, L.bond, water); if (!r.ok) { say(r.message, "warn"); return; } const [acid, nuc] = r.products; const pa = { pos: [b.pose.pos[0] - 1.2, b.pose.pos[1], b.pose.pos[2]], quat: [...b.pose.quat] }; const pn = { pos: [b.pose.pos[0] + 1.2, b.pose.pos[1], b.pose.pos[2]], quat: [...b.pose.quat] };
      setWs(W.replaceBodies(wsRef.current, [b.id, water.id], [mkBody(acid, pa), mkBody(nuc, pn)], { type: "hydrolysis", bond: L.bond }, null)); say(r.message + " One water molecule was used.", "ok"); return; }
    const s = siteOfTap(b, atomId);
    if (!s) { say(b.kind === "mol" ? `${elOf(b.graph, atomId)} atom of ${b.name}: not a reactive group. Reactive groups are highlighted.` : `${b.name}: a by-product (it is not a reactant here).`); return; }
    const p = pendRef.current;
    if (!p) { setPending({ id: b.id, site: s }); say(`${SITE_LABEL[s.type]} selected. Now tap a compatible group on another molecule (or press the same one to deselect).`); return; }
    if (p.id === b.id && p.site.atoms[0] === s.atoms[0]) { setPending(null); say("Selection cleared."); return; }
    const PA = wsRef.current.bodies.find((x) => x.id === p.id); if (!PA) { setPending(null); return; }
    const chk = checkJoin(p.site, s, p.id === b.id); if (!chk.ok) { say(chk.message, "warn"); return; }
    startJoin(PA, p.site, b, s, [b.id]);
  }, [hydro, startJoin]); // eslint-disable-line react-hooks/exhaustive-deps
  const onEmpty = useCallback(() => { if (explore && wsRef.current.selected) setWs(W.select(wsRef.current, null)); }, [explore]);
  const findTarget = useCallback((cx, cy) => { const api = apiRef.current; if (!api) return null; let best = null;
    for (const b of wsRef.current.bodies) { if (b.kind !== "mol") continue; for (const s of findSites(b.graph)) for (const id of s.atoms) { const pt = api.screenOf(b.id, id); if (!pt) continue; const d = Math.hypot(pt.clientX - cx, pt.clientY - cy); if (d < 70 && (!best || d < best.d)) best = { b, s, d }; } } return best; }, []);
  const dropTile = useCallback((tile, cx, cy, tapped) => {
    if (animRef.current) { say("Wait for the step to finish.", "info"); return; }
    if (tile.data.water) { addWater(); return; }
    const id = tile.data.mon;
    if (tapped) { const p = pendRef.current; if (p) { const PB = wsRef.current.bodies.find((x) => x.id === p.id); if (PB && joinNewMonomerTo(PB, p.site, id)) return; return; } addMonomerBody(id); return; }
    const t = findTarget(cx, cy); if (t) { joinNewMonomerTo(t.b, t.s, id); return; }
    let pos = null; if (apiRef.current?.worldAt) { const w = apiRef.current.worldAt(cx, cy); if (w) pos = [Math.max(-8, Math.min(8, w[0])), Math.max(-4.4, Math.min(4.4, w[1])), 0]; } addMonomerBody(id, pos);
  }, [findTarget]); // eslint-disable-line react-hooks/exhaustive-deps
  const sections = useMemo(() => [...SECTIONS.map(([title, ids]) => ({ id: title, title, tiles: ids.map((id) => { const p = tilePic(id); const d = condensationById(id); return { id: `mon-${id}`, data: { mon: id }, label: d.name.replace(/ \(.*\)/, ""), name: d.family, picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={44} /> }; }) })),
    { id: "small", title: "Small molecule", tiles: [{ id: "small-water", data: { water: true }, label: "Water", name: "for hydrolysis", picture: <Droplets size={36} aria-hidden="true" /> }] }], []);
  const inStage = (x, y) => { const el = boxRef.current; if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const hostDrag = useCallback((e, tile) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return; e.preventDefault(); const st = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; setGhost({ tile, x: e.clientX, y: e.clientY, over: false });
    const mv = (ev) => { if (ev.pointerId !== st.id) return; if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) > 6) st.moved = true; const over = st.moved && inStage(ev.clientX, ev.clientY); setGhost({ tile, x: ev.clientX, y: ev.clientY, over }); const t = over && !tile.data.water ? findTarget(ev.clientX, ev.clientY) : null; setTarget(t ? { id: t.b.id, atoms: t.s.atoms } : null);
      if (over) say(t ? `Release to join this monomer to the ${SITE_LABEL[t.s.type]} group.` : "Release to place it on the canvas. Drop it on a highlighted group to join."); };
    const end = (ev, cancel) => { if (ev.pointerId !== st.id) return; window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cc); setGhost(null); setTarget(null); if (cancel) return;
      if (!st.moved) { dropTile(tile, 0, 0, true); return; } if (!inStage(ev.clientX, ev.clientY)) { say("Dropped outside the canvas: nothing changed."); return; } dropTile(tile, ev.clientX, ev.clientY, false); };
    const up = (ev) => end(ev, false); const cc = (ev) => end(ev, true); window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cc);
  }, [findTarget, dropTile]);
  const onClear = () => { if (animRef.current) return; setWs(W.clearAll(wsRef.current)); setPending(null); say("Canvas cleared: blank again (Undo brings it back)."); };
  const onUndo = () => { if (animRef.current) return; setWs(W.undo(wsRef.current)); setPending(null); say("Undone."); }; const onRedo = () => { if (animRef.current) return; setWs(W.redo(wsRef.current)); setPending(null); say("Redone."); };
  const del = (id) => { if (animRef.current) return; setWs(W.removeBody(wsRef.current, id)); setPending(null); say("Molecule removed (Undo brings it back)."); };
  const dragProp = useMemo(() => (explore ? { accepts: (p) => wsRef.current.bodies.some((b) => b.id === p.model) && !animRef.current, drag: (pick, dx, dy, ev, basis) => { const b = wsRef.current.bodies.find((x) => x.id === pick.model); if (!b) return; dragRef.current = b.id; if (wsRef.current.selected !== b.id) setWs(W.select(wsRef.current, b.id)); const k = basis.worldPerPixel;
    b.pose.pos[0] = Math.max(-9, Math.min(9, b.pose.pos[0] + (basis.right[0] * dx - basis.up[0] * dy) * k)); b.pose.pos[1] = Math.max(-5, Math.min(5, b.pose.pos[1] + (basis.right[1] * dx - basis.up[1] * dy) * k)); b.pose.pos[2] += (basis.right[2] * dx - basis.up[2] * dy) * k; apiRef.current?.invalidate?.(); },
    end: () => { const id = dragRef.current; dragRef.current = null; const D = wsRef.current.bodies.find((x) => x.id === id); if (!D || D.kind !== "mol") return; let best = null;
      for (const O of wsRef.current.bodies) { if (O.id === D.id || O.kind !== "mol") continue; for (const sd of findSites(D.graph)) for (const so of findSites(O.graph)) { if (!checkJoin(sd, so).ok) continue; const dd = Math.hypot(...worldOf(D, D.coords[sd.end]).map((v, i) => v - worldOf(O, O.coords[so.end])[i])); if (dd < 3.4 && (!best || dd < best.dd)) best = { O, sd, so, dd }; } }
      if (best) { setWs(W.select(wsRef.current, best.O.id)); startJoin(best.O, best.so, D, best.sd, [D.id]); } } } : undefined), [explore, startJoin]); // eslint-disable-line react-hooks/exhaustive-deps
  const selBody = W.selectedBody(ws);
  useEffect(() => { if (!selBody || !explore || !is3d(rep)) { setAt(null); return undefined; } let raf = 0; const loop = () => { const api = apiRef.current; const box = boxRef.current; if (api && box) { const w = worldOf(selBody, centroid(selBody.coords)); const p = api.screenOfPoint(w); const r = box.getBoundingClientRect();
      if (p) { const x = Math.max(8, Math.min(r.width - 110, p.clientX - r.left - 26)); let low = p.clientY; for (const q of Object.values(selBody.coords)) { const s2 = api.screenOfPoint(worldOf(selBody, q)); if (s2 && s2.clientY > low) low = s2.clientY; } const y = Math.max(70, Math.min(r.height - 64, low - r.top + 84)); setAt((o) => (o && Math.abs(o.x - x) < 1 && Math.abs(o.y - y) < 1 ? o : { x, y })); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [selBody, explore, rep]);
  const rotate = (dx, dy) => { const b = W.selectedBody(wsRef.current); const api = apiRef.current; if (!b || !api) return; const bs = api.cameraBasis(); const k = 0.012; b.pose.quat = qnorm(qmul(qaxis(bs.up, dx * k), qmul(qaxis(bs.right, dy * k), b.pose.quat))); api.invalidate?.(); };

  // ---- scene --------------------------------------------------------------------------------------------------------------------------------------------------------
  const bodies = ws.bodies.filter((b) => !anim || (b.id !== anim.bodyId && !anim.removeIds.includes(b.id)));
  const exploreModels = useMemo(() => bodies.map((b) => modelOf(b.id, b.graph, b.coords, b.pose)), [ws, anim]); // eslint-disable-line react-hooks/exhaustive-deps
  const animFrame = anim ? anim.tr.frameAt(A.t) : null; const animModel = anim ? modelOf(`anim-${anim.bodyId}`, animFrame.graph, animFrame.coords, anim.pose) : null;
  const learnModel = learn?.tr && frame ? modelOf("learn", frame.graph, frame.coords, { pos: [0, 0, 0], quat: [0, 0, 0, 1] }) : null;
  const learnStatic = learn && !learn.tr ? modelOf("learn-end", learn.cur.graph, learn.cur.coords, { pos: [0, 0, 0], quat: [0, 0, 0, 1] }) : null;
  const models = explore ? [...exploreModels, ...(animModel ? [animModel] : [])] : [learnModel ?? learnStatic].filter(Boolean);
  const siteHalo = (b) => { const m = new Map(); if (view.sites !== false && b.kind === "mol") for (const s of findSites(b.graph)) for (const a of s.atoms) m.set(a, SITE_COL[s.type]); return m; };
  const colourBy = useMemo(() => (view.colourMonomer ? monoColours(explore ? bodies.map((b) => b.graph) : learn?.tr ? [frame.graph] : []) : null), [view.colourMonomer, ws, learn, frame, anim, explore]); // eslint-disable-line react-hooks/exhaustive-deps
  const styles = useMemo(() => { const o = {}; for (const m of models) { const src = explore ? ws.bodies.find((b) => b.id === m.key) : null; const atomHalo = colourBy ? new Map(colourBy) : src ? siteHalo(src) : new Map(); const bondHalo = new Map();
    if (explore && pending && pending.id === m.key) for (const a of pending.site.atoms) atomHalo.set(a, SEL); if (explore && target && target.id === m.key) for (const a of target.atoms) atomHalo.set(a, "#facc15");
    if (explore && hydro && src) for (const L of linkagesOf(src)) { for (const a of L.atoms) atomHalo.set(a, HYD); bondHalo.set(L.bond, HYD); }
    if (!explore && learn?.tr && frame && frame.phase !== "product") for (const s of [learn.res.link]) void s;
    o[m.key] = { atomHalo, bondHalo, opacity: 1 }; } return o; }, [models, ws, colourBy, pending, target, hydro, explore, view.sites]); // eslint-disable-line react-hooks/exhaustive-deps
  const ghosts = explore ? animFrame?.ghosts : frame?.ghosts; const ghostModel = explore ? animModel : learnModel;
  const items2d = useMemo(() => (explore ? itemsOf(bodies) : learn ? itemsOf(learn.tr ? [mkBody({ ...learn.cur, name: "Chain so far" }), mkBody({ ...learn.nxt, name: `${learn.nxt.name} (incoming)` }), mkBody({ ...learn.res.product, name: "Product" }), mkBody({ ...learn.res.byproduct, name: learn.res.byproduct.name })] : [mkBody({ ...learn.cur, name: "Final chain" })]) : []), [explore, ws, learn, anim]); // eslint-disable-line react-hooks/exhaustive-deps
  const ext = screenExtent;
  const exX = explore ? Math.max(6, ...bodies.map((b) => ext(b)[0])) : 0; const exY = explore ? Math.max(3.4, ...bodies.map((b) => ext(b)[1])) : 0; const br2 = (v) => Math.ceil(v / 2) * 2;
  const learnR = learn?.res ? Math.max(radiusOfCoords(learn.res.product.coords), radiusOfCoords(learn.cur.coords)) + 1 : 4;
  const fit = explore ? { radius: Math.min(16, br2(exY)), halfW: Math.min(26, br2(exX)) } : { radius: Math.min(12, Math.max(4, learnR * 0.8)), halfW: Math.max(7, Math.min(16, learnR * 1.1)) };
  const fitKey = explore ? `x-${bodies.length ? "s" : "e"}-${fit.radius}-${fit.halfW}` : `l-${lix}-${learn?.kk ?? 0}`;
  const cnt = counter(ws.bodies, ws.history);
  useEffect(() => { test.condensation = { ws: () => wsRef.current, api: () => apiRef.current, mode, setMode, learn: () => learn, lix, pickLearn, learnAnother, play: () => A.play(0), setT: (t) => A.set(t), frame: () => frame, addMonomer: (id) => addMonomerBody(id), addWater, onAtom, startJoin, undo: onUndo, redo: onRedo, clear: onClear, setHydro, hydro, counter: () => cnt, anim: () => animRef.current, msg: () => msg?.text, pending: () => pending, selectBody: (id) => setWs(W.select(wsRef.current, id)), dropTile, findTarget, step: () => ({ t: A.t, playing: A.playing }), items2d: () => items2d, models: () => models.map((m) => m.key), dragProp, rotate, setInfo }; });

  const left = explore
    ? <Tray title="Tray" sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={(tile) => dropTile(tile, 0, 0, true)} hostDrag={hostDrag} onClear={onClear} help="Drag a monomer onto the canvas, or tap it. Drop it on a highlighted reactive group to join." />
    : <LearnList title="Condensation" subtitle="one example per button" items={CONDENSATION_LEARN.map((x) => ({ id: x.id, label: x.label, sub: x.sub }))} sel={lix} onPick={pickLearn} busy={A.playing} />;
  const ex = lix >= 0 ? CONDENSATION_LEARN[lix] : null;
  const learnEq = learn?.res ? `${formulaU(learn.cur.graph)} + ${formulaU(learn.nxt.graph)}  →  ${formulaU(learn.res.product.graph)} + ${formulaU(learn.res.byproduct.graph)}` : ex ? "End of this sequence" : "Choose an example";
  const learnFacts = learn?.res ? (() => { const before = { atoms: [...learn.cur.graph.atoms, ...learn.nxt.graph.atoms], bonds: [] }; const after = { atoms: [...learn.res.product.graph.atoms, ...learn.res.byproduct.graph.atoms], bonds: [] }; return { ok: sameCounts(before, after), n: learn.cur.graph.atoms.length + learn.nxt.graph.atoms.length }; })() : null;
  const phaseLabel = frame ? ({ approach: "The reactive groups approach", transition: "Bonds forming (dashed green) and breaking (dashed amber)", product: "Product and by-product" })[frame.phase] : "";
  const learnBar = !explore && learn && (<div className="ps-learnbar" data-testid="ps-learnbar">
    <Btn icon={Play} onClick={() => A.play(0)} disabled={A.playing || !learn.tr} testId="learn-play" className="ps-big44" label="Play this step">Play</Btn>
    <Btn icon={RotateCcw} onClick={() => { A.set(0); A.play(0); }} disabled={!learn.tr} testId="learn-replay2" className="ps-big44" label="Replay from the start">Replay</Btn>
    <label className="ps-fine"><span>Fine</span><input type="range" min="0" max="1000" value={Math.round(A.t * 1000)} disabled={!learn.tr} onChange={(e) => A.set(Number(e.target.value) / 1000)} data-testid="learn-fine" aria-label="Fine control: scrub through the step" /></label>
    <Btn icon={Plus} onClick={learnAnother} disabled={A.t < 1 || !learn.res || !learn.ex?.ids?.[learn.kk + 1] && !CONDENSATION_LEARN[learn.ix].ids[learn.kk + 1]} testId="learn-another" className="ps-big44" label="Add the next monomer of this example">Next monomer</Btn></div>);
  const legend = explore && view.sites !== false && (<div className="ps-sitelegend" data-testid="site-legend" aria-label="Reactive groups">{Object.entries(SITE_LABEL).map(([k, v]) => <span key={k} className="ps-legchip"><i style={{ background: SITE_COL[k] }} />{v}</span>)}{hydro && <span className="ps-legchip"><i style={{ background: HYD }} />ester / amide link</span>}</div>);
  const counters = explore && (<div className="ps-counters" data-testid="counters"><span>Monomers {cnt.monomers}</span><span>Ester links {cnt.ester}</span><span>Amide links {cnt.amide}</span><span>Water released {cnt.waterReleased}</span><span>HCl released {cnt.hclReleased}</span><span>Free reactive ends {Object.values(cnt.remaining).reduce((s, v) => s + v, 0)}</span></div>);
  const hint = msg?.text ?? (explore ? (anim ? "Joining…" : hydro ? "Hydrolysis is on: tap an ester or amide link (needs a water molecule on the canvas)." : ws.bodies.length ? "Tap a reactive group, then a compatible group on another molecule. Drag a molecule onto a group to join." : "Blank canvas: drag a monomer from the tray (or tap it).") : learn ? "Press Play, or scrub with Fine." : "Choose an example on the left.");
  const stage = (
    <div className="ps-stagewrap" ref={boxRef} data-le-drop="1" data-testid="ps-stagewrap">
      <PolyStage models={models} styles={styles} radius={fit.radius} halfW={fit.halfW} fitKey={fitKey} reduced={reduced} apiRef={apiRef} testId="ps-stage" className="ps-stage" ariaLabel="3D molecular model" animating={A.playing || !!anim}
        onAtom={is3d(rep) ? onAtom : undefined} onEmpty={onEmpty} drag={is3d(rep) ? dragProp : undefined} space={rep === "space"} labels={view.labels} showH ghostModel={ghostModel} ghosts={ghosts} />
      {!is3d(rep) && items2d.length > 0 && <RepPanel items={items2d} rep={rep} selKey={explore ? ws.selected : null} onSelect={explore ? (k) => setWs(W.select(wsRef.current, k)) : undefined} onDelete={explore ? del : undefined} onAtom={explore ? (a, k) => onAtom(a, k) : undefined} />}
      {explore && ws.bodies.length === 0 && <p className="le-blankmsg ps-blankmsg" data-testid="ps-blank">Blank canvas: drag a monomer from the tray</p>}
      {is3d(rep) && explore && selBody && !anim && <MoleculeTools at={at} name="molecule" onRotate={rotate} onDelete={() => del(selBody.id)} />}
      {is3d(rep) && <ResetView onClick={() => apiRef.current?.reset?.()} />}
      <span className="ps-construct" data-testid="construction-chip" title="Net transformation: not a mechanism">Net condensation model: not a mechanism</span>
    </div>);
  return (
    <div className="ps-tabbody" data-testid="tab-condensation">
      {!present && (<div className="ps-toolbar" data-testid="toolbar-condensation">
        <ModeSwitch mode={mode} onChange={(m) => { setMode(m); setMsg(null); }} testId="con-mode" label="Learn or Explore" />
        {explore && (<><Btn icon={Undo2} onClick={onUndo} disabled={!ws.past.length || !!anim} testId="undo" label="Undo the last change" className="ps-big44 ps-icononly" /><Btn icon={Redo2} onClick={onRedo} disabled={!ws.future.length || !!anim} testId="redo" label="Redo" className="ps-big44 ps-icononly" /></>)}
        {ctx.repSeg}<span className="ps-spacer" />
        {explore && <Btn icon={Droplets} onClick={() => { setHydro(!hydro); setPending(null); }} on={hydro} testId="hydrolysis" label="Hydrolysis: break an ester or amide link with water" className="ps-big44">Hydrolysis</Btn>}
        <Btn icon={PanelRight} onClick={() => setInfo(!info)} on={info} disabled={!explore} testId="details" label="Information: counts derived from the structures" className="ps-big44">Information</Btn>
        {ctx.optionsBtn}
      </div>)}
      <main className={"ps-main has-left" + (explore && !trayOpen ? " tray-closed" : "") + (present ? " is-present" : "")} data-testid="ps-main">
        {!present && left}
        <div className="ps-center">
          {!explore && <BigCaption inline title={learnEq} caption={ex ? `${ex.label}. ${ex.why}` : "Pick an example on the left: each button shows monomers joining by condensation."} />}
          {!explore && learnBar}{explore && <div className="ps-infobar">{counters}{legend}</div>}
          <div className="ps-ws" data-testid="ps-workspace">{stage}
            <div className="ps-bottom">
              {!explore && learn?.res && learnFacts && <div className="ps-facts" data-testid="learn-facts"><b>{phaseLabel}.</b> Link formed: {learn.res.rule} (–C(=O)–{learn.res.rule === "ester" ? "O" : "NH"}–). By-product: {small(learn.res.byproductName === "hydrogen chloride" ? "hcl" : "water")}, made from atoms of the reactants. Atoms conserved: {learnFacts.ok ? "yes" : "NO"} ({learnFacts.n} atoms in, {learnFacts.n} out).</div>}
              <div className={"ps-msg" + (msg?.tone ? ` is-${msg.tone}` : "")} role="status" aria-live="polite" data-testid="ps-msg">{hint}</div>
            </div>
          </div>
        </div>
      </main>
      {info && !present && explore && <Info body={selBody} ws={ws} onClose={() => setInfo(false)} />}
      {ghost && (<div className={"le-ghost" + (ghost.over ? " is-over" : "")} style={{ left: ghost.x, top: ghost.y }} data-testid="tray-ghost" aria-hidden="true"><span className="le-ghost-pic">{ghost.tile.picture}</span><span>{ghost.tile.label}</span></div>)}
    </div>);
}
export { buildPolymer, CONDENSATION };
