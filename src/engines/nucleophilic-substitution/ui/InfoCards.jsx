import { useState } from "react";
import { X } from "lucide-react";
import { relativeRate, rateLaw, rateOrder, TAKEAWAYS } from "../lib/kinetics.js";
import { expectedArrows } from "../lib/arrows.js";
import { stageEquation } from "../lib/text.js";
import { stepIndexAt, localT } from "../lib/geometry.js";
import { orbitalLobes, PHASE_COLORS, ORBITAL_LABELS } from "../lib/orbitals.js";
import { challengesFor } from "../lib/challenges.js";
import { simulateAttacks, SHIELD_LEVELS, STABILITY, STABILITY_NOTES } from "../lib/shielding.js";
import { Btn } from "./parts.jsx";
import { useCtl } from "./Workspace.jsx";

// Optional floating cards (Options menu): Kinetics, Takeaways, 2D mechanism.  They read the reaction state and never change it (closing a card never resets anything).
const Card = ({ title, onClose, children, testId }) => (<aside className="ns-card" data-testid={testId} aria-label={title}><header><b>{title}</b><button type="button" className="ns-x" onClick={onClose} aria-label={`Close ${title}`}><X size={14} /></button></header>{children}</aside>);

export function Kinetics({ ctl, onClose }) {
  const mech = ctl.sys.mech; const [rx, setRx] = useState(1); const [nu, setNu] = useState(1); const r = relativeRate(mech, { rx, nu });
  const Step = ({ label, v, set, id }) => (<div className="ns-kin"><span>{label}</span><span role="group" aria-label={label}>{[1, 2, 3].map((n) => <Btn key={n} on={v === n} onClick={() => set(n)} testId={`kin-${id}-${n}`} className="ns-mini">×{n}</Btn>)}</span></div>);
  return (<Card title="Kinetics (relative rates)" onClose={onClose} testId="ns-kinetics">
    <p className="ns-law"><b data-testid="kin-law">{rateLaw(mech)}</b><br /><small>{rateOrder(mech)}</small></p>
    <Step label="Substrate concentration" v={rx} set={setRx} id="rx" /><Step label="Nucleophile concentration" v={nu} set={setNu} id="nu" />
    <p className="ns-rate">Relative initial rate: <b data-testid="kin-rate">×{r}</b> <small>(compared with ×1 for both; k is not given a value)</small></p>
    {mech === "sn1" && nu !== 1 && <p className="ns-fine">Changing the nucleophile concentration does not change the rate: the nucleophile is not involved in the slow step.</p>}
  </Card>);
}
export function Takeaways({ ctl, onClose }) { const t = TAKEAWAYS[ctl.sys.mech]; return (<Card title="Key takeaways" onClose={onClose} testId="ns-takeaways"><ul>{t.map((x) => <li key={x}>{x}</li>)}</ul></Card>); }
export function Mechanism2D({ ctl, onClose }) {
  useCtl(ctl); const sys = ctl.sys; const path = ctl.path; const k = Math.min(stepIndexAt(path, ctl.xi), path.N - 1); const t = localT(path, ctl.xi, k); const done = ctl.xi >= path.N - 1e-9; const arrows = expectedArrows(sys, path, k);
  return (<Card title="2D mechanism (follows the stage)" onClose={onClose} testId="ns-mech2d">
    <p className="ns-eq2d" data-testid="ns-mech2d-eq"><span>{stageEquation(sys, k)}</span> <b aria-hidden="true">→</b> <span>{stageEquation(sys, k + 1)}</span></p>
    <p className="ns-fine">Step {k + 1} of {path.N}{done ? " (complete)" : t > 0.001 ? " (in progress)" : ""}. Curved arrows show electron movement:</p>
    <ul data-testid="ns-mech2d-arrows">{arrows.map((a) => <li key={a.id}>{a.text}</li>)}</ul></Card>);
}

export function Orbitals({ ctl, view, onChange, onClose }) {
  useCtl(ctl); const o = orbitalLobes(ctl.sys, ctl.path, ctl.xi, ctl.frame.coords); const kinds = [...new Set(o.lobes.map((l) => l.orbital))]; const op = view.current.orbOpacity ?? 0.4;
  return (<Card title="Orbitals (qualitative sketch)" onClose={onClose} testId="ns-orbitals">
    {kinds.length ? <ul data-testid="ns-orbital-list">{kinds.map((k) => <li key={k}>{ORBITAL_LABELS[k]}</li>)}</ul> : <p className="ns-fine">No orbital interaction to show at this point on the pathway.</p>}
    <p className="ns-legend"><span style={{ background: PHASE_COLORS.plus }} className="ns-sw" /> + phase <span style={{ background: PHASE_COLORS.minus }} className="ns-sw" /> − phase <small>(phase is a sign of the wave function, not a charge)</small></p>
    <label className="ns-opacity">Transparency <input type="range" min={0.1} max={0.8} step={0.05} value={op} onChange={(e) => onChange({ orbOpacity: Number(e.target.value) })} data-testid="orb-opacity" aria-label="Orbital opacity" /></label>
    <p className="ns-fine">Shapes are sketches, not computed orbitals.</p></Card>);
}

export function TryIt({ ctl, onClose }) {
  useCtl(ctl); const list = challengesFor(ctl.sys.mech); const [id, setId] = useState(list[0].id); const [ans, setAns] = useState(null); const [res, setRes] = useState(null); const ch = list.find((c) => c.id === id) ?? list[0];
  const pick = (i) => { setId(i); setAns(null); setRes(null); };
  return (<Card title="Try it" onClose={onClose} testId="ns-tryit">
    <label className="ns-condrow"><span>Challenge</span><select value={ch.id} onChange={(e) => pick(e.target.value)} data-testid="try-select" aria-label="Challenge">{list.map((c, n) => <option key={c.id} value={c.id}>{n + 1}. {c.prompt.split(":")[0].replace(/\.$/, "")}</option>)}</select></label>
    <p data-testid="try-prompt">{ch.prompt}</p>
    {ch.kind === "quiz" && <div className="ns-row" role="group" aria-label="Answer">{ch.choices.map((c) => <Btn key={c.id} on={ans === c.id} onClick={() => setAns(c.id)} testId={`try-ans-${c.id}`} className="ns-mini">{c.label}</Btn>)}</div>}
    <div className="ns-row"><Btn onClick={() => setRes(ch.check(ctl, { pick: ctl.lastPick, answer: ans, arrowsDone: ctl.arrowsDone }))} testId="try-check" className="ns-mini">Check</Btn></div>
    {res && <p className={"ns-verdict is-" + (res.ok ? "ok" : "no")} role="status" data-testid="try-result">{res.msg}</p>}
  </Card>);
}
export function Faces({ ctl, onClose }) {
  const [level, setLevel] = useState("none"); const [run, setRun] = useState(null); const chiral = !!ctl.example.chiral;
  return (<Card title="Which face attacks? (illustration)" onClose={onClose} testId="ns-faces">
    <p className="ns-fine">A toy random model: each attack picks a face. It illustrates how a shielded face could skew the products; it is not a measured ratio.</p>
    <div className="ns-row" role="group" aria-label="Face shielding">{SHIELD_LEVELS.map((l) => <Btn key={l.id} on={level === l.id} onClick={() => { setLevel(l.id); setRun(null); }} testId={`faces-${l.id}`} className="ns-mini">{l.label}</Btn>)}</div>
    <div className="ns-row"><Btn onClick={() => setRun(simulateAttacks(level, 20, 11 + (run ? run.n : 0)))} testId="faces-run" className="ns-mini">Run 20 attacks</Btn></div>
    {run && <p data-testid="faces-result">Open face: {run.lower} · other face: {run.upper}.{chiral ? " For this chiral substrate the two faces give the two enantiomers." : " This substrate is achiral, so both faces give the same product."}</p>}
    <p className="ns-fine">Equal faces give a mixture that is close to even only on average; a small run can look uneven by chance.</p></Card>);
}
export function Stability({ onClose }) {
  return (<Card title="Carbocation stability (qualitative)" onClose={onClose} testId="ns-stability"><ol className="ns-stab">{[...STABILITY].reverse().map((s) => <li key={s.id}><span>{s.label}</span><span className="ns-bar" aria-hidden="true"><i style={{ width: `${25 + s.groups * 25}%` }} /></span></li>)}</ol><p className="ns-fine">Most stable at the top. The bars show ordering only.</p>{STABILITY_NOTES.map((t) => <p key={t} className="ns-fine">{t}</p>)}</Card>);
}
