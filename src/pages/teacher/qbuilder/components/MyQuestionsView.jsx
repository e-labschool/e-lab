import { useMemo, useState } from "react";
import { FilePlus, Search, X } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import QuestionCard from "./QuestionCard.jsx";
import QuestionPreviewModal from "./QuestionPreviewModal.jsx";
import EmptyStatePanel from "../../../../components/ui/EmptyStatePanel.jsx";
import Button from "../../../../components/ui/Button.jsx";

export default function MyQuestionsView({ onEdit, onCreate }) {
  const { myQuestions,isInDraft,addToDraft,deleteMyQuestion,paperReady,paperBusy }=useQBuilder();
  const [previewQuestion,setPreviewQuestion]=useState(null);
  const [search,setSearch]=useState("");
  const filtered=useMemo(()=>myQuestions.filter(q=>`${q.questionText??""} ${q.topic??""} ${q.subtopic??""} ${q.topicCode??""}`.toLowerCase().includes(search.trim().toLowerCase())),[myQuestions,search]);
  if(!myQuestions.length) return <div className="grid gap-4"><EmptyStatePanel icon={FilePlus} title="No custom questions yet" description="Questions you create or edit as copies from the Question Bank appear here."/><div className="text-center"><Button onClick={onCreate}>Create question</Button></div></div>;
  return (
    <section>
      <div className="qb-bank-top"><div className="qb-search max-w-md"><Search size={17}/><input type="search" aria-label="Search my questions" placeholder="Search my questions" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button className="qb-icon-button" type="button" aria-label="Clear search" onClick={()=>setSearch("")}><X size={15}/></button>}</div></div>
      <p className="qb-summaryline" role="status">{filtered.length} {filtered.length===1?"question":"questions"}</p>
      {filtered.length ? <div className="qb-result-grid">{filtered.map(question=><QuestionCard key={question.id} question={question} inDraft={isInDraft(question.id)} addDisabled={!paperReady||!!paperBusy}
        onPreview={()=>setPreviewQuestion(question)} onAddToPaper={()=>addToDraft(question)} onEdit={()=>onEdit(question)} onDelete={()=>{if(window.confirm("Delete this personal question? Existing saved paper snapshots are retained."))deleteMyQuestion(question.id);}}/>)}</div> : <EmptyStatePanel icon={Search} title="No matching questions" description="Try a different search."/>}
      <QuestionPreviewModal question={previewQuestion} onClose={()=>setPreviewQuestion(null)} onAddToPaper={previewQuestion?()=>addToDraft(previewQuestion):null} inDraft={!!previewQuestion&&isInDraft(previewQuestion.id)} addDisabled={!paperReady||!!paperBusy}/>
    </section>
  );
}
