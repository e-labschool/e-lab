import { ProtectedImage } from "../image-viewer/ProtectedMedia.jsx";
import SimulationAccessGate from "../simulation-library/SimulationAccessGate.jsx";
import { Suspense, useState } from "react";
import ELabLoader from "../ui/ELabLoader.jsx";
import SimulationErrorBoundary from "../simulation-library/SimulationErrorBoundary.jsx";
import { SimulationSessionProvider } from "../interactive-shell/simulationSession.js";
import { kindOf } from "../../lib/decks/deckModel.js";
import { SIMULATION_COMPONENTS } from "../../data/simulationEngineComponents.js";

// Renders ONE slide. `present` = big type for the board; `scope` keeps each slide's simulation state separate.
export default function SlideView({ slide, present = false, scope = "deck", revealed, onReveal }) {
  const big = present ? "text-[clamp(1.4rem,2.6vw,2.4rem)]" : "text-lg";
  const kind = kindOf(slide.kind);
  const chip = kind ? <span className="mb-1 inline-block self-start rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white" style={{ background: kind.tone }} data-testid="deck-kind">{kind.label}</span> : null;
  const title = <h2 className={`font-display font-semibold ${present ? "text-[clamp(1.8rem,3.4vw,3rem)]" : "text-2xl"} text-[var(--deck-ink)]`}>{slide.title}</h2>;
  if (slide.type === "simulation") return <SimSlide slide={slide} present={present} scope={scope} chip={chip} title={<h2 className={`font-display font-semibold ${present ? "text-2xl" : "text-xl"} text-[var(--deck-ink)]`}>{slide.title}</h2>} />;
  return (
    <div className="flex h-full flex-col gap-5 overflow-auto p-6 md:p-10" data-slide-type={slide.type}>
      <div className="flex flex-col">{chip}{title}</div>
      {slide.type === "text" && (
        <div className="flex min-h-0 flex-1 flex-col gap-5 md:flex-row">
          <ul className={`list-disc space-y-3 pl-7 ${big} flex-1 leading-snug text-[var(--deck-ink)]`}>{(slide.bullets ?? []).filter((b) => b !== "").map((b, i) => <li key={i}>{b}</li>)}</ul>
          {slide.images?.length > 0 && <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3">{slide.images.map((src, i) => <ProtectedImage key={i} src={src} alt="" className="max-h-full max-w-full object-contain" />)}</div>}
        </div>
      )}
      {slide.type === "image" && (slide.src
        ? <figure className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2"><ProtectedImage src={slide.src} alt={slide.caption || slide.title} className="max-h-full max-w-full object-contain" />{(slide.images ?? []).map((src, i) => <ProtectedImage key={i} src={src} alt="" className="max-h-full max-w-full object-contain" />)}{slide.caption && <figcaption className={`${present ? "text-xl" : "text-sm"} text-[var(--deck-soft)]`}>{slide.caption}</figcaption>}</figure>
        : <p className="text-[var(--deck-soft)]">No image set.</p>)}
      {slide.type === "question" && <QuestionBody slide={slide} big={big} />}
      {slide.type === "steps" && <StepsBody slide={slide} big={big} present={present} revealed={revealed} onReveal={onReveal} />}
    </div>
  );
}

function QuestionBody({ slide, big }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      <p className={`${big} font-medium leading-snug text-[var(--deck-ink)]`}>{slide.prompt}</p>
      <button type="button" onClick={() => setShow((v) => !v)} className="min-h-[48px] self-start rounded-xl border border-[var(--deck-line)] px-5 text-base font-semibold text-[var(--deck-ink)]" data-testid="deck-answer-toggle">{show ? "Hide answer" : "Show answer"}</button>
      {show && <p className={`${big} rounded-xl bg-[var(--deck-panel)] p-5 leading-snug text-[var(--deck-ink)]`} data-testid="deck-answer">{slide.answer}</p>}
    </div>
  );
}

function StepsBody({ slide, big, present, revealed, onReveal }) {
  const [local, setLocal] = useState(1);
  const n = revealed ?? local; const set = onReveal ?? setLocal; const steps = slide.steps ?? [];
  return (
    <div className="flex flex-col gap-4">
      {slide.intro && <p className={`${big} rounded-xl bg-[var(--deck-panel)] p-4 font-medium leading-snug text-[var(--deck-ink)]`}>{slide.intro}</p>}
      <ol className={`space-y-3 ${big} leading-snug text-[var(--deck-ink)]`}>
        {steps.slice(0, n).map((s, i) => <li key={i} className="flex gap-3"><span className="font-bold text-[var(--deck-accent)]">{i + 1}</span><span>{s}</span></li>)}
      </ol>
      {n < steps.length && <button type="button" onClick={() => set(n + 1)} className="min-h-[48px] self-start rounded-xl bg-[var(--deck-accent)] px-6 text-base font-semibold text-white" data-testid="deck-reveal">Reveal next step</button>}
      {n > 1 && <button type="button" onClick={() => set(1)} className="min-h-[44px] self-start rounded-xl border border-[var(--deck-line)] px-4 text-sm text-[var(--deck-soft)]">Hide steps</button>}
      {!present && null}
    </div>
  );
}

function SimSlide({ slide, present, scope, title, chip }) {
  const Sim = SIMULATION_COMPONENTS[slide.sim];
  return (
    <div className="flex h-full flex-col gap-2 p-3 md:p-4" data-slide-type="simulation">
      <div className="flex items-center gap-3">{chip}{title}</div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-[var(--deck-line)] bg-white" data-testid="deck-sim">
        {Sim ? (
          <SimulationSessionProvider value={`${scope}:${slide.id}`}>
            <SimulationErrorBoundary resetKey={`${slide.id}:${slide.start}`}>
              <Suspense fallback={<div className="flex h-full min-h-[40vh] items-center justify-center"><ELabLoader /></div>}>
                <SimulationAccessGate simulationId={slide.sim}><Sim standalone config={{ mode: "learn", start: slide.start || undefined }} key={`${slide.id}:${slide.sim}:${slide.start}`} /></SimulationAccessGate>
              </Suspense>
            </SimulationErrorBoundary>
          </SimulationSessionProvider>
        ) : <p className="p-6 text-sm">Simulation “{slide.sim}” is not available.</p>}
      </div>
      {!present && null}
    </div>
  );
}
