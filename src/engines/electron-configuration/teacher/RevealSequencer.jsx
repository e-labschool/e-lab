import { RotateCcw, StepBack, StepForward, Play, Pause, FastForward } from "lucide-react";

export default function RevealSequencer({revealIndex,total,onStepForward,onStepBackward,onReset,playing,onPlay,onAll,reducedMotion}) {
  const button=(label,Icon,action,disabled=false,id)=><button type="button" data-testid={id} aria-label={label} title={label} onClick={action} disabled={disabled} className="ec-seq-button"><Icon size={16} aria-hidden="true"/></button>;
  return <div className="flex flex-wrap items-center gap-1.5" aria-label="Configuration reveal">
    {button("Reset reveal",RotateCcw,onReset,revealIndex===0,"ec-reveal-reset")}
    {button("Step back",StepBack,onStepBackward,revealIndex===0,"ec-reveal-prev")}
    {button(playing?"Pause reveal":"Play reveal",playing?Pause:Play,onPlay,reducedMotion||!total,"ec-reveal-play")}
    {button("Step forward",StepForward,onStepForward,revealIndex>=total,"ec-reveal-next")}
    {button("Show complete configuration",FastForward,onAll,revealIndex>=total,"ec-reveal-all")}
    <span className="px-1 text-sm font-semibold tabular-nums text-[var(--color-ink)]" data-testid="ec-reveal-count" aria-live="polite">{revealIndex} / {total} e⁻</span>
  </div>;
}
