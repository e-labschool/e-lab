import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { MiniPicture } from "../../shared-learn-explore/index.js";
import { components } from "../../hydrocarbon-studio/lib/molecularGraph.js";
import { lessonById, simulateLesson } from "../lib/lessons.js";
import { describe } from "../lib/naming.js";
import { template } from "../lib/species.js";
import { elOf, nbIds, roleOf } from "../lib/steps.js";
import { stereoInfo } from "../lib/stereoinfo.js";
import { relationship } from "../../isomerism-explorer/lib/stereo.js";
import { subgraphOf } from "../lib/chemgraph.js";
import { MARKOVNIKOV, BROMINE_WATER } from "../data/text.js";

const Card = ({ title, onClose, testId, children }) => (<section className="ea-card ea-panel" data-testid={testId} aria-label={title}><header><h4>{title}</h4><button type="button" className="ea-iconbtn" onClick={onClose} aria-label={`Close ${title}`}><X size={16} aria-hidden="true" /></button></header>{children}</section>);
function pictureOf(g, X, ids) { const set = new Set(ids); const at = g.atoms.filter((a) => set.has(a.id)); const idx = at.map((a) => a.id); return { atoms: at.map((a) => ({ el: a.el, x: X[a.id][0], y: X[a.id][1], z: X[a.id][2] })), bonds: g.bonds.filter((b) => set.has(b.a) && set.has(b.b)).map((b) => [idx.indexOf(b.a), idx.indexOf(b.b)]) }; }
const cationOf = (lessonId) => { const ev = simulateLesson(lessonById(lessonId)).events[0]; const comp = components(ev.graph1).find((c) => roleOf(ev.graph1, c).type === "cation"); return { ev, ids: comp, d: describe(ev.graph1, comp, ev.X1), pic: pictureOf(ev.graph1, ev.X1, comp) }; };
const prodOf = (lessonId) => { const evs = simulateLesson(lessonById(lessonId)).events; const ev = evs[evs.length - 1]; return ev.products.find((p) => p.role !== "halide" && p.role !== "hydronium" && p.role !== "water") ?? ev.products[0]; };

/** Compare the two routes for propene + HBr with static pictures from the same engine (not live workspaces). */
export function CompareRoutes({ onClose }) {
  const A = useMemo(() => cationOf("mk-propene-fav"), []); const B = useMemo(() => cationOf("mk-propene-less"), []); const pa = useMemo(() => prodOf("mk-propene-fav"), []); const pb = useMemo(() => prodOf("mk-propene-less"), []);
  const Col = ({ c, p, head, tone }) => (<div className={`ea-route ${tone}`}><h5>{head}</h5><MiniPicture atoms={c.pic.atoms} bonds={c.pic.bonds} size={120} testId={`route-${tone}`} /><p><b>{c.d.display}</b><br />{c.d.name}</p><p>Product: <b>{p.display}</b> ({p.name})</p></div>);
  return (<Card title="Compare the two routes: propene + H–Br" onClose={onClose} testId="compare-card"><div className="ea-routes">
    <Col c={A} p={pa} head="H adds to the CH₂ carbon" tone="fav" /><Col c={B} p={pb} head="H adds to the CH carbon" tone="less" /></div>
    <p className="ea-fine">The first route gives a secondary carbocation (the carbon bearing the positive charge is bonded to two other carbons); the second a primary one (bonded to one). Alkyl groups stabilise the positive carbon, so the first route is the favoured one and gives the main product. The second is shown for comparison only. No energies are quoted.</p></Card>);
}
const hCount = (g, c) => nbIds(g, c).filter((o) => elOf(g, o) === "H").length;
export function DiscoverRule({ onClose }) {
  const [show, setShow] = useState(false);
  const rows = useMemo(() => ["mk-propene-fav", "mk-but1ene", "mk-2mp", "mk-2mb2e"].map((id) => { const ev = simulateLesson(lessonById(id)).events[0]; const alk = ev.graph0; const sp = ev.spec; const alkIds = components(alk).find((c) => roleOf(alk, c).type === "alkene"); const a = describe(alk, alkIds, ev.X0); const hs = [hCount(alk, sp.Ca), hCount(alk, sp.Cb)].sort((x, y) => y - x); return { id, alk: a, hs, prod: prodOf(id) }; }), []);
  return (<Card title="Discover the rule" onClose={onClose} testId="discover-card">
    <p className="ea-fine">Each row is H–Br adding to one alkene. Look at the number of hydrogen atoms on each carbon of the C=C, and at where the bromine ends up in the main product.</p>
    <table className="ea-table" data-testid="discover-table"><thead><tr><th>Alkene</th><th>H atoms on each C=C carbon</th><th>Main product</th></tr></thead><tbody>{rows.map((r) => (<tr key={r.id}><td>{r.alk.display}<br /><small>{r.alk.name}</small></td><td>{r.hs[0]} and {r.hs[1]}</td><td>{r.prod.display}<br /><small>{r.prod.name}</small></td></tr>))}</tbody></table>
    <p className="ea-fine">What do you notice about the carbon that receives the hydrogen?</p>
    <button type="button" className="ea-btn" aria-pressed={show} onClick={() => setShow(!show)} data-testid="discover-reveal">{show ? "Hide the rule" : "Reveal the rule"}</button>
    {show && <p className="ea-rule" data-testid="discover-rule">{MARKOVNIKOV.rule}</p>}</Card>);
}
export function Stability({ onClose }) {
  return (<Card title="Why the more substituted carbocation?" onClose={onClose} testId="stability-card"><ul className="ea-points">{MARKOVNIKOV.why.map((t) => <li key={t}>{t}</li>)}</ul><p className="ea-fine">{MARKOVNIKOV.routeNote}</p></Card>);
}
export function BromineNote({ onClose }) { return (<Card title="Bromine water (note)" onClose={onClose} testId="bromine-card"><p>{BROMINE_WATER}</p></Card>); }
/** Stereochemical analysis of the species on the canvas, computed from the 3D coordinates; relationships between stereo-products of the same constitution. */
export function StereoCard({ scene, onClose }) {
  const g = scene.displayGraph(); const co = scene.frame.coords; const items = scene.species().map((s) => { const sg = subgraphOf(g, s.ids); const si = stereoInfo(sg, co); return si ? { ...s, sg, si } : null; }).filter(Boolean);
  const pairs = []; for (let i = 0; i < items.length; i += 1) for (let j = i + 1; j < items.length; j += 1) { const r = relationship(items[i].sg, co, items[j].sg, co); if (r !== "constitutional") pairs.push({ a: items[i], b: items[j], r }); }
  return (<Card title="Stereochemistry of the products" onClose={onClose} testId="stereo-card">
    {!items.length ? <p className="ea-fine">No product with a stereocentre on the canvas yet. Try cis- or trans-but-2-ene (or cyclohexene) with Br₂.</p> : <ul className="ea-points" data-testid="stereo-list">{items.map((it) => <li key={it.id ?? it.ids[0]}><b>{it.display}</b>: {it.name ?? ""} ({it.si.descriptor}, {it.si.chirality === "meso" ? "meso: achiral despite two stereocentres" : it.si.chirality}{it.si.ring ? `, ${it.si.ring}` : ""})</li>)}</ul>}
    {pairs.map((p) => <p key={`${p.a.ids[0]}${p.b.ids[0]}`} className="ea-fine" data-testid="stereo-rel">{p.a.si.descriptor} and {p.b.si.descriptor}: {p.r}</p>)}
    <p className="ea-fine">R / S labels are computed from the 3D coordinates with the CIP rules, so they do not depend on how you turn the molecule. Anti addition gives the two enantiomers of 2,3-dibromobutane from cis-but-2-ene (a racemic pair overall) and the meso compound from trans-but-2-ene.</p></Card>);
}
void template;
