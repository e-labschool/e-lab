import { useId, useState } from "react";
import { ArrowLeft, Save, Plus } from "lucide-react";
import {
  LEVELS, PAPERS, SYLLABUS_SECTIONS, TOPICS_BY_SECTION, SUBTOPICS_BY_TOPIC,
  DIFFICULTIES, QUESTION_TYPES, generateCustomId, getCurriculumCode,
} from "../lib/paperUtils.js";
import FormattedTextField from "./FormattedTextField.jsx";
import PaperStatus from "./PaperStatus.jsx";
import Container from "../../../../components/ui/Container.jsx";
import Button from "../../../../components/ui/Button.jsx";
import Badge from "../../../../components/ui/Badge.jsx";

function SelectField({ label, value, onChange, options = [] }) {
  const id = useId();
  // Do not silently discard a value already present in an older snapshot.
  const choices = value && !options.includes(value) ? [value,...options] : options;
  return <div><label htmlFor={id}>{label}</label><select id={id} value={value ?? ""} onChange={(e)=>onChange(e.target.value)}>{choices.map((o)=><option key={o} value={o}>{o}</option>)}</select></div>;
}

function emptyQuestion() {
  return { id:generateCustomId(),level:"SL",paper:"Paper 1B",syllabusSection:"Structure",topic:"Structure 1",subtopic:"1.1",marks:2,difficulty:"Medium",questionType:"Short Response",questionText:"",answer:"",markscheme:"",tags:[],isCustom:true,isSupabaseQuestion:false };
}
function initialQuestion(source) {
  if (!source) return emptyQuestion();
  const code = getCurriculumCode(source);
  const section = source.syllabusSection ?? (code.startsWith("R") ? "Reactivity" : "Structure");
  const topic = source.topic ?? (TOPICS_BY_SECTION[section] ?? []).find((t)=>t.endsWith(code.slice(1).split(".")[0])) ?? TOPICS_BY_SECTION[section]?.[0];
  return { ...source, syllabusSection:section, topic, subtopic:source.subtopic ?? (code.slice(1) || SUBTOPICS_BY_TOPIC[topic]?.[0]), questionText:source.questionText ?? "", answer:source.answer ?? "", markscheme:source.markscheme ?? "" };
}

export default function QuestionEditor({ sourceQuestion, onBack, onSave, onSaveAndAddToPaper, editorBusy = false, paperDisabled = false, returnLabel = "Questions" }) {
  const [form,setForm] = useState(()=>initialQuestion(sourceQuestion));
  const id=useId();
  function set(patch) { setForm((prev)=>({...prev,...patch})); }
  function handleSectionChange(section) {
    const topic=TOPICS_BY_SECTION[section][0];
    set({syllabusSection:section,topic,subtopic:SUBTOPICS_BY_TOPIC[topic][0]});
  }
  function handleTopicChange(topic) { set({topic,subtopic:SUBTOPICS_BY_TOPIC[topic][0]}); }
  const hasParts=Array.isArray(form.parts)&&form.parts.length>0;
  const isMcq=form.questionType==="MCQ" && !hasParts;
  const options=isMcq ? (Array.isArray(form.options)&&form.options.length ? form.options : ["A","B","C","D"].map(id=>({id,text:""}))) : [];
  const marks=hasParts ? form.parts.reduce((sum,part)=>sum+(Number(part.marks)||0),0) : Number(form.marks);
  const valid=typeof form.questionText==="string" && form.questionText.trim().length>0
    && Number.isInteger(marks) && marks>0
    && (!hasParts || form.parts.every(p=>String(p.questionText??"").trim() && Number.isInteger(Number(p.marks)) && Number(p.marks)>0))
    && (!isMcq || options.every(o=>String(o.text??"").trim()));
  function updatePart(i,patch){ set({parts:form.parts.map((part,index)=>index===i?{...part,...patch}:part)}); }
  function savedForm(){
    const {paperItemId:_paperItemId,...snapshot}=form;
    return {...snapshot,marks, ...(isMcq?{options}:{}),isCustom:true,isSupabaseQuestion:false};
  }
  const dirty=sourceQuestion ? JSON.stringify(form)!==JSON.stringify(initialQuestion(sourceQuestion)) : !!(form.questionText || form.answer || form.markscheme);
  function goBack(){if(!dirty || window.confirm("Discard unsaved changes to this question?")) onBack();}
  return (
    <Container className="qb-workspace py-6 md:py-8">
      <Button size="sm" variant="ghost" className="mb-4" disabled={editorBusy} onClick={goBack}><ArrowLeft size={16}/> {returnLabel}</Button>
      <div className="qb-heading"><div><h1 className="elab-ui-page-title">{sourceQuestion ? "Edit question" : "Create question"}</h1><p>{sourceQuestion?.sourceId ? "Your editable copy; the original question is unchanged." : "Write a question and set its curriculum details."}</p></div></div>
      <PaperStatus/>
      <div className="qb-editor-form">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="qb-panel">
            <h2 className="qb-section-title">Question content</h2>
            <FormattedTextField label="Question" value={form.questionText} onChange={(v)=>set({questionText:v})} rows={7} placeholder="Enter question text…"/>
            {form.stimulus && <p className="mt-3 text-sm text-[var(--color-ink-soft)]">The existing stimulus is retained in this copy.</p>}
            {hasParts && <div className="mt-4 grid gap-3">
              <h3 className="text-sm font-semibold">Question parts</h3>
              {form.parts.map((part,i)=><section key={part.id??i} className="rounded-[10px] border border-[var(--color-line)] p-3 grid gap-3">
                <div className="flex items-center justify-between gap-2"><strong>Part ({part.id??String.fromCharCode(97+i)})</strong><div className="qb-field-grid"><label className="self-center" htmlFor={id+"partmarks"+i}>Marks</label><input id={id+"partmarks"+i} type="number" min={1} step={1} value={part.marks??""} onChange={e=>updatePart(i,{marks:Number(e.target.value)})}/></div></div>
                <FormattedTextField label="Part question" value={part.questionText??""} onChange={v=>updatePart(i,{questionText:v})} rows={3}/>
                <FormattedTextField label="Part markscheme" value={part.markscheme??""} onChange={v=>updatePart(i,{markscheme:v})} rows={2}/>
              </section>)}
            </div>}
            {isMcq && <div className="mt-4 qb-field-grid">
              <h3 className="qb-field-wide text-sm font-semibold">Answer options</h3>
              {options.map((option,i)=><div key={option.id}><label htmlFor={id+"opt"+i}>Option {option.id}</label><input id={id+"opt"+i} value={option.text??""} onChange={e=>set({options:options.map((o,n)=>n===i?{...o,text:e.target.value}:o)})}/></div>)}
              <div className="qb-field-wide"><label htmlFor={id+"correct"}>Correct option (optional)</label><select id={id+"correct"} value={form.correctAnswer??""} onChange={e=>set({correctAnswer:e.target.value||null})}><option value="">Not specified</option>{options.map(o=><option value={o.id} key={o.id}>{o.id}</option>)}</select></div>
            </div>}
          </section>
          {!hasParts && <section className="qb-panel">
            <h2 className="qb-section-title">Answer and marking guidance</h2>
            <div className="grid gap-4">
              {!isMcq && <FormattedTextField label="Answer" value={form.answer} onChange={(v)=>set({answer:v})} rows={3} placeholder="Expected answer…"/>}
              <FormattedTextField label="Markscheme" value={form.markscheme} onChange={(v)=>set({markscheme:v})} rows={4} placeholder="Marking points…"/>
            </div>
          </section>}
          <div className="qb-editor-actions">
            {!valid && <p className="mr-auto self-center text-sm text-[var(--color-ink-soft)]">Complete the question, marks and any answer options or parts.</p>}
            <Button variant="secondary" disabled={!valid||editorBusy} onClick={()=>onSave(savedForm())}><Save size={16}/> {editorBusy?"Saving…":"Save to My Questions"}</Button>
            <Button disabled={!valid||editorBusy||paperDisabled} onClick={()=>onSaveAndAddToPaper(savedForm())}><Plus size={16}/> Save &amp; add to paper</Button>
          </div>
        </div>
        <aside className="qb-panel">
          <h2 className="qb-section-title">Question settings</h2>
          <div className="qb-field-grid">
            <SelectField label="Level" value={form.level} onChange={(v)=>set({level:v})} options={LEVELS}/>
            <SelectField label="Paper" value={form.paper} onChange={(v)=>set({paper:v})} options={PAPERS}/>
            <SelectField label="Difficulty" value={form.difficulty} onChange={(v)=>set({difficulty:v})} options={DIFFICULTIES}/>
            <div><label htmlFor={id+"marks"}>Marks</label><input id={id+"marks"} type="number" min={1} step={1} value={hasParts ? marks : form.marks} disabled={hasParts} onChange={(e)=>set({marks:Number(e.target.value)})}/></div>
            <div className="qb-field-wide"><SelectField label="Syllabus section" value={form.syllabusSection} onChange={handleSectionChange} options={SYLLABUS_SECTIONS}/></div>
            <div className="qb-field-wide"><SelectField label="Topic" value={form.topic} onChange={handleTopicChange} options={TOPICS_BY_SECTION[form.syllabusSection]}/></div>
            <SelectField label="Subtopic" value={form.subtopic} onChange={(v)=>set({subtopic:v})} options={SUBTOPICS_BY_TOPIC[form.topic]}/>
            <SelectField label="Question type" value={form.questionType} onChange={(v)=>set({questionType:v})} options={QUESTION_TYPES}/>
          </div>
          <div className="mt-4 flex flex-wrap gap-2"><Badge tone="indigo">{getCurriculumCode(form)}</Badge><Badge tone="teal">{marks||0} marks</Badge></div>
        </aside>
      </div>
    </Container>
  );
}
