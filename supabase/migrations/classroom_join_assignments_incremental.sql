-- e-Lab classroom: students join a teacher's class with a code, teachers set assignments and see who has done them.
-- Safe to run more than once.  Run after classes_and_removals_incremental.sql.
--   1. teacher_classes.join_code      : short code a teacher gives the class
--   2. class_members                  : which students are in which class (students join ONLY through join_class())
--   3. class_assignments              : something a teacher sets for a class (a simulation, a lesson, practice, a link)
--   4. assignment_progress            : a student marking an assignment done
--   5. functions: join_class(code), leave_class(class_id), class_roster(class_id), my_classes()

-- 1 ------------------------------------------------------------------------------------------------------------
create or replace function public.make_join_code() returns text language plpgsql as $$
declare chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; code text; i int;  -- no 0/O/1/I/L to avoid mix-ups
begin
  loop
    code := '';
    for i in 1..6 loop code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from public.teacher_classes where join_code = code);
  end loop;
  return code;
end $$;

alter table public.teacher_classes add column if not exists join_code text;
alter table public.teacher_classes add column if not exists join_open boolean not null default true;
update public.teacher_classes set join_code = public.make_join_code() where join_code is null;
alter table public.teacher_classes alter column join_code set default public.make_join_code();
alter table public.teacher_classes alter column join_code set not null;
create unique index if not exists teacher_classes_join_code_key on public.teacher_classes (join_code);

-- 2 ------------------------------------------------------------------------------------------------------------
create table if not exists public.class_members (
  class_id   uuid not null references public.teacher_classes(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index if not exists class_members_student_idx on public.class_members (student_id);
alter table public.class_members enable row level security;
drop policy if exists "Students read own memberships" on public.class_members;
create policy "Students read own memberships" on public.class_members for select using (student_id = auth.uid());
drop policy if exists "Teachers read members of own classes" on public.class_members;
create policy "Teachers read members of own classes" on public.class_members for select
  using (exists (select 1 from public.teacher_classes c where c.id = class_id and c.user_id = auth.uid()));
drop policy if exists "Teachers remove members of own classes" on public.class_members;
create policy "Teachers remove members of own classes" on public.class_members for delete
  using (exists (select 1 from public.teacher_classes c where c.id = class_id and c.user_id = auth.uid()));
drop policy if exists "Students leave their own classes" on public.class_members;
create policy "Students leave their own classes" on public.class_members for delete using (student_id = auth.uid());
grant select, delete on public.class_members to authenticated;   -- no insert grant: joining goes through join_class()

-- 3 ------------------------------------------------------------------------------------------------------------
create table if not exists public.class_assignments (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.teacher_classes(id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  kind       text not null default 'link' check (kind in ('simulation','lesson','practice','resource','link')),
  link_path  text not null check (link_path like '/%' and char_length(link_path) <= 300),   -- an in-app path only
  notes      text check (notes is null or char_length(notes) <= 1000),
  due_at     timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists class_assignments_class_idx on public.class_assignments (class_id, due_at);
alter table public.class_assignments enable row level security;
drop policy if exists "Teachers manage assignments of own classes" on public.class_assignments;
create policy "Teachers manage assignments of own classes" on public.class_assignments for all
  using (exists (select 1 from public.teacher_classes c where c.id = class_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.teacher_classes c where c.id = class_id and c.user_id = auth.uid()));
drop policy if exists "Students read assignments of their classes" on public.class_assignments;
create policy "Students read assignments of their classes" on public.class_assignments for select
  using (exists (select 1 from public.class_members m where m.class_id = class_assignments.class_id and m.student_id = auth.uid()));
grant select, insert, update, delete on public.class_assignments to authenticated;

-- 4 ------------------------------------------------------------------------------------------------------------
create table if not exists public.assignment_progress (
  assignment_id uuid not null references public.class_assignments(id) on delete cascade,
  student_id    uuid not null references auth.users(id) on delete cascade,
  done_at       timestamptz not null default now(),
  primary key (assignment_id, student_id)
);
alter table public.assignment_progress enable row level security;
drop policy if exists "Students manage own progress" on public.assignment_progress;
create policy "Students manage own progress" on public.assignment_progress for all
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and exists (
    select 1 from public.class_assignments a join public.class_members m on m.class_id = a.class_id
     where a.id = assignment_id and m.student_id = auth.uid()));
drop policy if exists "Teachers read progress of own classes" on public.assignment_progress;
create policy "Teachers read progress of own classes" on public.assignment_progress for select
  using (exists (select 1 from public.class_assignments a join public.teacher_classes c on c.id = a.class_id
                  where a.id = assignment_id and c.user_id = auth.uid()));
grant select, insert, update, delete on public.assignment_progress to authenticated;

-- 5 ------------------------------------------------------------------------------------------------------------
create or replace function public.join_class(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.teacher_classes; r text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select role into r from public.profiles where id = auth.uid();
  if r is distinct from 'student' then raise exception 'Only student accounts can join a class.'; end if;
  select * into c from public.teacher_classes where join_code = upper(btrim(p_code)) and join_open;
  if not found then raise exception 'That class code was not found, or the class is closed to new students.'; end if;
  insert into public.class_members (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  return jsonb_build_object('class_id', c.id, 'name', c.name, 'section', c.section);
end $$;

create or replace function public.leave_class(p_class_id uuid) returns void language sql security definer set search_path = public as $$
  delete from public.class_members where class_id = p_class_id and student_id = auth.uid();
$$;

-- Roster for the class's own teacher: names and level only (no email).
create or replace function public.class_roster(p_class_id uuid)
returns table (student_id uuid, full_name text, level text, joined_at timestamptz)
language sql security definer set search_path = public as $$
  select m.student_id, coalesce(nullif(btrim(p.full_name), ''), 'Student'), p.level, m.joined_at
    from public.class_members m
    join public.teacher_classes c on c.id = m.class_id and c.user_id = auth.uid()
    left join public.profiles p on p.id = m.student_id
   where m.class_id = p_class_id
   order by 2;
$$;

-- A student's classes with the teacher's name.
create or replace function public.my_classes()
returns table (class_id uuid, name text, section text, teacher_name text, joined_at timestamptz)
language sql security definer set search_path = public as $$
  select c.id, c.name, c.section, coalesce(nullif(btrim(t.full_name), ''), 'Your teacher'), m.joined_at
    from public.class_members m
    join public.teacher_classes c on c.id = m.class_id
    left join public.profiles t on t.id = c.user_id
   where m.student_id = auth.uid()
   order by m.joined_at desc;
$$;

grant execute on function public.join_class(text), public.leave_class(uuid), public.class_roster(uuid), public.my_classes() to authenticated;

select to_regclass('public.class_members') is not null as class_members,
       to_regclass('public.class_assignments') is not null as class_assignments,
       to_regclass('public.assignment_progress') is not null as assignment_progress;
