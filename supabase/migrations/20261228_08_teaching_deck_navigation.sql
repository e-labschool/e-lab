-- Additive metadata only; existing imports and class plans remain intact.
begin;
alter table public.lesson_library_files add column if not exists teaching_topics text[];
alter table public.lesson_library_files add column if not exists presentation_order integer;
alter table public.lesson_library_files add column if not exists teacher_only boolean;
-- The same scheduler is extended to respect the administrator's order and privacy defaults.
create or replace function public.elab_schedule_library_session(
 p_curriculum text,p_subject text,p_session_path text,p_class_id uuid,p_date date,p_duration int default 40
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 v_user uuid := auth.uid();
 v_class record;
 v_label text;
 v_scope jsonb;
 v_plan uuid;
 v_title text;
 v_codes text[];
 v_level text;
 v_rows jsonb;
 v_count int;
 v_group_count int;
 v_has_timed boolean := false;
 v_position int := 0;
 r record;
begin
 if v_user is null or not public.elab_library_teacher() then
   raise exception 'An active teacher account is required.' using errcode='42501';
 end if;
 if p_curriculum is null or p_subject is null or p_session_path is null or p_class_id is null
    or char_length(p_curriculum) not between 1 and 80 or char_length(p_subject) not between 1 and 80
    or char_length(p_session_path)>1000 or p_date is null or p_date<date '1900-01-01' or p_date>date '2199-12-31'
    or p_duration is null or p_duration not between 5 and 240 then
   raise exception 'Choose a valid session, class, date and duration.' using errcode='22023';
 end if;
 select * into v_class from public.teacher_classes c where c.id=p_class_id and c.user_id=v_user;
 if not found then raise exception 'Choose one of your own classes.' using errcode='42501'; end if;
 if (case when v_class.curriculum_id='cambridge-as-a-level' then 'cambridge-9701' when v_class.curriculum_id='cambridge-igcse' then 'cambridge-0620' else v_class.curriculum_id end) <> p_curriculum then
   raise exception 'The class and lesson must use the same curriculum.' using errcode='22023';
 end if;
 v_label := concat_ws(' · ',v_class.name,nullif(v_class.section,''));
 v_scope := jsonb_build_object('curriculum',p_curriculum,'subject',p_subject,'path',p_session_path);
 -- Serialize retries for this teacher/class/date/session. No blanket constraint on legacy copies.
 perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(v_user,v_label,p_date,v_scope)::text,0));
 -- Use current visibility, same scope and exact folder path. Group companions once;
 -- prefer the Office original as the source reference, then PDF, then other formats.
 -- Store IDs and labels only, never a blob, original path, source URL or signed URL.
 with visible as (
   select f.*, regexp_replace(f.path_key,'\.[^./]+$','') as stem
   from public.lesson_library_files f
   where f.curriculum=p_curriculum and f.subject=p_subject
     and coalesce(nullif(f.session_path,''),f.folder_path)=p_session_path
     and f.role<>'index' and public.elab_library_file_visible(f.id,false)
 ), group_rows as (
   select distinct on (stem) visible.* from visible
   order by stem,case when extension in ('pptx','docx','xlsx') then 0 when extension='pdf' then 1 else 2 end,filename,id
 ), previews as (
   select g.id,g.filename,g.role,g.syllabus_code,g.level,
      (g.role in ('teacher-guide','answers','prep','index') or p.role in ('teacher-guide','answers','prep','index')
       or coalesce(g.teacher_only,g.role='notes') or coalesce(p.teacher_only,p.role='notes')) as private,
      coalesce(g.presentation_order,p.presentation_order,2147483647) as presentation_order,
      coalesce(p.preview_count,0) as page_count
   from group_rows g
   join visible p on p.id=coalesce(g.preview_owner_id,g.id)
   where p.preview_count>0 and p.preview_owner_id is null
 )
 select coalesce(jsonb_agg(to_jsonb(p) order by p.presentation_order,
    case p.role when 'slides' then 0 when 'worksheet' then 1 when 'lab' then 2 when 'tok' then 3 when 'notes' then 4 when 'quiz' then 5 when 'test' then 6 when 'exit-ticket' then 7 else 8 end,
    lower(p.filename),p.id),'[]'::jsonb)
 , (select count(*) from group_rows) into v_rows,v_group_count from previews p;
 v_count := jsonb_array_length(v_rows);
 if v_count=0 or v_count<>v_group_count then raise exception 'This session is no longer available. Refresh the library.' using errcode='42501'; end if;
 -- Validate access before returning an existing plan; revoked content never becomes accessible by scheduling.
 select p.id into v_plan from public.class_plans p
 where p.user_id=v_user and p.status<>'archived' and p.class_group=v_label and p.planned_date=p_date
   and exists(select 1 from public.lesson_blocks b where b.class_plan_id=p.id and b.user_id=v_user and b.content->'library_session'=v_scope)
 order by p.created_at,p.id limit 1;
 if found then return jsonb_build_object('id',v_plan,'existing',true,'count',v_count); end if;
 v_title := case when p_session_path='' then 'General resources' else regexp_replace(p_session_path,'^.*/','') end;
 select coalesce(array_agg(distinct nullif(x->>'syllabus_code','')) filter(where coalesce(x->>'syllabus_code','')<>''),'{}'::text[]),
   case when bool_and(x->>'level'='HL') then 'HL' when bool_and(x->>'level'='SL') then 'SL' else null end
 into v_codes,v_level from jsonb_array_elements(v_rows) x;
 insert into public.class_plans(user_id,title,class_group,topic_code,topic_codes,level,duration_minutes,planned_date,status)
 values(v_user,v_title,v_label,v_codes[1],v_codes,v_level,p_duration,p_date,'saved') returning id into v_plan;
 for r in select * from jsonb_to_recordset(v_rows) as x(id uuid,filename text,role text,syllabus_code text,level text,private boolean,page_count int) loop
   insert into public.lesson_blocks(class_plan_id,user_id,position,block_type,title,content,duration_minutes,source_type,source_ref,student_facing)
   values(v_plan,v_user,v_position,
      case r.role when 'slides' then 'Slides' when 'worksheet' then 'Worksheet' when 'lab' then 'Lab' when 'notes' then 'Notes' when 'exit-ticket' then 'Exit ticket' when 'teacher-guide' then 'Teacher guide' when 'answers' then 'Answer key' when 'prep' then 'Preparation' when 'tok' then 'TOK activity' when 'quiz' then 'Quiz' when 'test' then 'Test' else 'Resource' end,
      r.filename,
      jsonb_build_object('open',jsonb_build_object('type','lesson-library','id',r.id),
        'library_session',v_scope,'sub','Lesson Library','library_role',r.role),
      case when not r.private and not v_has_timed then p_duration else 0 end,
      'resource',r.id::text,not r.private);
   if not r.private then v_has_timed:=true; end if;
   v_position:=v_position+1;
 end loop;
 return jsonb_build_object('id',v_plan,'existing',false,'count',v_count);
end $$;
revoke all on function public.elab_schedule_library_session(text,text,text,uuid,date,int) from public,anon,authenticated;
grant execute on function public.elab_schedule_library_session(text,text,text,uuid,date,int) to authenticated;
notify pgrst,'reload schema';
commit;
