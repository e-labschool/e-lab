import { SIGNUP_CURRICULA, signupClassOptions, SUBJECT_OPTIONS, TEACHING_LEVELS } from "../../data/signupProfile.js";
import { COUNTRIES } from "../../data/countries.js";

export const Required = () => <span className="auth-required" aria-hidden="true">*</span>;
export function FieldError({id,message}) {return message ? <p id={id+"-error"} className="auth-field-error" data-testid={id+"-error"}>{message}</p> : null;}
export function RequiredSelect({id,label,value,onChange,options,error,disabled=false,placeholder="Select an option",children}) {
  return <div className="auth-field">
    <label htmlFor={id}>{label} <Required/></label>
    <select id={id} required disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}
      aria-invalid={error ? true:undefined} aria-describedby={error ? id+"-error":undefined} className="auth-input">
      <option value="">{placeholder}</option>
      {options.map(o=>typeof o==="string"?<option value={o} key={o}>{o}</option>:<option value={o.value} key={o.value}>{o.label}</option>)}
    </select>
    {children}<FieldError id={id} message={error}/>
  </div>;
}
export function SignupCountry({value,onChange,error}) {
  return <RequiredSelect id="su-country" label="Country" value={value} onChange={onChange} error={error} options={COUNTRIES} placeholder="Select country"/>;
}
export function SignupCourseFields({role,curricula,onCurricula,fields,set,errors}) {
  const primary=curricula[0]||"";
  const changePrimary=id=>onCurricula(id ? [id] : []);
  const teacher=role==="teacher";
  return <div data-testid="curriculum-field" data-role={role} className="auth-course-fields">
    <RequiredSelect id="su-curriculum" label="Curriculum" value={primary} onChange={changePrimary} error={errors.curriculum} placeholder="Select curriculum" options={SIGNUP_CURRICULA.map(c=>({value:c.id,label:c.label}))}/>
    {teacher ? primary && <details className="auth-additional-curricula">
      <summary>Teach more than one curriculum? {curricula.length>1 && `(${curricula.length} selected)`}</summary>
      <div>{SIGNUP_CURRICULA.filter(c=>c.id!==primary).map(c=><label key={c.id}><input type="checkbox" data-curriculum={c.id} checked={curricula.includes(c.id)} onChange={e=>onCurricula(e.target.checked?[...curricula,c.id]:curricula.filter(id=>id!==c.id))}/>{c.label}</label>)}</div>
    </details> : <>
      <RequiredSelect id="su-grade" label="Class / year" value={fields.classGrade} onChange={v=>set("classGrade",v)} options={signupClassOptions(primary)} error={errors.classGrade} disabled={!primary} placeholder={primary?"Select class / year":"Select curriculum first"}/>
      {primary==="ib-dp" && <RequiredSelect id="su-level" label="Study level" value={fields.level} onChange={v=>set("level",v)} error={errors.level} options={[{value:"SL",label:"Standard Level (SL)"},{value:"HL",label:"Higher Level (HL)"}]} placeholder="Select study level"/>}
      {primary==="cambridge-igcse" && <p className="auth-curriculum-note">IGCSE course content is planned. You can still create an account and explore available simulations.</p>}
    </>}
  </div>;
}
export function TeacherCourseFields({subject,onSubject,teachingLevel,onTeachingLevel,errors={}}) {
  return <div className="auth-form-pair">
    <RequiredSelect id="su-subject" label="Subject taught" value={subject} onChange={onSubject} options={SUBJECT_OPTIONS} error={errors.subject} placeholder="Select subject"/>
    <RequiredSelect id="su-teaching-level" label="Teaching level" value={teachingLevel} onChange={onTeachingLevel} options={TEACHING_LEVELS} error={errors.teachingLevel} placeholder="Select teaching level"/>
  </div>;
}
