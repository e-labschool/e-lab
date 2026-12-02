import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MoreHorizontal, Redo2, Sparkles, Undo2, Wand2 } from "lucide-react";
import ModelStage from "./ModelStage.jsx";
import { TileArt } from "./BuilderPalette.jsx";
import { Tray, MoleculeTools } from "../../shared-learn-explore/index.js";
import { spinCoords } from "../lib/vec3.js";
import FloatingTools from "./FloatingTools.jsx";
import useTileDrag from "./useTileDrag.js";
import { TILES, tilesFor } from "./builderTiles.js";
import { addBenzeneTemplate, addFirstCarbon, allSlots, attachAtom, autoFillHydrogen, canPlace, changeBondOrder, connectAtoms, deleteAtom, deleteBond, loadGraph, newWorkspace, optimiseGeometry, setMode, slotsFor } from "../lib/builderOps.js";
import { MAX_CARBONS } from "../lib/valencyValidator.js";
import { countElement, elementOf, getBond, neighbours } from "../lib/molecularGraph.js";
import { LIBRARY, libraryGraph } from "../data/hydrocarbonLibrary.js";

const SNAP = 64; const ATOM_PICK = 46; const H_PICK = 34;
const ORD = ["", "single", "double", "triple"];
const dist = (p, x, y) => Math.hypot(p.clientX - x, p.clientY - y);

/** The builder, drag-and-drop first (like a real model kit): drag a ball-and-stick tile from the palette onto a free bonding position of the
 *  3D model (valid spots light up, a ghost previews the result, the piece snaps, an invalid drop explains itself).  Tapping a blue marker
 *  adds the armed piece.  Tapping an atom or bond selects it and a small floating trash button (and bond-order chip) appears beside it.
 *  Dragging on empty space only orbits.  Every edit goes through builderOps, so the graph stays the single source of truth. */
export default function BuilderWorkbench({ studio, display, setDisplay, overlay, onPresent, presenting, allowLibrary = true, reducedMotion, viewerApi, testId, notes }) {
  const { ws, selection } = studio; const own = useRef(null); const apiRef = viewerApi ?? own; const colRef = useRef(null);
  const [armedId, setArmedId] = useState("c1"); const [trayOpen, setTrayOpen] = useState(true); const [molSel, setMolSel] = useState(false); const [, tickCam] = useState(0); const [connectFrom, setConnectFrom] = useState(null); const [confirm, setConfirm] = useState(null); const [more, setMore] = useState(false);
  const subs = useRef(new Set()); const subscribe = useCallback((fn) => { subs.current.add(fn); return () => subs.current.delete(fn); }, []);
  const onView = useCallback(() => { subs.current.forEach((f) => f()); }, []);
  const empty = !ws.graph.atoms.length; const nC = countElement(ws.graph, "C"); const smart = ws.mode === "smart";
  const tiles = tilesFor(ws.mode); const armed = tiles.find((t) => t.id === armedId) ?? TILES[0];
  const selEl = selection.atom ? elementOf(ws.graph, selection.atom) : null;
  // a kit piece is "ticked" when that kind of piece is already in the molecule (C-C single / double / triple bond, any hydrogen in Manual mode)
  const ccOrders = useMemo(() => { const o = new Set(); for (const b of ws.graph.bonds) if (elementOf(ws.graph, b.a) === "C" && elementOf(ws.graph, b.b) === "C") o.add(b.aromatic ? 1 : b.order); return o; }, [ws.graph]);
  const hasH = ws.graph.atoms.some((a) => a.el === "H");

  // ---- where would a dropped tile land?  Nearest valid bonding position within SNAP px; otherwise a friendly reason. ----
  const resolve = (x, y, tile) => {
    const col = colRef.current?.getBoundingClientRect(); if (!col || x < col.left || x > col.right || y < col.top || y > col.bottom) return null;
    if (empty) return tile.el === "C" ? { kind: "first", valid: true, message: "Drop to place the first carbon." } : { kind: "blocked", valid: false, message: "Start with a carbon: drag a carbon tile first." };
    const api = apiRef.current; if (!api?.screenOf) return null;
    const valid = {}; let best = null;
    for (const s of allSlots(ws)) {
      const ok = valid[s.atom] ?? (valid[s.atom] = canPlace(ws, s.atom, tile.el, tile.order)); if (!ok.ok) continue;
      const ps = api.screenOf(s.pos); const pa = api.screenOf(ws.coords[s.atom]); if (!ps || !pa) continue;
      const da = dist(pa, x, y); const eff = Math.min(dist(ps, x, y), da < ATOM_PICK ? da + 20 : Infinity);
      if (eff < SNAP && (!best || eff < best.eff)) best = { eff, slot: s };
    }
    if (best) return { kind: "slot", slot: best.slot, valid: true, message: "Release to add it here." };
    let near = null;
    for (const a of ws.graph.atoms) { const pa = api.screenOf(ws.coords[a.id]); if (!pa) continue; const d = dist(pa, x, y); if (d < (a.el === "C" ? ATOM_PICK : H_PICK) && (!near || d < near.d)) near = { d, a }; }
    if (near) { const c = canPlace(ws, near.a.id, tile.el, tile.order); return { kind: "blocked", valid: false, message: c.message ?? "No free bonding position here." }; }
    return { kind: "none", valid: false, message: "Drop it onto a highlighted bonding position." };
  };
  const place = (tile, slot) => studio.run((w) => attachAtom(w, slot.atom, tile.el, tile.order, { slotH: slot.hId }));
  const placeFirst = (tile) => studio.run((w) => {
    const r = addFirstCarbon(w); if (!r.ok || tile.order === 1) return r;
    const r2 = attachAtom(r.ws, r.select.atom, "C", tile.order); return r2.ok ? { ...r2, message: `Placed ${ORD[tile.order]}-bonded carbons.` } : r;
  });
  const onDrop = (tile, t) => {
    setArmedId(tile.id);
    if (!t) { studio.say("Drop the piece inside the 3D area, onto a highlighted bonding position.", "error"); return; }
    if (t.kind === "first") placeFirst(tile); else if (t.kind === "slot") place(tile, t.slot); else studio.say(t.message, "error");
  };
  const onTap = (tile) => {
    setArmedId(tile.id);
    if (empty) { if (tile.el === "C") placeFirst(tile); else studio.say("Start with a carbon: drag or tap a carbon tile first.", "error"); return; }
    if (!selection.atom || selEl !== "C") { studio.say("Drag this piece onto a blue bonding position, or tap a carbon first and then the piece.", "info"); return; }
    const s = slotsFor(ws, selection.atom).find((x) => canPlace(ws, selection.atom, tile.el, tile.order).ok);
    if (!s) { studio.say(canPlace(ws, selection.atom, tile.el, tile.order).message, "error"); return; }
    place(tile, s);
  };
  const { drag, start } = useTileDrag({ resolve, onDrop, onTap });
  const sections = [{ id: "kit", title: "Pieces", tiles: tiles.map((t) => ({ id: t.id, data: t, label: t.caption, name: t.sub, picture: <TileArt el={t.el} order={t.order} width={64} />, armed: armed.id === t.id, used: t.el === "C" ? ccOrders.has(t.order) : hasH, note: `${t.label}. Drag it onto a blue bonding position (or tap it to add to the selected carbon).` })) }];

  const dragTile = drag?.tile ?? null;
  const ghosts = useMemo(() => {
    if (connectFrom) return [];
    if (dragTile) return allSlots(ws).filter((s) => canPlace(ws, s.atom, dragTile.el, dragTile.order).ok);
    if (selection.atom && selEl === "C") return slotsFor(ws, selection.atom);
    return [];
  }, [ws, selection.atom, selEl, connectFrom, dragTile]);
  const hover = drag?.target?.kind === "slot" ? drag.target.slot.key : null;

  const onAtom = (id) => {
    if (connectFrom) { const from = connectFrom; setConnectFrom(null); if (id === from) { studio.say("Join cancelled.", "info"); return; } studio.run((w) => connectAtoms(w, from, id, 1)); return; }
    const target = smart && elementOf(ws.graph, id) === "H" ? neighbours(ws.graph, id)[0]?.other ?? id : id; // Smart mode owns hydrogens: tapping one selects its carbon
    setMolSel(false); studio.select({ atom: target });
  };
  const onBond = (id) => { if (connectFrom) setConnectFrom(null); setMolSel(false); studio.select({ bond: id }); };
  const onEmpty = () => { if (connectFrom) { setConnectFrom(null); studio.say("Join cancelled.", "info"); } studio.select(null); const on = !connectFrom && !empty ? !molSel : false; setMolSel(on); if (on) studio.say("Whole molecule selected: drag the round handle to turn it, or use the bin to remove it. Tap empty space again to deselect.", "info"); }; // tap empty space: select the whole molecule (tap again to deselect); it also clears any atom / bond selection
  const onSlot = (s) => {
    const c = canPlace(ws, s.atom, armed.el, armed.order); if (!c.ok) { studio.say(c.message, "error"); return; }
    place(armed, s);
  };
  const del = () => { if (selection.bond) studio.run((w) => deleteBond(w, selection.bond)); else if (selection.atom) studio.run((w) => deleteAtom(w, selection.atom)); };
  const toggleJoin = () => { if (connectFrom) { setConnectFrom(null); studio.say("Join cancelled.", "info"); return; } if (!selection.atom || selEl !== "C") return; setConnectFrom(selection.atom); studio.say("Tap the carbon to join it to (for example to close a ring).", "info"); };
  const ask = (text, action) => { if (empty) action(); else setConfirm({ text, action }); };
  const reset = () => ask("Clear the whole workspace? You can still undo this.", () => { setConnectFrom(null); studio.replace(newWorkspace(ws.mode), "Workspace cleared."); });
  const load = (id) => ask("Replace the current structure with the library molecule? You can still undo this.", () => { const g = libraryGraph(id); const r = loadGraph(ws, g, "Library molecule opened. Edit it, then compare names."); studio.replace(r.ws, r.message); setMore(false); });
  const showMol = molSel && !empty && !dragTile;
  useEffect(() => { if (!showMol) return undefined; const t = setInterval(() => tickCam((n) => n + 1), 250); return () => clearInterval(t); }, [showMol]);
  const molAt = () => { const api = apiRef.current; if (!api?.screenOf || empty) return null; const ids = Object.keys(ws.coords); const c = ids.reduce((a, id) => [a[0] + ws.coords[id][0], a[1] + ws.coords[id][1], a[2] + ws.coords[id][2]], [0, 0, 0]).map((v) => v / ids.length); const p = api.screenOf(c); return p ? { x: p.x, y: Math.max(70, p.y - 64) } : null; }; // a little above the molecule so the tools do not cover its atoms
  const turnMol = (dx, dy) => studio.turn((c) => spinCoords(c, dx * 0.011, dy * 0.011));
  const delMol = () => { setMolSel(false); setConnectFrom(null); studio.replace(newWorkspace(ws.mode), "Molecule removed (Undo brings it back)."); };
  const selBond = selection.bond ? getBond(ws.graph, selection.bond) : null;

  const modeBtn = (m, label, hint) => <button type="button" role="radio" aria-checked={ws.mode === m} className={"hc-segbtn hc-big" + (ws.mode === m ? " is-on" : "")} onClick={() => ws.mode !== m && studio.run((w) => setMode(w, m))} title={hint} data-testid={`mode-${m}`}>{label}</button>;
  return (
    <div className="hc-workbench" data-testid={testId ?? "workbench"} data-mode={ws.mode}>
      <Tray title="Model kit" open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} sections={sections} hostDrag={(e, t) => start(e, t.data)} onDrop={(t) => onTap(t.data)} onClear={reset} clearLabel="Clear" helpTestId="mode-hint"
        help={smart ? "Smart: hydrogens are automatic, so every carbon always has four bonds." : "Manual: you place every hydrogen. Auto-fill H completes the molecule."} extra={notes} testId="palette" ariaLabel="Model kit: drag a piece onto the model" />
      <div className="hc-stagecol" ref={colRef} data-dragging={dragTile ? "1" : "0"}>
        <div className="hc-toolbar" role="toolbar" aria-label="Builder tools" data-testid="builder-toolbar">
          <div className="hc-seg" role="radiogroup" aria-label="Build mode">{modeBtn("smart", "Smart", "Hydrogens are added automatically")}{modeBtn("manual", "Manual", "You place every hydrogen yourself")}</div>
          <button type="button" className="hc-btn hc-big" onClick={studio.undo} disabled={!studio.canUndo} data-testid="undo" aria-label="Undo"><Undo2 size={20} aria-hidden="true" /> Undo</button>
          <button type="button" className="hc-btn hc-big" onClick={studio.redo} disabled={!studio.canRedo} data-testid="redo" aria-label="Redo"><Redo2 size={20} aria-hidden="true" /> Redo</button>
          {!smart && <button type="button" className="hc-btn hc-big" onClick={() => studio.run(autoFillHydrogen)} disabled={empty} data-testid="autofill"><Wand2 size={20} aria-hidden="true" /> Auto-fill H</button>}
          <button type="button" className={"hc-btn hc-big" + (more ? " is-on" : "")} aria-expanded={more} aria-controls="hc-more" onClick={() => setMore(!more)} data-testid="more-toggle"><MoreHorizontal size={20} aria-hidden="true" /> More</button>
        </div>
        {more && (
          <div className="hc-more" id="hc-more" data-testid="more-panel">
            <button type="button" className="hc-btn hc-big" onClick={() => studio.run(optimiseGeometry)} disabled={empty} data-testid="optimise"><Sparkles size={20} aria-hidden="true" /> Optimize geometry</button>
            {empty && <button type="button" className="hc-btn hc-big" onClick={() => { studio.run(addBenzeneTemplate); setMore(false); }} data-testid="benzene-template">Benzene ring</button>}
            {allowLibrary && <label className="hc-lbl hc-morelib" htmlFor="hc-load">Load a library molecule
              <select id="hc-load" className="hc-select hc-big" value="" onChange={(e) => { if (e.target.value) load(e.target.value); }} data-testid="load-select"><option value="">Choose...</option>{LIBRARY.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
          </div>
        )}
        {confirm && <div className="hc-confirm" role="alertdialog" aria-label="Confirm" data-testid="confirm"><span>{confirm.text}</span><button type="button" className="hc-btn hc-big hc-btn-primary" onClick={() => { const a = confirm.action; setConfirm(null); a(); }} data-testid="confirm-yes">Yes, replace</button><button type="button" className="hc-btn hc-big" onClick={() => setConfirm(null)} data-testid="confirm-no">Cancel</button></div>}
        <ModelStage graph={ws.graph} coords={ws.coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection} ghosts={ghosts} hoverSlot={hover} previewEl={dragTile && hover ? dragTile.el : null}
          onAtom={onAtom} onBond={onBond} onSlot={onSlot} onEmpty={onEmpty} fitKey={`${studio.epoch}:${empty ? "e" : "m"}`} apiRef={apiRef} reducedMotion={reducedMotion} onPresent={onPresent} presenting={presenting} showFit onView={onView}>
          {showMol && <MoleculeTools at={molAt()} name="molecule" onRotate={turnMol} onDelete={delMol} />}
          {(selection.atom || selection.bond) && !dragTile && <FloatingTools graph={ws.graph} coords={ws.coords} selection={selection} apiRef={apiRef} subscribe={subscribe} onDelete={del} onOrder={(o) => studio.run((w) => changeBondOrder(w, selection.bond, o))} onConnect={toggleJoin} connecting={!!connectFrom} bondOrder={selBond?.order} aromatic={!!selBond?.aromatic} />}
        </ModelStage>
        <div className="hc-status" role="status" aria-live="polite" data-testid="status" data-kind={drag?.target && !drag.target.valid ? "error" : studio.message?.kind ?? "none"}>
          {drag?.target && !drag.target.valid ? drag.target.message : studio.message?.text ?? (connectFrom ? "Tap the second carbon." : empty ? "Blank canvas: drag a piece from the tray into the 3D area to start (or tap a carbon tile)." : `${nC} / ${MAX_CARBONS} carbon atoms`)}
        </div>
      </div>
      {drag && (
        <div className={"hc-dragghost" + (drag.target?.valid ? " is-snap" : drag.target ? " is-bad" : "")} style={{ left: drag.x, top: drag.y }} aria-hidden="true" data-testid="drag-ghost">
          <TileArt el={drag.tile.el} order={drag.tile.order} width={92} />
          {drag.target && <span className="hc-dragmsg">{drag.target.message}</span>}
        </div>
      )}
    </div>
  );
}
