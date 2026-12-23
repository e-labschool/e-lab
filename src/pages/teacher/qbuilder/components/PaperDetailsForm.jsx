import { useId } from "react";
import { useQBuilder } from "../context/QBuilderContext.jsx";

export default function PaperDetailsForm() {
  const { draft, draftTotalMarks, updateDraftDetails } = useQBuilder();
  const { details } = draft;
  const prefix = useId();
  const fields = [
    ["schoolName","School name","text","School name"],
    ["assessmentTitle","Assessment title","text","e.g. Term 1 assessment"],
    ["subject","Subject","text","Chemistry"],
    ["classGrade","Class / grade","text","e.g. DP2"],
    ["date","Date","date",""],
    ["duration","Duration","text","e.g. 60 minutes"],
  ];
  return (
    <section className="qb-panel">
      <h2 className="qb-section-title">Paper details</h2>
      <div className="qb-field-grid">
        {fields.map(([name,label,type,placeholder]) => <div key={name}>
          <label htmlFor={prefix+name}>{label}</label>
          <input id={prefix+name} type={type} value={details[name] ?? ""} onChange={(e)=>updateDraftDetails({[name]:e.target.value})} placeholder={placeholder}/>
        </div>)}
        <div>
          <label htmlFor={prefix+"maxMarks"}>Maximum marks</label>
          <input id={prefix+"maxMarks"} type="number" min={0} value={details.maxMarks === "" ? draftTotalMarks : details.maxMarks} onChange={(e)=>updateDraftDetails({maxMarks:e.target.value})}/>
          <button type="button" className="mt-2 text-xs font-semibold text-[var(--color-indigo)]" onClick={()=>updateDraftDetails({maxMarks:""})}>Use question total ({draftTotalMarks})</button>
        </div>
        <div className="qb-field-wide">
          <label htmlFor={prefix+"instructions"}>Instructions</label>
          <textarea id={prefix+"instructions"} value={details.instructions ?? ""} onChange={(e)=>updateDraftDetails({instructions:e.target.value})} rows={5}/>
        </div>
      </div>
    </section>
  );
}
