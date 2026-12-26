export async function readPagedQuestions(supabase) {
  const rows=[];
  let expected=null, offset=0;
  // Smaller pages cover even projects configured with a low row cap.
  // The first exact count distinguishes a genuinely exhausted catalogue
  // from a response truncated by PostgREST.
  do {
    const query=supabase.from("elab_assessment_questions").select("*",offset===0?{count:"exact"}:undefined).eq("status","published").order("id",{ascending:true}).range(offset,offset+199);
    const {data,error,count}=await query;
    if(error)throw error;
    if(offset===0&&count!=null)expected=count;
    const batch=data??[];
    if(!batch.length){if(expected!=null&&offset<expected)throw new Error("Question catalogue changed during loading. Retry.");break;}
    rows.push(...batch);offset+=batch.length;
    if(expected==null&&batch.length<200)break;
  }while(expected==null||offset<expected);
  return [...new Map(rows.map(q=>[q.id,q])).values()];
}
