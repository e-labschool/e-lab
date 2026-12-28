-- Optional staged student-content rollout. Requires numeric marking, the private
-- media installation, lesson media and v9.6 deck controls. Off until activated.
begin;
alter table public.elab_topic_access_settings add column if not exists learning_enabled boolean not null default false;
create or replace function public.elab_ib_learning_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select learning_enabled and library_enabled from public.elab_topic_access_settings where id=1),false)
$$;
create or replace function public.elab_ib_learning_code(p_code text) returns text
language sql immutable set search_path='' as $$
 select substring(regexp_replace(regexp_replace(upper(trim(coalesce(p_code,''))),'^STRUCTURE[ -]*','S'),'^REACTIVITY[ -]*','R') from '^([SR][1-3][.][1-9][0-9]?)')
$$;
-- Only recognized IB codes are in this access scope; other subject/curriculum
-- data is not reclassified by this migration.
create or replace function public.elab_ib_code_open(p_code text) returns boolean
language sql stable security definer set search_path='' as $$
 select not public.elab_ib_learning_enabled() or public.has_entitlement('premium') or public.elab_ib_learning_code(p_code) is null
 or public.elab_topic_free('ib-dp','Chemistry',public.elab_ib_learning_code(p_code))
$$;
create or replace function public.elab_ib_set_learning(p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if p_enabled and (not public.elab_library_topics_enabled() or
 (select count(*) from storage.buckets where id in ('learn-media','question-media') and not public)<>2
 or to_regprocedure('public.elab_media_request(text,text)') is null) then
 raise exception 'Activate the deck policy and verify both learn-media and question-media are private first.';
 end if;
 update public.elab_topic_access_settings set learning_enabled=p_enabled where id=1;
end $$;
create or replace function public.elab_topic_access_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.elab_active_account() then jsonb_build_object(
 'library_enabled',public.elab_library_topics_enabled(),'learning_enabled',public.elab_ib_learning_enabled(),
 'ib_downloads_enabled',public.elab_ib_downloads_enabled(),'premium',public.has_entitlement('premium'),
 'topics',coalesce((select jsonb_agg(to_jsonb(t) order by curriculum,subject,code) from public.elab_topic_access t),'[]'::jsonb))
 else null end
$$;
create or replace function public.elab_can_list_learn_page(p_page_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_active_account() and exists(
   select 1 from public.learn_pages lp join public.profiles p on p.id=auth.uid()
   where lp.id=p_page_id and lp.status='published'
     and (p.role in ('admin','teacher') or upper(coalesce(p.level,'SL'))='HL' or upper(coalesce(lp.level,'SL/HL'))<>'HL'))
$$;
create or replace function public.can_access_learn_page_for_current_user(p_page_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_can_list_learn_page(p_page_id) and exists(
 select 1 from public.learn_pages lp where lp.id=p_page_id and (
 not public.elab_ib_learning_enabled() or public.has_entitlement('premium') or lp.parent_topic='__welcome__' or
 (public.elab_ib_code_open(regexp_replace(regexp_replace(lp.parent_topic,'^structure-','S','i'),'^reactivity-','R','i'))
 and public.elab_ib_code_open(lp.lesson_code)
 and not exists(select 1 from unnest(coalesce(lp.syllabus_codes,'{}'::text[])) c where not public.elab_ib_code_open(c)))))
$$;
-- Titles and syllabus metadata remain listed; content, media and checks use the
-- stronger helper (existing restrictive policies and lesson-media RPCs).
drop policy if exists elab_batch4_learn_select on public.learn_pages;
create policy elab_batch4_learn_select on public.learn_pages as restrictive for select to public using(public.is_admin() or public.elab_can_list_learn_page(id));
create or replace function public.elab_learn_topic_access(p_ids uuid[]) returns table(page_id uuid,allowed boolean)
language sql stable security definer set search_path='' as $$
 select lp.id,public.can_access_learn_page_for_current_user(lp.id) from public.learn_pages lp where lp.id=any(p_ids) and cardinality(p_ids)<=1000 and public.elab_can_list_learn_page(lp.id)
$$;
-- Historic, legitimately created attempts/papers remain reviewable.
create or replace function public.elab_ib_version_open(p_id uuid,p_question_id text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_admin() or exists(select 1 from public.questions q where q.id=p_question_id and q.status='published' and public.elab_ib_code_open(q.topic_code))
 or exists(select 1 from public.question_paper_items pi join public.question_papers pp on pp.id=pi.paper_id where pi.question_version_id=p_id and pp.user_id=auth.uid())
 or exists(select 1 from public.challenge_questions cq join public.student_challenges sc on sc.id=cq.challenge_id where cq.question_version_id=p_id and cq.user_id=auth.uid() and sc.user_id=auth.uid())
$$;
drop policy if exists elab_ib_question_topic on public.questions;
create policy elab_ib_question_topic on public.questions as restrictive for select to authenticated using(public.is_admin() or public.elab_ib_code_open(topic_code));
drop policy if exists elab_ib_version_topic on public.question_versions;
create policy elab_ib_version_topic on public.question_versions as restrictive for select to authenticated using(not public.elab_ib_learning_enabled() or public.elab_ib_version_open(id,question_id));
create or replace view public.elab_assessment_questions with (security_barrier=true) as
 select q.id,q.curriculum_section,q.topic_code,q.topic_title,q.unit_code,q.unit_title,q.concept,
 q.level,q.paper,q.question_type,q.difficulty,q.marks,q.command_terms,q.tags,q.question_content,
 nullif(display.meta->'visual_data','null'::jsonb) as visual_data,
 nullif(display.meta->'parts','null'::jsonb) as parts,public.elab_public_question_json(q.options) as options,
 q.estimated_minutes,q.data_booklet_required,q.calculator_required,q.source,q.syllabus_version,q.status,
 q.created_by,q.created_at,q.updated_at
 from public.questions q
 left join public.question_secrets s on s.question_id=q.id
 cross join lateral (select public.elab_numeric_public_question(to_jsonb(q),s.correct_answer_data) as meta) display
 where public.elab_active_account() and (public.is_admin() or (q.status='published' and public.elab_ib_code_open(q.topic_code)));
revoke all on public.elab_assessment_questions from public,anon,authenticated;
grant select on public.elab_assessment_questions to authenticated;

create or replace view public.elab_assessment_versions with (security_barrier=true) as
 select v.id,v.question_id,v.version_number,public.elab_numeric_public_question(v.content_snapshot,s.correct_answer_data) as content_snapshot,
 v.created_at,v.created_by
 from public.question_versions v
 left join public.question_version_secrets s on s.question_version_id=v.id
 where public.elab_active_account() and (
   public.is_admin() or exists(select 1 from public.questions q where q.id=v.question_id and q.status='published' and public.elab_ib_code_open(q.topic_code))
   or exists(select 1 from public.question_paper_items pi join public.question_papers pp on pp.id=pi.paper_id where pi.question_version_id=v.id and pp.user_id=auth.uid())
   or exists(select 1 from public.challenge_questions cq join public.student_challenges sc on sc.id=cq.challenge_id
     where cq.question_version_id=v.id and cq.user_id=auth.uid() and sc.user_id=auth.uid())
 );
revoke all on public.elab_assessment_versions from public,anon,authenticated;
grant select on public.elab_assessment_versions to authenticated;

create or replace function public.elab_validate_challenge_question_write(p_old jsonb,p_new jsonb,p_operation text)
returns void language plpgsql security definer set search_path='' as $$
declare parent public.student_challenges; snap jsonb; r jsonb:=coalesce(p_new,p_old);
begin
 if not public.elab_active_account() then raise exception 'Active account required'; end if;
 select * into parent from public.student_challenges where id=(r->>'challenge_id')::uuid for update;
 if parent.user_id is distinct from auth.uid() or (r->>'user_id')::uuid is distinct from auth.uid()
    or parent.status is distinct from 'in_progress' then raise exception 'Attempt is closed'; end if;
 if p_operation='DELETE' then return; end if;
 if p_operation='UPDATE' then
   if (p_new-array['student_answer','answered_at']) is distinct from (p_old-array['student_answer','answered_at'])
   then raise exception 'Only answers may be changed'; end if;
   return;
 end if;
 if p_operation<>'INSERT' then raise exception 'Invalid operation'; end if;
 if exists(select 1 from unnest(array['marks_awarded','is_correct','marking_details','marking_method','reviewed_at','reviewed_by']) k
     where r->k is not null and r->k<>'null'::jsonb) then raise exception 'Client cannot insert marks'; end if;
 select v.content_snapshot into snap from public.question_versions v
 join public.questions q on q.id=v.question_id and q.status='published' and public.elab_ib_code_open(q.topic_code)
 where v.id=(r->>'question_version_id')::uuid and v.question_id=r->>'question_id'
  and v.version_number=(select max(w.version_number) from public.question_versions w where w.question_id=v.question_id);
 if snap is null or (r->>'marks_possible')::numeric is distinct from (snap->>'marks')::numeric
   or r->>'topic_code' is distinct from snap->>'topic_code'
   or (parent.level='SL' and coalesce(snap->>'level','') not in ('SL','SL/HL'))
   or not ((r->>'topic_code')=any(parent.topic_codes)) then raise exception 'Invalid question/version selection'; end if;
end $$;
revoke all on function public.elab_validate_challenge_question_write(jsonb,jsonb,text) from public,anon;
grant execute on function public.elab_validate_challenge_question_write(jsonb,jsonb,text) to authenticated;

do $$ begin
 if to_regprocedure('public.elab_media_request_before_ib_topics(text,text)') is null then
  alter function public.elab_media_request(text,text) rename to elab_media_request_before_ib_topics;
 end if;
end $$;
revoke all on function public.elab_media_request_before_ib_topics(text,text) from public,anon,authenticated;
create or replace function public.elab_media_request(p_bucket text,p_name text) returns text
language plpgsql security definer set search_path='' as $$
declare result text;
begin
 result:=public.elab_media_request_before_ib_topics(p_bucket,p_name);
 if result<>'allowed' or not public.elab_ib_learning_enabled() or public.has_entitlement('premium') then return result; end if;
 if exists(select 1 from public.elab_media_references r where r.bucket_id=p_bucket and r.object_name=p_name and (
  (r.source_table='learn_blocks' and exists(select 1 from public.learn_blocks b where b.id::text=r.source_id and b.visible and public.can_access_learn_page_for_current_user(b.page_id)))
  or (r.source_table='learn_manual_questions' and exists(select 1 from public.learn_manual_questions m where m.id::text=r.source_id and public.can_access_learn_check_for_current_user(m.page_id)))
  or (r.source_table='questions' and exists(select 1 from public.questions q where q.id::text=r.source_id and q.status='published' and public.elab_ib_code_open(q.topic_code)))
  or (r.source_table='question_versions' and exists(select 1 from public.question_versions v where v.id::text=r.source_id and (public.elab_ib_version_open(v.id,v.question_id) or exists(select 1 from public.learn_check_questions c where c.question_version_id=v.id and public.can_access_learn_check_for_current_user(c.page_id)))))
  or (r.source_table='teaching_decks' and public.is_teacher_or_admin() and exists(select 1 from public.teaching_decks d where d.id::text=r.source_id and d.owner_id is null and d.status='published'))
 )) then return result; end if;
 return 'denied';
end $$;
revoke all on function public.elab_media_request(text,text),public.elab_ib_learning_enabled(),public.elab_ib_learning_code(text),public.elab_ib_code_open(text),public.elab_ib_set_learning(boolean),public.elab_can_list_learn_page(uuid),public.elab_learn_topic_access(uuid[]),public.elab_ib_version_open(uuid,text) from public,anon,authenticated;
grant execute on function public.elab_media_request(text,text),public.elab_ib_learning_enabled(),public.elab_ib_code_open(text),public.elab_ib_set_learning(boolean),public.elab_can_list_learn_page(uuid),public.elab_learn_topic_access(uuid[]),public.elab_ib_version_open(uuid,text) to authenticated;

-- A user must not manufacture a historical-access exception by inserting a
-- locked version into a new saved question paper.
create or replace function public.elab_ib_can_add_paper_version(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select p_id is null or not public.elab_ib_learning_enabled() or public.is_admin() or exists(
 select 1 from public.question_versions v join public.questions q on q.id=v.question_id
 where v.id=p_id and q.status='published' and public.elab_ib_code_open(q.topic_code))
$$;
revoke all on function public.elab_ib_can_add_paper_version(uuid) from public,anon,authenticated;
grant execute on function public.elab_ib_can_add_paper_version(uuid) to authenticated;
drop policy if exists elab_ib_paper_insert on public.question_paper_items;
create policy elab_ib_paper_insert on public.question_paper_items as restrictive for insert to authenticated with check(public.elab_ib_can_add_paper_version(question_version_id));
drop policy if exists elab_ib_paper_update on public.question_paper_items;
create policy elab_ib_paper_update on public.question_paper_items as restrictive for update to authenticated using(true) with check(public.elab_ib_can_add_paper_version(question_version_id));

notify pgrst,'reload schema';
commit;
