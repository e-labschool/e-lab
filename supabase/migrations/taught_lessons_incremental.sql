-- Lets the planner show "3 taught" per section: a lesson is stamped when a teacher runs it to the end in classroom mode.
-- Safe to run more than once.
alter table public.class_plans add column if not exists taught_on date;
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'class_plans' and column_name = 'taught_on';
