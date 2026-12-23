import { useId } from "react";

const METAL = {
  b: ["#f0c79a", "#b8733a", "#6e3f17"],
  s: ["#ffffff", "#c3ccd8", "#6f7c90"],
  g: ["#fff3b0", "#f5c542", "#8a5d0c"],
  locked: ["#58607f", "#3d4465", "#2a2f4a"],
};
const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, k = i % 2 ? r : R; return `${(cx + k * Math.cos(a)).toFixed(1)},${(cy + k * Math.sin(a)).toFixed(1)}`; }).join(" ");

/** Ribbon colours as thick equal stripes: used by the strip, the medal and anywhere a swatch is needed. */
export function ribbonGradient(colors) {
  const n = colors.length;
  return `linear-gradient(90deg, ${colors.map((c, i) => `${c} ${(i / n) * 100}% ${((i + 1) / n) * 100}%`).join(", ")})`;
}

/** One medal: short ribbon, clasp, engraved disc or star.  `locked` greys it out. */
export default function Medal({ badge, size = 52 }) {
  const uid = useId().replace(/:/g, "");
  const locked = !badge.earned;
  const [a, b, c] = METAL[locked ? "locked" : badge.metal];
  const n = badge.ribbon.length, sw = 30 / n;
  return (
    <svg viewBox="0 0 44 66" width={size} aria-hidden="true" focusable="false" style={{ display: "block" }}>
      <defs>
        <radialGradient id={`m${uid}`} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor={a} /><stop offset=".6" stopColor={b} /><stop offset="1" stopColor={c} /></radialGradient>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" /></linearGradient>
        <clipPath id={`c${uid}`}><rect x="7" y="0" width="30" height="26" rx="1" /></clipPath>
      </defs>
      <g opacity={locked ? 0.5 : 1} style={locked ? { filter: "grayscale(1)" } : undefined}>
        <g clipPath={`url(#c${uid})`}>
          {badge.ribbon.map((col, i) => <rect key={i} x={7 + i * sw} y="0" width={sw + 0.3} height="26" fill={col} />)}
          <rect x="7" y="0" width="30" height="26" fill={`url(#s${uid})`} />
        </g>
      </g>
      <rect x="19" y="24" width="6" height="5" rx="1" fill={b} stroke={c} strokeWidth=".6" />
      {badge.shape === "star"
        ? <polygon points={star(22, 43, 19.5, 8.2)} fill={`url(#m${uid})`} stroke={c} strokeWidth="1.2" />
        : <><circle cx="22" cy="43" r="15.5" fill={`url(#m${uid})`} stroke={c} strokeWidth="1.4" /><circle cx="22" cy="43" r="12" fill="none" stroke={c} strokeWidth=".8" opacity=".6" /></>}
      <text x="22" y={badge.shape === "star" ? 49 : 48} fontSize={badge.glyph.length > 1 ? 9 : 13} textAnchor="middle" fill={c} opacity={locked ? 0.3 : 0.9}>{badge.glyph}</text>
    </svg>
  );
}
