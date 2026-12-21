import { buildCurriculumMetadata, normaliseCurriculumIds } from "./curricula.js";
import { COUNTRIES } from "./countries.js";
import { cleanSchoolName, validateTeacherProfile, SCHOOL_NAME_MIN, SCHOOL_NAME_MAX, MESSAGES } from "./teacherProfile.js";

// Exact public registration options. Keep stored curriculum IDs and historic
// profile names stable: other features and existing accounts depend on them.
export const SIGNUP_CURRICULA = [
  { id:"ib-dp", label:"IB Diploma Programme (DP)", classes:["DP1","DP2"] },
  { id:"cambridge-igcse", label:"Cambridge IGCSE", classes:["Grade 9","Grade 10"], planned:true },
  { id:"cambridge-as-a-level", label:"Cambridge International AS & A Level", classes:["AS Level","A Level"] },
];
export const signupCurriculum = id => SIGNUP_CURRICULA.find(c=>c.id===id);
export const signupClassOptions = id => signupCurriculum(id)?.classes ?? [];
export const isIgcseProfile = profile => /^cambridge igcse$/i.test(String(profile?.curriculum || "").trim());
export const SUBJECT_OPTIONS = ["Chemistry","Physics","Biology"];
export const TEACHING_LEVELS = ["Primary","Middle school","High school","Higher secondary"];
export const schoolError = raw => {
  const school=cleanSchoolName(raw);
  if(!school) return MESSAGES.schoolRequired;
  if(school.length<SCHOOL_NAME_MIN) return MESSAGES.schoolTooShort;
  if(school.length>SCHOOL_NAME_MAX) return MESSAGES.schoolTooLong;
  if(/^(school|college|university|none|n\s*\/?\s*a|not applicable|test|unknown)$/i.test(school)) return "Enter your actual school name.";
  return "";
};
export function validateSignupDetails(role, fields, curricula, {professionalField="",subject="",teachingLevel=""}={}) {
  const errors={};
  const school=schoolError(fields.school);
  if(school)errors.school=school;
  if(role==="teacher"){
    const t=validateTeacherProfile({school:fields.school,professionalField});
    if(t.professionalField)errors.professionalField=t.professionalField;
  }
  if(!String(fields.fullName||"").trim())errors.fullName="Enter your full name.";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fields.email||"").trim()))errors.email="Enter a valid email address.";
  if(!COUNTRIES.includes(fields.country))errors.country="Choose your country.";
  const ids=normaliseCurriculumIds(curricula);
  if(!ids.length||ids.some(id=>!signupCurriculum(id))||(role==="student"&&ids.length!==1))errors.curriculum="Choose your curriculum.";
  if(role==="student"&&!errors.curriculum){
    if(!signupClassOptions(ids[0]).includes(fields.classGrade))errors.classGrade="Choose your class / year.";
    if(ids[0]==="ib-dp"&&!["SL","HL"].includes(fields.level))errors.level="Choose Standard Level or Higher Level.";
  }
  if(role==="teacher"){
    if(!SUBJECT_OPTIONS.includes(subject))errors.subject="Choose your teaching subject.";
    if(!TEACHING_LEVELS.includes(teachingLevel))errors.teachingLevel="Choose your teaching level.";
  }
  return errors;
}
export function buildSignupCourse(role, ids, fields, {subject,teachingLevel}={}) {
  const meta=buildCurriculumMetadata(role,ids);
  return role==="student" ? {
    ...meta, grade_or_class:fields.classGrade,
    // Existing content filters and course setup use an SL/HL flag. Non-IB
    // registrations retain the historical compatibility flag, not a displayed
    // qualification. Real AS/A and IGCSE year are stored in grade_or_class.
    level:ids[0]==="ib-dp" ? fields.level : "SL",
  } : {...meta, grade_or_class:null, subject_taught:subject, teaching_level:teachingLevel};
}
