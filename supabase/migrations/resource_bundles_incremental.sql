-- Bundles: one upload holds a lesson's slides, worksheet, exit ticket, answers and so on. Each file keeps a link to its bundle and a role.
-- deck_id is set when the slides were also made presentable inside e-Lab. Safe to run more than once.
alter table public.resources add column if not exists bundle_id text;
alter table public.resources add column if not exists bundle_title text;
alter table public.resources add column if not exists file_role text;
alter table public.resources add column if not exists deck_id text;
create index if not exists resources_bundle_id_idx on public.resources (bundle_id) where bundle_id is not null;
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'resources' and column_name in ('bundle_id','bundle_title','file_role','deck_id') order by 1;
