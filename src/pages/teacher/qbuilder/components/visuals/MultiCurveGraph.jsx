// Two or more curves on one set of axes (e.g. fast vs slow product-time
// curves, forward vs reverse rate, real vs ideal gas). Each series has its
// own points; a series may be dashed (e.g. an "ideal" reference line).
// With `qualitative: true` no numeric ticks are drawn — only the shape.
const W = 320;
const H = 210;
const PAD_L = 46;
const PAD_B = 34;
const PAD_T = 14;
const PAD_R = 14;
const COLOURS = ["var(--color-indigo)", "var(--color-amber)", "var(--color-teal)", "currentColor"];

export default function MultiCurveGraph({ series = [], xLabel = "", yLabel = "", qualitative = true, yMin, yMax, hLine }) {
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const all = series.flatMap((s) => s.points || []);
  if (all.length === 0) return null;
  const maxX = Math.max(...all.map((p) => p.x), 1e-9);
  const lo = yMin ?? Math.min(0, ...all.map((p) => p.y));
  const hi = yMax ?? Math.max(...all.map((p) => p.y));
  const xFor = (x) => PAD_L + (x / maxX) * plotW;
  const yFor = (v) => H - PAD_B - ((v - lo) / (hi - lo || 1)) * plotH;

  return (
    <div className="flex flex-col items-start gap-1 text-[var(--color-ink)]">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-sm" role="img" aria-label={`Graph of ${yLabel} against ${xLabel} with ${series.length} curves`}>
        <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={H - PAD_B} stroke="currentColor" strokeWidth="1.5" />
        <line x1={PAD_L} y1={H - PAD_B} x2={W - PAD_R} y2={H - PAD_B} stroke="currentColor" strokeWidth="1.5" />
        {hLine != null && (
          <line x1={PAD_L} y1={yFor(hLine)} x2={W - PAD_R} y2={yFor(hLine)} stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 3" opacity="0.5" />
        )}
        {series.map((s, i) => {
          const pts = [...(s.points || [])].sort((a, b) => a.x - b.x);
          const d = pts.map((p, j) => `${j === 0 ? "M" : "L"} ${xFor(p.x).toFixed(1)} ${yFor(p.y).toFixed(1)}`).join(" ");
          const colour = COLOURS[i % COLOURS.length];
          const last = pts[pts.length - 1];
          return (
            <g key={i}>
              <path d={d} fill="none" stroke={colour} strokeWidth="2" strokeDasharray={s.dashed ? "5 4" : undefined} strokeLinecap="round" />
              {s.label && last && (
                <text x={Math.min(xFor(last.x), W - PAD_R - 2)} y={yFor(last.y) - 5} fontSize="9" textAnchor="end" fill={colour}>{s.label}</text>
              )}
            </g>
          );
        })}
        {!qualitative &&
          [0, 0.5, 1].map((f) => (
            <g key={f}>
              <text x={xFor(maxX * f)} y={H - PAD_B + 11} fontSize="8" textAnchor="middle" fill="currentColor">{+(maxX * f).toPrecision(3)}</text>
              <text x={PAD_L - 4} y={yFor(lo + (hi - lo) * f) + 3} fontSize="8" textAnchor="end" fill="currentColor">{+(lo + (hi - lo) * f).toPrecision(3)}</text>
            </g>
          ))}
        <text x={(PAD_L + W - PAD_R) / 2} y={H - 4} fontSize="10" textAnchor="middle" fill="currentColor">{xLabel}</text>
        <text x={12} y={PAD_T + plotH / 2} fontSize="10" textAnchor="middle" fill="currentColor" transform={`rotate(-90 12 ${PAD_T + plotH / 2})`}>{yLabel}</text>
      </svg>
    </div>
  );
}
