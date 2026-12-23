import ELabLoader from "./ELabLoader.jsx";

// Page/section loading only. Inline action spinners remain compact and do
// not change button geometry. The logo loader owns the live-region label.
export default function LoadingState({ label = "Loading", className = "", compact = false }) {
  return (
    <div className={`elab-loading-state ${className}`}>
      <ELabLoader size={compact ? "compact" : "default"} label={label} />
      <span aria-hidden="true">{label}…</span>
    </div>
  );
}
