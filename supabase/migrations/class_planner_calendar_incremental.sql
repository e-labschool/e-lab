-- e-Lab: Class Planner calendar — one small addition.
-- NOT run automatically. Run in the Supabase SQL Editor after class-planner-migration.sql.
-- Adds a free-text lesson note to each class plan (the "Notes" box under the day's timeline).
alter table public.class_plans add column if not exists notes text;
