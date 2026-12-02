import { ChevronLeft, ChevronRight, RotateCcw, FlaskConical } from "lucide-react";

/**
 * LEARN: the big, obvious NEXT bar that lives UNDER the 3D canvas, centred, in every organic simulation.  Students just keep pressing NEXT:
 * it walks the fixed sequence of examples / steps (the host plays each one's animation), a one-line caption says what is happening, and at the end the big
 * button turns into "Try Explore" (what to do next).  Back and Replay are smaller.  All buttons are >= 48 px (NEXT >= 56 px).
 *   index     the step shown now (-1 = nothing played yet)          total   number of steps in the sequence
 *   busy      true while the step is animating (NEXT still works: the host fast-forwards the running step, then moves on)
 *   title     bold part of the caption line (the equation / name)    caption  one sentence: what is happening now
 *   onNext / onBack / onReplay    callbacks (onReplay omitted -> no Replay button)
 *   onFinish  called by the end-of-sequence button (default host: switch to Explore)       finishLabel  its label, default "Try Explore"
 *   endHint   sentence shown at the end instead of the caption's "next" cue   nextLabel  label of the NEXT button (default "Next")
 */
export default function NextBar({ index, total, busy = false, title, caption, onNext, onBack, onReplay, onFinish, finishLabel = "Try Explore", endHint, nextLabel = "Next", testId = "le-nextbar", replayDisabled = false }) {
  const atEnd = total > 0 && index >= total - 1; const started = index >= 0; const canBack = index > 0;
  const cap = atEnd && !busy && endHint ? endHint : caption;
  return (
    <div className="le-nextbar" data-testid={testId} data-index={index} data-total={total} data-busy={busy ? "1" : "0"} data-end={atEnd ? "1" : "0"} role="group" aria-label="Learn: step through the lesson">
      <p className="le-nextcap" data-testid="learn-captionline" aria-live="polite">
        {started ? (<><b className="le-nextstep" data-testid="learn-count">Step {index + 1} of {total}</b>{title && <b className="le-nexttitle" data-testid="learn-equation">{title}</b>}{cap && <span className="le-nexttext" data-testid="learn-caption">{cap}</span>}</>)
          : (<span className="le-nexttext" data-testid="learn-caption">{total > 0 ? "Press Next to start: each press shows the next step and plays it." : "Nothing to play here."}</span>)}
      </p>
      <div className="le-nextrow">
        <button type="button" className="le-btn le-backbtn" onClick={onBack} disabled={!canBack} data-testid="learn-back" aria-label="Back: the previous step"><ChevronLeft size={22} aria-hidden="true" /><span>Back</span></button>
        {atEnd && !busy
          ? <button type="button" className="le-btn le-nextbtn is-finish" onClick={onFinish} data-testid="learn-finish" aria-label={`${finishLabel}: you have seen every step`}><FlaskConical size={24} aria-hidden="true" /><span>{finishLabel}</span><ChevronRight size={26} aria-hidden="true" /></button>
          : <button type="button" className="le-btn le-nextbtn" onClick={onNext} disabled={total === 0 || (atEnd && busy)} data-testid="learn-next" aria-label={started ? "Next step" : "Start: show the first step"}><span>{started ? nextLabel : "Start"}</span><ChevronRight size={26} aria-hidden="true" /></button>}
        {onReplay && <button type="button" className="le-btn le-replaybtn" onClick={onReplay} disabled={!started || replayDisabled} data-testid="learn-replay" aria-label="Replay this step from the start"><RotateCcw size={20} aria-hidden="true" /><span>Replay</span></button>}
      </div>
    </div>);
}
