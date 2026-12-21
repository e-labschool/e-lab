import { useId } from "react";
import { ionLabel, metalById, sheCell } from "../electrochem-shared/data.js";
import { Bubbles } from "../electrochem-shared/ui.jsx";
import { test, SOL_COL, DEPOSIT, DEPOSIT_WORDS, acidClass, ACID_NOTES } from "./model.js";

export const exchangeCounts = (stripId, ionId) => {
  const r = test(stripId, ionId);
  return !r.react ? { released: 0, deposited: 0, electrons: 0 } : { released: r.cell.nA, deposited: r.cell.nC, electrons: r.cell.n };
};
function Particles({ count, label, colour, caption }) {
  return <div className="dl-particle-group"><div className="dl-particles">{Array.from({length: count}, (_,i) => <span key={i} style={{"--particle":colour}}>{label}</span>)}</div><b>{caption}</b></div>;
}
export function FocusedExperiment({ tab, stripId, ionId, phase, reduced, acidOn, showEvidence, showEquation, showObservation = showEvidence }) {
  const salt = tab === "salt";
  const metal = metalById(stripId);
  const ion = salt ? metalById(ionId) : null;
  const r = salt ? test(stripId, ionId) : null;
  const acid = salt ? null : acidClass(stripId);
  const canReact = salt ? r.react : acid.reacts;
  const contact = salt ? phase > 0 : acidOn;
  const reacted = salt ? phase === 2 : acidOn;
  const visible = canReact && contact && showObservation;
  const xi = visible ? (reacted ? 1 : .35) : 0;
  const id = useId().replace(/[^a-zA-Z0-9]/g,"");
  const acidCell = salt ? null : sheCell(stripId);
  const counts = salt ? exchangeCounts(stripId,ionId) : acid.reacts ? {released: acidCell.n / metal.z, deposited: acidCell.n / 2, electrons: acidCell.n} : {released:0,deposited:0,electrons:0};
  const baseCol = salt ? SOL_COL[ionId] : "#dbeafe";
  const evidence = !contact ? "Predict what will happen when the strip touches the solution." : !showObservation ? "Observe the selected tube before revealing the explanation." : !canReact ? (r?.same ? "Same metal: no net displacement." : salt ? "No net displacement is predicted under standard conditions." : "No hydrogen evolution is predicted under standard conditions.") : salt ? (reacted ? DEPOSIT_WORDS[ionId] : "A metal deposit begins to appear on the strip.") : "Hydrogen gas is produced in the idealised reaction.";
  return <div className="dl-focus-stage" data-testid="focused-experiment" data-phase={phase} data-react={canReact ? "1" : "0"}>
    <div className="dl-macro">
      <h3>{metal.sym} {salt ? `in ${ion.salt}(aq)` : "in dilute HCl"}</h3>
      <svg viewBox="0 -35 340 375" role="img" aria-label={`${metal.sym} strip ${contact ? "in contact with" : "above"} solution`} className="dl-beaker">
        <defs><linearGradient id={`strip${id}`}><stop stopColor={metal.metal}/><stop offset=".45" stopColor="#e2e8f0"/><stop offset="1" stopColor={metal.metal}/></linearGradient><linearGradient id={`glass${id}`}><stop stopColor="#9dc8e4" stopOpacity=".44"/><stop offset=".22" stopColor="#fff" stopOpacity=".12"/><stop offset=".84" stopColor="#fff" stopOpacity=".05"/><stop offset="1" stopColor="#8fb4d3" stopOpacity=".44"/></linearGradient><clipPath id={`tube${id}`}><path d="M70 108 V282 Q70 306 95 306 H245 Q270 306 270 282 V108 Z"/></clipPath></defs>
        <ellipse cx="170" cy="317" rx="117" ry="10" fill="#64748b" opacity=".2"/>
        <path d="M70 108 V282 Q70 306 95 306 H245 Q270 306 270 282 V108" fill={`url(#glass${id})`} stroke="var(--ec-glassline)" strokeWidth="4"/>
        {(salt || acidOn) && <g clipPath={`url(#tube${id})`}><rect x="70" y="176" width="200" height="140" fill={baseCol} opacity=".9"/><rect x="70" y="176" width="200" height="140" fill={salt ? SOL_COL[stripId] : baseCol} opacity={xi*.86}/><ellipse cx="170" cy="176" rx="100" ry="9" fill={baseCol} opacity=".5" stroke="#fafafa" strokeWidth="2"/></g>}
        <g transform={`translate(0 ${contact ? 0 : -132})`} style={{transition:reduced?"none":"transform .6s ease"}}><rect x="151" y="117" width={38-xi*8} height="175" rx="5" fill={`url(#strip${id})`} stroke="#475569" strokeWidth="1.5"/>
          {salt && xi>0 && Array.from({length:12},(_,i)=><circle key={i} cx={i%2?153:185-xi*8} cy={190+Math.floor(i/2)*16} r={5+xi*3} fill={DEPOSIT[ionId]} stroke="#475569" strokeWidth=".8" opacity={.5+xi*.5}/>)}</g>
        {!salt && visible && <Bubbles x={173} y0={288} y1={177} on n={acid.bubbles} spread={32} reduced={reduced} size={5} speed={acid.speed}/>}
        <ellipse cx="170" cy="108" rx="100" ry="11" fill="none" stroke="var(--ec-glassline)" strokeWidth="3"/>
        <path d="M82 122 V280 Q82 292 96 292" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".55" fill="none"/>
      </svg>
      <p data-testid="focused-evidence">{evidence}</p>{!salt && contact && showEvidence && ACID_NOTES[stripId] && <small className="dl-acid-note">{ACID_NOTES[stripId]}</small>}
    </div>
    <section className="dl-micro" aria-label="Particle accounting">
      <h3>At the particle level</h3>
      {!contact || !showEvidence ? <div className="dl-particle-flow"><Particles count={1} label={metal.sym} colour={metal.metal} caption="Solid metal"/><span className="rb-arrow">+</span><Particles count={1} label={salt ? ionLabel(ion.sym,ion.z) : "H⁺"} colour={baseCol} caption="Ions in solution"/></div>
      : canReact ? <>
        <div className="dl-micro-step"><span className="dl-micro-label">Oxidation</span><div className="dl-particle-flow"><Particles count={counts.released} label={metal.sym} colour={metal.metal} caption="Metal atoms"/><span className="rb-arrow">→</span><Particles count={counts.released} label={ionLabel(metal.sym,metal.z)} colour={SOL_COL[stripId]} caption="Metal ions"/></div></div>
        <div className="dl-electron-transfer" data-testid="focused-electrons">{counts.electrons} e⁻ lost = {counts.electrons} e⁻ gained</div>
        <div className="dl-micro-step"><span className="dl-micro-label">Reduction</span><div className="dl-particle-flow"><Particles count={salt ? counts.deposited : counts.electrons} label={salt ? ionLabel(ion.sym,ion.z) : "H⁺"} colour={baseCol} caption="Ions"/><span className="rb-arrow">→</span><Particles count={counts.deposited} label={salt ? ion.sym : "H₂"} colour={salt ? DEPOSIT[ionId] : "#e0f2fe"} caption={salt ? "Metal deposit" : "Gas molecules"}/></div></div>
        {showEquation && <strong className="dl-net" data-testid="focused-net">{salt ? r.cell.overall : acid.eq}</strong>}
      </> : <p>The metal atoms and dissolved ions remain unchanged in this idealised test.</p>}
      <small>One stoichiometric reaction set; spectator ions omitted. Animation is schematic, not a measured rate.</small>
    </section>
  </div>;
}
