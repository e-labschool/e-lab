-- e-Lab Classroom Workspace: cumulative Batch 1 + Batch 2 install.
-- Existing data retained. Run INSTEAD OF separate Batch 1/2 migrations.
-- e-Lab Classroom Workspace: run once after classroom_join_assignments_incremental.sql
-- and security_batch4.sql. Transactional and rerunnable. Existing class IDs,
-- assignments, join codes, teacher planner and assignment_progress are retained.
begin;
do $$
begin
 if to_regclass('public.teacher_classes') is null or to_regclass('public.class_members') is null
    or to_regclass('public.class_assignments') is null or to_regclass('public.assignment_progress') is null
 then raise exception 'Install classes_and_removals_incremental.sql and classroom_join_assignments_incremental.sql before this migration.'; end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='status')
 then raise exception 'Install the existing account-security migrations before this classroom update.'; end if;
end $$;

alter table public.class_assignments add column if not exists submission_mode text not null default 'completion';
alter table public.class_assignments add column if not exists max_marks numeric(7,2);
alter table public.class_assignments add column if not exists published boolean not null default true;
alter table public.class_assignments add column if not exists attachment_path text;
alter table public.class_assignments add column if not exists attachment_name text;
alter table public.class_assignments drop constraint if exists class_assignments_kind_check;
alter table public.class_assignments add constraint class_assignments_kind_check check (kind in ('simulation','lesson','practice','resource','link','task'));
alter table public.class_assignments drop constraint if exists classroom_submission_mode_check;
alter table public.class_assignments add constraint classroom_submission_mode_check check (
 submission_mode in ('completion','text','file','text_or_file') and
 (max_marks is null or (submission_mode <> 'completion' and max_marks > 0 and max_marks <= 1000))
);
alter table public.class_assignments drop constraint if exists classroom_attachment_check;
alter table public.class_assignments add constraint classroom_attachment_check check (
 (attachment_path is null and attachment_name is null) or
 (attachment_path is not null and attachment_name is not null and char_length(attachment_name) between 1 and 180)
);

create table if not exists public.classroom_submissions (
 id uuid primary key default gen_random_uuid(),
 assignment_id uuid not null references public.class_assignments(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,
 attempt_no integer not null check (attempt_no between 1 and 50),
 response_text text check (char_length(response_text) <= 20000),
 file_path text,
 file_name text,
 submitted_at timestamptz not null default now(),
 status text not null default 'submitted' check (status in ('submitted','returned','graded')),
 marks numeric(7,2) check (marks is null or marks >= 0),
 feedback text check (char_length(feedback) <= 10000),
 reviewed_at timestamptz,
 unique (assignment_id,student_id,attempt_no),
 check ((file_path is null and file_name is null) or (file_path is not null and char_length(file_name) between 1 and 180))
);
alter table public.classroom_submissions add column if not exists annotations jsonb not null default '[]'::jsonb;
create unique index if not exists classroom_attempt_file_unique on public.classroom_submissions(file_path) where file_path is not null;
create index if not exists classroom_submissions_student_idx on public.classroom_submissions(student_id, assignment_id);
alter table public.classroom_submissions enable row level security;
revoke all on public.classroom_submissions from public, anon, authenticated;
grant select on public.classroom_submissions to authenticated;

-- These narrowly scoped helpers always derive identity from auth.uid().
create or replace function public.classroom_role()
returns text language sql stable security definer set search_path='' as $$
 select p.role from public.profiles p where p.id=auth.uid() and p.status='active'
 and p.role in ('student','teacher','admin')
$$;
create or replace function public.classroom_owns(p_class uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.classroom_role() in ('teacher','admin'),false) and exists(
 select 1 from public.teacher_classes c where c.id=p_class and c.user_id=auth.uid())
$$;
create or replace function public.classroom_member(p_class uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.classroom_role()='student',false) and exists(
 select 1 from public.class_members m where m.class_id=p_class and m.student_id=auth.uid())
$$;

-- Security-definer predicates avoid recursive RLS subqueries when a DELETE
-- policy checks child tables that themselves reference their parent.
create or replace function public.classroom_empty_class(p_class uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select public.classroom_owns(p_class)
 and not exists(select 1 from public.class_members m where m.class_id=p_class)
 and not exists(select 1 from public.class_assignments a where a.class_id=p_class)
$$;
create or replace function public.classroom_unused_task(p_assignment uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.class_assignments a where a.id=p_assignment and public.classroom_owns(a.class_id))
 and not exists(select 1 from public.classroom_submissions s where s.assignment_id=p_assignment)
 and not exists(select 1 from public.assignment_progress p where p.assignment_id=p_assignment)
$$;

-- Restrictive policies narrow any old permissive policies without altering
-- other resource/learn buckets or the general progress tables.
drop policy if exists classroom_v2_classes_guard on public.teacher_classes;
create policy classroom_v2_classes_guard on public.teacher_classes as restrictive for all to public
 using (coalesce(public.classroom_role() in ('teacher','admin'),false) and user_id=auth.uid())
 with check (coalesce(public.classroom_role() in ('teacher','admin'),false) and user_id=auth.uid());
-- A teacher must not accidentally cascade-delete a populated classroom from Class Planner.
drop policy if exists classroom_v2_class_delete on public.teacher_classes;
create policy classroom_v2_class_delete on public.teacher_classes as restrictive for delete to public using (public.classroom_empty_class(id));
drop policy if exists classroom_v2_members_guard on public.class_members;
create policy classroom_v2_members_guard on public.class_members as restrictive for all to public
 using (public.classroom_owns(class_id) or (public.classroom_role()='student' and student_id=auth.uid()))
 with check (false);
drop policy if exists classroom_v2_assignment_guard on public.class_assignments;
create policy classroom_v2_assignment_guard on public.class_assignments as restrictive for all to public
 using (public.classroom_owns(class_id) or (published and public.classroom_member(class_id)))
 with check (public.classroom_owns(class_id));
drop policy if exists classroom_v2_assignment_delete on public.class_assignments;
create policy classroom_v2_assignment_delete on public.class_assignments as restrictive for delete to public using (public.classroom_unused_task(id));
drop policy if exists classroom_v2_progress_guard on public.assignment_progress;
create policy classroom_v2_progress_guard on public.assignment_progress as restrictive for all to public
 using (exists(select 1 from public.class_assignments a where a.id=assignment_id and (
 public.classroom_owns(a.class_id) or (a.published and public.classroom_member(a.class_id) and student_id=auth.uid()))))
 with check (student_id=auth.uid() and exists(select 1 from public.class_assignments a
 where a.id=assignment_id and a.published and a.submission_mode='completion' and public.classroom_member(a.class_id)));
drop policy if exists classroom_v2_attempt_read on public.classroom_submissions;
create policy classroom_v2_attempt_read on public.classroom_submissions for select to authenticated using (
 exists(select 1 from public.class_assignments a where a.id=assignment_id and (
 public.classroom_owns(a.class_id) or (a.published and student_id=auth.uid() and public.classroom_member(a.class_id))))
);

-- Separate private bucket for teacher-supplied worksheets and student evidence.
-- No platform-owned e-Lab content is copied or shared through this feature.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('classroom-files','classroom-files',false,15728640,array['application/pdf','image/png','image/jpeg'])
 on conflict(id) do update set public=false,file_size_limit=15728640,
 allowed_mime_types=array['application/pdf','image/png','image/jpeg'];

-- t/<assignment uuid>/<teacher uuid>/<random uuid>.pdf or .png/.jpg
-- s/<assignment uuid>/<student uuid>/<random uuid>.pdf or .png/.jpg
create or replace function public.classroom_file_allowed(p_name text,p_action text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare parts text[]; a public.class_assignments; own boolean; member boolean; is_used boolean;
begin
 if auth.uid() is null or public.classroom_role() is null then return false; end if;
 parts:=string_to_array(p_name,'/');
 if array_length(parts,1) is distinct from 4 or parts[1] not in ('t','s')
    or parts[4] !~ '^[0-9a-f-]{36}\.(pdf|png|jpg)$' then return false; end if;
 select ca.* into a from public.class_assignments ca where ca.id::text=parts[2];
 if not found then
   return (p_action in ('read','delete') and parts[3]=auth.uid()::text);
 end if;
 own:=public.classroom_owns(a.class_id); member:=public.classroom_member(a.class_id);
 if parts[1]='t' then
   if p_action='read' then return (own and parts[3]=auth.uid()::text) or
     (member and a.published and a.attachment_path=p_name); end if;
   if p_action='insert' then return own and not a.published and parts[3]=auth.uid()::text
    and (select count(*) from storage.objects o where o.bucket_id='classroom-files' and o.name like 't/'||a.id::text||'/'||auth.uid()::text||'/%')<4; end if;
   if p_action='delete' then return own and parts[3]=auth.uid()::text and a.attachment_path is distinct from p_name; end if;
 else
   if p_action='read' then return (member and a.published and parts[3]=auth.uid()::text) or
    exists(select 1 from public.classroom_submissions s
    where s.assignment_id=a.id and s.file_path=p_name and own); end if;
   is_used:=exists(select 1 from public.classroom_submissions s where s.file_path=p_name);
   if p_action='insert' then return member and a.published and a.submission_mode in ('file','text_or_file')
    and parts[3]=auth.uid()::text and (select count(*) from storage.objects o where o.bucket_id='classroom-files'
      and o.name like 's/'||a.id::text||'/'||auth.uid()::text||'/%' and not exists(select 1 from public.classroom_submissions h where h.file_path=o.name))<4
    and not exists(select 1 from public.classroom_submissions s
      where s.assignment_id=a.id and s.student_id=auth.uid() and s.attempt_no=(select max(s2.attempt_no)
       from public.classroom_submissions s2 where s2.assignment_id=a.id and s2.student_id=auth.uid()) and s.status<>'returned'); end if;
   if p_action='delete' then return member and parts[3]=auth.uid()::text and not is_used; end if;
 end if;
 return false;
end $$;
drop policy if exists classroom_files_read on storage.objects;
create policy classroom_files_read on storage.objects for select to authenticated using (bucket_id='classroom-files' and public.classroom_file_allowed(name,'read'));
drop policy if exists classroom_files_insert on storage.objects;
create policy classroom_files_insert on storage.objects for insert to authenticated with check (bucket_id='classroom-files' and public.classroom_file_allowed(name,'insert'));
drop policy if exists classroom_files_delete on storage.objects;
create policy classroom_files_delete on storage.objects for delete to authenticated using (bucket_id='classroom-files' and public.classroom_file_allowed(name,'delete'));
-- Restrictive guards protect against broad older storage policies. Never allow overwrite.
drop policy if exists classroom_files_guard_read on storage.objects;
create policy classroom_files_guard_read on storage.objects as restrictive for select to authenticated using (bucket_id<>'classroom-files' or public.classroom_file_allowed(name,'read'));
drop policy if exists classroom_files_guard_insert on storage.objects;
create policy classroom_files_guard_insert on storage.objects as restrictive for insert to authenticated with check (bucket_id<>'classroom-files' or public.classroom_file_allowed(name,'insert'));
drop policy if exists classroom_files_guard_update on storage.objects;
create policy classroom_files_guard_update on storage.objects as restrictive for update to authenticated using (bucket_id<>'classroom-files') with check (bucket_id<>'classroom-files');
drop policy if exists classroom_files_guard_delete on storage.objects;
create policy classroom_files_guard_delete on storage.objects as restrictive for delete to authenticated using (bucket_id<>'classroom-files' or public.classroom_file_allowed(name,'delete'));

drop policy if exists classroom_files_guard_anon on storage.objects;
create policy classroom_files_guard_anon on storage.objects as restrictive for all to anon
 using (bucket_id<>'classroom-files') with check (bucket_id<>'classroom-files');

-- Validate attachment ownership and freeze marking scale/response type after
-- a student submits. Existing normal link assignments are unchanged.
create or replace function public.classroom_assignment_guard()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  if public.classroom_owns(old.class_id) and (
     exists(select 1 from public.classroom_submissions s where s.assignment_id=old.id)
     or exists(select 1 from public.assignment_progress p where p.assignment_id=old.id))
  then raise exception 'Student work exists. This assignment cannot be deleted.'; end if;
  return old;
 end if;
 if new.attachment_path is not null then
  if not exists(select 1 from public.teacher_classes c where c.id=new.class_id and
     new.attachment_path like 't/'||new.id::text||'/'||c.user_id::text||'/%') or
     not exists(select 1 from storage.objects o where o.bucket_id='classroom-files' and o.name=new.attachment_path)
   then raise exception 'Invalid worksheet attachment.'; end if;
 end if;
 if tg_op='UPDATE' then
  if new.class_id is distinct from old.class_id then raise exception 'An assignment cannot be moved to another class.'; end if;
  if exists(select 1 from public.classroom_submissions s where s.assignment_id=old.id) and
   (new.submission_mode is distinct from old.submission_mode or new.max_marks is distinct from old.max_marks or not new.published)
   then raise exception 'This assignment already has student submissions.'; end if;
  if exists(select 1 from public.assignment_progress p where p.assignment_id=old.id) and
   (new.submission_mode is distinct from old.submission_mode or not new.published)
   then raise exception 'Students have already completed this assignment.'; end if;
 end if;
 return new;
end $$;
drop trigger if exists classroom_assignment_guard_trigger on public.class_assignments;
create trigger classroom_assignment_guard_trigger before insert or update or delete on public.class_assignments
 for each row execute function public.classroom_assignment_guard();

-- All evidence writes use a checked RPC; students never have table INSERT/UPDATE.
create or replace function public.submit_classroom_work(p_assignment uuid,p_text text,p_file text,p_name text)
returns public.classroom_submissions language plpgsql security definer set search_path='' as $$
declare a public.class_assignments; prev public.classroom_submissions; result public.classroom_submissions; answer text;
begin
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

drop function if exists public.review_classroom_work(uuid,text,numeric,text);
create or replace function public.review_classroom_work(p_submission uuid,p_status text,p_marks numeric,p_feedback text,p_notes jsonb default '[]'::jsonb)
returns public.classroom_submissions language plpgsql security definer set search_path='' as $$
declare s public.classroom_submissions; a public.class_assignments; result public.classroom_submissions; fb text; notes jsonb;
begin
 select * into s from public.classroom_submissions where id=p_submission for update;
 if not found then raise exception 'Work is unavailable.'; end if;
 select * into a from public.class_assignments where id=s.assignment_id;
 if not public.classroom_owns(a.class_id) then raise exception 'Work is unavailable.'; end if;
 if s.status='returned' or exists(select 1 from public.classroom_submissions n where n.assignment_id=s.assignment_id and n.student_id=s.student_id and n.attempt_no>s.attempt_no)
 then raise exception 'This attempt is closed.'; end if;
 fb:=nullif(btrim(coalesce(p_feedback,'')),'');
 if p_notes is null or jsonb_typeof(p_notes)<>'array' then raise exception 'Invalid annotation list.'; end if;
 if jsonb_array_length(p_notes)>20 or octet_length(p_notes::text)>40000 or exists(
   select 1 from jsonb_array_elements(p_notes) n
   where jsonb_typeof(n) is distinct from 'object' or jsonb_typeof(n->'ref') is distinct from 'string'
    or jsonb_typeof(n->'text') is distinct from 'string'
    or char_length(btrim(n->>'ref')) not between 1 and 150
    or char_length(btrim(n->>'text')) not between 1 and 2000
 ) then raise exception 'Invalid annotation: enter a page/question and comment.'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('ref',btrim(n->>'ref'),'text',btrim(n->>'text')) order by pos),'[]'::jsonb)
 into notes from jsonb_array_elements(p_notes) with ordinality as parts(n,pos);

 if p_status is null or p_status not in ('returned','graded') or char_length(fb)>10000 or
   (p_status='returned' and (fb is null or p_marks is not null)) or
   (p_status='graded' and ((a.max_marks is not null and (p_marks is null or p_marks<0 or p_marks>a.max_marks)) or
     (a.max_marks is null and (p_marks is not null or fb is null))))
 then raise exception 'Check the mark and feedback.'; end if;
 update public.classroom_submissions set status=p_status,marks=p_marks,feedback=fb,annotations=notes,reviewed_at=now()
 where id=p_submission returning * into result;
 return result;
end $$;

-- Limit unsuccessful join guesses per active student without exceptions
-- rolling back the counter. Existing successful return shape is preserved.
create table if not exists public.classroom_join_limits (
 student_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null default now(),
 attempts integer not null default 0
);
alter table public.classroom_join_limits enable row level security;
revoke all on public.classroom_join_limits from public,anon,authenticated;
create or replace function public.join_class(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.teacher_classes; attempts_n int;
begin
 if public.classroom_role() is distinct from 'student' then raise exception 'Only active student accounts can join a class.'; end if;
 insert into public.classroom_join_limits(student_id,attempts) values(auth.uid(),1)
 on conflict(student_id) do update set
 attempts=case when public.classroom_join_limits.window_start<now()-interval '10 minutes' then 1 else least(public.classroom_join_limits.attempts+1,100) end,
 window_start=case when public.classroom_join_limits.window_start<now()-interval '10 minutes' then now() else public.classroom_join_limits.window_start end
 returning attempts into attempts_n;
 if attempts_n>12 then return jsonb_build_object('error','Too many join attempts. Please wait ten minutes.'); end if;
 select * into c from public.teacher_classes where join_code=upper(btrim(p_code)) and join_open;
 if not found then return jsonb_build_object('error','That class code was not found, or joining is closed.'); end if;
 insert into public.class_members(class_id,student_id) values(c.id,auth.uid()) on conflict do nothing;
 return jsonb_build_object('class_id',c.id,'name',c.name,'section',c.section);
end $$;
create or replace function public.leave_class(p_class_id uuid) returns void language sql security definer set search_path='' as $$
 delete from public.class_members where class_id=p_class_id and student_id=auth.uid() and public.classroom_role()='student'
$$;
create or replace function public.class_roster(p_class_id uuid)
returns table(student_id uuid,full_name text,level text,joined_at timestamptz)
language sql security definer set search_path='' as $$
 select m.student_id,coalesce(nullif(btrim(p.full_name),''),'Student'),p.level,m.joined_at
 from public.class_members m left join public.profiles p on p.id=m.student_id
 where m.class_id=p_class_id and public.classroom_owns(p_class_id) order by 2
$$;
create or replace function public.my_classes()
returns table(class_id uuid,name text,section text,teacher_name text,joined_at timestamptz)
language sql security definer set search_path='' as $$
 select c.id,c.name,c.section,coalesce(nullif(btrim(t.full_name),''),'Your teacher'),m.joined_at
 from public.class_members m join public.teacher_classes c on c.id=m.class_id
 left join public.profiles t on t.id=c.user_id where m.student_id=auth.uid() and public.classroom_role()='student'
 order by m.joined_at desc
$$;
revoke execute on function public.classroom_role(),public.classroom_owns(uuid),public.classroom_member(uuid),public.classroom_empty_class(uuid),public.classroom_unused_task(uuid),
 public.classroom_file_allowed(text,text),public.classroom_assignment_guard(),
 public.submit_classroom_work(uuid,text,text,text),public.review_classroom_work(uuid,text,numeric,text,jsonb),
 public.join_class(text),public.leave_class(uuid),public.class_roster(uuid),public.my_classes() from public,anon;
grant execute on function public.classroom_role(),public.classroom_owns(uuid),public.classroom_member(uuid),public.classroom_empty_class(uuid),public.classroom_unused_task(uuid),
 public.classroom_file_allowed(text,text),public.submit_classroom_work(uuid,text,text,text),
 public.review_classroom_work(uuid,text,numeric,text,jsonb),public.join_class(text),public.leave_class(uuid),
 public.class_roster(uuid),public.my_classes() to authenticated;

-- Classroom Batch 2: existing e-Lab resources by reference; no new classroom files.
-- Apply AFTER classroom_workspace_incremental.sql. No existing work is removed.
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
