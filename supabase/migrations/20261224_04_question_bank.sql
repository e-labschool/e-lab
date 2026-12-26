-- Exact admin search is parameterized by PostgREST; flag is derived, never repairs content.
begin;
create or replace view public.elab_admin_question_search with (security_invoker=true,security_barrier=true) as
 select q.*, (q.question_content~*'(^|[[:space:]])(\(a\)|a[.)])' and q.question_content~*'(^|[[:space:]])(\(b\)|b[.)])' and
 (case when jsonb_typeof(q.parts)='array' then jsonb_array_length(q.parts)=0 else true end)) as lettered_without_parts
 from public.questions q where public.is_admin() and public.elab_active_account();
revoke all on public.elab_admin_question_search from public,anon,authenticated;
grant select on public.elab_admin_question_search to authenticated;
create or replace function public.elab_try_question(p_question_id text,p_answer jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.questions; s record; d jsonb;
begin
 if not public.is_admin() or not public.elab_active_account() then raise exception 'Not authorized'; end if;
 select * into q from public.questions where id=p_question_id;
 if not found then raise exception 'Question not found'; end if;
 select correct_answer_data,markscheme,explanation into s from public.question_secrets where question_id=q.id;
 d:=public.elab_mark_question(to_jsonb(q),s.correct_answer_data,s.markscheme,p_answer,q.marks);
 return jsonb_build_object('marking_details',d,'marks_awarded',public.elab_mark_total(d),'marks_possible',q.marks,
  'is_correct',public.elab_mark_correct(d),'correct_answer_data',s.correct_answer_data,'markscheme',s.markscheme,'explanation',s.explanation);
end $$;
revoke all on function public.elab_try_question(text,jsonb) from public,anon;
grant execute on function public.elab_try_question(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
