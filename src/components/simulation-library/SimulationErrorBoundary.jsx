import { Component } from "react";

/** Catches a crash while loading / running one simulation so the surrounding page keeps working.
 *  `fallback` (node or (error) => node) is what is shown instead.  Resets when `resetKey` changes. */
export default class SimulationErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  componentDidCatch(error) { if (typeof console !== "undefined") console.warn("[e-Lab] simulation failed to load:", error?.message || error); }
  render() {
    if (!this.state.error) return this.props.children;
    const { fallback } = this.props;
    return typeof fallback === "function" ? fallback(this.state.error) : (fallback ?? (
      <div role="alert" className="flex h-full min-h-[180px] flex-col items-center justify-center gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-5 py-6 text-center text-sm text-[var(--color-ink-soft)]">
        <strong className="text-base text-[var(--color-ink)]">This simulation could not be loaded.</strong>
        <span>Reload the page to try again. Any unsaved changes in this simulation may be lost.</span>
        <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-[var(--color-ink)] px-4 py-2 font-semibold text-[var(--color-paper)]">Reload simulation</button>
      </div>
    ));
  }
}
