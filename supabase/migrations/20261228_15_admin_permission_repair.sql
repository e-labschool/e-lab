-- e-Lab v9.7: narrowly repair authenticated admin writes introduced by 08/13.
-- Run after v9.6 migrations (including 08, 13, 14) and the existing resource-folders
-- schema + active-account security. No originals, content, plans or existing folders deleted.
begin;
do $$
begin
  if to_regclass('public.lesson_library_files') is null
     or to_regclass('public.resource_folders') is null
     or to_regprocedure('public.elab_library_admin()') is null
     or to_regprocedure('public.elab_active_account()') is null
     or to_regprocedure('public.is_admin()') is null then
    raise exception 'Install the existing Lesson Library, resource-folders and active-account migrations first.';
  end if;
  if exists (
    select 1 from unnest(array['syllabus_code','teaching_topics','presentation_order','teacher_only','preview_origin']) c(name)
    where not exists (select 1 from information_schema.columns
      where table_schema='public' and table_name='lesson_library_files' and column_name=c.name)
  ) then raise exception 'Apply 20261228_08_teaching_deck_navigation.sql and 20261228_13_ib_deck_controls.sql before this repair.'; end if;
  -- Do not silently grant an unusable table if its foundational policies
  -- are missing. These are the exact permissive policies from the existing
  -- folder and Lesson Library migrations.
  if not exists (select 1 from pg_policies where schemaname='public'
    and tablename='lesson_library_files' and permissive='PERMISSIVE' and cmd in ('UPDATE','ALL')) then
    raise exception 'Lesson Library UPDATE policy missing; review lesson_library_batch1.sql.';
  end if;
  if exists (select 1 from unnest(array['SELECT','INSERT','UPDATE','DELETE']) c(command)
    where not exists (select 1 from pg_policies where schemaname='public'
      and tablename='resource_folders' and permissive='PERMISSIVE' and cmd in (c.command,'ALL'))) then
    raise exception 'Resource folder policies missing; review docs/platform-sql/010_resource_folders.sql.';
  end if;
end $$;

alter table public.lesson_library_files enable row level security;
-- Only metadata fields that existing admin UI writes. Never grant table-wide UPDATE.
grant update (syllabus_code, teaching_topics, presentation_order, teacher_only, preview_origin)
  on public.lesson_library_files to authenticated;
-- Additional restrictive policy protects these grants even if a broad legacy
-- permissive UPDATE policy exists. The existing trash guard remains in effect.
drop policy if exists elab_v97_library_admin_update on public.lesson_library_files;
create policy elab_v97_library_admin_update on public.lesson_library_files
  as restrictive for update to authenticated
  using (public.elab_library_admin()) with check (public.elab_library_admin());

alter table public.resource_folders enable row level security;
revoke all on public.resource_folders from public, anon;
revoke truncate, references, trigger on public.resource_folders from authenticated;
-- Students/teachers only read the appropriate audience; only active admins mutate.
-- The original 010 policies are retained; these restrictive policies constrain any
-- legacy permissive policy. No grants to storage or question/lesson secret tables.
drop policy if exists elab_v97_folder_active on public.resource_folders;
create policy elab_v97_folder_active on public.resource_folders
  as restrictive for all to authenticated
  using (public.elab_active_account()) with check (public.elab_active_account());
drop policy if exists elab_v97_folder_read on public.resource_folders;
create policy elab_v97_folder_read on public.resource_folders
  as restrictive for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.status='active'
      and p.role in ('student','teacher') and resource_folders.audience in (p.role,'both')
  ));
drop policy if exists elab_v97_folder_insert on public.resource_folders;
create policy elab_v97_folder_insert on public.resource_folders
  as restrictive for insert to authenticated with check (public.is_admin());
drop policy if exists elab_v97_folder_update on public.resource_folders;
create policy elab_v97_folder_update on public.resource_folders
  as restrictive for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists elab_v97_folder_delete on public.resource_folders;
create policy elab_v97_folder_delete on public.resource_folders
  as restrictive for delete to authenticated using (public.is_admin());
grant select, insert, update, delete on public.resource_folders to authenticated;

-- Restore only missing reference folder categories. No files are moved or copied.
insert into public.resource_folders (parent_id,audience,name,slug,sort_order,access_tier)
select null,'teacher',v.name,v.slug,v.ord,'free'
from (values ('Notes','notes',10),('Worksheets','worksheets',20),
 ('Lab manuals','lab-manuals',30),('PPTs (presentable)','ppts',40),
 ('Question sets','question-sets',50),('Assessments and mark schemes','assessments',60),
 ('Videos and links','videos-links',70),('Unit planners','unit-planners',80)) v(name,slug,ord)
where not exists (
 select 1 from public.resource_folders f where f.parent_id is null
  and f.audience in ('teacher','both') and (f.slug=v.slug or lower(f.name)=lower(v.name))
)
on conflict do nothing;

notify pgrst,'reload schema';
commit;
-- Expected: all true.
select
 has_column_privilege('authenticated','public.lesson_library_files','preview_origin','UPDATE') as preview_origin_update,
 has_column_privilege('authenticated','public.lesson_library_files','teaching_topics','UPDATE')
 and has_column_privilege('authenticated','public.lesson_library_files','syllabus_code','UPDATE')
 and has_column_privilege('authenticated','public.lesson_library_files','presentation_order','UPDATE')
 and has_column_privilege('authenticated','public.lesson_library_files','teacher_only','UPDATE') as mapping_update,
 has_table_privilege('authenticated','public.resource_folders','SELECT') as folder_read,
 has_table_privilege('authenticated','public.resource_folders','INSERT')
 and has_table_privilege('authenticated','public.resource_folders','UPDATE')
 and has_table_privilege('authenticated','public.resource_folders','DELETE') as folder_manage_under_rls,
 not has_table_privilege('anon','public.resource_folders','SELECT') as anonymous_folder_read_blocked;
