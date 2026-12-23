-- e-Lab v8 final release: READ-ONLY check. Safe to run before migrations.
-- Copy the entire file into Supabase SQL Editor, Run, and share the result.
-- This checks structure/grants only; it cannot contact an Edge Function
-- or confirm authorization for every actual lesson. It changes no records,
-- storage settings, policies, functions, grants, or user accounts.
with objects(label, object_name) as (
  values
    ('Platform settings', 'public.platform_settings'),
    ('Public platform settings view', 'public.platform_settings_public'),
    ('Simulation access', 'public.simulation_access'),
    ('User access', 'public.user_access'),
    ('Learn pages', 'public.learn_pages'),
    ('Learn blocks', 'public.learn_blocks'),
    ('Private media references', 'public.elab_media_references'),
    ('Private media source index', 'public.elab_media_reference_source_idx'),
    ('Private media rate counter', 'public.elab_media_rate')
), functions(label, signature) as (
  values ('Admin role helper', 'public.is_admin()'),
         ('Private media permission RPC', 'public.elab_media_request(text,text)'),
         ('Private media index trigger function', 'public.elab_media_index_trigger()'),
         ('Classroom assignable resources RPC', 'public.classroom_assignable_resources()'),
         ('Classroom native submission RPC', 'public.submit_classroom_work(uuid,text,text,text)')
), sources(name) as (
  values ('learn_blocks'), ('learn_manual_questions'),
         ('questions'), ('question_versions'), ('teaching_decks')
), settings_columns(name) as (
  values ('custom_print_header'), ('bundle_related_sims')
), checks as (
  select 1 as section, label as check_item,
    case when to_regclass(object_name) is not null then 'PRESENT' else 'MISSING' end as status,
    object_name as details from objects
  union all
  select 2, label, case when to_regprocedure(signature) is not null then 'PRESENT' else 'MISSING' end,
    signature from functions
  union all
  select 3, 'Platform settings flag: ' || name,
    case when exists (select 1 from information_schema.columns c
      where c.table_schema='public' and c.table_name='platform_settings_public' and c.column_name=name)
      then 'PRESENT' else 'MISSING' end, 'public.platform_settings_public' from settings_columns
  union all
  select 4, 'Media bucket: ' || expected.id,
    case when b.id is null then 'MISSING' when b.public then 'PUBLIC - REVIEW CUTOVER' else 'PRIVATE' end,
    case when b.id is null then 'Bucket not found' when b.public
      then 'Public URLs may expose content; do not flip until preflight passes.'
      else 'Private bucket; keep it private.' end
    from (values ('learn-media'), ('question-media')) expected(id)
    left join storage.buckets b on b.id=expected.id
  union all
  select 5, 'Direct Storage SELECT guard',
    case when exists (select 1 from pg_policies where schemaname='storage'
        and tablename='objects' and policyname='elab_batch5_media_direct_select'
        and permissive='RESTRICTIVE' and cmd='SELECT' and 'public'=any(roles))
      then 'PRESENT - REVIEW DEFINITION' else 'MISSING OR DIFFERENT' end,
    coalesce((select qual from pg_policies where schemaname='storage' and tablename='objects'
      and policyname='elab_batch5_media_direct_select'), 'No matching policy')
  union all
  select 5, 'Storage objects RLS',
    case when c.relrowsecurity then 'ENABLED' else 'REVIEW' end,
    'storage.objects' from pg_class c where c.oid=to_regclass('storage.objects')
  union all
  select 6, 'Media permission RPC grants',
    case when p.oid is null then 'MISSING'
      when has_function_privilege('authenticated',p.oid,'EXECUTE')
       and not has_function_privilege('anon',p.oid,'EXECUTE') and p.prosecdef
      then 'EXPECTED' else 'REVIEW' end,
    case when p.oid is null then 'RPC not installed' else
      'authenticated='||has_function_privilege('authenticated',p.oid,'EXECUTE')::text||
      ', anon='||has_function_privilege('anon',p.oid,'EXECUTE')::text||
      ', security_definer='||p.prosecdef::text end
    from (select to_regprocedure('public.elab_media_request(text,text)') as oid) r
    left join pg_proc p on p.oid=r.oid
  union all
  select 7, 'Media reference trigger: '||s.name,
    case when to_regclass('public.'||s.name) is null then 'SOURCE TABLE MISSING'
      when exists(select 1 from pg_trigger t where t.tgrelid=to_regclass('public.'||s.name)
        and t.tgname='elab_media_index' and not t.tgisinternal and t.tgenabled in ('O','A')
        and t.tgfoid=to_regprocedure('public.elab_media_index_trigger()'))
      then 'PRESENT' else 'MISSING OR DISABLED' end,
    'Checks the central content indexing trigger' from sources s
  union all
  select 8, 'Internal media table: '||o.name,
    case when c.oid is null then 'MISSING'
      when c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      then 'EXPECTED' else 'REVIEW' end,
    'RLS and absence of direct ordinary-user table grants'
    from (values ('elab_media_references'),('elab_media_rate')) o(name)
    left join pg_class c on c.oid=to_regclass('public.'||o.name)
)
select check_item,status,details from checks order by section,check_item;
