import { useMemo, useState } from "react";
import { Seg } from "./parts.jsx";
import { useKept } from "./view.js";
import { layoutChain } from "./Diagram.jsx";
import { explorerChain } from "../lib/library.js";
import { segmentSites, kindsOf, hydrogenBonds } from "../lib/imf.js";
import { makeNetwork, packing, W as NW, H as NH } from "../lib/network.js";
import { elOf, nbrs } from "../lib/chem.js";

// STRUCTURE & PROPERTIES.  Everything here is QUALITATIVE.  The coarse-grained pictures are drawn on a labelled scale ("each bead stands for a stretch of chain, not an atom") and no
// force, stress, temperature or crystallinity number is ever shown.  Hydrogen bonds are drawn only between a proper donor (H on N or O) and a proper acceptor (C=O oxygen, amine N).
const ACTS = [{ id: "arch", label: "Chain architecture" }, { id: "pack", label: "Packing" }, { id: "imf", label: "Forces between chains" }, { id: "class", label: "Material classes" }];
const ARCH = [{ id: "linear", label: "Linear" }, { id: "branched", label: "Branched" }, { id: "lightx", label: "Lightly cross-linked" }, { id: "highx", label: "Highly cross-linked" }];
const ARCH_TEXT = {
  linear: "Linear chains are separate molecules held together only by forces between chains. They can slide past one another and can pack closely.",
  branched: "Side chains stick out from the backbone. They keep neighbouring chains further apart, so the chains pack less regularly.",
  lightx: "A few covalent bonds (cross-links) join chains into one network. The chains cannot slide away from one another, but segments between links can still move.",
  highx: "Many covalent cross-links make one rigid network. Chains cannot move past each other at all.",
};
const arch = (id) => (id === "branched" ? { links: "none", branch: true } : id === "lightx" ? { links: "light" } : id === "highx" ? { links: "high" } : { links: "none" });
const nets = new Map(); const netOf = (id) => { if (!nets.has(id)) { const a = arch(id); const n = makeNetwork({ links: a.links, seed: 11 }); const br = []; if (a.branch) { const by = new Map(); for (const b of n.beads) { if (!by.has(b.c)) by.set(b.c, []); by.get(b.c).push(b); } for (const arr of by.values()) for (const k of [3, 7, 11]) { const b = arr[k]; const nx = arr[k + 1] ?? arr[k - 1]; if (!b || !nx) continue; const dx = nx.x - b.x; const dy = nx.y - b.y; const l = Math.hypot(dx, dy) || 1; const s = (k % 2 ? 1 : -1); br.push([b.x, b.y, b.x - (dy / l) * s * 1.0, b.y + (dx / l) * s * 1.0, b.x - (dy / l) * s * 2.0, b.y + (dx / l) * s * 2.0]); } } nets.set(id, { n, br }); } return nets.get(id); };
const COL = ["#2563eb", "#0f766e", "#7c3aed", "#b45309", "#be185d", "#0369a1", "#4d7c0f", "#9333ea"];

function NetSvg({ id, testId }) {
  const { n, br } = netOf(id); const B = n.beads;
  return (<svg className="ps-netsvg" viewBox={`0 0 ${NW + 0} ${NH}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Coarse-grained picture: ${id}`} data-testid={testId}>
    {n.bonds.map(([i, j], k) => <line key={k} x1={B[i].x} y1={B[i].y} x2={B[j].x} y2={B[j].y} stroke={COL[B[i].c % COL.length]} strokeWidth="0.32" strokeLinecap="round" />)}
    {br.map((q, k) => <g key={`b${k}`}><line x1={q[0]} y1={q[1]} x2={q[2]} y2={q[3]} stroke="#475569" strokeWidth="0.32" /><line x1={q[2]} y1={q[3]} x2={q[4]} y2={q[5]} stroke="#475569" strokeWidth="0.32" /><circle cx={q[2]} cy={q[3]} r="0.28" fill="#475569" /><circle cx={q[4]} cy={q[5]} r="0.28" fill="#475569" /></g>)}
    {n.links.map(([i, j], k) => <g key={`x${k}`}><line x1={B[i].x} y1={B[i].y} x2={B[j].x} y2={B[j].y} stroke="#f59e0b" strokeWidth="0.5" /><circle cx={B[i].x} cy={B[i].y} r="0.5" fill="#f59e0b" stroke="#92400e" strokeWidth="0.1" /><circle cx={B[j].x} cy={B[j].y} r="0.5" fill="#f59e0b" stroke="#92400e" strokeWidth="0.1" /></g>)}
    {B.map((b, k) => <circle key={k} cx={b.x} cy={b.y} r="0.3" fill={COL[b.c % COL.length]} />)}
  </svg>);
}
function PackSvg({ branched, testId }) {
  const P = useMemo(() => packing({ branches: branched ? 0.9 : 0, seed: 5 }), [branched]); const w = P.length; const h = P.chains * 1.5 + 2;
  return (<svg className="ps-netsvg" viewBox={`-1 -1 ${w + 2} ${h + 1}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={branched ? "Branched chains packing" : "Linear chains packing"} data-testid={testId}>
    {P.lines.map((l) => <g key={l.c}>{l.pts.slice(0, -1).map((p, k) => { const q = l.pts[k + 1]; const ord = P.ordered.find((o) => o.k === k && (o.c === l.c || o.c === l.c - 1))?.ok ?? true; return <line key={k} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={ord ? "#0f766e" : "#dc2626"} strokeWidth="0.3" strokeLinecap="round" />; })}</g>)}
    {P.branches.map((s, k) => { const ln = P.lines[s.c]; const p = ln.pts[Math.round(s.x)]; return <g key={k}><line x1={p[0]} y1={p[1]} x2={p[0] + 0.5} y2={p[1] + s.up * s.len} stroke="#475569" strokeWidth="0.26" /><circle cx={p[0] + 0.5} cy={p[1] + s.up * s.len} r="0.24" fill="#475569" /></g>; })}
  </svg>);
}
const sub = new Set(); void sub;
const nodeFill = { C: "currentColor", O: "#dc2626", N: "#2563eb", Cl: "#16a34a", F: "#16a34a", H: "currentColor" };
function ImfSvg({ id, testId }) {
  const c = explorerChain(id); const g = c.graph; const L = useMemo(() => layoutChain(g, c.an, "skeletal"), [g, c.an]); const S = useMemo(() => segmentSites(g, c.an), [g, c.an]); const bonds = useMemo(() => hydrogenBonds(S, S, 0, 1), [S]);
  const xs = [...L.pos.values()].map((p) => p[0]); const x0 = Math.min(...xs) - 1; const x1 = Math.max(...xs) + 1; const ys = [...L.pos.values()].map((p) => p[1]); const hh = Math.max(...ys) - Math.min(...ys) + 2; const GAP = Math.max(5, hh + 2.5);
  const copy = (ty, tag) => (<g key={tag} transform={`translate(0 ${-ty})`}>{g.bonds.map((b) => { const A = L.pos.get(b.a); const B = L.pos.get(b.b); if (!A || !B) return null; const ea = elOf(g, b.a); const eb = elOf(g, b.b); const hide = (ea === "H" && nbrs(g, b.a).every((n) => elOf(g, n.other) === "C")) || (eb === "H" && nbrs(g, b.b).every((n) => elOf(g, n.other) === "C")); if (hide) return null; const d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; const ux = (B[0] - A[0]) / d; const uy = (B[1] - A[1]) / d; const ta = ea === "C" ? 0 : 0.32; const tb = eb === "C" ? 0 : 0.32;
    const off = b.order === 2 ? [-0.08, 0.08] : [0]; return <g key={b.id}>{off.map((o, i) => <line key={i} x1={A[0] + ux * ta - uy * o} y1={-(A[1] + uy * ta) - ux * o} x2={B[0] - ux * tb - uy * o} y2={-(B[1] - uy * tb) - ux * o} stroke="currentColor" strokeWidth="0.07" strokeLinecap="round" />)}</g>; })}
    {g.atoms.map((a) => { const p = L.pos.get(a.id); if (!p || a.el === "C" || a.el === "*") return null; if (a.el === "H" && !a.cap && nbrs(g, a.id).every((n) => elOf(g, n.other) === "C")) return null; return <text key={a.id} x={p[0]} y={-p[1]} textAnchor="middle" dominantBaseline="central" fontSize="0.5" fontWeight="700" fill={nodeFill[a.el] ?? "currentColor"} style={{ paintOrder: "stroke", stroke: "var(--ps-paper,#fff)", strokeWidth: 0.1 }}>{a.el}</text>; })}</g>);
  const posIn = (atom, ty) => { const p = L.pos.get(atom); return [p[0], -p[1] - ty]; };
  const lines = bonds.map((b, k) => { const donorAt = posIn(b.donor.h, b.from === "A" ? 0 : GAP); const accAt = posIn(b.acceptor.atom, b.from === "A" ? GAP : 0); return <line key={k} x1={donorAt[0]} y1={donorAt[1] * 1} x2={accAt[0]} y2={accAt[1] * 1} stroke="#7c3aed" strokeWidth="0.1" strokeDasharray="0.22 0.16" data-testid={`${testId}-hbond`} />; });
  return (<svg className="ps-imfsvg" viewBox={`${x0} ${-Math.max(...ys) - 1.2 - GAP} ${x1 - x0} ${hh + GAP + 2.4}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Two chains side by side" data-testid={testId} data-hbonds={bonds.length}>
    {copy(GAP, "B")}{copy(0, "A")}{lines}</svg>);
}
const CLASSES = [
  { id: "thermoplastic", label: "Thermoplastic", arch: "linear", text: "Chains are separate molecules held by forces between chains. Heating weakens those forces, so the material softens and can be reshaped, and it can be softened again after cooling. Examples: poly(ethene), PVC, PET, nylon-6,6.", heat: "Softens and can flow when heated; hardens again on cooling." },
  { id: "thermoset", label: "Thermoset", arch: "highx", text: "A dense network of covalent cross-links makes one rigid molecule. It does not soften and re-shape on heating; strong heating breaks it down instead. Examples: epoxy resins, melamine–formaldehyde.", heat: "Does not melt; decomposes if heated strongly." },
  { id: "elastomer", label: "Elastomer", arch: "lightx", text: "A few cross-links join long, flexible chains into a network. The chains can uncoil when stretched and the cross-links pull the material back when released. Example: vulcanised rubber.", heat: "Stays a connected network; stays flexible over a wide range." },
];

export default function PropertiesTab({ ctx }) {
  const { store } = ctx; const [act, setAct] = useKept(store, "pr.act", "arch"); const [archId, setArch] = useKept(store, "pr.arch", "linear"); const [branched, setBranched] = useKept(store, "pr.branched", false); const [imf, setImf] = useKept(store, "pr.imf", "nylon-66"); const [cls, setCls] = useKept(store, "pr.cls", "thermoplastic");
  const kinds = useMemo(() => { const c = explorerChain(imf); return kindsOf(c.graph, c.an); }, [imf]); const C = CLASSES.find((x) => x.id === cls) ?? CLASSES[0];
  const nB = useMemo(() => { const c = explorerChain(imf); const S = segmentSites(c.graph, c.an); return hydrogenBonds(S, S, 0, 1).length; }, [imf]);
  ctx.test.properties = { act, setAct, archId, setArch, branched, setBranched, imf, setImf, cls, setCls, kinds: () => kinds, nBonds: () => nB };
  const IMFS = [["polyethene", "Poly(ethene)"], ["pvc", "PVC"], ["pet", "PET"], ["pla", "PLA"], ["nylon-66", "Nylon-6,6"]];
  return (
    <div className="ps-tabbody" data-testid="tab-properties">
      <div className="ps-toolbar" data-testid="toolbar-properties"><Seg value={act} onChange={setAct} label="Topic" testId="pr-act" options={ACTS} /><span className="ps-spacer" /><span className="ps-chip is-warn ps-static" data-testid="qual-chip">Qualitative pictures: no numbers are measured or implied</span></div>
      <main className="ps-main ps-pmain" data-testid="ps-main">
        {act === "arch" && (<section className="ps-pcol"><Seg value={archId} onChange={setArch} label="Architecture" testId="pr-arch" options={ARCH} />
          <figure className="ps-pfig"><NetSvg id={archId} testId="pr-net" /><figcaption className="ps-small" data-testid="scale-note">Coarse-grained scale: each bead stands for a stretch of chain, not an atom. Each colour is one chain{archId === "lightx" || archId === "highx" ? "; amber dots are covalent cross-links" : ""}{archId === "branched" ? "; grey side chains are branches" : ""}.</figcaption></figure>
          <p className="ps-ptext" data-testid="arch-text">{ARCH_TEXT[archId]}</p></section>)}
        {act === "pack" && (<section className="ps-pcol"><Seg value={branched ? "b" : "l"} onChange={(v) => setBranched(v === "b")} label="Chain type" testId="pr-pack" options={[{ id: "l", label: "Linear chains (HDPE-like)" }, { id: "b", label: "Branched chains (LDPE-like)" }]} />
          <figure className="ps-pfig"><PackSvg branched={branched} testId="pr-packsvg" /><figcaption className="ps-small">Coarse-grained, schematic. Teal: neighbouring chains lie close together in a regular way. Red: the spacing is disturbed (by a branch). Grey: branches.</figcaption></figure>
          <p className="ps-ptext" data-testid="pack-text">{branched ? "Branches keep neighbouring chains apart, so fewer chains can lie close and in register. Poly(ethene) with many branches (LDPE) is less dense and softer, and softens at a lower temperature than the linear form." : "Linear chains can lie side by side and pack closely, so more of the material is regularly arranged (crystalline regions). Linear poly(ethene) (HDPE) is denser and stiffer than the branched form. Real polymers always contain both regular and disordered regions."}</p></section>)}
        {act === "imf" && (<section className="ps-pcol"><Seg value={imf} onChange={setImf} label="Polymer" testId="pr-imf" options={IMFS.map(([id, label]) => ({ id, label }))} />
          <figure className="ps-pfig"><ImfSvg id={imf} testId="pr-imfsvg" /><figcaption className="ps-small">Schematic: two chains side by side. Dashed purple lines join an N–H or O–H hydrogen of one chain to a C=O oxygen (or amine N) of the other: hydrogen bonds. Real chains pack in 3D.</figcaption></figure>
          <ul className="ps-kinds" data-testid="imf-kinds"><li><b>Dispersion forces</b>: between all chains.</li>
            <li data-testid="imf-dipole"><b>Permanent dipoles</b>: {kinds.dipole ? "present (polar bonds such as C=O, C–O, C–N or C–Cl)" : "none (only non-polar C–C and C–H bonds)"}.</li>
            <li data-testid="imf-hb"><b>Hydrogen bonds</b>: {kinds.hydrogenBond ? `yes. The chain has ${kinds.donors} donor N–H/O–H groups and ${kinds.acceptors} acceptor atoms per five-unit sample.` : `no between the repeating units: ${kinds.acceptors ? "there are C=O acceptors but no N–H or O–H hydrogen on the chain to act as a donor (only the end groups may have one)" : "there is neither a donor nor an acceptor"}.`}</li></ul></section>)}
        {act === "class" && (<section className="ps-pcol"><Seg value={cls} onChange={setCls} label="Material class" testId="pr-class" options={CLASSES.map((c) => ({ id: c.id, label: c.label }))} />
          <figure className="ps-pfig"><NetSvg id={C.arch} testId="pr-classnet" /><figcaption className="ps-small">Coarse-grained, schematic (bead = stretch of chain; amber = cross-link).</figcaption></figure>
          <p className="ps-ptext" data-testid="class-text">{C.text}</p><p className="ps-ptext" data-testid="class-heat"><b>On heating:</b> {C.heat}</p></section>)}
      </main>
    </div>);
}
export { useState };
