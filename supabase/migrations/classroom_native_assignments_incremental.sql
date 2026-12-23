-- Classroom Batch 2: existing e-Lab resources by reference; no new classroom files.
-- Apply AFTER classroom_workspace_incremental.sql. No existing work is removed.
begin;
do $$
begin
 if to_regclass('public.classroom_submissions') is null or to_regclass('public.resources') is null
 or to_regclass('public.learn_pages') is null
 or to_regprocedure('public.classroom_role()') is null
 or to_regprocedure('public.resource_downloads_enabled()') is null
 or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='resources' and column_name='download_allowed') then
  raise exception 'Install classroom_workspace_incremental.sql, Learn CMS, resources and security_batch4.sql first.';
 end if;
end $$;

-- Teachers may see only assignable catalogue metadata, not file paths, URLs,
-- protected content, teacher-only resources or drafts. Viewing still uses the
-- student's normal resource RLS, level, lock and entitlement checks.
create or replace function public.classroom_assignable_resources()
returns table(id uuid,title text,resource_type text,topic text,level text)
language sql stable security definer set search_path='' as $$
 select r.id,r.title,r.resource_type,coalesce(r.subtopic,r.topic),r.level
 from public.resources r
 where coalesce(public.classroom_role() in ('teacher','admin'),false)
 and r.status='published' and r.audience in ('student','both') and not r.is_locked
 and ((r.file_path is not null and r.download_allowed is true and public.resource_downloads_enabled())
      or (r.file_path is null and r.external_url ~* '^https?://'))
 order by r.title,r.id
$$;
revoke all on function public.classroom_assignable_resources() from public,anon,authenticated;
grant execute on function public.classroom_assignable_resources() to authenticated;

-- Prevent new objects even if a prior permissive storage policy exists.
-- Keep existing files readable only by their originally authorized recipients.
drop policy if exists classroom_native_no_uploads on storage.objects;
create policy classroom_native_no_uploads on storage.objects as restrictive for insert to public
 with check (bucket_id <> 'classroom-files');
drop policy if exists classroom_native_no_replacements on storage.objects;
create policy classroom_native_no_replacements on storage.objects as restrictive for update to public
 using (bucket_id <> 'classroom-files') with check (bucket_id <> 'classroom-files');

-- This additional guard works alongside Batch 1's ownership, attachment and
-- marking-scale checks. Historical files/attempts can still be reviewed.
create or replace function public.classroom_native_assignment_guard()
returns trigger language plpgsql security definer set search_path='' as $$
declare changed_target boolean; check_target boolean;
begin
 if tg_op='INSERT' then
  if new.attachment_path is not null or new.attachment_name is not null then
   raise exception 'Classroom file uploads are not enabled.';
  end if;
  if new.submission_mode not in ('completion','text') then
   raise exception 'Choose completion or written response.';
  end if;
  changed_target:=true;
  check_target:=true;
 else
  if (new.attachment_path is distinct from old.attachment_path and new.attachment_path is not null)
    or (new.attachment_name is distinct from old.attachment_name and new.attachment_name is not null) then
   raise exception 'Classroom file uploads are not enabled.';
  end if;
  if new.submission_mode is distinct from old.submission_mode and new.submission_mode not in ('completion','text') then
   raise exception 'Choose completion or written response.';
  end if;
  changed_target:=new.kind is distinct from old.kind or new.link_path is distinct from old.link_path;
  if changed_target and (
    exists(select 1 from public.classroom_submissions s where s.assignment_id=old.id)
    or exists(select 1 from public.assignment_progress p where p.assignment_id=old.id)
  ) then raise exception 'An activity with student work cannot be changed.'; end if;
  if new.published and not old.published and new.submission_mode='file' then
   raise exception 'File-only drafts cannot be published while uploads are disabled.';
  end if;
  -- Recheck an unpublished resource at publication, but let teachers edit
  -- existing published assignments even after a resource is withdrawn.
  check_target:=changed_target or (new.published and not old.published and
    new.kind='resource' and new.link_path like '/student/resources/assigned-%');
 end if;
 if check_target then
  case new.kind
   when 'resource' then
    if new.link_path !~ '^/student/resources/assigned-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or not exists(select 1 from public.resources r
      where '/student/resources/assigned-'||r.id::text=new.link_path
       and r.status='published' and r.audience in ('student','both') and not r.is_locked
       and ((r.file_path is not null and r.download_allowed is true and public.resource_downloads_enabled())
      or (r.file_path is null and r.external_url ~* '^https?://')))
     then raise exception 'Choose an available published student resource.'; end if;
   when 'lesson' then
    if new.link_path !~ '^/student/learn/[A-Za-z0-9_-]+$'
     or not exists(select 1 from public.learn_pages l
      where '/student/learn/'||l.id::text=new.link_path and l.status='published')
     then raise exception 'Choose a published Learn lesson.'; end if;
   when 'simulation' then
    -- Static simulation catalogue is validated in the app; this only permits
    -- a single internal simulation identifier, never a raw URL.
    if new.link_path !~ '^/student/simulations/[A-Za-z0-9_-]+$'
     then raise exception 'Choose an e-Lab simulation.'; end if;
   when 'practice' then
    if new.link_path <> '/student/solve/new' then raise exception 'Choose the practice builder.'; end if;
   else raise exception 'Choose an existing e-Lab learning activity.';
  end case;
 end if;
 return new;
end $$;
revoke all on function public.classroom_native_assignment_guard() from public,anon,authenticated;
drop trigger if exists classroom_native_assignment_guard_trigger on public.class_assignments;
create trigger classroom_native_assignment_guard_trigger before insert or update on public.class_assignments
 for each row execute function public.classroom_native_assignment_guard();

-- Defense in depth: prevents an older RPC/client from associating staged
-- legacy objects with NEW submissions, even if such objects already exist.
create or replace function public.classroom_native_submission_guard()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.file_path is not null or new.file_name is not null then
   raise exception 'Classroom file uploads are not enabled.';
  end if;
 elsif (new.file_path is distinct from old.file_path and new.file_path is not null)
   or (new.file_name is distinct from old.file_name and new.file_name is not null) then
  raise exception 'Classroom file uploads are not enabled.';
 end if;
 return new;
end $$;
revoke all on function public.classroom_native_submission_guard() from public,anon,authenticated;
drop trigger if exists classroom_native_submission_guard_trigger on public.classroom_submissions;
create trigger classroom_native_submission_guard_trigger before insert or update on public.classroom_submissions
 for each row execute function public.classroom_native_submission_guard();

create or replace function public.submit_classroom_work(p_assignment uuid,p_text text,p_file text,p_name text)
returns public.classroom_submissions language plpgsql security definer set search_path='' as $$
declare a public.class_assignments; prev public.classroom_submissions; result public.classroom_submissions; answer text;
begin
 if p_file is not null or p_name is not null then raise exception 'Classroom file uploads are not enabled.'; end if;
 select * into a from public.class_assignments where id=p_assignment for share;
 if not found or not a.published or not public.classroom_member(a.class_id) or a.submission_mode='completion'
 then raise exception 'This assignment is unavailable.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_assignment::text||':'||auth.uid()::text,0));
 select * into prev from public.classroom_submissions where assignment_id=p_assignment and student_id=auth.uid()
 order by attempt_no desc limit 1 for update;
 if found and prev.status<>'returned' then raise exception 'Your work has already been submitted.'; end if;
 answer:=nullif(btrim(coalesce(p_text,'')),'');
 if char_length(answer)>20000 then raise exception 'Response is too long.'; end if;
 if (a.submission_mode='text' and (answer is null or p_file is not null)) or
    (a.submission_mode='file' and p_file is null) or
    (a.submission_mode='text_or_file' and answer is null and p_file is null)
 then raise exception 'Add the requested response before submitting.'; end if;
 if p_file is not null and (
   not public.classroom_file_allowed(p_file,'read') or p_file not like 's/'||p_assignment::text||'/'||auth.uid()::text||'/%'
   or not exists(select 1 from storage.objects o where o.bucket_id='classroom-files' and o.name=p_file)
   or p_name is null or char_length(p_name) not between 1 and 180
 ) then raise exception 'Invalid submission file.'; end if;
 insert into public.classroom_submissions(assignment_id,student_id,attempt_no,response_text,file_path,file_name)
 values(p_assignment,auth.uid(),coalesce(prev.attempt_no,0)+1,answer,p_file,case when p_file is not null then p_name end)
 returning * into result;
 return result;
end $$;

revoke all on function public.submit_classroom_work(uuid,text,text,text) from public,anon;
grant execute on function public.submit_classroom_work(uuid,text,text,text) to authenticated;
commit;

select
 exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='classroom_native_no_uploads' and permissive='RESTRICTIVE') as classroom_upload_guard_installed,
 exists(select 1 from pg_trigger where tgname='classroom_native_assignment_guard_trigger' and tgenabled='O') as assignment_guard_installed,
 exists(select 1 from pg_trigger where tgname='classroom_native_submission_guard_trigger' and tgenabled='O') as submission_guard_installed,
 has_function_privilege('authenticated','public.classroom_assignable_resources()','EXECUTE') as authenticated_catalogue_rpc,
 has_function_privilege('anon','public.classroom_assignable_resources()','EXECUTE') as anonymous_catalogue_rpc;
