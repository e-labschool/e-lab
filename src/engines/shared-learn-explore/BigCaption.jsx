import { RotateCcw } from "lucide-react";

/** Learn: the big equation / name with a caption, drawn over the top-left of the canvas, plus a Replay button when the example can be replayed. */
export default function BigCaption({ title, caption, onReplay, replayDisabled = false, inline = false, actions = null, testId = "learn-eq" }) {
  return (
    <div className={"le-bigcap" + (inline ? " is-inline" : "")} data-testid={testId}>
      <div className="le-bigcap-text"><div className="le-bigcap-eq" data-testid="learn-equation">{title}</div>
      {caption && <p className="le-bigcap-cap" data-testid="learn-caption">{caption}</p>}</div>
      {actions && <div className="le-bigcap-actions">{actions}</div>}
      {onReplay && <button type="button" className="le-btn le-big le-replay" onClick={onReplay} disabled={replayDisabled} data-testid="learn-replay" aria-label="Replay this example from the start"><RotateCcw size={18} aria-hidden="true" /><span>Replay</span></button>}
    </div>);
}
