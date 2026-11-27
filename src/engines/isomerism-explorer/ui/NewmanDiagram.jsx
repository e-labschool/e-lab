import { newmanData } from "../lib/conformer.js";
// The conventional Newman projection, DERIVED from the current 3D coordinates (nothing is drawn from a lookup table): the front carbon is the centre
// point, the circle is the rear carbon, bonds of the front carbon meet at the centre and bonds of the rear carbon start on the circle.
export default function NewmanDiagram({ rotor, coords, theta, testId = "newman-diagram" }) {
  const S = 170; const c = S / 2; const r = 40; const out = 66; const lab = 79;
  const nd = newmanData(rotor, coords); const P = (deg, rad) => [c + rad * Math.cos((deg * Math.PI) / 180), c - rad * Math.sin((deg * Math.PI) / 180)];
  const fw = nd.front.find((s) => s.ref); const a0 = fw.deg; const arcR = 22;
  const [x1, y1] = P(a0, arcR); const [x2, y2] = P(a0 - theta, arcR); const large = theta > 180 ? 1 : 0; const mid = a0 - theta / 2; const [tx, ty] = P(mid, 33);
  return (
    <figure className="iso-newman" data-testid={testId}>
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Newman projection along the C to C bond, dihedral ${theta.toFixed(0)} degrees`}>
        <circle cx={c} cy={c} r={r} className="iso-nw-circle" fill="none" />
        {nd.back.map((s, i) => { const [ax, ay] = P(s.deg, r); const [bx2, by2] = P(s.deg, out); const [lx, ly] = P(s.deg, lab); return (<g key={`b${i}`}><line x1={ax} y1={ay} x2={bx2} y2={by2} className={"iso-nw-back" + (s.ref ? " is-ref" : "")} /><text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" className="iso-nw-t">{s.label}</text></g>); })}
        {nd.front.map((s, i) => { const [bx2, by2] = P(s.deg, out); const [lx, ly] = P(s.deg, lab); return (<g key={`f${i}`}><line x1={c} y1={c} x2={bx2} y2={by2} className={"iso-nw-front" + (s.ref ? " is-ref" : "")} /><text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" className="iso-nw-t">{s.label}</text></g>); })}
        <path d={`M${x1.toFixed(1)},${y1.toFixed(1)} A${arcR},${arcR} 0 ${large} 1 ${x2.toFixed(1)},${y2.toFixed(1)}`} className="iso-nw-arc" fill="none" />
        <text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" className="iso-nw-deg">{theta.toFixed(0)}°</text>
      </svg>
      <figcaption className="iso-gcap">Newman projection from the 3D model: front bonds meet at the centre, rear bonds start at the circle. The arc is the dihedral angle between the two highlighted bonds.</figcaption>
    </figure>);
}
