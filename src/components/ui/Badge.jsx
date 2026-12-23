const TONES = new Set(["neutral", "indigo", "amber", "teal", "coral", "violet", "green"]);

export default function Badge({ tone = "neutral", children, className = "" }) {
  const selectedTone = TONES.has(tone) ? tone : "neutral";
  return (
    <span className={`elab-badge elab-badge--${selectedTone} ${className}`}>
      {children}
    </span>
  );
}
