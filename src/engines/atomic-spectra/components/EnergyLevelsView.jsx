import { useState, useMemo, useEffect } from "react";
import { availableUpwardTransitions, availableDownwardTransitions, matchAbsorptionByEnergy, ionizationEnergyEv, MAX_LEVEL, relaxCascade, ABSORPTION_TOLERANCE_PERCENT } from "../lib/transitionMatching.js";
import { wavelengthNmToFrequencyHz, classifyRegion, energyEvToWavelengthNm } from "../lib/photonMath.js";
import EnergyLevelDiagram from "./EnergyLevelDiagram.jsx";
import MiniSpectrumStrip from "./MiniSpectrumStrip.jsx";
import PhotonExchange from "./PhotonExchange.jsx";
import {useReducedMotion} from "../lib/useReducedMotion.js";

function regionLabel(region) {
  if (region === "ultraviolet") return "Ultraviolet \u2014 not visible to the human eye";
  if (region === "infrared") return "Infrared \u2014 not visible to the human eye";
  return "Visible";
}

/** Absorption is deliberately TRANSITION-FIRST: the student selects a
 * target level before touching any energy control, immediately seeing
 * Delta E for that specific transition -- only THEN does a photon-energy
 * control appear (defaulted to the exact required energy, but freely
 * adjustable so the student can deliberately try a wrong value). This
 * replaces an earlier free-wavelength-slider-first design. */
export default function EnergyLevelsView() {
  const [subMode, setSubMode] = useState("absorption");
  const reduced=useReducedMotion();
  const [pending,setPending]=useState(null);
  const [emitted,setEmitted]=useState(false);
  const [runId,setRunId]=useState(0);

  // ---- Absorption state ----
  const [absorptionFrom, setAbsorptionFrom] = useState(1);
  const [targetLevel, setTargetLevel] = useState(null); // null | number | Infinity -- nothing selected yet
  const [photonEnergy, setPhotonEnergy] = useState(null); // set once a target is chosen
  const [sendResult, setSendResult] = useState(null);

  const upwardOptions = useMemo(() => availableUpwardTransitions(absorptionFrom), [absorptionFrom]);
  const selectedTarget = useMemo(() => upwardOptions.find((t) => t.toLevel === targetLevel) ?? null, [upwardOptions, targetLevel]);
  const ionizationEv = useMemo(() => ionizationEnergyEv(absorptionFrom), [absorptionFrom]);

  function handleSelectTarget(toLevel) {
    setTargetLevel(toLevel);
    const target = upwardOptions.find((t) => t.toLevel === toLevel);
    setPhotonEnergy(target ? target.deltaEv : ionizationEv);
    setSendResult(null);
  }

  function resetAbsorption() {
    setPending(null);setAbsorptionFrom(1); setTargetLevel(null); setPhotonEnergy(null); setSendResult(null);
  }
  function relaxAbsorption() {
    const steps = relaxCascade(absorptionFrom);
    setSendResult({ outcome: "relaxed", steps, fromLevel: absorptionFrom });
    setAbsorptionFrom(1); setTargetLevel(null); setPhotonEnergy(null);
  }

  function handleSendPhoton() {
    if (photonEnergy == null||pending||sendResult?.outcome==="ionization") return;
    const match=matchAbsorptionByEnergy(absorptionFrom,photonEnergy);
    const req=selectedTarget?.deltaEv??ionizationEv;
    const result=match?.kind==="bound"?{outcome:"bound",fromLevel:absorptionFrom,otherThanTarget:selectedTarget&&match.toLevel!==selectedTarget.toLevel?selectedTarget.toLevel:null,...match}
      :match?.kind==="ionization"?{outcome:"ionization",fromLevel:absorptionFrom,...match}
      :{outcome:"none",requiredEv:req,offsetPercent:(photonEnergy-req)/req*100};
    setSendResult(null);setRunId(r=>r+1);setPending({...result,energy:photonEnergy});
  }
  useEffect(()=>{
    if(!pending)return;
    const id=setTimeout(()=>{
      if(pending.outcome==="emitted"){setEmitted(true);}
      else{
        setSendResult(pending);
        if(pending.outcome==="bound"){setAbsorptionFrom(pending.toLevel);setTargetLevel(null);setPhotonEnergy(null);}
      }
      setPending(null);
    },reduced?100:900);
    return ()=>clearTimeout(id);
  },[pending,reduced]);

  // ---- Emission state (unchanged design: the transition itself
  // determines photon energy -- no independent slider here) ----
  const [emissionFrom, setEmissionFrom] = useState(3);
  const [emissionTo, setEmissionTo] = useState(2);
  const downwardOptions = useMemo(() => availableDownwardTransitions(emissionFrom), [emissionFrom]);
  const emissionTransition = downwardOptions.find((t) => t.toLevel === emissionTo);

  return (
    <div className="as-energy flex flex-col gap-3" data-testid="as-energy">
      <div className="flex items-center justify-center gap-1.5">
        <button type="button" disabled={!!pending} onClick={() => setSubMode("absorption")} aria-pressed={subMode === "absorption"} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${subMode === "absorption" ? "bg-[var(--color-action-indigo)] text-white" : "border border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>
          Absorption
        </button>
        <button type="button" disabled={!!pending} onClick={() => setSubMode("emission")} aria-pressed={subMode === "emission"} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${subMode === "emission" ? "bg-[var(--color-action-indigo)] text-white" : "border border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>
          Emission
        </button>
      </div>

      <div className="as-energy-grid">
        <section className="as-hero">
          <div className="as-level-stage" data-testid="as-level-stage" data-level={subMode==="absorption"?sendResult?.outcome==="ionization"?"ionized":absorptionFrom:emitted?emissionTo:emissionFrom}>
            <EnergyLevelDiagram
              markerLevel={subMode === "absorption" ? (sendResult?.outcome === "ionization" ? null : absorptionFrom) : emitted?emissionTo:emissionFrom}
              highlightFrom={subMode==="absorption"?sendResult?.outcome==="bound"?sendResult.fromLevel:sendResult?.outcome==="ionization"?sendResult.fromLevel:targetLevel!=null?absorptionFrom:null:emissionFrom}
              highlightTo={subMode==="absorption"?sendResult?.outcome==="bound"?sendResult.toLevel:sendResult?.outcome==="ionization"?Infinity:targetLevel:emissionTo}
            />
          </div>
          <PhotonExchange energy={subMode==="absorption"?pending?.energy??sendResult?.energy??photonEnergy:emissionTransition?.deltaEv} pending={!!pending} outcome={subMode==="absorption"?pending?.outcome??sendResult?.outcome:emitted?"emitted":pending?.outcome} emission={subMode==="emission"} runId={runId}/>
        </section>
        <fieldset disabled={!!pending} className="as-energy-controls">
        {subMode === "absorption" ? (
          <div className="flex flex-col gap-2.5">
            {sendResult?.outcome === "ionization" ? (
              <p className="text-xs text-[var(--color-ink-soft)]"><strong className="text-[var(--color-ink)]">H{"\u207A"}</strong>{": the electron has left, so there are no energy levels left to absorb into."}</p>
            ) : (
              <p className="text-xs text-[var(--color-ink-soft)]">Electron is at <strong className="text-[var(--color-ink)]">n = {absorptionFrom}</strong>. Select a target level to see the energy required.</p>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={resetAbsorption} className="rounded-md border border-[var(--color-line)] px-2 py-1 text-[11px] font-semibold text-[var(--color-ink-soft)]">{sendResult?.outcome === "ionization" ? "New hydrogen atom (n = 1)" : "Reset to n = 1"}</button>
              {absorptionFrom > 1 && sendResult?.outcome !== "ionization" && (
                <button type="button" onClick={relaxAbsorption} className="rounded-md border border-[var(--color-line)] px-2 py-1 text-[11px] font-semibold text-[var(--color-ink-soft)]">Let the electron fall back to n = 1</button>
              )}
            </div>

            <div className="flex flex-wrap gap-1">
              {sendResult?.outcome !== "ionization" && upwardOptions.map((t) => (
                <button key={t.toLevel} type="button" onClick={() => handleSelectTarget(t.toLevel)} aria-pressed={targetLevel === t.toLevel} className={`rounded-md px-2 py-1 text-[10px] font-medium ${targetLevel === t.toLevel ? "border border-[var(--color-indigo)] bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]" : "border border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>
                  {t.toLevel === Infinity ? `n${absorptionFrom}\u2192\u221E (ionization)` : `n${absorptionFrom}\u2192${t.toLevel}`}
                </button>
              ))}
            </div>

            {targetLevel != null && sendResult?.outcome !== "ionization" && (
              <div className="rounded-lg bg-[var(--color-paper)] p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-ink-faint)]">Selected transition</p>
                <p className="text-sm font-bold text-[var(--color-ink)]">{"n = "}{absorptionFrom}{" \u2192 n = "}{targetLevel === Infinity ? "\u221E" : targetLevel}</p>
                {targetLevel === Infinity ? (
                  <p className="mt-1 text-xs text-[var(--color-ink-soft)]">{"Ionization threshold: "}<strong>{ionizationEv.toFixed(2)} eV</strong></p>
                ) : (
                  <>
                    <p className="mt-1 text-xs text-[var(--color-ink-soft)]">{"\u0394E = "}<strong>{selectedTarget.deltaEv.toFixed(2)} eV</strong></p>
                    <p className="text-[11px] text-[var(--color-ink-faint)]">{"\u03BB = "}{selectedTarget.wavelengthNm.toFixed(1)}{" nm \u2022 f = "}{(wavelengthNmToFrequencyHz(selectedTarget.wavelengthNm) / 1e15).toFixed(2)}{"\u00D710\u00B9\u2075 Hz"}</p>
                  </>
                )}
              </div>
            )}

            {targetLevel != null && sendResult?.outcome !== "ionization" && (
              <>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-[var(--color-ink)]">Photon energy</span>
                  <input type="range" min={(selectedTarget?.deltaEv ?? ionizationEv) * 0.5} max={(selectedTarget?.deltaEv ?? ionizationEv) * 1.6} step="0.01" value={photonEnergy ?? 0} onChange={(e) => { setPhotonEnergy(Number(e.target.value)); setSendResult(null); }} aria-label="Photon energy in electron-volts" />
                  <span className="text-[11px] text-[var(--color-ink-soft)]">{photonEnergy?.toFixed(2)} eV · {energyEvToWavelengthNm(photonEnergy)?.toFixed(1)} nm</span>
                  <span className="flex flex-wrap gap-1.5">
                    <button type="button" data-testid="as-below-gap" className="as-tool" onClick={()=>{setPhotonEnergy((selectedTarget?.deltaEv??ionizationEv)*.9);setSendResult(null)}}>Try 90%</button>
                    <button type="button" data-testid="as-exact-gap" className="as-tool" onClick={()=>{setPhotonEnergy(selectedTarget?.deltaEv??ionizationEv);setSendResult(null)}}>Match ΔE exactly</button>
                  </span>
                  {(() => {
                    const lo = (selectedTarget?.deltaEv ?? ionizationEv) * 0.5, hi = (selectedTarget?.deltaEv ?? ionizationEv) * 1.6;
                    const pct = (v) => `${((v - lo) / (hi - lo)) * 100}%`;
                    const marks = [];
                    if (selectedTarget) marks.push({ v: selectedTarget.deltaEv, t: `\u0394E ${selectedTarget.deltaEv.toFixed(2)}` });
                    if (ionizationEv > lo && ionizationEv < hi && targetLevel !== Infinity) marks.push({ v: ionizationEv, t: `ionisation ${ionizationEv.toFixed(2)}` });
                    return (
                      <span className="relative block h-7" aria-hidden="true">
                        {marks.map((m) => (
                          <span key={m.t} className="absolute top-0 text-[9px] text-[var(--color-ink-soft)]" style={{ left: pct(m.v), transform: "translateX(-50%)", whiteSpace: "nowrap" }}>
                            <span className="mx-auto block h-1.5 w-px bg-[var(--color-ink-soft)]" />{m.t} eV
                          </span>
                        ))}
                      </span>
                    );
                  })()}
                  <span className="text-[10px] text-[var(--color-ink-faint)]">{`A photon is absorbed only if its energy matches a gap to within ${ABSORPTION_TOLERANCE_PERCENT}%, or exceeds the ionisation energy.`}</span>
                </label>

                <div className="flex items-center gap-2">
                  <button type="button" data-testid="as-send" onClick={handleSendPhoton} className="rounded-md bg-[var(--color-action-indigo)] px-3 py-1.5 text-xs font-semibold text-white">
                    Send Photon
                  </button>
                  <span className="text-xs text-[var(--color-ink-soft)]">{pending?"Photon travelling…":"Send the current photon"}</span>
                </div>
              </>
            )}

            {sendResult && (
              <div className="rounded-lg p-2.5" data-testid="as-result" data-outcome={sendResult.outcome} role="status" aria-live="polite" style={{ backgroundColor: sendResult.outcome !== "none" ? "var(--color-teal-soft)" : "var(--color-coral-soft)" }}>
                {sendResult.outcome === "bound" && (
                  <>
                    <p className="text-sm font-bold text-[var(--color-teal)]">ABSORBED</p>
                    {sendResult.otherThanTarget != null && <p className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{`Not the selected target (n = ${sendResult.otherThanTarget}): this photon's energy matches the n = ${sendResult.fromLevel} \u2192 ${sendResult.toLevel} gap, so that is the transition that happens.`}</p>}
                    <p className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{"n = "}{sendResult.fromLevel}{" \u2192 n = "}{sendResult.toLevel}{" \u2022 \u0394E = "}{sendResult.deltaEv.toFixed(2)}{" eV"}</p>
                    <div className="mt-1.5">
                      <MiniSpectrumStrip wavelengthNm={sendResult.wavelengthNm} />
                    </div>
                  </>
                )}
                {sendResult.outcome === "relaxed" && (
                  <>
                    <p className="text-sm font-bold text-[var(--color-teal)]">EMITTED</p>
                    <p className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{"One possible route from n = " + sendResult.fromLevel + " (single steps): " + sendResult.steps.map((s) => `n${s.from}\u2192${s.to} ${s.wavelengthNm.toFixed(1)} nm`).join(", ") + "."}</p>
                  </>
                )}
                {sendResult.outcome === "ionization" && (
                  <>
                    <p className="text-sm font-bold text-[var(--color-teal)]">IONIZED</p>
                    <p className="mt-1 text-[11px] text-[var(--color-ink-faint)]">The electron leaves the atom entirely. Any photon energy above the ionization threshold becomes kinetic energy of the freed electron.</p>
                    <div className="mt-1.5 grid grid-cols-1 gap-0.5 text-xs text-[var(--color-ink-soft)] sm:grid-cols-3">
                      <p><strong className="text-[var(--color-ink)]">Photon energy</strong><br />{sendResult.energy.toFixed(2)} eV</p>
                      <p><strong className="text-[var(--color-ink)]">Ionization energy</strong><br />{sendResult.thresholdEv.toFixed(2)} eV</p>
                      <p><strong className="text-[var(--color-ink)]">Electron KE</strong><br />{sendResult.excessKeEv.toFixed(2)} eV</p>
                    </div>
                  </>
                )}
                {sendResult.outcome === "none" && (
                  <>
                    <p className="text-sm font-bold text-[var(--color-coral)]">NOT ABSORBED</p>
                    <p className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{"Photon: "}{sendResult.energy?.toFixed(2)}{" eV \u2022 required: "}{sendResult.requiredEv.toFixed(2)}{" eV. It is "}{Math.abs(sendResult.offsetPercent).toFixed(1)}{"% "}{sendResult.offsetPercent < 0 ? "below" : "above"}{" the gap (tolerance "}{ABSORPTION_TOLERANCE_PERCENT}{"%), and no other gap matches \u2014 the photon passes through."}</p>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[var(--color-ink)]">Initial level</span>
              <select value={emissionFrom} aria-label="Initial emission level" onChange={(e) => { setEmitted(false);const n = Number(e.target.value); setEmissionFrom(n); const opts = availableDownwardTransitions(n); if (!opts.find((o) => o.toLevel === emissionTo)) setEmissionTo(opts[0]?.toLevel ?? 1); }} className="rounded-md border border-[var(--color-line)] px-2 py-1">
                {Array.from({ length: MAX_LEVEL - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>n = {n}</option>)}
              </select>
              <span className="font-semibold text-[var(--color-ink)]">Final level</span>
              <select value={emissionTo} aria-label="Final emission level" onChange={(e) => {setEmitted(false);setEmissionTo(Number(e.target.value));}} className="rounded-md border border-[var(--color-line)] px-2 py-1">
                {downwardOptions.map((t) => <option key={t.toLevel} value={t.toLevel}>n = {t.toLevel}</option>)}
              </select>
            </div>

            {emissionTransition && (
              <>
                <div className="rounded-lg bg-[var(--color-paper)] p-2.5 text-xs text-[var(--color-ink-soft)]">
                  <p><strong className="text-[var(--color-ink)]">{"\u0394E = "}</strong>{emissionTransition.deltaEv.toFixed(2)} eV</p>
                  <p><strong className="text-[var(--color-ink)]">{"\u03BB = "}</strong>{emissionTransition.wavelengthNm.toFixed(1)} nm</p>
                  <p><strong className="text-[var(--color-ink)]">Region: </strong>{regionLabel(classifyRegion(emissionTransition.wavelengthNm))}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" data-testid="as-emit" className="as-tool" onClick={()=>{setEmitted(false);setRunId(r=>r+1);setPending({outcome:"emitted",energy:emissionTransition.deltaEv});}}>{emitted?"Replay emission":"Release photon"}</button>
                  <span role="status" className="text-xs text-[var(--color-ink-soft)]">{pending?"Releasing photon…":emitted?`Electron at n = ${emissionTo}`:`Electron at n = ${emissionFrom}`}</span>
                </div>
                <MiniSpectrumStrip wavelengthNm={emissionTransition.wavelengthNm} mode="emission" />
              </>
            )}
          </div>
        )}
        </fieldset>
      </div>
    </div>
  );
}
