import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Hammer, Layers, Lightbulb, Redo2, RotateCcw, Scissors, Undo2, Link2, Link2Off, Plus } from "lucide-react";
import { STRUCT } from "../../data/structural.js";
import { buildModel, describe, displayName } from "../../lib/model.js";
import { embed } from "../../lib/embed.js";
import { parseSmiles } from "../../lib/smiles.js";
import { canonicalKey } from "../../lib/canon.js";
import { cutBond, connect, nextOrder } from "../../lib/editor.js";
import { validate, remaining } from "../../lib/valence.js";
import { formulaText, prettyFormula } from "../../lib/formula.js";
import { functionalGroups, substitutionClasses, etherSides } from "../../lib/groups.js";
import { nameOf } from "../../lib/names.js";
import { enumerateAlkanes, ALKANE_COUNTS } from "../../lib/enumerate.js";
import { superimpose, applySuperposition } from "../../lib/align.js";
import { principalRotation, applyRotation } from "../../../hydrocarbon-studio/lib/viewAlign.js";
import { monocycle, neighbours } from "../../../hydrocarbon-studio/lib/molecularGraph.js";
import { addTicker, ease } from "../../lib/clock.js";
import { newPose } from "../../lib/manip.js";
import { fmtBoiling } from "../../data/properties.js";
import { condensedFormula } from "../../lib/condensed.js";
import { makeDesc, layoutRow } from "../desc.js";
import { Btn, Seg, Toggle, Hint } from "../parts.jsx";
import ConnectivityEvidence from "../ConnectivityEvidence.jsx";
import Workspace from "../Workspace.jsx";
import CompareTable from "../CompareTable.jsx";
import TwinStage from "../TwinStage.jsx";

const C = { skeleton: "#38bdf8", group: "#fb923c", centre: "#f5b301", attached: "#4ade80", pick: "#a78bfa", open: "#fb923c" };
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
function highlights(desc, mode) {
  const g = desc.graph; const atoms = new Map(); const bonds = new Map(); const elOf = (id) => g.atoms.find((a) => a.id === id)?.el;
  if (mode === "skeleton") { for (const a of g.atoms) if (a.el === "C") atoms.set(a.id, C.skeleton); for (const b of g.bonds) if (elOf(b.a) === "C" && elOf(b.b) === "C") bonds.set(b.id, C.skeleton); }
  if (mode === "group" || mode === "class") for (const grp of functionalGroups(g)) { for (const id of grp.atoms) atoms.set(id, C.group); for (const b of grp.bonds) bonds.set(b, C.group); }
  if (mode === "class") for (const s of substitutionClasses(g)) { atoms.set(s.centre, C.centre); for (const id of s.carbons) atoms.set(id, C.attached); }
  return { atomHalo: atoms, bondHalo: bonds };
}
const classText = (g) => substitutionClasses(g).map((s) => `${s.kind} ${s.group}`).join(", ") || null;

/** Lay a (possibly edited) graph out in 3D, rotated onto the previous pose so an edit does not spin the molecule. */
function layout(graph, prev) {
  let c = embed({ graph }); if (!monocycle(graph)) { const R = principalRotation(graph, c); const o = {}; for (const id of Object.keys(c)) o[id] = applyRotation(R, c[id]); c = o; }
  if (prev) { const common = graph.atoms.filter((a) => a.el !== "H" && prev[a.id] && c[a.id]).map((a) => a.id); if (common.length >= 3) { const t = superimpose(common.map((i) => c[i]), common.map((i) => prev[i])); const o = {}; for (const id of Object.keys(c)) o[id] = applySuperposition(t, c[id]); c = o; } }
  return c;
}

export default function StructLab({ ctx, kind }) {
  const cfg = STRUCT[kind]; const { reduced, present, hooks } = ctx;
  const [mode, setMode] = useState("compare"); const [gid, setGid] = useState(cfg.groups[0].id); const group = cfg.groups.find((g) => g.id === gid) ?? cfg.groups[0];
  const [picks, setPicks] = useState(group.items.slice(0, 2)); const [hl, setHl] = useState("none"); const [hideH, setHideH] = useState(false); const [space, setSpace] = useState(false); const [linked, setLinked] = useState(true); const [revealed, setRevealed] = useState(false);
  useEffect(() => { setPicks(group.items.slice(0, 2)); if (hl === "class" && !group.classes) setHl("none"); }, [gid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setRevealed(false); }, [gid, picks]);
  const api = useRef(null);
  const models = useMemo(() => picks.map((id) => buildModel(id)), [picks]);
  const rowL = useMemo(() => layoutRow(models), [models]);
  const descs = useMemo(() => models.map((m, i) => makeDesc(`m${i + 1}`, m, rowL.poses[i])), [models, rowL]);
  const styles = useMemo(() => Object.fromEntries(descs.map((d) => [d.key, highlights(d, hl)])), [descs, hl]);
  useEffect(() => { if (mode !== "compare") return undefined; hooks.current = { mode: () => "compare", picks: () => picks, descs: () => descs, api: () => api.current, setPicks, setHl, setMode, key: kind }; return () => { hooks.current = null; }; }, [mode, picks, descs, hooks, kind]);
  const togglePick = (id) => setPicks((p) => (p.includes(id) ? (p.length > 1 ? p.filter((x) => x !== id) : p) : p.length >= 2 ? [p[1], id] : [...p, id]));
  const infos = models.map((m) => describe(m.graph, m.coords));
  const sides = cfg.metamers ? models.map((m) => etherSides(m.graph)) : null;
  const rows = [
    { label: "Name", cells: models.map((m) => cap(displayName(m, { stereo: false }))) }, { label: "Molecular formula", cells: infos.map((i) => i.formulaUnicode) },
    { label: "Condensed formula", cells: infos.map((i) => i.condensed) },
    { label: "Functional group", cells: models.map((m) => [...new Set(functionalGroups(m.graph).map((x) => x.name))].join(", ") || "none (alkane)") },
    { label: "Classification", cells: models.map((m) => classText(m.graph)), hide: !(group.classes || hl === "class") }, { label: "Carbons either side of O", cells: (sides ?? []).map((s) => s?.join(" | ")), hide: !cfg.metamers },
    { label: "Normal boiling point (1 atm)", cells: picks.map((id) => fmtBoiling(id)) },
  ];
  const cols = picks.map((id, i) => ({ key: id, head: `Molecule ${i + 1}` }));
  const toolbar = (<>
    <Seg label="Mode" value={mode} onChange={setMode} testId="lab-mode" options={[{ id: "compare", label: "Compare" }, { id: "build", label: "Build / rearrange" }]} />
    {mode === "compare" && (<>
      <Seg label="Formula or family" value={gid} onChange={setGid} testId="group" options={cfg.groups.map((g) => ({ id: g.id, label: g.label }))} />
      <div className="iso-chips" role="group" aria-label="Choose two isomers to compare" data-testid="picks">{group.items.map((id) => (<Fragment key={id}><button type="button" className={"iso-chip" + (picks.includes(id) ? " is-on" : "")} aria-pressed={picks.includes(id)} onClick={() => togglePick(id)} data-testid={`pick-${id}`}>{cap(displayName(buildModel(id), { stereo: false }))}</button>{" "}</Fragment>))}</div>
      <Seg label="Highlight" value={hl} onChange={setHl} testId="hl" options={[{ id: "none", label: "None" }, ...cfg.highlights.filter((h) => h !== "class" || group.classes).map((h) => ({ id: h, label: { skeleton: "Carbon skeleton", group: "Functional group", class: "1° / 2° / 3°" }[h] }))]} />
      <Toggle checked={hideH} onChange={setHideH} testId="hide-h">Hide hydrogens</Toggle><Toggle checked={space} onChange={setSpace} testId="space">Space-filling</Toggle>
      <Btn icon={linked ? Link2 : Link2Off} on={linked} onClick={() => setLinked(!linked)} testId="link" title="Linked views turn the camera around both molecules together">{linked ? "Views linked" : "Views separate"}</Btn></>)}
  </>);
  if (mode === "build") return <BuildLab ctx={ctx} cfg={cfg} kind={kind} start={picks[0]} startGroup={group} toolbar={toolbar} api={api} />;
  const stage = <TwinStage descs={descs} linked={linked} styles={styles} apiRefs={[api, null]} showH={!hideH} space={space} reduced={reduced} fitKey={`${gid}|${picks.join()}`} radius={rowL.halfH} halfW={rowL.halfW} captions={picks.map((id) => cap(displayName(buildModel(id), { stereo: false })))} testId="stage" />;
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={<CompareTable cols={cols} rows={rows} caption={`${cfg.title} comparison`} />} question={cfg.question} conclusion={<p>{cfg.conclusion}</p>} revealed={revealed} setRevealed={setRevealed} extra={models.length === 2 ? <ConnectivityEvidence a={models[0].graph} b={models[1].graph} revealed={revealed} /> : null} />);
}

function BuildLab({ ctx, cfg, kind, start, startGroup, toolbar, api }) {
  const { reduced, present, hooks } = ctx; const alkane = cfg.build === "alkane"; const [n, setN] = useState(5);
  const startId = alkane ? { 4: "butane", 5: "pentane", 6: "hexane", 7: "heptane" }[n] : start;
  const initial = useCallback((id) => { const m = buildModel(id); const target = formulaText(m.graph); return { graph: m.graph, coords: m.coords, past: [], future: [], sel: null, pending: false, tool: "move", status: "Start from this molecule. Use a tool, then click atoms or bonds in the 3D view.", target, found: [{ key: canonicalKey(m.graph), name: nameOf(m.graph), graph: m.graph }], hintLevel: 0 }; }, []);
  const [S, setS] = useState(() => initial(startId)); const Sref = useRef(S); Sref.current = S; const [rev, setRev] = useState(0); const [smart, setSmart] = useState(true); const [dupNote, setDupNote] = useState(null);
  const off = useRef(null); const descRef = useRef(null);
  const reset = useCallback((id) => { off.current?.(); setS(initial(id)); setDupNote(null); setRev((r) => r + 1); }, [initial]);
  useEffect(() => { reset(startId); }, [startId]); // eslint-disable-line react-hooks/exhaustive-deps
  const desc = useMemo(() => { const d = makeDesc("work", { graph: S.graph, coords: S.coords, entry: null }, newPose()); descRef.current = d; return d; }, [S.graph]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { desc.coords = S.coords; api.current?.invalidate?.(); }, [S.coords, desc, api]);
  const v = useMemo(() => validate(S.graph, S.target), [S.graph, S.target]);
  const apply = useCallback((r, extra = {}) => {
    const cur = Sref.current; if (!r.ok) { setS({ ...cur, status: r.message }); return false; }
    const coordsNew = layout(r.graph, cur.coords); const from = { ...cur.coords }; for (const id of Object.keys(coordsNew)) if (!from[id]) from[id] = coordsNew[id];
    const val = validate(r.graph, cur.target); let status = r.message; let found = cur.found; let dup = null;
    if (val.status === "valid") { const key = canonicalKey(r.graph); const hit = cur.found.find((f) => f.key === key);
      if (hit) { status = `Valid, but you have already found this compound${hit.name ? ` (${hit.name})` : ""}. Different orientation, numbering, construction order or conformation never makes a new isomer.`; dup = hit.key; }
      else { const nm = nameOf(r.graph); found = [...cur.found, { key, name: nm, graph: r.graph }]; status = `New isomer found${nm ? `: ${nm}` : " (valid structure, not named in this simulation's library)"}.`; } }
    else status = `${r.message} ${val.status === "incomplete" ? val.message : val.status === "wrong-formula" ? val.message : ""}`.trim();
    off.current?.(); const d = descRef.current; setDupNote(dup);
    setS({ ...cur, graph: r.graph, coords: reduced ? coordsNew : from, past: [...cur.past, { graph: cur.graph, coords: cur.coords }], future: [], status, found, ...extra });
    if (!reduced) { let t = 0; off.current = addTicker((dt) => { t += dt / 0.55; const k = ease(t); const o = {}; for (const id of Object.keys(coordsNew)) { const a = from[id]; const b = coordsNew[id]; o[id] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } if (descRef.current) descRef.current.coords = o; api.current?.invalidate?.(); if (t >= 1) { off.current?.(); off.current = null; setS((s2) => ({ ...s2, coords: coordsNew })); } }); }
    void d; return true;
  }, [reduced, api]);
  useEffect(() => () => off.current?.(), []);
  const hintAtom = (msg) => setS({ ...Sref.current, status: msg });
  const onBond = (id) => { const cur = Sref.current; if (cur.tool === "move") { const r = cutBond(cur.graph, id); if (r.ok) apply(r, { pending: true, sel: null }); else apply(r); } else if (cur.tool === "order") apply(nextOrder(cur.graph, id, { smart })); else hintAtom("Choose the Move group or Bond order tool to work with bonds."); };
  const onAtom = (id) => { const cur = Sref.current; const el = cur.graph.atoms.find((a) => a.id === id)?.el; if (el === "H") return hintAtom("Choose a heavy atom (not a hydrogen): hydrogens are adjusted automatically.");
    if (cur.tool === "order") return hintAtom("Click a bond to change its order.");
    if (cur.tool === "move" && !cur.pending) return hintAtom("First click the bond you want to cut.");
    if (!cur.sel) { if (cur.tool === "move" && remaining(cur.graph, id) < 1) return hintAtom("Pick one of the orange atoms: they carry the open bond."); return setS({ ...cur, sel: id, status: "Now click the atom to attach it to." }); }
    if (cur.sel === id) return setS({ ...cur, sel: null, status: "Selection cleared." });
    const r = connect(cur.graph, cur.sel, id, { smart }); if (r.ok) apply({ ...r, message: cur.tool === "move" ? "Group moved: it is now attached to a different atom." : r.message }, { sel: null, pending: false }); else apply(r); };
  const undo = () => { const cur = Sref.current; const p = cur.past.at(-1); if (!p) return; off.current?.(); setS({ ...cur, graph: p.graph, coords: p.coords, past: cur.past.slice(0, -1), future: [{ graph: cur.graph, coords: cur.coords }, ...cur.future], sel: null, pending: validate(p.graph).open.length > 0, status: "Undone." }); };
  const redo = () => { const cur = Sref.current; const f = cur.future[0]; if (!f) return; setS({ ...cur, graph: f.graph, coords: f.coords, future: cur.future.slice(1), past: [...cur.past, { graph: cur.graph, coords: cur.coords }], sel: null, pending: validate(f.graph).open.length > 0, status: "Redone." }); };
  const setTool = (t) => setS({ ...S, tool: t, sel: null, status: { move: "Move group: click a bond to cut it, then an orange atom, then the atom to attach it to.", join: "Join atoms: click one atom, then another (an atom with no free bond gives up a hydrogen).", order: "Bond order: click a bond to cycle single, double, triple." }[t] });
  const alk = alkane ? enumerateAlkanes(n) : null; const total = alk?.length ?? null;
  const hint = () => { const cur = Sref.current; const lvl = Math.min(cur.hintLevel + 1, 3); let msg;
    if (alkane) { const missing = alk.filter((g) => !cur.found.some((f) => f.key === canonicalKey(g))); msg = lvl === 1 ? "Move a group: cut a C–C bond near the end of the chain and attach that piece to a different carbon." : lvl === 2 ? `${missing.length} isomer${missing.length === 1 ? "" : "s"} still to find. Try a branch on a different carbon.` : missing.length ? `One missing isomer is ${nameOf(missing[0]) ?? "unnamed"}.` : "You have found them all."; }
    else msg = lvl === 1 ? "Move a group: cut a bond, then attach one end to a different atom (a carbon with a hydrogen, or an oxygen with a hydrogen)." : lvl === 2 ? "Bond order changes add or remove hydrogens; watch the formula stay the same only when a bond is also moved." : "Try cutting the bond between the functional group and the chain, then reattach it elsewhere.";
    setS({ ...cur, hintLevel: lvl, status: msg }); };
  const openAtoms = new Set(v.open.map((o) => o.id));
  const styles = useMemo(() => ({ work: { atomHalo: new Map([...openAtoms].map((id) => [id, C.open]).concat(S.sel ? [[S.sel, C.pick]] : [])) } }), [S.graph, S.sel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { hooks.current = { mode: () => "build", state: () => Sref.current, validity: () => validate(Sref.current.graph, Sref.current.target), api: () => api.current, ops: { onAtom, onBond, undo, redo, setTool, reset: () => reset(startId) }, found: () => Sref.current.found }; return () => { hooks.current = null; }; }); // eslint-disable-line react-hooks/exhaustive-deps
  const info = describe(S.graph); const nm = v.status === "valid" || v.status === "wrong-formula" ? nameOf(S.graph) : null;
  const rows = [{ label: "Name", cells: [v.status === "incomplete" || v.status === "overbonded" ? "(not a finished molecule)" : cap(nm) ?? "(not named in this library)"] }, { label: "Molecular formula", cells: [prettyFormula(info.formula)] }, { label: "Target formula", cells: [prettyFormula(S.target)] },
    { label: "Condensed formula", cells: [v.status === "valid" ? condensedFormula(S.graph) : "—"] }, { label: "Status", cells: [v.status === "valid" ? "Valid isomer of the target" : v.status === "wrong-formula" ? "Valid molecule, different formula" : "Incomplete / intermediate"] }];
  const tools = (<>
    {alkane && <Seg label="Alkane to build" value={n} onChange={setN} testId="alkane-n" options={[4, 5, 6, 7].map((k) => ({ id: k, label: `C${["", "", "", "", "₄", "₅", "₆", "₇"][k]}H${["", "", "", "", "₁₀", "₁₂", "₁₄", "₁₆"][k]}` }))} />}
    <Seg label="Editing tool" value={S.tool} onChange={setTool} testId="tool-seg" options={[{ id: "move", label: "Move group" }, { id: "join", label: "Join atoms" }, { id: "order", label: "Bond order" }]} />
    <Toggle checked={smart} onChange={setSmart} testId="smart-h">Smart hydrogens</Toggle>
    <Btn icon={Undo2} onClick={undo} disabled={!S.past.length} testId="undo">Undo</Btn><Btn icon={Redo2} onClick={redo} disabled={!S.future.length} testId="redo">Redo</Btn><Btn icon={RotateCcw} onClick={() => reset(startId)} testId="reset">Reset</Btn><Btn icon={Lightbulb} onClick={hint} testId="hint">Hint</Btn></>);
  const stage = (<div className="iso-buildwrap"><TwinStage descs={[desc]} linked styles={styles} apiRefs={[api]} showH reduced={reduced} fitKey={`build|${startId}`} radius={2.0} halfW={1.1 + 0.45 * S.graph.atoms.filter((a) => a.el !== "H").length} onAtom={onAtom} onBond={onBond} testId="stage" />
    <div className="iso-collection" data-testid="collection"><b>{alkane ? `Found ${S.found.length} of ${total}` : `Found ${S.found.length}`}</b>
      <ul>{S.found.map((f, i) => <li key={f.key}><button type="button" className={"iso-chip" + (dupNote === f.key ? " is-on" : "")} onClick={() => apply({ ok: true, graph: f.graph, message: "Showing a structure you found." }, { sel: null, pending: false })}>{i + 1}. {cap(f.name) ?? "new structure"}</button></li>)}</ul></div></div>);
  return (<Workspace present={present} toolbar={<>{toolbar}{tools}</>} stage={stage} table={<CompareTable cols={[{ key: "w", head: "Your structure" }]} rows={rows} caption="Your structure" />}
    question={alkane ? `Construct all ${total} constitutional isomers of ${prettyFormula(S.target)}.` : `Rearrange the atoms to build a different isomer of ${prettyFormula(S.target)}.`}
    extra={<Hint testId="status">{S.status}</Hint>} />);
}
export { Hammer, Layers, Scissors, Plus, ALKANE_COUNTS, neighbours, parseSmiles };
