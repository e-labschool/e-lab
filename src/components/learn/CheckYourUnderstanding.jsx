import { supabase } from "../../lib/supabaseClient.js";
import AssessmentReview,{saveSelfCheck} from "../answer/AssessmentReview.jsx";
import { markedEvidence } from "../../lib/assessmentReview.js";
import { useState } from "react";
import { Lightbulb, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { submitLearnCheckAnswers } from "../../lib/learnContentService.js";
import { questionForLearnCheck } from "../../lib/learnCheckQuestion.js";
import QuestionRenderer from "../../pages/student/solve/QuestionRenderer.jsx";
import Button from "../ui/Button.jsx";
import { useLearningProgress } from "../../context/ProgressContext.jsx";

// Optional Learn block. Check attempts feed the existing Learn progress model.
export default function CheckYourUnderstanding({ pageId, checkQuestions = [], progressConceptIds = [], preview = false }) {
  const { recordCheckAttempt } = useLearningProgress();
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState(null); // Map keyed by assignment item_id
  const [submitError, setSubmitError] = useState("");

  if (checkQuestions.length === 0) return null;

  async function reviewPrevious() {
    setSubmitting(true);setSubmitError("");
    try {
      const {data,error}=await supabase.from("elab_learn_check_attempts").select("id,item_id,student_answer,marking_details,marks_awarded,marks_possible,created_at").eq("page_id",pageId).order("created_at",{ascending:false}).order("id",{ascending:false});
      if(error)throw error;
      const ids=new Set(checkQuestions.map(q=>q.item_id||q.id)),latest=new Map();
      for(const row of data??[])if(ids.has(row.item_id)&&!latest.has(row.item_id))latest.set(row.item_id,{...row,attempt_id:row.id});
      if(latest.size!==ids.size){setSubmitError("No complete previous check is available for this version of the lesson.");return;}
      setAnswers(Object.fromEntries([...latest].map(([id,r])=>[id,r.student_answer])));setResults(latest);setStarted(true);
    } catch(e){setSubmitError(e.message||"Previous check unavailable.");} finally{setSubmitting(false);}
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError("");
    try {
      const items = checkQuestions.map((q) => ({
        itemId: q.item_id || q.id,
        sourceType: q.source_type || "canonical",
        questionId: q.question_id || null,
        studentAnswer: answers[q.item_id || q.id] ?? null,
      }));
      const data = await submitLearnCheckAnswers(pageId, items);
      setResults(new Map(data.map((r) => [r.item_id, r])));

      // Record real server-marked Check Your Understanding outcomes in the
      // same progress stream used by the Progress page. Unmarked responses
      // are not invented as correct/wrong.
      if (progressConceptIds.length) {
        const marked = data.filter((r) => typeof r.is_correct === "boolean");
        const total=data.reduce((s,r)=>s+markedEvidence(r).possible,0);
        const score = total ? Math.round(data.reduce((s,r)=>s+markedEvidence(r).awarded,0)/total*100) : 0;
        for (const conceptId of progressConceptIds) {
          for (const r of marked) {
          await recordCheckAttempt(conceptId, {
            questionId: r.question_id || r.item_id,
            isCorrect: r.is_correct,
            score,
          });
          }
        }
      }
    } catch (err) {
      setSubmitError(err.message || "Could not submit your answers.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="light-surface mt-10 rounded-md border border-[#CBD4F6] bg-[#F3F5FD] p-6 text-[#12161C] shadow-sm">
      <div className="flex items-center gap-2">
        <span className="glowing-bulb flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-amber-soft)]"><Lightbulb size={16} className="text-[var(--color-amber)]" /></span>
        <p className="text-lg font-bold text-[var(--color-ink)]">Check Your Understanding</p>
      </div>

      {!started ? (
        <>
          <p className="mt-2 text-sm text-[var(--color-ink-soft)]">Ready to test the concept?</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => setStarted(true)}>Start Check</Button>{progressConceptIds.length>0&&<Button variant="secondary" disabled={submitting} onClick={reviewPrevious}>Review last submitted check</Button>}</div>
          {submitError&&<p role="alert" className="mt-2 text-xs text-[var(--color-coral)]">{submitError}</p>}
        </>
      ) : (
        <div className="mt-4 space-y-4">
          {checkQuestions.map((item, i) => {
            const key = item.item_id || item.id;
            return (
              <CheckQuestionCard
                key={key}
                index={i}
                item={item}
                answer={answers[key]}
                onAnswer={(val) => setAnswers((prev) => ({ ...prev, [key]: val }))}
                result={results?.get(key)}
                onSaved={updated=>setResults(prev=>{const next=new Map(prev);next.set(key,{...next.get(key),...updated});return next;})}
              />
            );
          })}
          {preview && <p className="text-xs text-[var(--color-ink-soft)]">Preview only — answers are not submitted or recorded.</p>}
          {submitError && <p className="text-sm text-[var(--color-coral)]">{submitError}</p>}
          {!results && !preview && (
            <Button onClick={handleSubmit} disabled={submitting || !pageId}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Answers"}
            </Button>
          )}
        </div>
      )}

      <style>{`
        .glowing-bulb { animation: elab-bulb-pulse 2.4s ease-in-out infinite; }
        @keyframes elab-bulb-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(245,158,11,0.35); } 50% { box-shadow: 0 0 0 6px rgba(245,158,11,0); } }
        @media (prefers-reduced-motion: reduce) { .glowing-bulb { animation: none; } }
      `}</style>
    </div>
  );
}

function CheckQuestionCard({ index, item, answer, onAnswer, result, onSaved }) {
  const question = questionForLearnCheck(item);
  return (
    <div className="rounded-md border border-[#DCE1F0] bg-[#FFFFFF] p-5 text-[#12161C] shadow-sm">
      {question ? (
        <fieldset disabled={!!result}><QuestionRenderer
          question={question}
          questionNumber={index + 1}
          answer={answer}
          onAnswer={result?()=>{}:onAnswer}
        /></fieldset>
      ) : (
        <div>
          <p className="text-xs font-medium text-[#666D7A]">Question {index + 1}</p>
          <p className="mt-2 text-sm text-[#4A5160]">{item.source_type === "manual" ? item.question_text : item.question_id || "Question content will appear after the Learn CMS update is applied."}</p>
          <input
            type="text"
            disabled={!!result}
            value={answer ?? ""}
            onChange={(e) => onAnswer(e.target.value)}
            placeholder="Your answer"
            className="mt-3 w-full rounded-md border border-[#DCE1F0] bg-white px-3 py-2 text-sm text-[#12161C] placeholder:text-[#666D7A] focus:border-[#3654D6] focus:outline-none"
          />
        </div>
      )}

      {result && <div className="mt-4">
        <AssessmentReview question={{...question,correctAnswerData:result.correct_answer_data,markscheme:result.markscheme,explanation:result.explanation}} row={{...result,student_answer:answer}} onSave={result.attempt_id?async(part,checked)=>onSaved(await saveSelfCheck(result.attempt_id,part,checked,true)):undefined}/>
      </div>}
    </div>
  );
}
