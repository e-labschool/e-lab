import { T1, T2 } from "../lib/transition.js";
import { sameCounts } from "../lib/chem.js";

// All checkpoint positions come from the actual transition frame boundaries.
export function reactionCheckpoint(t) { return t < T1 ? 0 : t < T2 ? 1 : 2; }
export function reactionEvidence(tr) {
  if (!tr) return null;
  const condensation = tr.label === "condensation";
  const addedCaps = tr.info?.kind === "dimer";
  const byproduct = condensation ? (tr.info?.byproduct === "hydrogen chloride" ? "HCl" : "H₂O") : "None";
  return { condensation, addedCaps, conserved: sameCounts(tr.beforeGraph, tr.afterGraph), byproduct };
}
export default function ReactionTimeline({ transition, t, playing, onScrub, onPlay, onPause, units, byproductName }) {
  if (!transition) return null;
  const info = reactionEvidence(transition);
  const active = reactionCheckpoint(t);
  const labels = info.condensation ? ["Functional groups", "Form linkage", "Release by-product"] : ["Unsaturated monomers", "Change bonds", "Longer chain"];
  const times = [0, (T1 + T2) / 2, 1];
  const product = byproductName === "hydrogen chloride" ? "HCl" : byproductName === "water" ? "H₂O" : info.byproduct;
  return <section className="ps-reaction-timeline" data-testid="reaction-timeline" aria-label="Inspect polymerisation">
    <div className="ps-reaction-steps">{labels.map((label, index) => <button type="button" key={label} className={active === index ? "is-current" : ""} aria-pressed={active === index} onClick={() => onScrub(times[index])} data-testid={`reaction-checkpoint-${index}`}><span>{index + 1}</span>{label}</button>)}
      {onPlay && <button type="button" className="ps-reaction-play" onClick={playing ? onPause : onPlay} aria-label={playing ? "Pause animation" : "Play this animation"}>{playing ? "Pause" : "Play"}</button>}
    </div>
    <div className="ps-reaction-evidence" data-testid="reaction-evidence">
      {units && <span><b>Chain units</b> {units}</span>}
      <span><b>Small molecule</b> {info.condensation ? (active === 2 ? `1 ${product} released` : `1 ${product} per join`) : "None released"}</span>
      <span><b>Atom accounting</b> {info.addedCaps ? "End groups modelled separately" : info.conserved ? "Same atoms before and after" : "Check chain end groups"}</span>
    </div>
  </section>;
}
