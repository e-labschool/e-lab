import { useMemo, useRef, useState } from "react";
import { Atom, Cable, Eraser, Redo2, RotateCcw, Sparkles, Trash2, Undo2, Wand2 } from "lucide-react";
import ModelStage from "./ModelStage.jsx";
import { addBenzeneTemplate, addFirstCarbon, allSlots, attachAtom, autoFillHydrogen, changeBondOrder, connectAtoms, deleteAtom, deleteBond, loadGraph, newWorkspace, optimiseGeometry, setMode, slotsFor } from "../lib/builderOps.js";
import { MAX_CARBONS } from "../lib/valencyValidator.js";
import { countElement, elementOf, neighbours } from "../lib/molecularGraph.js";
import { LIBRARY, libraryGraph } from "../data/hydrocarbonLibrary.js";

const TOOLS = [
  { id: "c1", el: "C", order: 1, label: "Carbon", sub: "single bond" },
  { id: "c2", el: "C", order: 2, label: "Carbon", sub: "double bond" },
  { id: "c3", el: "C", order: 3, label: "Carbon", sub: "triple bond" },
  { id: "h1", el: "H", order: 1, label: "Hydrogen", sub: "Manual mode" },
];
const ORD = ["", "single", "double", "triple"];

/** The builder: toolkit (left) + 3D stage.  Click-to-build (select a carbon, click a highlighted bonding position), drag a toolkit atom onto
 *  the model, or use the keyboard-friendly "Attach" button.  Every edit goes through builderOps, so the graph stays the single source of truth. */
export default function BuilderWorkbench({ studio, display, setDisplay, overlay, onPresent, presenting, allowLibrary = true, reducedMotion, viewerApi, testId, notes }) {
  const { ws, selection } = studio; const own = useRef(null); const apiRef = viewerApi ?? own;
  const [toolId, setToolId] = useState("c1"); const tool = TOOLS.find((t) => t.id === toolId);
  const [connectFrom, setConnectFrom] = useState(null); const [dragging, setDragging] = useState(false); const [confirm, setConfirm] = useState(null); const [hover, setHover] = useState(null);
  const empty = !ws.graph.atoms.length; const nC = countElement(ws.graph, "C"); const selEl = selection.atom ? elementOf(ws.graph, selection.atom) : null;
  const effTool = ws.mode === "smart" && tool.el === "H" ? TOOLS[0] : tool;
  const ghosts = useMemo(() => {
    if (connectFrom) return [];
    if (dragging) return allSlots(ws);
    if (selection.atom && selEl === "C") return slotsFor(ws, selection.atom);
    return [];
  }, [ws, selection.atom, selEl, connectFrom, dragging]);
  const attach = (slot) => studio.run((w) => attachAtom(w, slot.atom, effTool.el, effTool.order, { slotH: slot.hId }));
  const onAtom = (id) => {
    if (connectFrom) { const from = connectFrom; setConnectFrom(null); if (id === from) { studio.say("Connect cancelled.", "info"); return; } studio.run((w) => connectAtoms(w, from, id, effTool.order)); return; }
    // Smart mode owns the hydrogens: clicking one (often it sits in front of its carbon) selects the carbon it belongs to.
    const target = ws.mode === "smart" && elementOf(ws.graph, id) === "H" ? neighbours(ws.graph, id)[0]?.other ?? id : id;
    studio.select({ atom: target });
  };
  const onBond = (id) => { if (connectFrom) setConnectFrom(null); studio.select({ bond: id }); };
  const onEmpty = () => { if (connectFrom) { setConnectFrom(null); studio.say("Connect cancelled.", "info"); } studio.select(null); };
  const attachToSelected = () => {
    if (empty) { studio.run(addFirstCarbon); return; }
    if (!selection.atom || selEl !== "C") { studio.say("Select a carbon atom first (click it in the model or in a formula).", "error"); return; }
    const s = slotsFor(ws, selection.atom)[0]; if (!s) { studio.say(ws.mode === "smart" ? "This carbon has no hydrogen left to replace: it already has four bonds." : "This carbon has no open valency left. Remove a bond or a hydrogen first.", "error"); return; }
    attach(s);
  };
  const del = () => { if (selection.bond) studio.run((w) => deleteBond(w, selection.bond)); else if (selection.atom) studio.run((w) => deleteAtom(w, selection.atom)); else studio.say("Select an atom or a bond to delete.", "error"); };
  const ask = (text, action) => { if (empty) action(); else setConfirm({ text, action }); };
  const reset = () => ask("Clear the whole workspace? You can still undo this.", () => studio.replace(newWorkspace(ws.mode), "Workspace cleared."));
  const load = (id) => ask("Replace the current structure with the library molecule? You can still undo this.", () => { const g = libraryGraph(id); const r = loadGraph(ws, g, "Library molecule opened. Edit it, then compare names."); studio.replace(r.ws, r.message); });
  const onDrop = (e) => {
    e.preventDefault(); setDragging(false);
    let t = null; try { t = JSON.parse(e.dataTransfer.getData("text/hc-tool")); } catch { t = null; }
    if (!t) return; const spec = TOOLS.find((x) => x.id === t.id) ?? TOOLS[0];
    if (empty) { if (spec.el !== "C") { studio.say("Start with a carbon atom.", "error"); return; } studio.run(addFirstCarbon); return; }
    const slots = allSlots(ws); const api = apiRef.current; let best = null; let bd = 90;
    for (const s of slots) { const p = api?.screenOf(s.pos); if (!p) continue; const d = Math.hypot(p.clientX - e.clientX, p.clientY - e.clientY); if (d < bd) { bd = d; best = s; } }
    if (!best) { studio.say("Drop the atom onto a highlighted bonding position on a carbon.", "error"); return; }
    studio.run((w) => attachAtom(w, best.atom, spec.el === "H" && w.mode === "smart" ? "C" : spec.el, spec.order, { slotH: best.hId }));
  };
  const modeBtn = (m, label, hint) => <button type="button" role="radio" aria-checked={ws.mode === m} className={"hc-segbtn" + (ws.mode === m ? " is-on" : "")} onClick={() => studio.run((w) => setMode(w, m))} title={hint} data-testid={`mode-${m}`}>{label}</button>;
  return (
    <div className="hc-workbench" data-testid={testId ?? "workbench"} data-mode={ws.mode}>
      <aside className="hc-toolkit" aria-label="Builder toolkit">
        <div className="hc-group">
          <h4 id="hc-mode-h">Build mode</h4>
          <div className="hc-seg" role="radiogroup" aria-labelledby="hc-mode-h">{modeBtn("smart", "Smart", "Hydrogens are added automatically")}{modeBtn("manual", "Manual", "You place every hydrogen yourself")}</div>
          <p className="hc-hint" data-testid="mode-hint">{ws.mode === "smart" ? "Smart: hydrogens are filled in for you, so every carbon always has four bonds." : "Manual: place every atom yourself. Incomplete structures are allowed; press Auto-fill H to finish."}</p>
        </div>
        <div className="hc-group">
          <h4>Atoms</h4>
          <div className="hc-tools" role="radiogroup" aria-label="Atom to add">
            {TOOLS.map((t) => { const off = t.el === "H" && ws.mode === "smart"; return (
              <button key={t.id} type="button" role="radio" aria-checked={effTool.id === t.id} disabled={off} draggable={!off} className={"hc-tool" + (effTool.id === t.id ? " is-on" : "")} onClick={() => setToolId(t.id)} title={off ? "Smart mode adds hydrogens for you. Switch to Manual to place them." : `${t.label} (${t.sub}). Click, or drag onto a bonding position in the model.`}
                onDragStart={(e) => { e.dataTransfer.setData("text/hc-tool", JSON.stringify({ id: t.id })); e.dataTransfer.effectAllowed = "copy"; setToolId(t.id); setDragging(true); }} onDragEnd={() => setDragging(false)} data-testid={`tool-${t.id}`}>
                <span className={"hc-atom hc-atom-" + t.el} aria-hidden="true">{t.el}</span><span><b>{t.label}</b><small>{t.sub}</small></span>
              </button>); })}
          </div>
          <button type="button" className="hc-btn hc-btn-primary hc-btn-wide" onClick={attachToSelected} data-testid="attach" title="Attach the chosen atom to the selected carbon">
            <Atom size={15} aria-hidden="true" /> {empty ? "Place first carbon" : `Attach ${effTool.el === "C" ? "carbon" : "hydrogen"} to selected`}
          </button>
          {empty && <button type="button" className="hc-btn hc-btn-wide" onClick={() => studio.run(addBenzeneTemplate)} data-testid="benzene-template">Benzene ring template</button>}
          <p className="hc-hint">{empty ? "Press the button, click the canvas tool, or drag an atom onto the model." : "Select a carbon, then click a blue bonding position in the model (or use the button)."}</p>
        </div>
        <div className="hc-group">
          <h4>Edit</h4>
          <div className="hc-btnrow">
            <button type="button" className="hc-btn" onClick={studio.undo} disabled={!studio.canUndo} data-testid="undo" aria-label="Undo"><Undo2 size={14} aria-hidden="true" /> Undo</button>
            <button type="button" className="hc-btn" onClick={studio.redo} disabled={!studio.canRedo} data-testid="redo" aria-label="Redo"><Redo2 size={14} aria-hidden="true" /> Redo</button>
          </div>
          <button type="button" className={"hc-btn hc-btn-wide" + (connectFrom ? " is-on" : "")} aria-pressed={!!connectFrom} disabled={empty} onClick={() => { if (connectFrom) { setConnectFrom(null); return; } if (!selection.atom || selEl !== "C") { studio.say("Select the first carbon, then press Connect Atoms and click the second carbon (for example to close a ring).", "error"); return; } setConnectFrom(selection.atom); studio.say(`Click the carbon to bond with (${ORD[effTool.order]} bond).`, "info"); }} data-testid="connect"><Cable size={14} aria-hidden="true" /> {connectFrom ? "Pick second carbon..." : "Connect Atoms"}</button>
          <button type="button" className="hc-btn hc-btn-wide" onClick={del} disabled={empty} data-testid="delete"><Eraser size={14} aria-hidden="true" /> Delete selected</button>
          {ws.mode === "manual" && <button type="button" className="hc-btn hc-btn-wide" onClick={() => studio.run(autoFillHydrogen)} disabled={empty} data-testid="autofill"><Wand2 size={14} aria-hidden="true" /> Auto-fill H</button>}
          <button type="button" className="hc-btn hc-btn-wide" onClick={() => studio.run(optimiseGeometry)} disabled={empty} data-testid="optimise"><Sparkles size={14} aria-hidden="true" /> Optimize Geometry</button>
          <button type="button" className="hc-btn hc-btn-wide" onClick={reset} disabled={empty} data-testid="reset"><RotateCcw size={14} aria-hidden="true" /> Reset workspace</button>
        </div>
        {selection.bond && (
          <div className="hc-group hc-bondbar" role="group" aria-label="Selected bond" data-testid="bond-bar">
            <h4>Selected bond</h4>
            <div className="hc-btnrow">{[1, 2, 3].map((o) => <button key={o} type="button" className="hc-btn" onClick={() => studio.run((w) => changeBondOrder(w, selection.bond, o))} data-testid={`bond-${o}`}>{ORD[o][0].toUpperCase() + ORD[o].slice(1)}</button>)}</div>
            <button type="button" className="hc-btn hc-btn-wide" onClick={() => studio.run((w) => deleteBond(w, selection.bond))} data-testid="bond-delete"><Trash2 size={14} aria-hidden="true" /> Delete bond</button>
          </div>
        )}
        {allowLibrary && (
          <div className="hc-group">
            <label htmlFor="hc-load" className="hc-lbl">Load a library molecule</label>
            <select id="hc-load" className="hc-select" value="" onChange={(e) => { if (e.target.value) load(e.target.value); }} data-testid="load-select">
              <option value="">Choose...</option>
              {LIBRARY.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        )}
        {notes}
      </aside>
      <div className="hc-stagecol" onDragOver={(e) => { if (e.dataTransfer.types.includes("text/hc-tool")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setDragging(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }} onDrop={onDrop} data-dragging={dragging ? "1" : "0"}>
        {confirm && <div className="hc-confirm" role="alertdialog" aria-label="Confirm" data-testid="confirm"><span>{confirm.text}</span><button type="button" className="hc-btn hc-btn-primary" onClick={() => { const a = confirm.action; setConfirm(null); a(); }} data-testid="confirm-yes">Yes, replace</button><button type="button" className="hc-btn" onClick={() => setConfirm(null)} data-testid="confirm-no">Cancel</button></div>}
        <ModelStage graph={ws.graph} coords={ws.coords} display={display} setDisplay={setDisplay} overlay={overlay} selection={selection} ghosts={ghosts} hoverSlot={hover}
          onAtom={onAtom} onBond={onBond} onSlot={(s) => { setHover(null); attach(s); }} onEmpty={onEmpty} fitKey={`${studio.epoch}:${empty ? "e" : "m"}`} apiRef={apiRef} reducedMotion={reducedMotion} onPresent={onPresent} presenting={presenting}>
          {empty && <div className="hc-emptycta" data-testid="empty-cta"><p>Your workspace is empty.</p><button type="button" className="hc-btn hc-btn-primary" onClick={() => studio.run(addFirstCarbon)} data-testid="first-carbon">Place a carbon atom</button></div>}
        </ModelStage>
        <div className="hc-status" role="status" aria-live="polite" data-testid="status" data-kind={studio.message?.kind ?? "none"}>
          {studio.message?.text ?? (connectFrom ? "Click the second carbon." : `${nC} / ${MAX_CARBONS} carbon atoms`)}
        </div>
      </div>
    </div>
  );
}
