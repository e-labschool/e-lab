import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpenCheck, FlaskConical, HelpCircle, PanelRight, Presentation, Redo2, Settings2, Undo2, X, Columns2 } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { useSimulationSessionState } from "../../components/interactive-shell/simulationSession.js";
import "../../components/simulation/SimulationDashboard.css";
import useReducedMotion from "../shared-3d/useReducedMotion.js";
import { useElementSize, useIsDark, layoutClass } from "../mole-lab/ui/hooks.js";
import { Tray, LearnList, NextBar, MiniPicture, MoleculeTools, ResetView } from "../shared-learn-explore/index.js";
import MolStage from "../isomerism-explorer/scene/MolStage.jsx";
import { Btn, Popover, Seg, Toggle } from "./ui/parts.jsx";
import Details, { InfoStrip, Stepper } from "./ui/Panels.jsx";
import GroupTeachingStrip from "./ui/GroupTeachingStrip.jsx";
import RepView from "./ui/RepView.jsx";
import QuestionPanel, { BuildChallenge, TypeLevel } from "./ui/Identify.jsx";
import { CLASSES, classById, classIndex, clampParams, controlMax, graphFor, step as stepParams, canStep, COMPARES, MULTI, SKELETONS } from "./lib/library.js";
import { TOOLS, toolById, applyTool } from "./lib/build.js";
import { describe, groupSummary } from "./lib/describe.js";
import { parseSmiles, formulaUnicode, canonicalKey } from "./lib/mol.js";
import { coordsFor } from "./lib/geometry.js";
import * as W from "./lib/workspace.js";
import * as C from "./lib/challenges.js";
import { modelOf, halosFor, pictureOf, fitRadius, SEL, OKC, NOC, REVEAL, qmul, qaxis, qnorm, qrot, centroid } from "./lib/view.js";
import { HELP } from "./data/help.js";
import "./FunctionalGroupStudio.css";

// FUNCTIONAL GROUP STUDIO -- Explore, Build & Identify.  Three tabs: Learn | Build & Explore | Identify & Name.  ONE 3D stage serves all three (it is never remounted), the Build canvas is
// BLANK until a tile is dropped on it, and every on/off control restores exactly the previous state.  The chemistry lives in ./lib and ../../lib/functional-groups (pure, tested).
const TABS = [{ id: "learn", label: "Learn" }, { id: "build", label: "Build & Explore" }, { id: "identify", label: "Identify & Name" }];
const REPS = [{ id: "3d", label: "3D" }, { id: "displayed", label: "Displayed" }, { id: "skeletal", label: "Skeletal" }, { id: "condensed", label: "Condensed" }];
const TAB_OK = (v) => TABS.some((t) => t.id === v); const REP_OK = (v) => REPS.some((t) => t.id === v);
const TOOL_SECTIONS = [["Groups", ["oh", "nh2", "f", "cl", "br", "i"]], ["Carbon groups", ["ch3", "c2h5", "och3", "oc2h5"]], ["Carbonyl groups", ["co", "cho", "cooh", "cooch3", "oco", "coch3", "conh2", "cocl", "cn"]], ["Bonds", ["dbl", "tri", "sgl"]], ["Take off", ["rm"]]];
const gcache = new Map(); const gOf = (s) => { if (!gcache.has(s)) gcache.set(s, parseSmiles(s)); return gcache.get(s); };
const FIT_BUILD = { radius: 4.4, halfW: 8 };
const pose0 = () => ({ pos: [0, 0, 0], quat: [0, 0, 0, 1] });
const freshQ = () => ({ wrong: [], wrongWords: [], text: "", hints: [], result: null, revealed: false, counted: false, buildRevealed: false });
const idsFlat = (q) => q;

function Shell({ config }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation(); const rootRef = useRef(null); const size = useElementSize(rootRef); const layout = layoutClass(size.width); const reduced = useReducedMotion(); const dark = useIsDark();
  const [tab, setTab] = useSimulationSessionState("tab", config?.tab ?? "build", TAB_OK); const [rep, setRep] = useSimulationSessionState("rep", "3d", REP_OK);
  const [view, setViewState] = useState({ space: false, labels: false, showH: true, groups: true }); const setView = (p) => setViewState((s) => ({ ...s, ...p }));
  const [ws, setWsRaw] = useState(W.newWorkspace); const wsRef = useRef(ws); wsRef.current = ws; const [cws, setCwsRaw] = useState(W.newWorkspace); const cwsRef = useRef(cws); cwsRef.current = cws;
  const [compareRevealed, setCompareRevealed] = useState(true);
  const [learn, setLearn] = useState({ classId: "alcohols", params: {}, rel: null, compare: null, showCompare: false });
  const [ch, setCh] = useState({ type: "identify", level: "foundation", ix: 0 }); const [cst, setCst] = useState(freshQ); const [score, setScore] = useState({ right: 0, tried: 0 });
  const [trayOpen, setTrayOpen] = useState(true); const [armed, setArmed] = useState(null); const [pop, setPop] = useState(null); const [present, setPresent] = useState(false); const [details, setDetails] = useState(false);
  const [msg, setMsg] = useState(null); const [selAtom, setSelAtom] = useState(null); const [nameStep, setNameStep] = useState(0); const [focusAtoms, setFocusAtoms] = useState(null); const [ghost, setGhost] = useState(null); const [dragTarget, setDragTarget] = useState(null);
  const [at, setAt] = useState(null); const apiRef = useRef(null); const boxRef = useRef(null); const dragRef = useRef(null); const lastDrop = useRef(null);
  const isBuildTab = tab === "build"; const isChBuild = tab === "identify" && ch.type === "build"; const wsKind = isChBuild ? "c" : "b"; const active = isChBuild ? cws : ws; const setActive = isChBuild ? setCwsRaw : setWsRaw; const activeRef = isChBuild ? cwsRef : wsRef;
  const canvasMode = isBuildTab || isChBuild; const learnTab = tab === "learn"; const idTab = tab === "identify" && !isChBuild;

  // ---- the molecule(s) shown --------------------------------------------------------------------------------------------------------------------------------
  const cls = classById(learn.classId); const params = clampParams(cls, learn.params[cls.id] ?? {});
  const learnGraph = useMemo(() => (learn.rel ? gOf(learn.rel) : graphFor(cls, params)), [cls, learn.rel, JSON.stringify(params)]); // eslint-disable-line react-hooks/exhaustive-deps
  const learnPose = useMemo(pose0, [learn.classId, learn.rel, learn.showCompare]);
  const cmp = learnTab && learn.showCompare ? COMPARES.find((c) => c.id === learn.compare) ?? COMPARES[0] : null;
  const cmpPoses = useMemo(() => [{ pos: [-3, 0, 0], quat: [0, 0, 0, 1] }, { pos: [3, 0, 0], quat: [0, 0, 0, 1] }], [cmp?.id]);
  const q = useMemo(() => C.questionAt(ch.type, ch.level, ch.ix), [ch.type, ch.level, ch.ix]); const qPose = useMemo(pose0, [q?.smiles]);
  const items = useMemo(() => {
    if (learnTab) return cmp ? [{ key: "cmpA", graph: gOf(cmp.a), pose: cmpPoses[0], title: "A" }, { key: "cmpB", graph: gOf(cmp.b), pose: cmpPoses[1], title: "B" }] : [{ key: "learn", graph: learnGraph, pose: learnPose }];
    if (idTab) return q ? [{ key: "q", graph: q.graph, pose: qPose }] : [];
    return active.bodies.map((b) => ({ key: b.id, graph: b.graph, pose: b.pose }));
  }, [learnTab, idTab, cmp, cmpPoses, learnGraph, learnPose, q, qPose, active.bodies]);
  const models = useMemo(() => items.map((it) => modelOf(it.key, it.graph, it.pose)), [items]);
  const curKey = learnTab ? (cmp ? null : "learn") : idTab ? "q" : active.selected ?? (active.bodies.length === 1 ? active.bodies[0].id : null);
  const cur = items.find((i) => i.key === curKey) ?? null; const d = cur ? describe(cur.graph) : null; const ds = items.map((i) => describe(i.graph));
  useEffect(() => { setNameStep(0); setFocusAtoms(null); if (learnTab) { setSelAtom(null); setMsg(null); } }, [curKey, cur?.graph, learnTab]);

  // ---- messages ----------------------------------------------------------------------------------------------------------------------------------------------
  const say = (text, tone = "info") => setMsg({ text, tone, at: Date.now() });
  const armedTool = armed ? toolById(armed) : null;

  // ---- construction ------------------------------------------------------------------------------------------------------------------------------------------
  const applyTo = useCallback((bodyId, tool, target) => {
    const r = W.applyToBody(activeRef.current, bodyId, tool, target); lastDrop.current = { tool: tool.id, ok: r.ok, message: r.message, kind: r.kind };
    if (r.ok) { setActive(r.ws); setSelAtom(null); say(r.message, "ok"); } else say(r.message, "warn"); return r;
  }, [activeRef, setActive]);
  const addSkeleton = useCallback((smiles, pos) => {
    const g = gOf(smiles); const r = W.addMolecule(activeRef.current, g, pos); if (!r.ok) { say(r.message, "warn"); return r; } setActive(r.ws); setSelAtom(null); const dd = describe(g); say(`Added ${dd.name ?? dd.formulaUnicode} (${dd.formulaUnicode}).`, "ok"); return r;
  }, [activeRef, setActive]);
  const onAtom = useCallback((atomId, key) => {
    if (idTab || (learnTab && cmp && !compareRevealed)) return; // one-step questions: the molecule is only turned and looked at, never picked apart atom by atom
    if (canvasMode) { const body = activeRef.current.bodies.find((b) => b.id === key); if (!body) return; setActive(W.select(activeRef.current, key));
      if (armedTool) { applyTo(key, armedTool, { atom: atomId }); return; } }
    setSelAtom({ key, atom: atomId });
    const gg = (items.find((i) => i.key === key) ?? {}).graph; if (gg) { const dd = describe(gg); const gr = dd.groups.find((x) => x.atoms.includes(atomId) || x.core.includes(atomId)); const c = dd.classification.find((x) => x.group === gr && x.applicable);
      say(gr ? `This atom is part of the ${gr.type} group.${c ? ` ${c.explanation}` : ""}` : `This atom is not part of a recognised functional group (${gg.atoms.find((a) => a.id === atomId)?.el}).`); }
  }, [idTab, canvasMode, armedTool, applyTo, items, activeRef, setActive, learnTab, cmp, compareRevealed]);
  const onBond = useCallback((bondId, key) => {
    if (!canvasMode) return; setActive(W.select(activeRef.current, key)); if (armedTool?.kind === "bond") applyTo(key, armedTool, { bond: bondId }); else if (armedTool) say("Tap an atom for this tool (a bond tool needs a bond).", "info");
  }, [canvasMode, armedTool, applyTo, activeRef, setActive]);
  const onEmpty = useCallback(() => { setSelAtom(null); if (canvasMode && activeRef.current.selected) setActive(W.select(activeRef.current, null)); }, [canvasMode, activeRef, setActive]);

  // ---- tray: tiles, tap, and a real pointer drag ---------------------------------------------------------------------------------------------------------------------
  const sections = useMemo(() => [
    { id: "skel", title: "Start with", tiles: SKELETONS.map((s) => { const p = pictureOf(gOf(s.smiles)); return { id: `skel-${s.id}`, data: { smiles: s.smiles }, label: s.label, name: describe(gOf(s.smiles)).formulaUnicode, picture: <MiniPicture atoms={p.atoms} bonds={p.bonds} size={46} /> }; }) },
    ...TOOL_SECTIONS.map(([title, ids]) => ({ id: `t-${title}`, title, tiles: ids.map((id) => { const t = toolById(id); return { id: `tool-${id}`, data: { tool: id }, label: t.label, name: t.name, armed: armed === id, note: t.note, }; }) })),
  ], [armed]);
  const tapTile = useCallback((tile) => {
    if (tile.data.smiles) { addSkeleton(tile.data.smiles, null); return; }
    const t = toolById(tile.data.tool); if (armed === t.id) { setArmed(null); say(`${t.name} put away.`); } else { setArmed(t.id); say(`${t.name} selected: tap an ${t.kind === "bond" ? "C–C bond" : "atom"} of a molecule. ${t.note}`); }
  }, [armed, addSkeleton]);
  const findTarget = useCallback((tool, cx, cy) => {
    const api = apiRef.current; if (!api) return null; let best = null; const R = 46;
    for (const b of activeRef.current.bodies) { const m = models.find((x) => x.key === b.id); if (!m) continue;
      if (tool.kind === "bond") { for (const bd of b.graph.bonds) { const A = api.screenOf(b.id, bd.a); const B = api.screenOf(b.id, bd.b); if (!A || !B) continue; const mx = (A.clientX + B.clientX) / 2; const my = (A.clientY + B.clientY) / 2; const dist = Math.hypot(mx - cx, my - cy); if (dist < R && (!best || dist < best.dist)) best = { body: b, bond: bd.id, dist }; } }
      else for (const a of b.graph.atoms) { const p = api.screenOf(b.id, a.id); if (!p) continue; const dist = Math.hypot(p.clientX - cx, p.clientY - cy) - (a.el === "H" ? 4 : 0) + p.depth * 3; if (dist < R && (!best || dist < best.dist)) best = { body: b, atom: a.id, dist }; } }
    if (!best) return null; const target = best.bond ? { bond: best.bond } : { atom: best.atom }; const r = applyTool(best.body.graph, tool, target);
    return { bodyId: best.body.id, target, ok: r.ok, message: r.message };
  }, [models, activeRef]);
  const inStage = (x, y) => { const el = boxRef.current; if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const hostDrag = useCallback((e, tile) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return; e.preventDefault(); const st = { tile, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, target: null }; dragRef.current = st; setGhost({ tile, x: e.clientX, y: e.clientY, over: false });
    const mv = (ev) => { if (ev.pointerId !== st.id) return; if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) > 6) st.moved = true; const over = st.moved && inStage(ev.clientX, ev.clientY);
      st.target = over && tile.data.tool ? findTarget(toolById(tile.data.tool), ev.clientX, ev.clientY) : null; setDragTarget(st.target); setGhost({ tile, x: ev.clientX, y: ev.clientY, over });
      if (over && tile.data.tool) say(st.target ? st.target.message : "Drop on an atom (or a bond for bond tools) of a molecule.", st.target && st.target.ok ? "ok" : "info"); else if (over) say("Release to place this molecule on the canvas.", "info"); };
    const done = (ev, cancel) => { if (ev.pointerId !== st.id) return; window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancelUp); dragRef.current = null; setGhost(null); setDragTarget(null); if (cancel) return;
      if (!st.moved) { tapTile(tile); return; } const over = inStage(ev.clientX, ev.clientY); if (!over) { say("Dropped outside the canvas: nothing changed.", "info"); return; }
      if (tile.data.smiles) { const api = apiRef.current; let pos = null; if (api?.worldAt) { const w = api.worldAt(ev.clientX, ev.clientY); if (w) pos = [Math.max(-8, Math.min(8, w[0])), Math.max(-4.4, Math.min(4.4, w[1])), 0]; } const near = pos && activeRef.current.bodies.some((b) => Math.hypot(b.pose.pos[0] - pos[0], b.pose.pos[1] - pos[1]) < 2.4); addSkeleton(tile.data.smiles, near ? null : pos); return; }
      const t = findTarget(toolById(tile.data.tool), ev.clientX, ev.clientY); if (!t) { say("Drop the group on an atom of a molecule: nothing changed.", "info"); return; } applyTo(t.bodyId, toolById(tile.data.tool), t.target); };
    const up = (ev) => done(ev, false); const cancelUp = (ev) => done(ev, true); window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cancelUp);
  }, [findTarget, tapTile, addSkeleton, applyTo, activeRef]); // eslint-disable-line react-hooks/exhaustive-deps
  const onClear = () => { setActive(W.clearAll(activeRef.current)); setSelAtom(null); setArmed(null); say("Canvas cleared: blank again (Undo brings it back)."); };
  const onUndo = () => { setActive(W.undo(activeRef.current)); setSelAtom(null); say("Undone."); }; const onRedo = () => { setActive(W.redo(activeRef.current)); setSelAtom(null); say("Redone."); };

  // ---- per-molecule tools: move (drag the molecule), turn (handle), dustbin -------------------------------------------------------------------------------------------
  const dragProp = useMemo(() => (canvasMode ? { accepts: (pick) => activeRef.current.bodies.some((b) => b.id === pick.model), drag: (pick, dx, dy, ev, basis) => { const b = activeRef.current.bodies.find((x) => x.id === pick.model); if (!b) return; if (activeRef.current.selected !== b.id) setActive(W.select(activeRef.current, b.id));
    const k = basis.worldPerPixel; b.pose.pos[0] = Math.max(-9, Math.min(9, b.pose.pos[0] + (basis.right[0] * dx - basis.up[0] * dy) * k)); b.pose.pos[1] = Math.max(-5, Math.min(5, b.pose.pos[1] + (basis.right[1] * dx - basis.up[1] * dy) * k)); b.pose.pos[2] = b.pose.pos[2] + (basis.right[2] * dx - basis.up[2] * dy) * k; apiRef.current?.invalidate?.(); }, end: () => {} } : undefined), [canvasMode, activeRef, setActive]);
  const selBody = canvasMode ? W.selectedBody(active) : null;
  useEffect(() => { if (!selBody || rep !== "3d") { setAt(null); return undefined; } let raf = 0; const loop = () => { const api = apiRef.current; const box = boxRef.current; if (api && box && selBody) { const c = centroid(selBody.graph); const w = qrot(selBody.pose.quat, c).map((v, i) => v + selBody.pose.pos[i]); const p = api.screenOfPoint(w); const r = box.getBoundingClientRect();
      if (p) { const x = Math.max(8, Math.min(r.width - 110, p.clientX - r.left + 44)); const y = Math.max(70, Math.min(r.height - 64, p.clientY - r.top + 70)); setAt((o) => (o && Math.abs(o.x - x) < 1 && Math.abs(o.y - y) < 1 ? o : { x, y })); } } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, [selBody, rep]);
  const rotate = (dx, dy) => { const b = W.selectedBody(activeRef.current); const api = apiRef.current; if (!b || !api) return; const bs = api.cameraBasis(); const k = 0.012; b.pose.quat = qnorm(qmul(qaxis(bs.up, dx * k), qmul(qaxis(bs.right, dy * k), b.pose.quat))); api.invalidate?.(); };
  const del = (id) => { setActive(W.removeBody(activeRef.current, id)); setSelAtom(null); say("Molecule removed (Undo brings it back)."); };

  // ---- Learn --------------------------------------------------------------------------------------------------------------------------------------------------------
  const setLP = (patch) => { if ("showCompare" in patch || "classId" in patch) setCompareRevealed(true); setLearn((s) => ({ ...s, ...patch })); };
  const pickClass = (i) => setLP({ classId: CLASSES[i].id, rel: null, showCompare: false }); const stepCtl = (id, dv) => setLearn(s => ({ ...s, rel:null, params: {...s.params, [cls.id]:stepParams(cls,s.params[cls.id]??{},id,dv)} }));
  const setChoice = (id, v) => setLearn(s => ({ ...s, rel:null, params: {...s.params, [cls.id]:clampParams(cls,{...s.params[cls.id],[id]:v})} }));
  const series = useMemo(() => { const nc = cls.controls.find((c) => c.id === "n"); if (!nc || cls.id === "alkanes" && false) return null; const out = []; for (let n = nc.min; n <= nc.max; n += 1) { const g = graphFor(cls, { ...params, n }); const dd = describe(g); out.push({ n, name: dd.name ?? dd.formulaUnicode, formula: dd.formulaUnicode }); } return out; }, [cls, JSON.stringify(params)]); // eslint-disable-line react-hooks/exhaustive-deps
  const learnExtra = learnTab && !cmp && d ? (
    <section className="fg-dsec" data-testid="d-series"><h4>Homologous series</h4>
      <p><b>{cls.label}</b>: {cls.feature}. {cls.note ?? ""}</p>
      {cls.formula && <p data-testid="d-general">General formula (<i>{cls.formulaNote}</i>): <b>{cls.formula}</b>{cls.formulaFor && !learn.rel && params.n ? <> — for n = {params.n}: <b>{formulaUnicode(graphFor(cls, params))}</b></> : null}</p>}
      {!cls.formula && <p className="fg-small">{cls.formulaNote}</p>}
      {series && <ol className="fg-series" data-testid="d-members">{series.map((s) => <li key={s.n} className={!learn.rel && params.n === s.n ? "is-cur" : ""}>{s.name} <span>{s.formula}</span></li>)}</ol>}
    </section>) : null;

  // ---- Identify & Name ----------------------------------------------------------------------------------------------------------------------------------------------
  const nextQ = () => { setCh((s) => ({ ...s, ix: s.ix + 1 })); setCst(freshQ()); setMsg(null); if (isChBuild) setCwsRaw(W.newWorkspace()); };
  const setType = (t) => { setCh((s) => ({ ...s, type: t, level: t === "classify" && s.level === "foundation" ? "intermediate" : s.level, ix: 0 })); setCst(freshQ()); setScore({ right: 0, tried: 0 }); setMsg(null); setCwsRaw(W.newWorkspace()); setArmed(null); };
  const setLevel = (l) => { setCh((s) => ({ ...s, level: l, ix: 0 })); setCst(freshQ()); setScore({ right: 0, tried: 0 }); setCwsRaw(W.newWorkspace()); };
  const finish = (res, extra = {}) => { setCst((s) => ({ ...s, result: res, counted: true, ...extra })); if (!cst.counted) setScore((s) => ({ right: s.right + (res.correct ? 1 : 0), tried: s.tried + 1 })); };
  const onPick = (type) => { if (!q || ch.type !== "identify" || cst.result?.correct) return; const r = C.checkIdentifyPick(q.graph, q.target, type); finish(r, { wrong: r.correct ? cst.wrong : [...cst.wrong, type], revealed: r.correct }); };
  const onWord = (word) => { if (!q || ch.type !== "classify" || cst.result?.correct) return; const r = C.checkClassifyPick(q.graph, word); finish(r, { wrongWords: r.correct ? cst.wrongWords : [...cst.wrongWords, word], revealed: r.correct }); };
  const onCheckName = () => { if (!q || ch.type !== "name") return; const r = C.checkName(q.graph, cst.text); finish(r, { revealed:r.correct }); };
  const onReveal = () => { if (!q) return; const dd = describe(q.graph); setCst((s) => ({ ...s, revealed: true })); if (ch.type === "name") say(`The name is ${dd.name ?? "not generated"}. ${dd.naming.supported ? "" : dd.nameNote}`, "ok"); };
  const onHint = () => { if (!q) return; const hs = C.nameHints(q.graph); setCst((s) => ({ ...s, hints: hs.slice(0, Math.min(5, s.hints.length + 1)) })); };
  const chBodyGraph = () => { const b = W.selectedBody(cwsRef.current) ?? (cwsRef.current.bodies.length === 1 ? cwsRef.current.bodies[0] : null); return b; };
  const onCheckBuild = () => { const b = chBodyGraph(); if (!b) { say(cwsRef.current.bodies.length ? "Tap the molecule you want checked, then press Check." : "Build a molecule on the canvas first.", "warn"); return; } const r = C.checkBuild(b.graph, q); finish(r, { revealed:r.correct }); };
  const onRevealBuild = () => { const t = gOf(q.smiles); const r = W.addMolecule(cwsRef.current, t, null); if (r.ok) setCwsRaw(r.ws); setCst((s) => ({ ...s, buildRevealed: true })); };
  const idHalo = idTab && cst.revealed;
  const extraFor = (key) => { const atoms = new Map(); const e = { atoms };
    if (idTab && key === "q" && q) { if (ch.type === "identify" && q.target) for (const a of q.target.atoms) atoms.set(a, REVEAL); if (ch.type === "classify" && q.examine) { for (const a of q.examine.atoms) atoms.set(a, REVEAL); atoms.set(q.examine.atom, SEL); } }
    if (selAtom && selAtom.key === key && !idTab) atoms.set(selAtom.atom, SEL);
    if (focusAtoms && key === curKey) for (const a of focusAtoms) atoms.set(a, REVEAL);
    if (dragTarget && dragTarget.bodyId === key) { if (dragTarget.target.atom) atoms.set(dragTarget.target.atom, dragTarget.ok ? OKC : NOC); else e.bonds = new Map([[dragTarget.target.bond, dragTarget.ok ? OKC : NOC]]); }
    return e; };
  const styles = useMemo(() => { const o = {}; for (const it of items) o[it.key] = halosFor(it.graph, { groups: view.groups && (!idTab || idHalo) && (!(learnTab && cmp) || compareRevealed), extra: extraFor(it.key) }); return o; }, [items, view.groups, idTab, idHalo, q, ch.type, selAtom, focusAtoms, dragTarget, curKey, learnTab, cmp, compareRevealed]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- left panel -----------------------------------------------------------------------------------------------------------------------------------------------------
  const tray = (<Tray title="Tray" sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={(tile) => tapTile(tile)} hostDrag={hostDrag} onClear={onClear} help="Drag a tile onto the canvas, or tap it. Tap a group, then tap an atom." />);
  const left = learnTab
    ? <LearnList title="Functional groups" subtitle="one class per button" items={CLASSES.map((c) => ({ id: c.id, label: c.label, sub: c.feature }))} sel={classIndex(learn.classId)} onPick={pickClass} />
    : isBuildTab || isChBuild ? tray : q ? <QuestionPanel q={q} ix={ch.ix % Math.max(1, C.questions(ch.type, ch.level).length)} count={C.questions(ch.type, ch.level).length} score={score} type={ch.type} level={ch.level} st={cst} onPick={onPick} onWord={onWord} setText={(text) => setCst((x) => ({ ...x, text, result: null }))} onCheckName={onCheckName} onNext={nextQ} onReveal={onReveal} hints={cst.hints.length} onHint={onHint} result={cst.result} /> : null;
  const showTray = (isBuildTab || isChBuild) && trayOpen;
  void idsFlat;
  const learnBar = learnTab ? (
    <div className="fg-learnbar" data-testid="fg-learnbar">
      {!cmp && cls.controls.map((c) => c.options ? (
        <div key={c.id} className="fg-stepper" role="group" aria-label={c.label}><span className="fg-steplabel">{c.label}</span><div className="fg-seg">{c.options.map((o) => <button key={o} type="button" className={"fg-segbtn fg-seg44" + (params[c.id] === o ? " is-on" : "")} aria-pressed={params[c.id] === o} data-testid={`choice-${c.id}-${o}`} onClick={() => setChoice(c.id, o)}>{o}</button>)}</div></div>
      ) : <Stepper key={c.id} label={c.label} testId={c.id} value={params[c.id]} onMinus={() => stepCtl(c.id, -1)} onPlus={() => stepCtl(c.id, 1)} canMinus={canStep(cls, params, c.id, -1)} canPlus={canStep(cls, params, c.id, 1)} />)}
      {!cmp && cls.related?.length > 0 && <div className="fg-related" role="group" aria-label="Other examples" data-testid="related"><span className="fg-steplabel">Other examples</span>
        <button type="button" className={"fg-chip2" + (!learn.rel ? " is-on" : "")} aria-pressed={!learn.rel} onClick={() => setLP({ rel: null })} data-testid="rel-default">Typical</button>
        {cls.related.map((s) => { const dd = describe(gOf(s)); return <button key={s} type="button" className={"fg-chip2" + (learn.rel === s ? " is-on" : "")} aria-pressed={learn.rel === s} onClick={() => setLP({ rel: learn.rel === s ? null : s })} data-testid={`rel-${s}`}>{dd.name ?? dd.formulaUnicode}</button>; })}</div>}
      {cmp && <div className="fg-related" role="group" aria-label="Comparison"><span className="fg-steplabel">Compare</span>{COMPARES.map((c) => <button key={c.id} type="button" className={"fg-chip2" + (cmp.id === c.id ? " is-on" : "")} aria-pressed={cmp.id === c.id} onClick={() => setLP({ compare: c.id })} data-testid={`cmp-${c.id}`}>{c.label}</button>)}</div>}
    </div>) : null;
  const compareCard = learnTab && cmp ? (() => { const a = describe(gOf(cmp.a)); const b = describe(gOf(cmp.b)); const same = a.formula === b.formula; const sameMol = canonicalKey(gOf(cmp.a)) === canonicalKey(gOf(cmp.b));
    return (<div className="fg-cmpcard" data-testid="cmp-card"><div className="fg-cmphead"><strong>Compare the two structures</strong><button type="button" className="fg-btn" aria-expanded={compareRevealed} data-testid="fg-compare-reveal" onClick={() => {setCompareRevealed(v=>!v);setMsg(null);setSelAtom(null);}}>{compareRevealed ? "Hide explanation" : "Reveal explanation"}</button></div>{compareRevealed ? <><table><thead><tr><th /><th>A</th><th>B</th></tr></thead><tbody>
      <tr><th>Name</th><td>{a.name ?? "—"}</td><td>{b.name ?? "—"}</td></tr><tr><th>Formula</th><td>{a.formulaUnicode}</td><td>{b.formulaUnicode}</td></tr><tr><th>Group</th><td>{a.groups.map((x) => x.type).join(", ") || "none"}</td><td>{b.groups.map((x) => x.type).join(", ") || "none"}</td></tr></tbody></table>
      <p data-testid="cmp-fact"><b>{same ? (sameMol ? "Same molecule." : "Same molecular formula, different molecules (isomers).") : "Different molecular formulae."}</b> {cmp.why}</p></> : <p data-testid="fg-compare-prompt">Predict whether A and B have the same formula and explain how the functional groups differ.</p>}</div>); })() : null;
  const bottomMsg = msg?.text ?? (learnTab ? (cmp ? "Two molecules side by side: their groups and formulae are derived from the structures." : "Step the chain length or the position of the group, or tap any atom to see which group it belongs to.")
    : idTab ? (ch.type === "name" ? "Type the name, then press Check. Use Show hint if you are stuck." : "Turn the molecule if you like, then tap one answer.") : isChBuild ? "Build the molecule from the tray, then press Check." : (armedTool ? `${armedTool.name} selected: tap an ${armedTool.kind === "bond" ? "C–C bond" : "atom"} of a molecule.` : active.bodies.length ? "Drag a group tile onto an atom or bond. Tap a molecule to move, turn or remove it." : "Blank canvas: drag a skeleton from the tray (or tap it)."));
  const strip = learnTab ? (cmp ? null : <InfoStrip d={d} />) : idTab ? null : <InfoStrip d={d} empty={active.bodies.length > 1 ? "Tap a molecule to see its details." : "Nothing on the canvas yet."} />;
  const buildTarget = isChBuild && q ? C.buildTarget(q) : null;
  const ci = classIndex(learn.classId);
  const nextBar = learnTab ? <NextBar index={ci} total={CLASSES.length} title={cmp ? "Compare two molecules" : d ? (d.display ?? d.formulaUnicode) : cls.label} caption={cmp ? (compareRevealed ? cmp.why : "Predict the molecular relationship from the two structures.") : `${cls.label}: ${cls.feature}${d ? ` · ${d.formulaUnicode} · group: ${groupSummary(d)}` : ""}`} endHint="That was the last class. Try Build & Explore: drag a group onto a molecule and watch its name change."
    onNext={() => pickClass(Math.min(CLASSES.length - 1, ci + 1))} onBack={() => pickClass(Math.max(0, ci - 1))} onFinish={() => { setTab("build"); setPop(null); }} testId="fg-nextbar" /> : null;
  const fit = learnTab ? { radius: fitRadius(items.map((i) => i.graph)) * (cmp ? 1 : 1), halfW: (cmp ? 7.4 : fitRadius(items.map((i) => i.graph)) * 1.35) } : idTab ? { radius: fitRadius(items.map((i) => i.graph)), halfW: fitRadius(items.map((i) => i.graph)) * 1.4 } : FIT_BUILD;
  const fitKey = learnTab ? `l-${learn.classId}-${learn.rel ?? "d"}-${cmp?.id ?? ""}-${Math.ceil(fit.radius)}` : idTab ? `q-${ch.type}-${ch.level}-${ch.ix}` : "build";
  const hideIdentity = idTab && !cst.revealed || (learnTab && !!cmp && !compareRevealed);
  const repItems = items.map((i) => ({ ...i, title: hideIdentity ? (learnTab ? i.title : "Unknown molecule") : undefined }));
  useEffect(() => { globalThis.__FG_TEST = { api: () => apiRef.current, ws: () => wsRef.current, cws: () => cwsRef.current, state: () => ({ tab, rep, view, learn, ch, cst, score, armed, details, layout, msg: msg?.text, selAtom, present, pop, models: models.map((m) => m.key), selected: active.selected, bodies: active.bodies.map((b) => ({ id: b.id, smiles: describe(b.graph).formula, pos: [...b.pose.pos] })) }),
    setTab, setRep, setLearn: setLP, setView, tools: TOOLS, applyTo: (bodyId, toolId, target) => applyTo(bodyId, toolById(toolId), target), addSkeleton: (s) => addSkeleton(s, null), dropTool: (toolId, cx, cy) => { const t = findTarget(toolById(toolId), cx, cy); if (!t) return null; return applyTo(t.bodyId, toolById(toolId), t.target); }, lastDrop: () => lastDrop.current, undo: onUndo, redo: onRedo, clear: onClear, rotate, setDetails, setCh, setType, setLevel, onPick, onWord, onCheckName, onCheckBuild, nextQ, setCst, question: () => q, describeSel: () => d, setArmed, toolOf: toolById, MULTI, setNameStep, clickAtom: onAtom, ghostNow: () => ghost }; return () => { delete globalThis.__FG_TEST; }; });
  useEffect(() => { if (!present) return undefined; const esc = (e) => { if (e.key === "Escape") setPresent(false); }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); }, [present]);
  const showDetails = details && !!d && !present && !cmp && !(idTab && !cst.revealed);
  const detailBlocked = (idTab && !cst.revealed) || !!cmp || !d;
  const help = pop === "help" ? HELP.use : HELP.about;
  return (
    <div ref={rootRef} className="fg-root elab-sim" data-testid="functional-group-studio" data-layout={layout} data-theme={dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-presenting={present ? "1" : "0"} data-tab={tab} data-rep={rep}>
      <header className="fg-header">
        <div className="fg-brand"><span className="fg-logo" aria-hidden="true"><FlaskConical size={18} /></span><div><h2 className="fg-title">Functional Group Studio</h2><p className="fg-subtitle">Explore, Build &amp; Identify</p></div></div>
        <div className="fg-tabs" role="tablist" aria-label="Section">{TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={"fg-tab" + (tab === t.id ? " is-on" : "")} data-testid={`tab-${t.id}`} onClick={() => { setTab(t.id); setPop(null); }}>{t.label}</button>)}</div>
        <div className="fg-actions">
          <Btn icon={HelpCircle} onClick={() => setPop(pop === "help" ? null : "help")} on={pop === "help"} testId="help" label="Help">Help</Btn>
          <Btn icon={present ? X : Presentation} onClick={() => setPresent(!present)} on={present} testId="present" label={present ? "Exit presentation mode" : "Presentation mode"}>{present ? "Exit" : "Present"}</Btn>
          <SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly />
        </div>
        {(pop === "help" || pop === "about") && <Popover title={pop === "help" ? "How to use this simulation" : "About this model"} onClose={() => setPop(null)} testId={`${pop}-popover`}><ul>{help.map((t) => <li key={t}>{t}</li>)}</ul></Popover>}
      </header>
      {!present && (
        <div className="fg-toolbar" data-testid="toolbar">
          {tab === "identify" && <TypeLevel type={ch.type} level={ch.level} setType={setType} setLevel={setLevel} />}
          {(isBuildTab || isChBuild) && (<><Btn icon={Undo2} onClick={onUndo} disabled={!active.past.length} testId="undo" label="Undo the last change" className="fg-big44">Undo</Btn><Btn icon={Redo2} onClick={onRedo} disabled={!active.future.length} testId="redo" label="Redo" className="fg-big44">Redo</Btn></>)}
          <Seg value={rep} onChange={setRep} label="Representation" testId="rep" options={REPS} />
          {learnTab && <Btn icon={Columns2} onClick={() => setLP({ showCompare: !learn.showCompare, compare: learn.compare ?? COMPARES[0].id })} on={learn.showCompare} testId="compare" label="Compare two molecules side by side" className="fg-big44">Compare</Btn>}
          <span className="fg-spacer" />
          <Btn icon={PanelRight} onClick={() => setDetails(!details)} on={details} disabled={detailBlocked} testId="details" label={detailBlocked ? "Details: available once there is a molecule to describe" : "Details: groups, classification and naming"} className="fg-big44">Details</Btn>
          <div className="fg-menuwrap">
            <Btn icon={Settings2} onClick={() => setPop(pop === "options" ? null : "options")} on={pop === "options"} testId="options" label="Options" className="fg-big44">Options</Btn>
            {pop === "options" && (<Popover title="Options" onClose={() => setPop(null)} testId="options-menu" className="fg-optmenu">
              <fieldset><legend>View</legend>
                <Toggle checked={view.groups} onChange={(v) => setView({ groups: v })} testId="opt-groups">Highlight functional groups</Toggle>
                <Toggle checked={view.space} onChange={(v) => setView({ space: v })} testId="opt-space">Space-filling</Toggle>
                <Toggle checked={view.labels} onChange={(v) => setView({ labels: v })} testId="opt-labels">Atom labels</Toggle>
                <Toggle checked={view.showH} onChange={(v) => setView({ showH: v })} testId="opt-h">Show hydrogens</Toggle></fieldset>
              <fieldset><legend>Help</legend><div className="fg-row"><Btn icon={BookOpenCheck} onClick={() => setPop("about")} testId="about" label="About this model">About this model</Btn></div></fieldset>
            </Popover>)}
          </div>
        </div>)}
      <main className={"fg-main has-left" + (showTray || !(isBuildTab || isChBuild) ? "" : " tray-closed") + (present ? " is-present" + (idTab ? " is-present-question" : "") : "") + (showDetails ? " has-details" : "")} data-testid="fg-main">
        {(!present || idTab) && left}
        <div className="fg-center le-center">
          {present && <div className="fg-present-tools" role="toolbar" aria-label="Presentation view">
            <Seg value={rep} onChange={setRep} label="Representation" testId="rep" options={REPS} />
            {learnTab && <Btn icon={Columns2} onClick={() => setLP({ showCompare: !learn.showCompare, compare: learn.compare ?? COMPARES[0].id })} on={learn.showCompare} testId="compare" label="Compare two molecules side by side">Compare</Btn>}
          </div>}
          {learnBar}
          {learnTab && !cmp && <GroupTeachingStrip cls={cls} params={params} related={learn.rel} d={d} groups={view.groups} onGroups={() => setView({groups:!view.groups})} onMember={nextParams => setLearn(s => ({...s,rel:null,params:{...s.params,[cls.id]:nextParams}}))} />}
          <div className="fg-ws le-fill" data-testid="fg-workspace">
            <div className="fg-stagewrap" ref={boxRef} data-le-drop="1" data-testid="fg-stagewrap">
              <MolStage models={models} styles={styles} radius={fit.radius} halfW={fit.halfW} fitKey={fitKey} reduced={reduced} apiRef={apiRef} testId="fg-stage" className="fg-stage" ariaLabel="3D molecular model" product="Functional Group Studio"
                onAtom={rep === "3d" ? onAtom : undefined} onBond={rep === "3d" && canvasMode ? onBond : undefined} onEmpty={onEmpty} drag={rep === "3d" ? dragProp : undefined} space={view.space} labels={view.labels} showH={view.showH} />
              {rep !== "3d" && items.length > 0 && <RepView items={repItems} rep={rep} groups={view.groups && (!idTab || idHalo) && (!(learnTab && cmp) || compareRevealed)} hideIdentity={hideIdentity} selKey={curKey} onSelect={canvasMode ? (k) => setActive(W.select(activeRef.current, k)) : undefined} onAtom={(a, k) => onAtom(a, k)} onDelete={canvasMode ? del : undefined} selAtoms={idTab ? { key: "q", ids: q?.target ? q.target.atoms : q?.examine ? [...q.examine.atoms, q.examine.atom] : [] } : selAtom ? { key: selAtom.key, ids: [selAtom.atom] } : null} />}
              {canvasMode && active.bodies.length === 0 && <p className="le-blankmsg fg-blankmsg" data-testid="fg-blank">{isChBuild ? "Build the molecule from the tray" : "Blank canvas: drag a tile from the tray"}</p>}
              {rep === "3d" && selBody && <MoleculeTools at={at} name="molecule" onRotate={rotate} onDelete={() => del(selBody.id)} />}
              {rep === "3d" && <ResetView onClick={() => apiRef.current?.reset?.()} />}
            </div>
            <div className="fg-bottom">
              {!learnTab && strip}
              {(!learnTab || msg) && <div className={"fg-msg" + (msg?.tone ? ` is-${msg.tone}` : "")} role="status" aria-live="polite" data-testid="fg-msg">{bottomMsg}</div>}
              {compareCard}
              {isChBuild && q && <BuildChallenge q={q} target={buildTarget} result={cst.result} onCheck={onCheckBuild} onNext={nextQ} onReveal={onRevealBuild} ix={ch.ix % Math.max(1, C.questions(ch.type, ch.level).length)} count={C.questions(ch.type, ch.level).length} score={score} revealed={cst.buildRevealed} canCheck={!!active.bodies.length} />}
            </div>
          </div>
          {nextBar}
        </div>
        {showDetails && <Details d={d} extra={learnExtra} onClose={() => setDetails(false)} step={nameStep} setStep={setNameStep} onFocus={(a) => setFocusAtoms(a?.length ? a : null)} focusAtoms={focusAtoms} />}
      </main>
      {ghost && (<div className={"le-ghost" + (ghost.over ? " is-over" : "")} style={{ left: ghost.x, top: ghost.y }} data-testid="tray-ghost" aria-hidden="true"><span className="le-ghost-pic">{ghost.tile.picture}</span><span>{ghost.tile.label}</span></div>)}
    </div>);
}

// Registered under the id "functional-group-studio"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function FunctionalGroupStudio({ compact = false, standalone = false, config = null }) {
  return (
    <InteractiveFrame title="Functional Group Studio — Explore, Build & Identify" subtitle="Explore, build and identify the functional groups of organic molecules" compact={compact} standalone={standalone} dashboard>
      <Shell config={config} />
    </InteractiveFrame>);
}
