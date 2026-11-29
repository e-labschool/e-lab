import { Component } from "react";
import { RotateCcw, Undo2 } from "lucide-react";

/** Error boundary around the builder: any exception while rendering shows a friendly panel with Undo instead of a dead screen.  The molecule
 *  workspace lives outside (in `studio`), so Undo (or Start over) really brings the builder back. */
export default class BuilderBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { try { console.error("[Hydrocarbon Studio] builder error:", error, info?.componentStack); } catch { /* console may be unavailable */ } }
  undo = () => { const s = this.props.studio; try { if (s?.canUndo) s.undo(); else s?.replace?.(this.props.fresh?.() ?? s.ws, ""); } catch { /* fall through to the reset below */ } this.setState({ error: null }); };
  startOver = () => { const s = this.props.studio; try { s?.replace?.(this.props.fresh?.(), "Workspace cleared."); } catch { /* ignore */ } this.setState({ error: null }); };
  render() {
    if (!this.state.error) return this.props.children;
    const can = !!this.props.studio?.canUndo;
    return (
      <div className="hc-boundary" role="alert" data-testid="builder-error">
        <h3>Something went wrong</h3>
        <p>The last step could not be shown. Your molecule is safe: press Undo to go back one step and carry on.</p>
        <div className="hc-btnrow">
          <button type="button" className="hc-btn hc-btn-primary hc-big" onClick={this.undo} data-testid="builder-error-undo"><Undo2 size={20} aria-hidden="true" /> {can ? "Undo" : "Try again"}</button>
          <button type="button" className="hc-btn hc-big" onClick={this.startOver} data-testid="builder-error-reset"><RotateCcw size={20} aria-hidden="true" /> Start over</button>
        </div>
        <details className="hc-boundary-detail"><summary>Technical detail</summary><code>{String(this.state.error?.message ?? this.state.error)}</code></details>
      </div>
    );
  }
}
