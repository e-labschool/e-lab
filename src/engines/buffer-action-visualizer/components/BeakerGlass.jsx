import { useId } from "react";
// A realistic laboratory beaker built from SVG shapes/gradients — curved
// glass walls, a rim, a visible liquid fill with a subtle surface line,
// faint measurement markings, and a soft highlight for glass depth. Pure
// vector, so particles rendered inside it can animate freely.
export default function BeakerGlass({ width = 240, height = 260, liquidLevel = 0.72, children, gradientId }) {
  const instance = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  gradientId = `${gradientId}-${instance}`;
  const wallInset = 6;
  const rimY = 8;
  const bottomY = height - 14;
  const liquidY = rimY + (bottomY - rimY) * (1 - liquidLevel);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="beaker-glass-svg">
      <defs>
        <linearGradient id={`${gradientId}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#d2e1f5" stopOpacity="0.10" />
          <stop offset="15%" stopColor="#e6f0ff" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#d2e1f5" stopOpacity="0.06" />
          <stop offset="85%" stopColor="#e6f0ff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#d2e1f5" stopOpacity="0.10" />
        </linearGradient>
        <linearGradient id={`${gradientId}-liquid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8cafdc" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#648cbe" stopOpacity="0.22" />
        </linearGradient>
        <clipPath id={`${gradientId}-clip`}>
          <path d={`M ${wallInset} ${rimY} L ${wallInset - 2} ${bottomY - 10} Q ${wallInset - 2} ${bottomY} ${wallInset + 12} ${bottomY} L ${width - wallInset - 12} ${bottomY} Q ${width - wallInset + 2} ${bottomY} ${width - wallInset + 2} ${bottomY - 10} L ${width - wallInset} ${rimY} Z`} />
        </clipPath>
      </defs>

      {/* glass body */}
      <path
        d={`M ${wallInset} ${rimY} L ${wallInset - 2} ${bottomY - 10} Q ${wallInset - 2} ${bottomY} ${wallInset + 12} ${bottomY} L ${width - wallInset - 12} ${bottomY} Q ${width - wallInset + 2} ${bottomY} ${width - wallInset + 2} ${bottomY - 10} L ${width - wallInset} ${rimY} Z`}
        fill={`url(#${gradientId}-glass)`}
        stroke="#d7e4f5" strokeOpacity="0.5"
        strokeWidth="1.8"
      />
      {/* rim */}
      <ellipse cx={width / 2} cy={rimY} rx={(width - wallInset * 2) / 2} ry="4" fill="none" stroke="#e1ebfa" strokeOpacity="0.55" strokeWidth="2" />

      {/* liquid + particles, clipped to the glass interior */}
      <g clipPath={`url(#${gradientId}-clip)`}>
        <rect x={wallInset} y={liquidY} width={width - wallInset * 2} height={bottomY - liquidY} fill={`url(#${gradientId}-liquid)`} />
        <ellipse cx={width / 2} cy={liquidY} rx={(width - wallInset * 2) / 2} ry="3.5" fill="#d2e6fa" fillOpacity="0.28" />
        {/* faint measurement marks */}
        {[0.15,0.25,0.35,0.45,0.55,0.65,0.75,0.85].map((f,i) => (
          <line key={f} x1={wallInset} y1={rimY + (bottomY - rimY) * f} x2={wallInset + (i % 2 ? 14 : 8)} y2={rimY + (bottomY - rimY) * f} stroke="#d2e1f5" strokeOpacity="0.52" strokeWidth="1" />
        ))}
        {children}
      </g>

      {/* glass highlight, drawn last so it sits above the liquid */}
      <rect x={wallInset + 6} y={rimY + 6} width="7" height={bottomY - rimY - 18} rx="3.5" fill="#ffffff" fillOpacity="0.14" />
    </svg>
  );
}
