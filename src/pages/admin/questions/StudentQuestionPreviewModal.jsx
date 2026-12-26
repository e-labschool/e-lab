import { useState } from "react";
import { supabase } from "../../../lib/supabaseClient.js";
import AssessmentReview from "../../../components/answer/AssessmentReview.jsx";
import { X } from "lucide-react";
import { splitStimulus, withAnswerSettings } from "../../../lib/answerSpec.js";
import QuestionRenderer from "../../student/solve/QuestionRenderer.jsx";

function parseStructured(value) {
  if (!value) return null;
  if (Array.isArray(value) || typeof value === "object") return value;
  try { return JSON.parse(value); } catch { return null; }
}

function toRenderableQuestion(source) {
  const carrier = source.answerSettings ? withAnswerSettings(null, source.answerSettings) : null;
  const fromDb = splitStimulus(source.visual_data);
  return {
    answerSpec: carrier?.answerSpec ?? fromDb.answerSpec, answerUnit: carrier?.answerUnit ?? fromDb.answerUnit,
    id: source.id,
    marks: Number(source.marks) || 0,
    questionType: source.questionType ?? source.question_type,
    questionText: source.questionText ?? source.questionContent ?? source.question_content ?? "",
    stimulus: source.stimulus ?? source.visualData ?? fromDb.stimulus ?? null,
    parts: parseStructured(source.parts),
    options: parseStructured(source.options),
  };
}

export default function StudentQuestionPreviewModal({ question, onClose, tryMode=false }) {
  const [answer,setAnswer]=useState(null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[trial,setTrial]=useState(0);
  const renderable = toRenderableQuestion(question);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-paper-raised)] px-5 py-3">
          <div>
            <p className="text-sm font-semibold text-[var(--color-ink)]">{tryMode?"Try as student":"Student Preview"}</p>
            <p className="text-xs text-[var(--color-ink-faint)]">Student-facing content only — no answer key, markscheme or explanation.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close preview" className="rounded-md p-1.5 text-[var(--color-ink-faint)] hover:bg-[var(--color-line)]/30 hover:text-[var(--color-ink)]"><X size={18} /></button>
        </div>
        <div className="p-6">
          <QuestionRenderer key={trial} question={renderable} questionNumber={1} answer={answer} onAnswer={result?()=>{}:setAnswer} onFocusInput={() => {}} />
          {tryMode&&!result&&<button type="button" disabled={busy} className="mt-4 rounded-md bg-[var(--color-indigo)] px-4 py-2 text-sm text-white" onClick={async()=>{setBusy(true);setError("");try{const {data,error}=await supabase.rpc("elab_try_question",{p_question_id:question.id,p_answer:answer});if(error)throw error;setResult(data);}catch(e){setError(e.message);}finally{setBusy(false);}}}>{busy?"Marking…":"Submit test answer"}</button>}
          {tryMode&&result&&<div className="mt-4"><p className="mb-3 text-sm font-semibold">Test result — {result.marks_awarded??"Pending"}/{result.marks_possible} · Not saved to Progress</p><AssessmentReview row={{...result,student_answer:answer}} question={{...renderable,correctAnswerData:result.correct_answer_data,markscheme:result.markscheme,explanation:result.explanation}}/><button type="button" className="mt-3 text-sm text-[var(--color-indigo)]" onClick={()=>{setResult(null);setAnswer(null);setTrial(t=>t+1);}}>Try again</button></div>}
          {error&&<p role="alert" className="mt-2 text-xs text-[var(--color-coral)]">{error}</p>}
        </div>
      </div>
    </div>
  );
}
