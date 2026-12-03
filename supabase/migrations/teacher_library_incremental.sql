-- Teacher library + "My lessons" folders.  Safe to run more than once.  Run AFTER class_planner_full_incremental.sql and 010_resource_folders.sql.
-- 1. resources.topic_codes   : syllabus codes (units, topics or statements, e.g. R3.1 or R3.1.4) a file is tagged with
-- 2. resource_folders        : teacher folders by type (Notes, Worksheets, Lab manuals, PPTs, Question sets, Assessments, Videos and links, Unit planners)
-- 3. lesson_folders          : each teacher's OWN folders for organising lessons (max 2 levels deep, max 30 per teacher); nothing to do with resource_folders
-- 4. class_plans.folder_id / topic_codes

-- 1 --------------------------------------------------------------------------------------------
alter table public.resources add column if not exists topic_codes text[] not null default '{}';
create index if not exists resources_topic_codes_gin on public.resources using gin (topic_codes);

-- 2 --------------------------------------------------------------------------------------------
insert into public.resource_folders (parent_id, audience, name, slug, sort_order, access_tier)
select null, 'teacher', v.name, v.slug, v.ord, 'free'
from (values
  ('Notes',                         'notes',            10),
  ('Worksheets',                    'worksheets',       20),
  ('Lab manuals',                   'lab-manuals',      30),
  ('PPTs (presentable)',            'ppts',             40),
  ('Question sets',                 'question-sets',    50),
  ('Assessments and mark schemes',  'assessments',      60),
  ('Videos and links',              'videos-links',     70),
  ('Unit planners',                 'unit-planners',    80)
) as v(name, slug, ord)
where not exists (
  select 1 from public.resource_folders f
  where f.parent_id is null and f.audience = 'teacher' and f.slug = v.slug
);

-- 3 --------------------------------------------------------------------------------------------
create table if not exists public.lesson_folders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  parent_id  uuid references public.lesson_folders(id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lesson_folders_user_idx on public.lesson_folders (user_id, parent_id);

create or replace function public.lesson_folders_guard() returns trigger language plpgsql as $$
declare depth int := 1; cur uuid := new.parent_id; owner uuid;
begin
  while cur is not null loop
    select user_id, parent_id into owner, cur from public.lesson_folders where id = cur;
    if owner is distinct from new.user_id then raise exception 'Parent folder belongs to someone else'; end if;
    depth := depth + 1;
    if depth > 2 then raise exception 'Folders can only go two levels deep'; end if;
  end loop;
  if tg_op = 'INSERT' and (select count(*) from public.lesson_folders where user_id = new.user_id) >= 30 then
    raise exception 'You can have up to 30 folders';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists lesson_folders_guard_trg on public.lesson_folders;
create trigger lesson_folders_guard_trg before insert or update of parent_id, name on public.lesson_folders
  for each row execute function public.lesson_folders_guard();

alter table public.lesson_folders enable row level security;
drop policy if exists "Teachers read own lesson folders" on public.lesson_folders;
create policy "Teachers read own lesson folders" on public.lesson_folders for select using (user_id = auth.uid());
drop policy if exists "Teachers add own lesson folders" on public.lesson_folders;
create policy "Teachers add own lesson folders" on public.lesson_folders for insert with check (user_id = auth.uid());
drop policy if exists "Teachers change own lesson folders" on public.lesson_folders;
create policy "Teachers change own lesson folders" on public.lesson_folders for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Teachers delete own lesson folders" on public.lesson_folders;
create policy "Teachers delete own lesson folders" on public.lesson_folders for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.lesson_folders to authenticated;

-- 4 --------------------------------------------------------------------------------------------
alter table public.class_plans add column if not exists folder_id uuid references public.lesson_folders(id) on delete set null;
alter table public.class_plans add column if not exists topic_codes text[] not null default '{}';
create index if not exists class_plans_folder_idx on public.class_plans (folder_id);

-- check (one row; expect topic_codes true, 8 teacher folders at least, lesson_folders true, both plan columns true)
select
  exists (select 1 from information_schema.columns where table_name='resources' and column_name='topic_codes') as resources_topic_codes,
  (select count(*) from public.resource_folders where audience='teacher' and parent_id is null) as teacher_folders,
  to_regclass('public.lesson_folders') is not null as lesson_folders,
  exists (select 1 from information_schema.columns where table_name='class_plans' and column_name='folder_id') as plan_folder_id,
  exists (select 1 from information_schema.columns where table_name='class_plans' and column_name='topic_codes') as plan_topic_codes;
