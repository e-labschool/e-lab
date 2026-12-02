import { Pause, Play, RotateCcw, X } from "lucide-react";

// The bar above the stage while a polymerisation step is staged / playing: ONE big primary button (Polymerise in Explore, Next in Learn), Pause / Resume, a Fine slider to scrub,
// Cancel (Explore) and, for addition, the switch between the simplified π-pair picture and the radical mechanism.  Under it: one plain sentence about what the bonds are doing now.
//   state  "staged" (t = 0, waiting) | "playing" | "paused" | "done" (t = 1)
export default function StepBar({ learn = false, state, t, caption, note, onGo, goLabel, goHint, onPause, onScrub, onCancel, onReplay, radical, onRadical, radicalAllowed = false }) {
  const playing = state === "playing"; const showCtl = state !== "staged";
  return (
    <div className="ps-stepbar" data-testid="ps-stepbar" data-state={state} role="group" aria-label="Polymerisation step">
      <div className="ps-steprow">
        <button type="button" className="ps-btn ps-primary ps-gobtn" onClick={onGo} disabled={playing && !learn} data-testid="polymerise" aria-label={goHint ?? goLabel}><Play size={20} aria-hidden="true" /><span>{goLabel}</span></button>
        {playing && <button type="button" className="ps-btn ps-big44" onClick={onPause} data-testid="step-pause" aria-label="Pause the animation"><Pause size={18} aria-hidden="true" /><span>Pause</span></button>}
        {showCtl && onReplay && <button type="button" className="ps-btn ps-big44" onClick={onReplay} data-testid="step-replay" aria-label="Replay from the start"><RotateCcw size={18} aria-hidden="true" /><span>Replay</span></button>}
        <label className="ps-fine"><span>Fine</span><input type="range" min="0" max="1000" value={Math.round(t * 1000)} onChange={(e) => onScrub(Number(e.target.value) / 1000)} data-testid="step-fine" aria-label="Fine control: drag to move the animation back and forth" /></label>
        {radicalAllowed && <button type="button" className={"ps-btn ps-big44" + (radical ? " is-on" : "")} aria-pressed={radical} onClick={() => onRadical(!radical)} data-testid="step-radical" title="Show the free-radical mechanism with single electrons and half-headed arrows">Radical mechanism</button>}
        {onCancel && state !== "done" && <button type="button" className="ps-btn ps-big44 ps-cancelbtn" onClick={onCancel} data-testid="step-cancel" aria-label="Cancel: put the molecules back"><X size={18} aria-hidden="true" /><span>Cancel</span></button>}
      </div>
      <p className="ps-stepcap" data-testid="step-caption">{caption}</p>
      {note && <p className="ps-stepnote" data-testid="step-note">{note}</p>}
    </div>);
}
