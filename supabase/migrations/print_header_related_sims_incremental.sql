-- e-Lab: print-header switch + Related simulations per lesson bundle.
-- Run once in the Supabase SQL Editor (safe to re-run). Needs admin-settings-migration.sql already applied.

alter table public.platform_settings
  add column if not exists custom_print_header boolean not null default false,
  add column if not exists bundle_related_sims jsonb not null default '{}'::jsonb;

-- Teachers need to READ these two values (not write), so they go through the existing curated public view.
create or replace view public.platform_settings_public as
select
  platform_name,
  tagline,
  allow_student_registration,
  allow_teacher_registration,
  maintenance_mode,
  maintenance_message,
  custom_print_header,
  bundle_related_sims
from public.platform_settings
where id = 1;

grant select on public.platform_settings_public to anon, authenticated;
