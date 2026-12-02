import MolTools from "./MolTools.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Play, RotateCcw, Scissors, SlidersHorizontal, ZoomIn } from "lucide-react";
import FrsStage from "../scene/FrsStage.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import MechDrawer from "./MechDrawer.jsx";
import Tray from "./Tray.jsx";
import LearnPanel from "./LearnPanel.jsx";
import { useScene } from "./hooks.js";
import { Btn } from "./parts.jsx";
import { blank } from "../lib/presets.js";
import { fissionReactions, runReaction } from "../lib/lesson.js";
import { FISSION_TEXT, MISCONCEPTION_CARDS, MODEL_NOTE, MODEL_SHORT } from "../data/text.js";

// BOND FISSION tab.  EXPLORE: the canvas starts blank; drag a molecule from the tray; its bond shows the TWO bonding electrons at the midpoint in two colours.  Break the bond (and
// Rejoin) or drag an atom.  Homolytic: the two electrons separate, one to each atom.  Heterolytic: both go to one atom and charges appear.  LEARN: one button per kind of fission.
const EXPLORE_HINT = { homolytic: ["Drag a molecule from the tray onto the canvas. Its bond is a shared pair: two electrons, one orange and one blue.", "Each atom keeps one of the two electrons: two neutral radicals.", "Homolytic fission: one electron went to each atom."], heterolytic: ["Drag HCl, HBr or (CH₃)₃CBr from the tray onto the canvas. The bond is a shared pair: two electrons.", "Both electrons are moving to the same atom.", "Heterolytic fission: both electrons are on one atom, so it is a negative ion and the other atom a positive ion."] };

export default function FissionWorkspace({ scene, view, apiRef, reduced, fmode, molecule, present, mode, mech, onMech, fine, onFine, trayOpen, onTray }) {
  useScene(scene); const learn = mode === "learn"; const [msg, setMsg] = useState(null); const cancel = useRef(() => {});
  view.current.mode = "move"; view.current.depth = false; view.current.reduced = reduced; view.current.uv = false; view.current.locked = learn;
  const reactions = useMemo(() => fissionReactions({ homolytic: molecule.homolytic, heterolytic: molecule.second }), [molecule.homolytic, molecule.second]);
  const rxRef = useRef(reactions); rxRef.current = reactions; const [sel, setSel] = useState(-1); const [running, setRunning] = useState(false); const busy = useRef(null);
  const play = useCallback(async (i) => {
    const rx = rxRef.current[i]; if (!rx) return; setSel(i); setMsg(null); if (busy.current) { scene.tween.fast = true; await busy.current; } scene.tween.fast = false; setRunning(true);
    const p = (async () => { try { await runReaction(scene, rx, { instant: reduced }); } catch (err) { setMsg(String(err?.message ?? err)); } })(); busy.current = p; await p; if (busy.current === p) { busy.current = null; setRunning(false); }
  }, [scene, reduced]);
  const sig = `${learn}|${learn ? `${molecule.homolytic}|${molecule.second}` : ""}`;
  useEffect(() => { scene.cancelAnim(); cancel.current(); scene.tween.fast = false; scene.mechFrame = null; setSel(-1); setMsg(null); blank(scene, "fission"); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  // the tray steps aside while the Mechanism drawer is open (the 3D view needs the room) and comes back, exactly as it was, when the drawer closes
  const autoTray = useRef(false);
  useEffect(() => { if (learn) return; if (mech) { if (trayOpen) { autoTray.current = true; onTray(); } } else if (autoTray.current) { autoTray.current = false; if (!trayOpen) onTray(); } }, [mech, learn]); // eslint-disable-line react-hooks/exhaustive-deps
  // ---- Explore: break / rejoin (every molecule on the canvas) ---------------------------------------------------------------------------------------------------
  const xs = scene.cxs.map((e) => e.xi); const have = scene.cxs.length > 0; const broken = have && scene.cxs.every((e) => e.xi >= 0.999); const started = xs.some((x) => x > 0.001);
  const setAll = (v) => { scene.cxs.forEach((_, i) => scene.setXi(i, v)); };
  const playAll = (to) => { cancel.current(); scene.cancelAnim(); const froms = xs.slice(); scene.tween.run(reduced ? 0 : 1900, (k) => scene.cxs.forEach((_, i) => scene.setXi(i, froms[i] + (to - froms[i]) * k)), { instant: false }); };
  const clear = () => { cancel.current(); scene.cancelAnim(); blank(scene, "fission"); setMsg(null); };
  const prods = scene.species().map((s) => s.display).join("  ·  ");
  const phase = !started ? 0 : broken ? 2 : 1; const rx = learn && sel >= 0 ? reactions[sel] : null;
  const lastMode = scene.lastFission ?? fmode; const textMode = learn ? (rx?.id ?? fmode) : lastMode; const text = FISSION_TEXT[textMode];
  const hint = msg ?? (learn ? (rx ? "Only the chosen bond is on the canvas. Rotate it any time; Replay plays it again." : "Choose a bond on the left: only that molecule appears on the canvas.") : scene.hint?.text ?? EXPLORE_HINT[fmode][have ? phase : 0]);
  const drawerOpts = { homolytic: scene.lastFissionKeys?.homolytic ?? molecule.homolytic, heterolytic: scene.lastFissionKeys?.heterolytic ?? molecule.second };
  return (
    <div className={"fr-ws fr-fission has-left" + (learn ? " is-learn" : "") + (trayOpen || learn ? "" : " tray-closed") + (mech ? " has-drawer" : "")} data-testid="fr-fission" data-fmode={fmode} data-mode={mode} data-step={learn ? sel : ""} data-broken={broken ? "1" : "0"} data-blank={!have ? "1" : "0"}>
      {learn ? <LearnPanel title="Bond fission" reactions={reactions} sel={sel} running={running} onPick={play} />
        : <Tray scene={scene} api={apiRef} stage="fission" opts={{}} open={trayOpen} onToggle={() => { autoTray.current = false; onTray(); }} onClear={clear} fission mode={fmode} title="Molecules" />}
      <div className="fr-stagewrap">
        <div className="fr-stagebar"><div className="fr-chip" data-testid="fr-stage-label"><b>{text ? text.title : "Bond fission"}</b> <span>{text ? text.example : "Homolytic: Cl₂ → 2Cl•   ·   Heterolytic: HCl → H⁺ + Cl⁻"}</span></div></div>
        <FrsStage scene={scene} view={view} apiRef={apiRef} testId="fr-stage" reduced={reduced} fit={{ radius: 1.5, halfW: 4.6 }}>
          <div className="fr-elegend" data-testid="fr-elegend" aria-label="The two bonding electrons are drawn in two colours"><span className="fr-edot e0" /><span className="fr-edot e1" /> the two bonding electrons</div>
          <ArrowLayer scene={scene} apiRef={apiRef} show={!!view.current.arrows} />
          {learn && rx && (<div className="fr-bigeq" data-testid="learn-eq"><div className="fr-bigeq-eq" data-testid="learn-equation">{rx.label}</div><p className="fr-bigeq-cap" data-testid="learn-caption">{rx.caption}</p></div>)}
          {!learn && !have && <p className="fr-blankmsg" data-testid="fr-blankmsg">Blank canvas: drag a molecule from the tray</p>}
          <button type="button" className="fr-viewreset" onClick={() => apiRef.current?.resetView()} aria-label="Reset the camera view" data-testid="cam-reset"><ZoomIn size={16} aria-hidden="true" /> Reset view</button>
          {!learn && !present && fine && (
            <div className="fr-ctl fr-fine-open" data-testid="fr-controls">
              {scene.cxs.map((e, i) => (<label className="fr-slider" key={e.cx.atoms.join()}><span className="fr-sr">Bond breaking progress {i + 1}</span>
                <input type="range" min={0} max={1} step={0.005} value={xs[i]} data-testid={`fr-xi-${i}`} aria-label="Bond breaking progress" onChange={(ev) => { cancel.current(); scene.cancelAnim(); scene.setXi(i, Number(ev.target.value)); }} /></label>))}
            </div>)}
        {!learn && !present && <MolTools scene={scene} apiRef={apiRef} />}
        </FrsStage>
        {learn ? (
          <div className="fr-learnbar" role="group" aria-label="Play the chosen bond fission" data-testid="fr-learnbar">
            <Btn icon={Play} onClick={() => play(sel >= 0 ? sel : 0)} disabled={running} label="Play the chosen reaction" testId="learn-play" className="fr-big fr-next">Play</Btn>
            <Btn icon={RotateCcw} onClick={() => play(sel)} disabled={running || sel < 0} label="Replay the chosen reaction from the start" testId="learn-replay" className="fr-big">Replay</Btn>
            <span className="fr-learncount" data-testid="learn-count" aria-live="polite">{running ? "Playing …" : sel >= 0 ? "Done" : "Choose a bond"}</span>
          </div>) : !present && (
          <div className="fr-learnbar fr-breakbar" role="group" aria-label="Break the bond">
            <Btn icon={Scissors} on={broken} onClick={() => playAll(broken ? 0 : 1)} disabled={!have} label={broken ? "Rejoin the bond" : "Break the bond"} testId="fr-break" className="fr-big fr-next">{broken ? "Rejoin the bond" : "Break the bond"}</Btn>
            <Btn icon={SlidersHorizontal} on={fine} onClick={onFine} label="Fine control: break the bond a little at a time" testId="fine-toggle" className="fr-mini">Fine control</Btn>
          </div>)}
      </div>
      {mech && <MechDrawer scene={scene} kind="fission" opts={drawerOpts} fmode={learn ? (rx?.id ?? fmode) : lastMode} onClose={onMech} follow />}
      <div className="fr-info" data-testid="fr-info">
        <p className="fr-hintline" role="status" aria-live="polite" data-testid="fr-hint">{hint}</p>
        {!present && (<>
          {text && <p className="fr-explain" data-testid="fr-explain">{text.text}</p>}
          <span data-testid="fr-species"><i>On the canvas</i> {prods || "empty"}</span>
          <details className="fr-more"><summary>More about bond fission and this model</summary><p className="fr-fine">{FISSION_TEXT.note}</p><p className="fr-fine">{MODEL_NOTE}</p></details>
          <span className="fr-fine" data-testid="fr-model-note">{MODEL_SHORT}</span>
          <details className="fr-misc"><summary>Common misconceptions</summary><ul>{MISCONCEPTION_CARDS.map((m) => <li key={m[0]}><b>{m[0]}.</b> {m[1]}</li>)}</ul></details>
        </>)}
      </div>
    </div>);
}
