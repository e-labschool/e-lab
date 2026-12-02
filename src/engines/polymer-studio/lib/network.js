// COARSE-GRAINED POLYMER MODELS (qualitative, NOT atom-resolved).  A 2D bead-spring picture: each bead stands for a stretch of chain, springs keep neighbours near their rest length, soft
// repulsion stops chains overlapping, covalent cross-links are extra springs between chains.  The numbers inside (spring constants, noise) are arbitrary units of the drawing: they are never
// shown as forces, stresses or temperatures.  What it shows is qualitative: chains uncoil and align when pulled, cross-links stop chains sliding past one another and let a network
// recover, heating lets free chains diffuse while cross-linked ones stay tied.
const mulberry = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const W = 40; export const H = 24; const REST = 1.0; const RMIN = 0.85;
export const LEVELS = { none: 0, light: 1, high: 4 }; // cross-links per chain (drawing parameter)

/** state: { beads: [{ x, y, x0, y0, c, k, grip }], bonds: [[i, j, rest]], links: [[i, j, rest]], W, H, rnd } */
export function makeNetwork({ chains = 8, beads = 14, links = "none", seed = 11 } = {}) {
  const rnd = mulberry(seed); const B = []; const bonds = [];
  for (let c = 0; c < chains; c += 1) {
    let x = 4 + rnd() * (W - 8); let y = 2 + ((c + 0.5) / chains) * (H - 4); let ang = rnd() * Math.PI * 2; const first = B.length;
    for (let k = 0; k < beads; k += 1) { B.push({ x, y, c, k }); ang += (rnd() - 0.5) * 2.2; x += Math.cos(ang) * REST; y += Math.sin(ang) * REST; if (x < 1.5 || x > W - 1.5) { ang = Math.PI - ang; x = Math.max(1.5, Math.min(W - 1.5, x)); } if (y < 1.5 || y > H - 1.5) { ang = -ang; y = Math.max(1.5, Math.min(H - 1.5, y)); } }
    for (let k = 0; k + 1 < beads; k += 1) bonds.push([first + k, first + k + 1, REST]);
  }
  const net = { beads: B, bonds, links: [], W, H, seed, chains, beadsPer: beads, level: links, strain: 0, heat: 0, rnd: mulberry(seed + 99) };
  relax(net, 120, true);
  for (const b of B) { b.x0 = b.x; b.y0 = b.y; }
  // grips: the leftmost and the rightmost beads (about 9 % of the width each)
  const xlo = Math.min(...B.map((b) => b.x)); const xhi = Math.max(...B.map((b) => b.x)); for (const b of B) b.grip = b.x < xlo + (xhi - xlo) * 0.09 ? "L" : b.x > xhi - (xhi - xlo) * 0.09 ? "R" : null;
  if (LEVELS[links] > 0) { // cross-links join the closest pairs of beads of different chains; first enough of them that the whole network is connected to both grips, then more up to the chosen density
    const parent = new Map(); const find = (x) => { if (!parent.has(x)) parent.set(x, x); while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; }; const union = (a, b) => parent.set(find(a), find(b));
    for (const b of B) if (b.grip) union(`c${b.c}`, "grip");
    const pairs = []; for (let i = 0; i < B.length; i += 1) for (let j = i + 1; j < B.length; j += 1) if (B[i].c !== B[j].c) { const d = Math.hypot(B[i].x - B[j].x, B[i].y - B[j].y); if (d < 3.2) pairs.push([i, j, d]); }
    pairs.sort((p, q) => p[2] - q[2]); const used = new Set(); const per = new Map(); const want = LEVELS[links] * chains; const cap = LEVELS[links] + 2;
    const add = ([i, j, d]) => { used.add(i); used.add(j); per.set(B[i].c, (per.get(B[i].c) ?? 0) + 1); per.set(B[j].c, (per.get(B[j].c) ?? 0) + 1); net.links.push([i, j, d]); union(`c${B[i].c}`, `c${B[j].c}`); };
    for (const p of pairs) { if (used.has(p[0]) || used.has(p[1])) continue; if (find(`c${B[p[0]].c}`) !== find(`c${B[p[1]].c}`)) add(p); }
    for (const p of pairs) { if (net.links.length >= want) break; if (used.has(p[0]) || used.has(p[1])) continue; if ((per.get(B[p[0]].c) ?? 0) >= cap || (per.get(B[p[1]].c) ?? 0) >= cap) continue; add(p); }
  }
  return net;
}
/** One relaxation sweep of `steps` small steps; heat adds seeded random motion. */
export function relax(net, steps = 10, init = false) {
  const B = net.beads; const dt = 0.05; const heat = net.heat ?? 0; const noise = init ? 0 : heat * 0.22;
  for (let s = 0; s < steps; s += 1) {
    const fx = new Float64Array(B.length); const fy = new Float64Array(B.length);
    const spring = (i, j, rest, k) => { const dx = B[j].x - B[i].x; const dy = B[j].y - B[i].y; const d = Math.hypot(dx, dy) || 1e-6; const f = k * (d - rest) / d; fx[i] += f * dx; fy[i] += f * dy; fx[j] -= f * dx; fy[j] -= f * dy; };
    for (const [i, j, r] of net.bonds) spring(i, j, r, 1.6); for (const [i, j, r] of net.links) spring(i, j, r, 1.2);
    for (let i = 0; i < B.length; i += 1) for (let j = i + 1; j < B.length; j += 1) { const dx = B[j].x - B[i].x; const dy = B[j].y - B[i].y; if (Math.abs(dx) > RMIN || Math.abs(dy) > RMIN) continue; const d = Math.hypot(dx, dy) || 1e-6; if (d < RMIN) { const f = 3.0 * (RMIN - d) / d; fx[i] -= f * dx; fy[i] -= f * dy; fx[j] += f * dx; fy[j] += f * dy; } }
    for (let i = 0; i < B.length; i += 1) { const b = B[i]; if (b.grip && !init) continue; if (noise) { fx[i] += (net.rnd() - 0.5) * noise * 12; fy[i] += (net.rnd() - 0.5) * noise * 12; } b.x += dt * fx[i]; b.y += dt * fy[i]; const wx = W + (b.grip ? 0 : 0); b.x = Math.max(0.5, Math.min(wx * 3 - 0.5, b.x)); b.y = Math.max(0.5, Math.min(H - 0.5, b.y)); }
  }
}
/** Pull the grips: strain s >= 0 moves the right grip by s * W to the right (left grip fixed).  Then relax. */
export function pull(net, strain, steps = 14) {
  net.strain = strain; for (const b of net.beads) if (b.grip === "R") { b.x = b.x0 + strain * W; b.y = b.y0; } else if (b.grip === "L") { b.x = b.x0; b.y = b.y0; }
  relax(net, steps);
}
export const orient = (net) => { let s = 0; let n = 0; for (const [i, j] of net.bonds) { const dx = net.beads[j].x - net.beads[i].x; const dy = net.beads[j].y - net.beads[i].y; const l = Math.hypot(dx, dy) || 1; s += (dx * dx - dy * dy) / (l * l); n += 1; } return n ? s / n : 0; }; // 1 = all bonds along the pull, 0 = random
export const extent = (net) => { const xs = net.beads.map((b) => b.x); return Math.max(...xs) - Math.min(...xs); };
export const displacement = (net) => net.beads.reduce((s, b) => s + Math.hypot(b.x - b.x0, b.y - b.y0), 0) / net.beads.length;
/** Drift of the chain centres from their start (for the heating demonstration): free chains diffuse, cross-linked ones stay tied. */
export const drift = (net) => { const cs = new Map(); for (const b of net.beads) { const e = cs.get(b.c) ?? { x: 0, y: 0, x0: 0, y0: 0, n: 0 }; e.x += b.x; e.y += b.y; e.x0 += b.x0; e.y0 += b.y0; e.n += 1; cs.set(b.c, e); } return [...cs.values()].reduce((s, e) => s + Math.hypot((e.x - e.x0) / e.n, (e.y - e.y0) / e.n), 0) / cs.size; };
/** Linear vs branched packing picture (HDPE-like vs LDPE-like): parallel chains whose side branches push neighbours apart.  Returns the lines and a per-segment "ordered" flag measured from the spacing. */
export function packing({ branches = 0, chains = 9, length = 34, seed = 5 } = {}) {
  const rnd = mulberry(seed); const SP = 1.0; const lines = []; const bumps = [];
  const total = Math.round(branches * chains); const spots = []; for (let k = 0; k < total; k += 1) spots.push({ c: Math.floor(rnd() * chains), x: 2 + rnd() * (length - 4), up: rnd() < 0.5 ? 1 : -1, len: 1.6 + Math.floor(rnd() * 3) * 0.5 });
  const dy = (c, x) => { let d = 0; for (const s of spots) { const own = s.c === c; const near = s.c === c + (s.up > 0 ? 1 : -1); const w = Math.exp(-((x - s.x) ** 2) / 3.5); if (near) d += s.up * s.len * 0.38 * w; if (own) d -= s.up * 0.04 * w; } return d; };
  for (let c = 0; c < chains; c += 1) { const pts = []; for (let k = 0; k <= length; k += 1) pts.push([k, c * SP * 1.5 + dy(c, k)]); lines.push({ c, pts }); }
  const ordered = []; for (let c = 0; c + 1 < chains; c += 1) for (let k = 0; k < length; k += 1) { const gap = lines[c + 1].pts[k][1] - lines[c].pts[k][1]; ordered.push({ c, k, ok: Math.abs(gap - SP * 1.5) < 0.18 }); }
  return { lines, branches: spots, ordered, orderedShare: ordered.filter((o) => o.ok).length / ordered.length, length, chains };
}
