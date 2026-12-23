/** Preserve sequential previous-lesson intent (Infinity), reject corrupt stored page values. */
export function clampLessonPage(value,count){
  const last=Math.max(0,Math.trunc(count)-1);
  if(value===Infinity)return last;
  const index=Number(value);
  return Number.isFinite(index)?Math.max(0,Math.min(last,Math.trunc(index))):0;
}
/** A blank custom count uses the selected preset; never pass invalid counts to curation. */
export function challengeQuestionCount(custom,preset){
  const n=String(custom).trim()===""?Number(preset):Number(custom);
  return Number.isInteger(n)&&n>=1&&n<=40?n:null;
}
export function challengePreset(params){
  return {mode:params.get("mode")==="time"?"time":"questions",style:params.get("style")==="exam_ready"?"exam_ready":"balanced"};
}
