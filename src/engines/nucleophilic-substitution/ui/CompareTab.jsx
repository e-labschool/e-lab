import { useEffect, useRef, useState } from "react";
import { Table2, HelpCircle } from "lucide-react";
import Workspace, { useCtl, configText } from "./Workspace.jsx";
import { Btn, Popover, Seg, Toggle } from "./parts.jsx";
import { SN1_EXAMPLES, SN2_EXAMPLES } from "../data/examples.js";
import { COMPARE_ROWS, SCENARIOS, CHOICES } from "../data/compare.js";

// COMPARE: two real workspaces (each with its OWN controller, so each can be dragged, stopped and rotated independently).  Optional synced progress moves both
// along their own coordinate by the same FRACTION of their pathway; it is a navigation aid, not a claim that the two mechanisms have matching stages.
export default function CompareTab({ getCtl, reduced, view, present, ids, setIds, startKind = "mech", startBa = null }) {
  const apiL = useRef(null); const apiR = useRef(null); const [kind, setKind] = useState(startKind); const [baId, setBaId] = useState(startBa ?? ids.sn2);
  const left = kind === "mech" ? getCtl(ids.sn2) : getCtl(baId, "before"); const right = kind === "mech" ? getCtl(ids.sn1) : getCtl(baId, "after");
  useEffect(() => { if (kind !== "ba") return; left.reset(); right.setXi(right.path.N); }, [kind, baId]); // eslint-disable-line react-hooks/exhaustive-deps const apiL = useRef(null); const apiR = useRef(null);
  useCtl(left); useCtl(right);
  const [sync, setSync] = useState(false); const [pop, setPop] = useState(null); const [q, setQ] = useState(0); const [answer, setAnswer] = useState(null);
  const frac = sync ? Math.max(left.xi / left.path.N, right.xi / right.path.N) : 0;
  const setBoth = (f) => { left.setXi(f * left.path.N); right.setXi(f * right.path.N); };
  const sc = SCENARIOS[q]; const verdict = answer ? (answer === sc.answer ? "ok" : "no") : null;
  return (
    <div className="ns-compare" data-testid="ns-compare">
      <div className="ns-cmpbar">
        <div className="ns-cmpkind" data-testid="cmp-kind"><b>{kind === "mech" ? "SN2 vs SN1" : "Before / After"}</b><Btn on={kind === "ba"} onClick={() => { setKind(kind === "ba" ? "mech" : "ba"); setSync(false); }} testId="cmp-ba" label="Before and after for one reaction (click again to return to SN2 versus SN1)">Before / After</Btn></div>
        {kind === "mech" && <Toggle checked={sync} onChange={(v) => { setSync(v); if (v) setBoth(0); }} testId="cmp-sync">Sync stage navigation</Toggle>}
        {kind === "mech" && sync && <label className="ns-slider ns-cmpslider"><span className="ns-sr">Shared progress through both mechanisms</span><input type="range" min={0} max={1} step={0.005} value={frac} onChange={(e) => setBoth(Number(e.target.value))} aria-label="Shared progress through both mechanisms" data-testid="cmp-xi" /></label>}
        {kind === "ba" && <select value={baId} onChange={(e) => setBaId(e.target.value)} aria-label="Reaction to compare before and after" data-testid="cmp-ba-example">{[...SN2_EXAMPLES, ...SN1_EXAMPLES].map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select>}
        <span className="ns-spacer" />
        <div className="ns-menuwrap"><Btn icon={Table2} on={pop === "table"} onClick={() => setPop(pop === "table" ? null : "table")} testId="cmp-table-btn" label="Comparison table">Comparison table</Btn>
          {pop === "table" && (<Popover title="SN2 and SN1 compared (qualitative)" onClose={() => setPop(null)} testId="cmp-table" className="ns-cmptable"><table><thead><tr><th scope="col">Feature</th><th scope="col">SN2</th><th scope="col">SN1</th></tr></thead><tbody>{COMPARE_ROWS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody></table></Popover>)}</div>
        <div className="ns-menuwrap"><Btn icon={HelpCircle} on={pop === "predict"} onClick={() => setPop(pop === "predict" ? null : "predict")} testId="cmp-predict-btn" label="Predict the mechanism">Predict the mechanism</Btn>
          {pop === "predict" && (<Popover title="Predict the mechanism" onClose={() => setPop(null)} testId="cmp-predict" className="ns-predict">
            <p className="ns-q" data-testid="cmp-q"><b>{sc.substrate}</b> reacts with <b>{sc.nuc}</b> in <b>{sc.solvent}</b>. Which substitution mechanism is the better description?</p>
            <div className="ns-row" role="group" aria-label="Your prediction">{CHOICES.map((c) => <Btn key={c.id} on={answer === c.id} onClick={() => setAnswer(c.id)} testId={`cmp-choice-${c.id}`}>{c.label}</Btn>)}</div>
            {answer && <p className={"ns-verdict is-" + verdict} role="status" data-testid="cmp-verdict"><b>{verdict === "ok" ? "That matches the usual reasoning." : "Not quite."}</b> {sc.why}</p>}
            <div className="ns-row"><Btn onClick={() => { setQ((q + 1) % SCENARIOS.length); setAnswer(null); }} testId="cmp-next-q">Next scenario ({q + 1}/{SCENARIOS.length})</Btn></div>
            <p className="ns-fine">Real outcomes depend on the exact conditions; this is the usual qualitative reasoning.</p></Popover>)}</div>
      </div>
      <div className="ns-cmpgrid">
        {(kind === "mech" ? [["sn2", left, apiL, SN2_EXAMPLES, "SN2: one concerted step"], ["sn1", right, apiR, SN1_EXAMPLES, "SN1: two steps"]] : [["before", left, apiL, null, "Before: reactants"], ["after", right, apiR, null, "After: products"]]).map(([k, ctl, api, list, title]) => (
          <section key={k} className="ns-cmpside" data-testid={`cmp-${k}`} aria-label={title}>
            <header><b>{title}</b>{list ? <select value={ids[k]} onChange={(e) => setIds({ ...ids, [k]: e.target.value })} aria-label={`${k.toUpperCase()} example`} data-testid={`cmp-ex-${k}`}>{list.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select> : <span className="ns-cfgline" data-testid={`cmp-cfg-${k}`}>{ctl.example.chiral ? configText(ctl) : ctl.example.label}</span>}</header>
            <Workspace key={ctl.example.id + k} ctl={ctl} view={view} stageApi={api} reduced={reduced} testId={`cmp-${k}`} present={present} hideInfo showMeasure={false} />
          </section>))}
      </div>
    </div>);
}
