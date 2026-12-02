import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MolStage from "../scene/MolStage.jsx";
import { Tray, BlankCanvas, ResetView, MoleculeTools, MiniPicture } from "../../shared-learn-explore/index.js";
import { buildModel, describe, displayName } from "../lib/model.js";
import { relationship } from "../lib/stereo.js";
import { sameConstitution } from "../lib/canon.js";
import { dragMove, dragRotate, newPose } from "../lib/manip.js";
import { makeDesc } from "./desc.js";

// EXPLORE: a completely blank canvas.  Drag any molecule tile from the tray onto it (as many as you like, the same one twice too).  Every molecule on the canvas can be
// selected: a round turn handle (drag it to spin JUST that molecule) and a dustbin (removes JUST that molecule) appear beside it.  Dragging a molecule's body moves it;
// dragging empty space orbits the camera for all of them.  Which molecules are on the canvas lives in `store` (owned by the page), so switching to Learn and back restores
// the canvas exactly as it was.  The bottom line names what is on the canvas and how the molecules relate -- every fact is DERIVED from the structures, none typed in.
export const TILE_SECTIONS = [
  { id: "chain", title: "Chains", ids: ["butane", "2-methylpropane", "pentane", "2-methylbutane", "2,2-dimethylpropane"] },
  { id: "groups", title: "Functional groups", ids: ["ethanol", "methoxymethane", "propan-1-ol", "propan-2-ol", "propanal", "propanone", "propanoic acid", "methyl ethanoate"] },
  { id: "rings", title: "Rings and alkenes", ids: ["propene", "cyclopropane", "but-1-ene", "cis-but-2-ene", "trans-but-2-ene"] },
  { id: "mirror", title: "Mirror images", ids: ["butan-2-ol-R", "butan-2-ol-S", "lactic-R", "lactic-S", "2,3-dichlorobutane-A", "2,3-dichlorobutane-B", "tartaric-C"] },
];
export const ALL_TILE_IDS = TILE_SECTIONS.flatMap((s) => s.ids);
const REL = { identical: "the same molecule", enantiomers: "enantiomers (non-superimposable mirror images)", diastereomers: "diastereomers (stereoisomers that are not mirror images)" };
/** How molecule B relates to A, from the structures alone. */
export function relate(mA, mB) {
  const fa = describe(mA.graph).formula; const fb = describe(mB.graph).formula;
  if (fa !== fb) return { kind: "different", text: "different molecular formulae, so not isomers" };
  if (!sameConstitution(mA.graph, mB.graph)) return { kind: "structural", text: "structural (constitutional) isomers: same formula, different connectivity" };
  const r = relationship(mA.graph, mA.coords, mB.graph, mB.coords); return { kind: r, text: REL[r] ?? r };
}
const radiusOf = (m) => Math.max(1.2, ...Object.values(m.coords).map((p) => Math.hypot(...p))) + 0.5;
const SLOTS = (() => { const o = []; for (const y of [0, 3.2, -3.2, 6.4, -6.4]) for (const x of [0, -5, 5, -10, 10, -15, 15]) o.push([x, y, 0]); return o; })();
/** First free place for a new molecule (no overlap with the ones already there). */
export function freeSlot(items, model) { const r = radiusOf(model); for (const s of SLOTS) if (items.every((i) => Math.hypot(i.desc.pose.pos[0] - s[0], i.desc.pose.pos[1] - s[1], i.desc.pose.pos[2] - s[2]) > i.r + r + 0.4)) return s; return [0, 0, 0]; }
const FALLBACK_BASIS = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], worldPerPixel: 0.01 }; // no 3D (jsdom): a straight-on camera
const HALO = (graph) => new Map(graph.atoms.filter((a) => a.el !== "H").map((a) => [a.id, "#38bdf8"]));

/** store: { items: [{ key, id, model, desc, r }], seq, sel }  -- mutable, owned by the page. */
export default function Explore({ store, reduced = false, hooks, present = false }) {
  const [, force] = useState(0); const rerender = useCallback(() => force((n) => n + 1), []);
  const [trayOpen, setTrayOpen] = useState(true); const api = useRef(null); const wrap = useRef(null); const pending = useRef(null); const [at, setAt] = useState(null); const [msg, setMsg] = useState(null);
  const items = store.items; const sel = items.find((i) => i.key === store.sel) ?? null;
  const tiles = useMemo(() => TILE_SECTIONS.map((s) => ({ id: s.id, title: s.title, ids: s.ids.map((id) => { const m = buildModel(id); const hv = m.graph.atoms.filter((a) => a.el !== "H"); const idx = new Map(hv.map((a, i) => [a.id, i]));
    return { id, model: m, picture: <MiniPicture atoms={hv.map((a) => ({ el: a.el, x: m.coords[a.id][0], y: m.coords[a.id][1], z: m.coords[a.id][2] }))} bonds={m.graph.bonds.filter((b) => idx.has(b.a) && idx.has(b.b)).map((b) => [idx.get(b.a), idx.get(b.b)])} size={50} />, label: describe(m.graph).formulaUnicode, name: displayName(m) }; }) })), []);
  const invalidate = () => api.current?.invalidate?.();
  const add = useCallback((id, clientX, clientY) => {
    const model = buildModel(id); let pos = null;
    if (clientX != null && api.current?.worldAt) pos = api.current.worldAt(clientX, clientY);
    const wanted = pos == null && clientX != null; if (!pos) pos = freeSlot(items, model);
    store.seq += 1; const key = `m${store.seq}`; const it = { key, id, model, desc: makeDesc(key, model, newPose(pos)), r: radiusOf(model) }; if (wanted) pending.current = { key, clientX, clientY }; // the first molecule: the stage does not exist yet, so it is put under the pointer as soon as it does
    store.items = [...items, it]; store.sel = null; setMsg(null); rerender();
  }, [items, store, rerender]);
  const drop = (tile, info) => { if (info.tap || !info.overCanvas) add(tile.id); else add(tile.id, info.clientX, info.clientY); };
  const remove = (key) => { store.items = items.filter((i) => i.key !== key); if (store.sel === key) store.sel = null; rerender(); };
  const clear = () => { store.items = []; store.sel = null; setMsg(null); rerender(); };
  const select = (key) => { if (store.sel !== key) { store.sel = key; rerender(); } };
  const turn = (key, dx, dy) => { const it = store.items.find((i) => i.key === key); const basis = api.current?.cameraBasis?.() ?? FALLBACK_BASIS; if (!it) return; it.desc.pose.quat = dragRotate(it.desc.pose.quat, dx, dy, basis); invalidate(); };
  const drag = useMemo(() => ({ accepts: (pick) => { if (!store.items.some((i) => i.key === pick.model)) return false; select(pick.model); return true; },
    drag: (pick, dx, dy, ev, basis) => { const it = store.items.find((i) => i.key === pick.model); if (!it) return; it.desc.pose.pos = dragMove(it.desc.pose.pos, dx, dy, basis, "free"); } }), [store]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!pending.current) return undefined; let raf = 0; let n = 0;
    const go = () => { const pd = pending.current; if (!pd) return; const w = api.current?.worldAt?.(pd.clientX, pd.clientY); const it = store.items.find((i) => i.key === pd.key);
      if (w && it) { it.desc.pose.pos = w; pending.current = null; invalidate(); return; } if (!it || (n += 1) > 600) { pending.current = null; return; } raf = requestAnimationFrame(go); };
    go(); return () => cancelAnimationFrame(raf); });
  // where the contextual tools of the selected molecule sit: beside it, following it as it moves / the camera turns
  useEffect(() => {
    if (!sel) { setAt(null); return undefined; } let raf = 0; let last = null;
    const tick = () => { const a = api.current; const box = wrap.current?.getBoundingClientRect();
      if (!a?.screenOfPoint) { if (!last) { last = { x: 60, y: 90 }; setAt(last); } } else if (box) { const c = a.screenOfPoint(sel.desc.pose.pos); const b = a.cameraBasis(); const rpx = sel.r / Math.max(1e-6, b.worldPerPixel);
        const x = Math.min(Math.max(c.clientX - box.left + rpx * 0.7, 20), Math.max(20, box.width - 130)); const y = Math.min(Math.max(c.clientY - box.top - rpx * 0.4, 72), Math.max(72, box.height - 12));
        if (!last || Math.abs(last.x - x) > 0.5 || Math.abs(last.y - y) > 0.5) { last = { x, y }; setAt(last); } }
      raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, [sel]);
  const used = useMemo(() => new Set(items.map((i) => i.id)), [items]);
  const sections = tiles.map((s) => ({ id: s.id, title: s.title, tiles: s.ids.map((t) => ({ id: t.id, data: t, label: t.label, name: t.name, picture: t.picture, used: used.has(t.id) })) }));
  const styles = useMemo(() => (sel ? { [sel.key]: { atomHalo: HALO(sel.model.graph) } } : {}), [sel]);
  const info = useMemo(() => {
    if (!items.length) return msg ?? "Drag a molecule tile onto the canvas. Select a molecule to turn it with its handle or remove it with the bin.";
    const label = (i, n) => `${items.length > 1 ? `${String.fromCharCode(65 + n)}: ` : ""}${displayName(i.model)} (${describe(i.model.graph).formulaUnicode})`;
    const head = items.map(label).join("  |  ");
    if (items.length < 2) return head;
    const rels = []; const nameOf = (i) => String.fromCharCode(65 + items.indexOf(i));
    if (sel) { for (const o of items) if (o !== sel) rels.push(`${nameOf(sel)} and ${nameOf(o)}: ${relate(sel.model, o.model).text}`); }
    else { const a = items[items.length - 2]; const b = items[items.length - 1]; rels.push(`${nameOf(a)} and ${nameOf(b)}: ${relate(a.model, b.model).text}`); }
    return `${head}  --  ${rels.join("; ")}`;
  }, [items, sel, msg]);
  useEffect(() => { if (!hooks) return undefined; hooks.current = { explore: true, items: () => store.items.map((i) => ({ key: i.key, id: i.id, pos: [...i.desc.pose.pos], quat: [...i.desc.pose.quat] })), sel: () => store.sel, add: (id) => add(id), select: (k) => { store.sel = k; rerender(); },
    turn: (k, dx, dy) => turn(k, dx, dy), remove: (k) => remove(k), clear, descs: () => store.items.map((i) => i.desc), api: () => api.current, info: () => info, relation: (a, b) => { const A = store.items.find((i) => i.key === a); const B = store.items.find((i) => i.key === b); return A && B ? relate(A.model, B.model) : null; } };
    return () => { hooks.current = null; }; });
  const empty = items.length === 0;
  return (
    <section className={"iso-explore" + (trayOpen ? "" : " tray-closed")} data-testid="explore" aria-label="Explore: a blank canvas for molecules">
      {!present && <Tray sections={sections} open={trayOpen} onToggle={() => setTrayOpen(!trayOpen)} onDrop={(t, i) => drop(t.data ?? t, i)} onClear={clear} title="Molecules" testId="le-tray" ariaLabel="Molecules: drag a tile onto the canvas" />}
      <div className="iso-excol">
        <div className="iso-exstage" ref={wrap} data-le-drop="1" data-testid="explore-canvas" data-count={items.length}>
          {empty ? <BlankCanvas className="iso-blank" /> : (<>
            <MolStage models={items.map((i) => i.desc)} styles={styles} apiRef={api} testId="explore-stage" radius={5} halfW={11} fitKey="explore" reduced={reduced} drag={drag} onEmpty={() => { if (store.sel) { store.sel = null; rerender(); } }} ariaLabel="Molecules on the canvas" />
            <ResetView onClick={() => api.current?.reset?.()} />
            {sel && <MoleculeTools at={at} name="molecule" onRotate={(dx, dy) => turn(sel.key, dx, dy)} onDelete={() => remove(sel.key)} />}
          </>)}
        </div>
        <p className="iso-exinfo" data-testid="explore-info" role="status">{info}</p>
      </div>
    </section>);
}
