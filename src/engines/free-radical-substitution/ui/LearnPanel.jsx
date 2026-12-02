import { ChevronLeft, ChevronRight } from "lucide-react";

// LEARN: ONE REACTION PER BUTTON for the current stage / kind of fission, in a fixed order.  The one played last is solid blue, the next one in the order is outlined and
// marked "next"; students may click any.  Small Back / Next arrows step through the order.
export default function LearnPanel({ title, reactions, sel, running, onPick, testId = "fr-learnpanel", note }) {
  const n = reactions.length; const next = sel < 0 ? 0 : sel + 1 < n ? sel + 1 : null; const prev = sel > 0 ? sel - 1 : null;
  return (
    <aside className="fr-learnpanel" data-testid={testId} aria-label={`${title}: choose one reaction`}>
      <div className="fr-lp-head"><b>{title}</b><span className="fr-lp-sub">pick one reaction</span>
        <span className="fr-lp-arrows"><button type="button" className="fr-iconbtn" disabled={prev == null} onClick={() => onPick(prev)} aria-label="Back: the previous reaction" data-testid="learn-back"><ChevronLeft size={20} aria-hidden="true" /></button>
          <button type="button" className="fr-iconbtn" disabled={next == null} onClick={() => onPick(next)} aria-label="Next: the next reaction" data-testid="learn-next"><ChevronRight size={20} aria-hidden="true" /></button></span></div>
      <ol className="fr-lp-list">
        {reactions.map((r, i) => (<li key={r.id}><button type="button" className={"fr-rxbtn" + (i === sel ? " is-sel" : "") + (i === next ? " is-next" : "")} aria-pressed={i === sel} data-testid={`learn-rx-${r.id}`} data-next={i === next ? "1" : "0"} onClick={() => onPick(i)}>{r.label}{i === next && <span className="fr-nexttag">next</span>}</button></li>))}
      </ol>
      {note && <p className="fr-lp-note">{note}</p>}
      <span className="fr-sr" aria-live="polite">{running ? "Playing" : ""}</span>
    </aside>);
}
