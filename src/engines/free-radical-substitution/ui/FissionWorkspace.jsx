import { useEffect, useRef, useState } from "react";
import { Link2, RotateCcw } from "lucide-react";
import FrsStage from "../scene/FrsStage.jsx";
import ArrowLayer from "./ArrowLayer.jsx";
import { useScene } from "./hooks.js";
import { Btn } from "./parts.jsx";
import { buildFission } from "../lib/presets.js";
import { FISSION_TEXT, COMPARE_TABLE, MISCONCEPTION_CARDS, MODEL_NOTE } from "../data/text.js";

// BOND FISSION tab: one bond, broken a little at a time with the slider.  Homolytic | Heterolytic | Compare (both side by side; Link drives both with one slider).
export default function FissionWorkspace({ scene, view, apiRef, reduced, fmode, molecule, present }) {
  useScene(scene); const [link, setLink] = useState(true); const mol2 = molecule.second; const [, bump] = useState(0);
  const items = fmode === "compare" ? [{ key: molecule.homolytic, mode: "homolytic" }, { key: mol2, mode: "heterolytic" }] : [{ key: molecule[fmode], mode: fmode }];
  const sig = JSON.stringify(items); const built = useRef("");
  useEffect(() => { if (built.current !== sig) { built.current = sig; buildFission(scene, items); } }, [scene, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  view.current.mode = "move"; view.current.depth = false; view.current.reduced = reduced; view.current.guide = false; view.current.uv = false;
  const f = scene.frame; const xs = scene.cxs.map((e) => e.xi); const setAll = (v) => { scene.cxs.forEach((_, i) => scene.setXi(i, v)); };
  const setOne = (i, v) => { if (link && scene.cxs.length > 1) setAll(v); else scene.setXi(i, v); };
  const text = fmode === "compare" ? null : FISSION_TEXT[fmode];
  const prods = scene.species().map((s) => s.display).join("  ·  ");
  return (
    <div className="fr-ws fr-fission" data-testid="fr-fission" data-fmode={fmode}>
      <div className="fr-stagewrap">
        <FrsStage scene={scene} view={view} apiRef={apiRef} testId="fr-stage" reduced={reduced} fit={{ radius: 2.2, halfW: fmode === "compare" ? 9.5 : 4.2 }}>
          <div className="fr-stagebar"><div className="fr-chip" data-testid="fr-stage-label"><b>{text ? text.title : "Homolytic and heterolytic fission"}</b> <span>{text ? text.example : "Cl₂ → 2Cl•   ·   HCl → H⁺ + Cl⁻"}</span></div></div>
          <ArrowLayer scene={scene} apiRef={apiRef} show={!!view.current.arrows} />
          <p className="fr-hint" role="status" data-testid="fr-hint"><span>Drag an atom away, or use the slider, to break the bond a little at a time. Options: Electrons and Arrows.</span></p>
          {!present && (
            <div className="fr-ctl" data-testid="fr-controls">
              {scene.cxs.map((e, i) => (
                <label className="fr-slider" key={e.cx.atoms.join()}><span className="fr-sr">Bond breaking progress {i + 1}</span>
                  <input type="range" min={0} max={1} step={0.005} value={xs[i]} data-testid={`fr-xi-${i}`} aria-label={fmode === "compare" ? `Bond breaking, ${i === 0 ? "homolytic" : "heterolytic"} example` : "Bond breaking progress"} onChange={(ev) => setOne(i, Number(ev.target.value))} /></label>))}
              {fmode === "compare" && <Btn icon={Link2} on={link} onClick={() => setLink(!link)} label="Link: one slider moves both examples" testId="fr-link" className="fr-big">Link</Btn>}
              <Btn icon={RotateCcw} onClick={() => { built.current = ""; buildFission(scene, items); built.current = sig; bump((n) => n + 1); }} label="Reset the bond" testId="fr-reset" className="fr-big fr-reset">Reset</Btn>
            </div>)}
        </FrsStage>
      </div>
      {!present && (
        <div className="fr-info" data-testid="fr-info">
          {text ? <p className="fr-explain" data-testid="fr-explain">{text.text}</p> : (
            <table className="fr-cmptable" data-testid="fr-cmptable"><thead><tr><th /><th>Homolytic</th><th>Heterolytic</th></tr></thead><tbody>{COMPARE_TABLE.map((r) => (<tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>))}</tbody></table>)}
          <span data-testid="fr-species"><i>Species now</i> {prods}</span>
          <p className="fr-fine">{FISSION_TEXT.note}</p>
          <span className="fr-fine" data-testid="fr-model-note">{MODEL_NOTE}</span>
          <details className="fr-misc"><summary>Common misconceptions</summary><ul>{MISCONCEPTION_CARDS.map((m) => <li key={m[0]}><b>{m[0]}.</b> {m[1]}</li>)}</ul></details>
        </div>)}
    </div>);
}
