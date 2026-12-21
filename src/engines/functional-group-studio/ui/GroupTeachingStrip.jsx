import { useMemo } from "react";
import { seriesEvidence } from "../lib/seriesEvidence.js";
import { groupSummary } from "../lib/describe.js";

export default function GroupTeachingStrip({ cls, params, related, d, groups, onGroups, onMember }) {
  const evidence = useMemo(() => related ? null : seriesEvidence(cls,params), [cls,JSON.stringify(params),related]);
  if (!d) return null;
  return <div className="fg-teaching-strip" data-testid="fg-teaching-strip">
    <div className="fg-teaching-identity"><b>{d.formulaUnicode}</b><span>{groupSummary(d)}</span></div>
    {evidence && <div className="fg-teaching-series" data-testid="fg-series-evidence">
      <span>{evidence.here.formulaUnicode}</span><strong>{evidence.direction===1 ? "+ CH₂" : "− CH₂"}</strong><span>{evidence.there.formulaUnicode}</span>
      <button type="button" className="fg-btn" data-testid="fg-series-member" onClick={() => onMember(evidence.nextParams)}>{evidence.direction===1 ? "Next member" : "Previous member"}</button>
      <span className="fg-series-same">Same group type</span>
    </div>}
    {d.groups.length>0 && <button type="button" className="fg-btn" aria-pressed={groups} data-testid="fg-quick-highlight" onClick={onGroups}>{groups ? "Hide group highlight" : "Highlight group"}</button>}
  </div>;
}
