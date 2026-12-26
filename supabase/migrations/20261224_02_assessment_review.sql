-- Persist weighted self-checks and authorize class teacher moderation.
begin;
create or replace function public.elab_apply_self_points(details jsonb,p_part text,p_checked integer[])
returns jsonb language plpgsql set search_path='' as $$
declare item jsonb; result jsonb:='[]'; awarded numeric; matched boolean:=false; checks integer[]:=coalesce(p_checked,array[]::integer[]);
begin
 for item in select value from jsonb_array_elements(details) loop
   if item->>'id'=coalesce(p_part,'') then
     if item->>'method'<>'self' or coalesce((item->>'blank')::boolean,false) then raise exception 'This mark cannot be self-checked'; end if;
     if jsonb_array_length(coalesce(item->'points','[]'::jsonb))=0 then raise exception 'No markscheme; teacher review required'; end if;
     if exists(select 1 from unnest(checks) n where not exists(select 1 from jsonb_array_elements(item->'points') p where (p->>'id')::int=n)) then raise exception 'Invalid markscheme point'; end if;
     select coalesce(sum((p->>'marks')::numeric),0) into awarded from jsonb_array_elements(item->'points') p where (p->>'id')::int=any(checks);
     item:=item||jsonb_build_object('marks',least(awarded,(item->>'max')::numeric),'checked',to_jsonb(checks),'self_marks',least(awarded,(item->>'max')::numeric));
     matched:=true;
   end if;
   result:=result||jsonb_build_array(item);
 end loop;
 if not matched then raise exception 'Unknown part'; end if;
 return result;
end $$;
revoke all on function public.elab_apply_self_points(jsonb,text,integer[]) from public,anon,authenticated;
create or replace function public.elab_refresh_challenge_total(p_id uuid) returns void
language sql set search_path='' as $$
 update public.student_challenges c set score=(select coalesce(sum(q.marks_awarded),0) from public.challenge_questions q where q.challenge_id=c.id),
 max_score=(select coalesce(sum(q.marks_possible),0) from public.challenge_questions q where q.challenge_id=c.id)
 where c.id=p_id and c.status='submitted'
$$;
revoke all on function public.elab_refresh_challenge_total(uuid) from public,anon,authenticated;
create or replace function public.elab_save_self_marks(p_row_id uuid,p_part text,p_checked integer[])
returns public.challenge_questions language plpgsql security definer set search_path='' as $$
declare r public.challenge_questions;c public.student_challenges; d jsonb;
begin
 if not public.elab_active_account() then raise exception 'Not authorized'; end if;
 select * into c from public.student_challenges where id=(select challenge_id from public.challenge_questions where id=p_row_id) for update;
 if c.user_id is distinct from auth.uid() or c.status is distinct from 'submitted' then raise exception 'Not authorized'; end if;
 select * into r from public.challenge_questions where id=p_row_id and user_id=auth.uid() for update;
 if not found or r.marking_details is null then raise exception 'No saved marking details'; end if;
 d:=public.elab_apply_self_points(r.marking_details,p_part,p_checked);
 update public.challenge_questions set marking_details=d,marking_method=public.elab_mark_method(d),marks_awarded=public.elab_mark_total(d),is_correct=public.elab_mark_correct(d) where id=r.id returning * into r;
 perform public.elab_refresh_challenge_total(c.id);
 return r;
end $$;
revoke all on function public.elab_save_self_marks(uuid,text,integer[]) from public,anon;
grant execute on function public.elab_save_self_marks(uuid,text,integer[]) to authenticated;

create or replace function public.elab_can_review_student(p_student uuid,p_class uuid default null) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_active_account() and (public.classroom_role()='admin' or
 (public.classroom_role()='teacher' and exists(select 1 from public.teacher_classes t join public.class_members m on m.class_id=t.id
 where t.user_id=auth.uid() and m.student_id=p_student and (p_class is null or t.id=p_class))))
$$;
revoke all on function public.elab_can_review_student(uuid,uuid) from public,anon,authenticated;
create or replace function public.elab_teacher_mark_details(details jsonb,p_part text,p_marks numeric) returns jsonb
language plpgsql set search_path='' as $$
declare d jsonb;out jsonb:='[]';matched boolean:=false;
begin
 for d in select value from jsonb_array_elements(details) loop
  if d->>'id'=coalesce(p_part,'') then
    if d->>'method' not in ('self','teacher') or p_marks is null or p_marks<0 or p_marks>(d->>'max')::numeric or p_marks<>trunc(p_marks)
      then raise exception 'Invalid teacher mark'; end if;
    d:=d||jsonb_build_object('marks',p_marks,'method','teacher','reviewed_by',auth.uid(),'reviewed_at',now());matched:=true;
  end if;
  out:=out||jsonb_build_array(d);
 end loop;
 if not matched then raise exception 'Unknown part'; end if;
 return out;
end $$;
revoke all on function public.elab_teacher_mark_details(jsonb,text,numeric) from public,anon,authenticated;
create or replace function public.elab_review_assessment_mark(p_row_id uuid,p_part text,p_marks numeric)
returns public.challenge_questions language plpgsql security definer set search_path='' as $$
declare r public.challenge_questions;c public.student_challenges;d jsonb;
begin
 select * into c from public.student_challenges where id=(select challenge_id from public.challenge_questions where id=p_row_id) for update;
 if c.status is distinct from 'submitted' or not coalesce(public.elab_can_review_student(c.user_id),false) then raise exception 'Not authorized'; end if;
 select * into r from public.challenge_questions where id=p_row_id and challenge_id=c.id for update;
 if not found or r.marking_details is null then raise exception 'No saved marking details'; end if;
 d:=public.elab_teacher_mark_details(r.marking_details,p_part,p_marks);
 update public.challenge_questions set marking_details=d,marking_method=public.elab_mark_method(d),marks_awarded=public.elab_mark_total(d),is_correct=public.elab_mark_correct(d),reviewed_at=now(),reviewed_by=auth.uid() where id=r.id returning * into r;
 perform public.elab_refresh_challenge_total(c.id);
 return r;
end $$;
revoke all on function public.elab_review_assessment_mark(uuid,text,numeric) from public,anon;
grant execute on function public.elab_review_assessment_mark(uuid,text,numeric) to authenticated;
create or replace function public.elab_assessment_review_queue(p_class_id uuid default null,p_offset integer default 0)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from (
 select r.id,r.question_id,r.student_answer,r.marking_details,p.full_name as student_name,
 v.content_snapshot->>'question_content' as question_text,public.elab_public_question_json(v.content_snapshot->'parts') as parts,
 c.submitted_at
 from public.challenge_questions r join public.student_challenges c on c.id=r.challenge_id and r.user_id=c.user_id
 join public.profiles p on p.id=r.user_id join public.question_versions v on v.id=r.question_version_id and v.question_id=r.question_id
 where c.status='submitted' and public.elab_can_review_student(r.user_id,p_class_id)
 and exists(select 1 from jsonb_array_elements(coalesce(r.marking_details,'[]'::jsonb)) x where x->>'method' in ('self','teacher'))
 order by c.submitted_at desc,r.id limit 50 offset greatest(0,coalesce(p_offset,0))
 ) q
$$;
revoke all on function public.elab_assessment_review_queue(uuid,integer) from public,anon;
grant execute on function public.elab_assessment_review_queue(uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
