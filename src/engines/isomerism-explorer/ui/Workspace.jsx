import { useState } from "react";
import { ChevronDown, ChevronUp, Eye } from "lucide-react";
import { Btn } from "./parts.jsx";

/** Toolbar (contextual) + stage + comparison table (collapsible) + guiding question / Reveal conclusion.  Every investigation fills the slots. */
export default function Workspace({ toolbar, stage, table, question, conclusion, revealed, setRevealed, extra, present }) {
  const [tableOpen, setTableOpen] = useState(true);
  return (
    <section className="iso-work" data-testid="workspace">
      {toolbar && <div className="iso-toolbar" role="toolbar" aria-label="Investigation controls" data-testid="toolbar">{toolbar}</div>}
      <div className="iso-stagearea">{stage}</div>
      {table && !present && (<div className={"iso-tablezone" + (tableOpen ? "" : " is-closed")}>
        <button type="button" className="iso-tabletoggle" aria-expanded={tableOpen} onClick={() => setTableOpen(!tableOpen)} data-testid="table-toggle">{tableOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />} Comparison table</button>
        {tableOpen && table}</div>)}
      <div className="iso-foot">
        {question && <p className="iso-question" data-testid="question">{question}</p>}
        {extra}
        {conclusion && <Btn icon={Eye} on={revealed} onClick={() => setRevealed(!revealed)} testId="reveal">{revealed ? "Hide conclusion" : "Reveal conclusion"}</Btn>}
      </div>
      {conclusion && revealed && <div className="iso-conclusion" role="region" aria-label="Conclusion" data-testid="conclusion">{conclusion}</div>}
    </section>);
}
