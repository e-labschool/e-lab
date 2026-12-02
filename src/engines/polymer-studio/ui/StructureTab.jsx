import { Seg } from "./parts.jsx";
import { useKept } from "./view.js";
import { makeNetwork, W as NW, H as NH } from "../lib/network.js";
import { STRUCTURE_TEXT } from "../data/text.js";

// STRUCTURE: linear, branched, cross-linked.  A coarse-grained picture (each bead stands for a stretch of chain, not an atom) and one qualitative sentence pair for each.  No numbers.
const TYPES = [{ id: "linear", label: "Linear" }, { id: "branched", label: "Branched" }, { id: "crosslinked", label: "Cross-linked" }];
const links = (id) => (id === "crosslinked" ? "high" : "none");
const nets = new Map();
function netOf(id) {
  if (!nets.has(id)) {
    const n = makeNetwork({ links: links(id), seed: 11 }); const br = [];
    if (id === "branched") { const by = new Map(); for (const b of n.beads) { if (!by.has(b.c)) by.set(b.c, []); by.get(b.c).push(b); }
      for (const arr of by.values()) for (const k of [3, 7, 11]) { const b = arr[k]; const nx = arr[k + 1] ?? arr[k - 1]; if (!b || !nx) continue; const dx = nx.x - b.x; const dy = nx.y - b.y; const l = Math.hypot(dx, dy) || 1; const s = k % 2 ? 1 : -1;
        br.push([b.x, b.y, b.x - (dy / l) * s, b.y + (dx / l) * s, b.x - (dy / l) * s * 2, b.y + (dx / l) * s * 2]); } }
    nets.set(id, { n, br });
  }
  return nets.get(id);
}
const COL = ["#2563eb", "#0f766e", "#7c3aed", "#b45309", "#be185d", "#0369a1", "#4d7c0f", "#9333ea"];
function NetSvg({ id }) {
  const { n, br } = netOf(id); const B = n.beads;
  return (<svg className="ps-netsvg" viewBox={`0 0 ${NW} ${NH}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Coarse-grained picture of ${id} chains`} data-testid="st-net" data-type={id} data-links={n.links.length} data-branches={br.length}>
    {n.bonds.map(([i, j], k) => <line key={k} x1={B[i].x} y1={B[i].y} x2={B[j].x} y2={B[j].y} stroke={COL[B[i].c % COL.length]} strokeWidth="0.32" strokeLinecap="round" />)}
    {br.map((q, k) => <g key={`b${k}`}><line x1={q[0]} y1={q[1]} x2={q[2]} y2={q[3]} stroke="#475569" strokeWidth="0.32" /><line x1={q[2]} y1={q[3]} x2={q[4]} y2={q[5]} stroke="#475569" strokeWidth="0.32" /><circle cx={q[2]} cy={q[3]} r="0.28" fill="#475569" /><circle cx={q[4]} cy={q[5]} r="0.28" fill="#475569" /></g>)}
    {n.links.map(([i, j], k) => <g key={`x${k}`}><line x1={B[i].x} y1={B[i].y} x2={B[j].x} y2={B[j].y} stroke="#f59e0b" strokeWidth="0.5" /><circle cx={B[i].x} cy={B[i].y} r="0.5" fill="#f59e0b" stroke="#92400e" strokeWidth="0.1" /><circle cx={B[j].x} cy={B[j].y} r="0.5" fill="#f59e0b" stroke="#92400e" strokeWidth="0.1" /></g>)}
    {B.map((b, k) => <circle key={k} cx={b.x} cy={b.y} r="0.3" fill={COL[b.c % COL.length]} />)}
  </svg>);
}
export default function StructureTab({ ctx }) {
  const { store, test } = ctx; const [type, setType] = useKept(store, "st.type", "linear"); const T = STRUCTURE_TEXT[type];
  test.structure = { type, setType };
  return (
    <div className="ps-tabbody" data-testid="tab-structure">
      <div className="ps-toolbar" data-testid="toolbar-structure"><Seg value={type} onChange={setType} label="Kind of chain" testId="st-type" options={TYPES} /><span className="ps-spacer" /><span className="ps-chip is-warn ps-static" data-testid="qual-chip">Coarse-grained picture: each bead is a stretch of chain, not an atom</span></div>
      <main className="ps-main ps-pmain" data-testid="ps-main"><section className="ps-pcol">
        <figure className="ps-pfig"><NetSvg id={type} /><figcaption className="ps-small" data-testid="scale-note">Each colour is one chain{type === "branched" ? "; grey side chains are branches" : ""}{type === "crosslinked" ? "; amber dots are covalent cross-links between chains" : ""}.</figcaption></figure>
        <h3 className="ps-phead" data-testid="st-head">{T.head}</h3>
        <p className="ps-ptext" data-testid="st-text">{T.text}</p>
      </section></main>
    </div>);
}
