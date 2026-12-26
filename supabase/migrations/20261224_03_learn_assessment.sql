-- Adds manual question metadata; existing lessons, question content and attempts are untouched.
begin;
alter table public.learn_manual_questions add column if not exists parts jsonb not null default '[]'::jsonb;
alter table public.learn_manual_questions add column if not exists marks integer not null default 1;
alter table public.learn_manual_question_secrets add column if not exists markscheme jsonb;
create table if not exists public.elab_learn_check_attempts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id),
 page_id uuid not null, item_id uuid not null, source_type text not null,
 question_id text, student_answer jsonb, question_snapshot jsonb, marking_details jsonb not null,
 marks_possible numeric not null, marks_awarded numeric, created_at timestamptz not null default now()
);
alter table public.elab_learn_check_attempts add column if not exists question_snapshot jsonb;
alter table public.elab_learn_check_attempts enable row level security;
revoke all on public.elab_learn_check_attempts from public,anon,authenticated;
grant select on public.elab_learn_check_attempts to authenticated;
drop policy if exists elab_own_learn_attempts on public.elab_learn_check_attempts;
create policy elab_own_learn_attempts on public.elab_learn_check_attempts for select to authenticated
 using(user_id=auth.uid() and public.elab_active_account());
create index if not exists elab_learn_attempt_owner_page on public.elab_learn_check_attempts(user_id,page_id,created_at desc);
-- The existing RPC signature is maintained for earlier versions of the site.
CREATE OR REPLACE FUNCTION public.get_learn_check_items(p_page_id uuid)
 RETURNS TABLE(item_id uuid, source_type text, question_id text, "position" integer, question_content jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_is_hl boolean := false;
begin
  if auth.uid() is null or not public.elab_active_account() then raise exception 'Not authorized'; end if;
  if not public.can_access_learn_check_for_current_user(p_page_id) then
    raise exception 'This lesson content is not available for your course level.';
  end if;

  select coalesce(p.role <> 'student' or upper(coalesce(p.level, 'SL')) = 'HL', false)
  into v_is_hl
  from public.profiles p
  where p.id = auth.uid();

  return query
  select c.id,
         'canonical'::text,
         c.question_id,
         c.position,
         jsonb_build_object(
           'id', c.question_id,
           'questionText', coalesce(v.content_snapshot->>'question_content',''),
           'questionType', coalesce(v.content_snapshot->>'question_type','Short Response'),
           'level', coalesce(v.content_snapshot->>'level','SL/HL'),
           'marks', v.content_snapshot->'marks',
           'stimulus', public.elab_public_question_json(v.content_snapshot->'visual_data'),
           'options', coalesce(public.elab_public_question_json(v.content_snapshot->'options'),'[]'::jsonb),
           'parts', coalesce(public.elab_public_question_json(v.content_snapshot->'parts'),'[]'::jsonb)
         )
  from public.learn_check_questions c
  join public.question_versions v on v.id = c.question_version_id and v.question_id = c.question_id
  where c.page_id = p_page_id
    and (v_is_hl or upper(coalesce(v.content_snapshot->>'level','SL/HL')) <> 'HL')

  union all

  select m.id,
         'manual'::text,
         null::text,
         m.position,
         jsonb_build_object(
           'id', 'manual:' || m.id::text,
           'questionText', m.question_text,
           'questionType', case when m.question_type = 'mcq' then 'MCQ' else 'Short Response' end,
           'level', 'SL/HL',
           'marks', m.marks,
           'stimulus', case when coalesce(m.stimulus->>'src','') <> '' then m.stimulus else null end,
           'options', public.elab_public_question_json(m.options),
           'parts', public.elab_public_question_json(m.parts)
         )
  from public.learn_manual_questions m
  where m.page_id = p_page_id
  order by 4, 1;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_save_learn_manual_question(p_question_id uuid, p_page_id uuid, p_question jsonb, p_correct_answer_data jsonb, p_explanation text DEFAULT NULL::text)
 RETURNS learn_manual_questions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_row public.learn_manual_questions;
  v_type text := p_question->>'question_type';
  v_text text := trim(coalesce(p_question->>'question_text', ''));
  v_options jsonb := coalesce(p_question->'options', '[]'::jsonb);
  v_stimulus jsonb := coalesce(p_question->'stimulus', '{}'::jsonb);
  v_position int := coalesce((p_question->>'position')::int, 0);
  v_parts jsonb := coalesce(p_question->'parts','[]'::jsonb);
  v_marks integer := coalesce((p_question->>'marks')::int,1);
  v_correct_type text := p_correct_answer_data->>'type';
  v_correct_value text := trim(coalesce(p_correct_answer_data->>'value', ''));
begin
  if not public.is_admin() or not public.elab_active_account() then raise exception 'Not authorized'; end if;
  if not exists (select 1 from public.learn_pages where id = p_page_id) then raise exception 'Learn page not found'; end if;
  if v_type not in ('mcq', 'short_answer') then raise exception 'Unsupported manual question type'; end if;
  if v_text = '' then raise exception 'Question text is required'; end if;
  if jsonb_typeof(v_stimulus) <> 'object' then raise exception 'Stimulus must be an object'; end if;
  if coalesce(v_stimulus->>'src','') <> '' and coalesce(v_stimulus->>'type','') <> 'image' then raise exception 'Only image stimulus is supported for manual Learn questions'; end if;
  if jsonb_typeof(v_parts)<>'array' or v_marks<1 or v_marks>100 then raise exception 'Invalid marks or parts'; end if;
  if v_parts is distinct from public.elab_public_question_json(v_parts) then raise exception 'Move private answers and markschemes out of public parts'; end if;
  if jsonb_array_length(v_parts)>0 then
    if v_type<>'short_answer' or v_correct_type<>'multipart' or jsonb_typeof(p_correct_answer_data->'parts')<>'array'
      or (select sum((x->>'marks')::int) from jsonb_array_elements(v_parts) x) is distinct from v_marks::bigint
      or exists(select 1 from jsonb_array_elements(v_parts) x where nullif(x->>'id','') is null or nullif(trim(x->>'questionText'),'') is null or coalesce((x->>'marks')::int,0)<1)
      or (select count(distinct lower(x->>'id')) from jsonb_array_elements(v_parts) x)<>jsonb_array_length(v_parts)
      or exists(select 1 from jsonb_array_elements(v_parts) x where not exists(select 1 from jsonb_array_elements(p_correct_answer_data->'parts') k where lower(k->>'part')=lower(x->>'id')))
      or jsonb_array_length(p_correct_answer_data->'parts')<>jsonb_array_length(v_parts)
      then raise exception 'Part letters, keys and total marks must match'; end if;
  elsif v_correct_value='' and coalesce(p_correct_answer_data->>'markingMethod','')<>'self' then raise exception 'Correct answer is required'; end if;

  if v_type = 'mcq' then
    if jsonb_typeof(v_options) <> 'array' or jsonb_array_length(v_options) < 2 then
      raise exception 'MCQ requires at least two options';
    end if;
    if v_correct_type <> 'mcq' then raise exception 'MCQ answer type mismatch'; end if;
    if not exists (
      select 1 from jsonb_array_elements(v_options) o
      where o->>'id' = v_correct_value and trim(coalesce(o->>'text','')) <> ''
    ) then raise exception 'Correct option must match one of the provided options'; end if;
  else
    if v_correct_type not in ('text','numeric','multipart','formula') then raise exception 'Short-answer answer type mismatch'; end if;
    v_options := '[]'::jsonb;
  end if;

  if p_question_id is null then
    insert into public.learn_manual_questions(page_id, question_type, question_text, options, stimulus, position, parts, marks)
    values (p_page_id, v_type, v_text, v_options, v_stimulus, v_position, v_parts, v_marks)
    returning * into v_row;
  else
    update public.learn_manual_questions
      set question_type = v_type, question_text = v_text, options = v_options, stimulus = v_stimulus, parts=v_parts, marks=v_marks
      where id = p_question_id and page_id = p_page_id
      returning * into v_row;
    if v_row is null then raise exception 'Manual question not found'; end if;
  end if;

  insert into public.learn_manual_question_secrets(manual_question_id, correct_answer_data, explanation, markscheme)
  values (v_row.id, p_correct_answer_data, nullif(trim(coalesce(p_explanation,'')), ''),p_question->'markscheme')
  on conflict (manual_question_id) do update
    set correct_answer_data = excluded.correct_answer_data,
        explanation = excluded.explanation, markscheme=excluded.markscheme,
        updated_at = now();

  return v_row;
end;
$function$
;
create or replace function public.elab_mark_learn_check_v2(p_page_id uuid,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i jsonb; r record; v_item uuid; src text; answer jsonb; meta jsonb; key_data jsonb; scheme jsonb; exp text;
 qid text; details jsonb; mx numeric; aid uuid; result jsonb:='[]'; is_hl boolean; seen uuid[]:=array[]::uuid[];
begin
 if not public.elab_active_account() or not public.can_access_learn_check_for_current_user(p_page_id) then raise exception 'Not authorized'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>100 then raise exception 'Invalid submission'; end if;
 select coalesce(p.role<>'student' or upper(coalesce(p.level,'SL'))='HL',false) into is_hl from public.profiles p where id=auth.uid();
 for i in select value from jsonb_array_elements(p_items) loop
  v_item:=(i->>'item_id')::uuid;src:=i->>'source_type';answer:=i->'student_answer';
  if v_item is null or v_item=any(seen) then raise exception 'Duplicate or missing item'; end if;
  seen:=array_append(seen,v_item); meta:=null;key_data:=null;scheme:=null;exp:=null;qid:=null;
  if src='canonical' then
   select v.content_snapshot,s.correct_answer_data,s.markscheme,s.explanation,c.question_id
   into meta,key_data,scheme,exp,qid from public.learn_check_questions c
   join public.question_versions v on v.id=c.question_version_id and v.question_id=c.question_id
   left join public.question_version_secrets s on s.question_version_id=v.id
   where c.id=v_item and c.page_id=p_page_id and (is_hl or upper(coalesce(v.content_snapshot->>'level','SL/HL'))<>'HL');
  elsif src='manual' then
   select jsonb_build_object('question_content',m.question_text,'question_type',m.question_type,'parts',m.parts,'marks',m.marks),
    s.correct_answer_data,s.markscheme,s.explanation into meta,key_data,scheme,exp
   from public.learn_manual_questions m left join public.learn_manual_question_secrets s on s.manual_question_id=m.id
   where m.id=v_item and m.page_id=p_page_id;
  end if;
  if meta is null then raise exception 'Question is not available in this lesson'; end if;
  mx:=coalesce((meta->>'marks')::numeric,1);details:=public.elab_mark_question(meta,key_data,scheme,answer,mx);
  aid:=null;
  if public.classroom_role()='student' then
   insert into public.elab_learn_check_attempts(user_id,page_id,item_id,source_type,question_id,student_answer,question_snapshot,marking_details,marks_possible,marks_awarded)
   values(auth.uid(),p_page_id,v_item,src,qid,answer,public.elab_public_question_json(meta),details,mx,public.elab_mark_total(details)) returning id into aid;
  end if;
  result:=result||jsonb_build_array(jsonb_build_object('attempt_id',aid,'item_id',v_item,'source_type',src,'question_id',qid,
    'is_correct',public.elab_mark_correct(details),'marks_awarded',public.elab_mark_total(details),'marks_possible',mx,
    'marking_details',details,'correct_answer_data',key_data,'markscheme',scheme,'explanation',exp));
 end loop;
 return result;
end $$;
revoke all on function public.elab_mark_learn_check_v2(uuid,jsonb) from public,anon;
grant execute on function public.elab_mark_learn_check_v2(uuid,jsonb) to authenticated;
create or replace function public.mark_learn_check_answers(p_page_id uuid,p_items jsonb)
returns table(item_id uuid,source_type text,question_id text,is_correct boolean,correct_answer_data jsonb,explanation text)
language sql security definer set search_path='' as $$
 select (x->>'item_id')::uuid,x->>'source_type',x->>'question_id',(x->>'is_correct')::boolean,x->'correct_answer_data',x->>'explanation'
 from jsonb_array_elements(public.elab_mark_learn_check_v2(p_page_id,p_items)) x
$$;
revoke all on function public.mark_learn_check_answers(uuid,jsonb) from public,anon;
grant execute on function public.mark_learn_check_answers(uuid,jsonb) to authenticated;
create or replace function public.elab_save_learn_self_marks(p_attempt_id uuid,p_part text,p_checked integer[])
returns public.elab_learn_check_attempts language plpgsql security definer set search_path='' as $$
declare r public.elab_learn_check_attempts;d jsonb;
begin
 if not public.elab_active_account() then raise exception 'Not authorized'; end if;
 select * into r from public.elab_learn_check_attempts where id=p_attempt_id and user_id=auth.uid() for update;
 if not found then raise exception 'Not authorized'; end if;
 d:=public.elab_apply_self_points(r.marking_details,p_part,p_checked);
 update public.elab_learn_check_attempts set marking_details=d,marks_awarded=public.elab_mark_total(d) where id=r.id returning * into r;
 return r;
end $$;
revoke all on function public.elab_save_learn_self_marks(uuid,text,integer[]) from public,anon;
grant execute on function public.elab_save_learn_self_marks(uuid,text,integer[]) to authenticated;
-- Do not accidentally expose manual answers in parts, images, or options.
drop policy if exists elab_manual_public_guard on public.learn_manual_questions;
create policy elab_manual_public_guard on public.learn_manual_questions as restrictive for select to authenticated using(
 public.is_admin() or (parts is not distinct from public.elab_public_question_json(parts) and
 options is not distinct from public.elab_public_question_json(options) and stimulus is not distinct from public.elab_public_question_json(stimulus))
);
CREATE OR REPLACE FUNCTION public.get_admin_learn_manual_question_secret(p_question_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_result jsonb;
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  select jsonb_build_object(
    'correctAnswerData', s.correct_answer_data,
    'explanation', s.explanation, 'markscheme', s.markscheme
  ) into v_result
  from public.learn_manual_question_secrets s
  where s.manual_question_id = p_question_id;
  return v_result;
end;
$function$
;
create or replace function public.elab_learn_review_queue(p_class_id uuid default null,p_offset integer default 0)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from (
 select a.id,coalesce(a.question_id,'Lesson check') as question_id,a.student_answer,a.marking_details,p.full_name as student_name,
 a.question_snapshot->>'question_content' as question_text,a.question_snapshot->'parts' as parts,a.created_at as submitted_at,
 'learn'::text as source
 from public.elab_learn_check_attempts a join public.profiles p on p.id=a.user_id
 where public.elab_can_review_student(a.user_id,p_class_id)
 and exists(select 1 from jsonb_array_elements(a.marking_details) x where x->>'method' in ('self','teacher'))
 order by a.created_at desc,a.id limit 50 offset greatest(0,coalesce(p_offset,0))
 ) q
$$;
revoke all on function public.elab_learn_review_queue(uuid,integer) from public,anon;
grant execute on function public.elab_learn_review_queue(uuid,integer) to authenticated;
create or replace function public.elab_review_learn_mark(p_row_id uuid,p_part text,p_marks numeric)
returns public.elab_learn_check_attempts language plpgsql security definer set search_path='' as $$
declare r public.elab_learn_check_attempts;d jsonb;
begin
 select * into r from public.elab_learn_check_attempts where id=p_row_id for update;
 if not found or not coalesce(public.elab_can_review_student(r.user_id),false) then raise exception 'Not authorized'; end if;
 d:=public.elab_teacher_mark_details(r.marking_details,p_part,p_marks);
 update public.elab_learn_check_attempts set marking_details=d,marks_awarded=public.elab_mark_total(d) where id=r.id returning * into r;
 return r;
end $$;
revoke all on function public.elab_review_learn_mark(uuid,text,numeric) from public,anon;
grant execute on function public.elab_review_learn_mark(uuid,text,numeric) to authenticated;
notify pgrst,'reload schema';
commit;
