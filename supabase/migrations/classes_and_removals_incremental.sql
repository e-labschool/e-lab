-- Teacher classes/sections + removable starter decks.  Safe to run more than once.  Run after teacher_library_incremental.sql.
-- 1. teacher_classes : each teacher's own classes and sections (e.g. DP1 / A), with the curriculum and level the class follows
-- 2. teaching_decks.status may be 'archived' (that is how a starter deck is removed without it coming back)

create table if not exists public.teacher_classes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 40),
  section       text check (section is null or char_length(btrim(section)) between 1 and 20),
  curriculum_id text not null default 'ib-dp',
  level         text check (level is null or level in ('AS','A','AS & A')),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);
create unique index if not exists teacher_classes_unique on public.teacher_classes (user_id, lower(name), lower(coalesce(section, '')));
alter table public.teacher_classes enable row level security;
drop policy if exists "Teachers read own classes" on public.teacher_classes;
create policy "Teachers read own classes" on public.teacher_classes for select using (user_id = auth.uid());
drop policy if exists "Teachers add own classes" on public.teacher_classes;
create policy "Teachers add own classes" on public.teacher_classes for insert with check (user_id = auth.uid());
drop policy if exists "Teachers change own classes" on public.teacher_classes;
create policy "Teachers change own classes" on public.teacher_classes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Teachers delete own classes" on public.teacher_classes;
create policy "Teachers delete own classes" on public.teacher_classes for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.teacher_classes to authenticated;

-- 2: widen the status check (the constraint name is Postgres's default; this finds it whatever it is called)
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.teaching_decks'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%status%';
  if c is not null then execute format('alter table public.teaching_decks drop constraint %I', c); end if;
  alter table public.teaching_decks add constraint teaching_decks_status_check check (status in ('draft','published','archived'));
end $$;

select to_regclass('public.teacher_classes') is not null as teacher_classes,
       (select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.teaching_decks'::regclass and conname='teaching_decks_status_check') as deck_status_check;
