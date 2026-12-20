-- e-Lab Batch 4: staged security migration. Review live schema/preflight first.
-- Requires prior resources, profiles/status, admin access, platform settings and
-- lesson library migrations. No existing content or user records are removed.
begin;
alter table public.resources add column if not exists download_allowed boolean not null default false;
alter table public.platform_settings
  add column if not exists allow_resource_downloads boolean not null default true,
  add column if not exists premium_enabled boolean not null default false,
  add column if not exists require_login_for_simulations boolean not null default true,
  add column if not exists download_requires_premium boolean not null default false;
-- Keep the user's choice: all regular content routes require sign-in, multiple logins remain allowed.
update public.platform_settings set require_login_for_simulations=true where id=1 and not require_login_for_simulations;
-- Preserve all pre-existing public view columns and their order, including optional settings.
do $$
declare col text; extra text:=''; old_def text;
begin
  foreach col in array array['premium_enabled','require_login_for_simulations','download_requires_premium','allow_resource_downloads'] loop
    if not exists(select 1 from pg_attribute where attrelid='public.platform_settings_public'::regclass and attname=col and attnum>0 and not attisdropped) then
      extra:=extra||format(', s.%I',col);
    end if;
  end loop;
  if extra<>'' then
    old_def:=regexp_replace(pg_get_viewdef('public.platform_settings_public'::regclass,true),';[[:space:]]*$','');
    execute 'create or replace view public.platform_settings_public as select old_settings.*'||extra||' from ('||old_def||') old_settings cross join public.platform_settings s where s.id=1';
  end if;
end $$;
grant select on public.platform_settings_public to anon,authenticated;

create or replace function public.elab_active_account() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='active' and p.role in ('student','teacher','admin'))
$$;
-- Existing admin policies use this exact zero-argument helper; now suspension is enforced at the API too.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='active' and p.role='admin')
$$;
create or replace function public.is_teacher_or_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='active' and p.role in ('teacher','admin'))
$$;
-- No client-editable metadata is trusted. The existing Admin → Access table is the source of truth.
create or replace function public.has_entitlement(p_tier text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_active_account() and (p_tier='free' or (p_tier='premium' and (public.is_admin() or exists(
   select 1 from public.user_access a where a.user_id=auth.uid() and a.plan in ('premium','school')
     and (a.starts_at is null or a.starts_at<=now()) and (a.expires_at is null or a.expires_at>now())
 ))))
$$;
create or replace function public.resource_downloads_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_admin() or (public.elab_active_account() and coalesce((select s.allow_resource_downloads
    and (not (s.premium_enabled and s.download_requires_premium) or public.has_entitlement('premium'))
    from public.platform_settings s where s.id=1),false))
$$;
create or replace function public.elab_premium_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select s.premium_enabled from public.platform_settings s where s.id=1),true)
$$;
-- Correct the Admin Access view: scheduled and expired access is not effective access.
create or replace view public.user_access_overview with (security_invoker=true) as
select p.id as user_id,p.full_name,p.email,p.role,p.school,p.country,p.status as account_status,p.created_at as joined_at,
 coalesce(ua.plan,'free') as plan,ua.starts_at,ua.expires_at,
 case when ua.plan is null or ua.plan='free' then 'active'
      when ua.starts_at is not null and ua.starts_at>now() then 'scheduled'
      when ua.expires_at is not null and ua.expires_at<=now() then 'expired' else 'active' end as access_status,
 case when p.status<>'active' or (ua.starts_at is not null and ua.starts_at>now()) or (ua.expires_at is not null and ua.expires_at<=now()) then 'free'
      else coalesce(ua.plan,'free') end as effective_plan
from public.profiles p left join public.user_access ua on ua.user_id=p.id where p.role in ('student','teacher');
grant select on public.user_access_overview to authenticated;
-- Inherited tier protection, even on installations where the optional folder migration is present.
create or replace function public.elab_resource_folder_is_free(p_folder uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare result boolean;
begin
 if p_folder is null then return true; end if;
 if to_regclass('public.resource_folders') is null then return false; end if;
 execute 'with recursive a as (
   select id,parent_id,access_tier,array[id] as visited, false as cycle from public.resource_folders where id=$1
   union all select f.id,f.parent_id,f.access_tier,a.visited||f.id,f.id=any(a.visited)
   from public.resource_folders f join a on f.id=a.parent_id where not a.cycle and cardinality(a.visited)<20
 ) select coalesce(bool_and(access_tier=''free'' and not cycle),false) and coalesce(bool_or(parent_id is null),false) from a'
 into result using p_folder;
 return coalesce(result,false);
end $$;
create or replace function public.elab_resource_visible(p_status text,p_audience text,p_tier text,p_folder uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_admin() or (public.elab_active_account() and p_status='published'
 and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('student','teacher') and p_audience in (p.role,'both'))
 and (not public.elab_premium_enabled() or (p_tier='free' and public.elab_resource_folder_is_free(p_folder)) or public.has_entitlement('premium')))
$$;
create or replace function public.elab_resource_storage_read(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.is_admin() or (public.resource_downloads_enabled() and exists(
   select 1 from public.resources r where r.file_path=p_name and r.download_allowed is true and r.is_locked is false
   and public.elab_resource_visible(r.status,r.audience,r.access_tier,(to_jsonb(r)->>'folder_id')::uuid)
 ))
$$;
-- Functions used by TO PUBLIC restrictive RLS return false without a verified active profile.
do $$ declare f text; begin
 foreach f in array array['elab_active_account()','is_admin()','is_teacher_or_admin()','has_entitlement(text)','resource_downloads_enabled()','elab_premium_enabled()','elab_resource_folder_is_free(uuid)','elab_resource_visible(text,text,text,uuid)','elab_resource_storage_read(text)'] loop
   execute 'revoke all on function public.'||f||' from public,anon,authenticated';
   execute 'grant execute on function public.'||f||' to anon,authenticated';
 end loop;
end $$;

-- Prevent a malicious client from using a legacy or accidentally broad UPDATE policy.
create or replace function public.elab_profile_protected_fields() returns trigger
language plpgsql set search_path='' as $$
begin
 if auth.uid() is not null and not public.is_admin() and
    (old.id is distinct from new.id or old.role is distinct from new.role or old.status is distinct from new.status) then
   raise exception 'Cannot change protected profile fields' using errcode='42501';
 end if;
 return new;
end $$;
drop trigger if exists elab_batch4_profile_guard on public.profiles;
create trigger elab_batch4_profile_guard before update on public.profiles for each row execute function public.elab_profile_protected_fields();
revoke all on function public.elab_profile_protected_fields() from public,anon,authenticated;
alter table public.profiles enable row level security;
drop policy if exists elab_batch4_profile_select on public.profiles;
create policy elab_batch4_profile_select on public.profiles as restrictive for select to public using(id=auth.uid() or public.is_admin());
drop policy if exists elab_batch4_profile_delete on public.profiles;
create policy elab_batch4_profile_delete on public.profiles as restrictive for delete to public using(public.is_admin());
drop policy if exists elab_batch4_profile_update on public.profiles;
create policy elab_batch4_profile_update on public.profiles as restrictive for update to public
 using (public.is_admin() or (public.elab_active_account() and id=auth.uid()))
 with check (public.is_admin() or (public.elab_active_account() and id=auth.uid()));
-- Existing self-service profile creation happens through the auth trigger; never allow a raw client insert of a chosen role.
drop policy if exists elab_batch4_profile_insert on public.profiles;
create policy elab_batch4_profile_insert on public.profiles as restrictive for insert to public with check(public.is_admin());
-- Access/settings write controls (SELECT policies continue allowing each user's own access record).
alter table public.user_access enable row level security;
alter table public.platform_settings enable row level security;
drop policy if exists elab_batch4_access_select on public.user_access;
create policy elab_batch4_access_select on public.user_access as restrictive for select to public using(user_id=auth.uid() or public.is_admin());
drop policy if exists elab_batch4_settings_select on public.platform_settings;
create policy elab_batch4_settings_select on public.platform_settings as restrictive for select to public using(public.is_admin());
do $$ declare t text; begin
 foreach t in array array['user_access','platform_settings'] loop
   execute format('drop policy if exists elab_batch4_active on public.%I',t);
   execute format('create policy elab_batch4_active on public.%I as restrictive for all to public using (public.elab_active_account()) with check (public.elab_active_account())',t);
     execute format('drop policy if exists elab_batch4_admin_insert on public.%I',t);
     execute format('create policy elab_batch4_admin_insert on public.%I as restrictive for insert to public with check(public.is_admin())',t);
     execute format('drop policy if exists elab_batch4_admin_update on public.%I',t);
     execute format('create policy elab_batch4_admin_update on public.%I as restrictive for update to public using(public.is_admin()) with check(public.is_admin())',t);
     execute format('drop policy if exists elab_batch4_admin_delete on public.%I',t);
     execute format('create policy elab_batch4_admin_delete on public.%I as restrictive for delete to public using(public.is_admin())',t);
 end loop;
end $$;
-- Curated public settings view runs as its owner. No secrets are added to it.

alter table public.resources enable row level security;
drop policy if exists elab_batch4_resource_select on public.resources;
create policy elab_batch4_resource_select on public.resources as restrictive for select to public
using (public.elab_resource_visible(status,audience,access_tier,(to_jsonb(resources)->>'folder_id')::uuid)
       and (public.is_admin() or external_url is null or not is_locked));
drop policy if exists elab_batch4_resource_insert on public.resources;
create policy elab_batch4_resource_insert on public.resources as restrictive for insert to public with check(public.is_admin());
drop policy if exists elab_batch4_resource_update on public.resources;
create policy elab_batch4_resource_update on public.resources as restrictive for update to public using(public.is_admin()) with check(public.is_admin());
drop policy if exists elab_batch4_resource_delete on public.resources;
create policy elab_batch4_resource_delete on public.resources as restrictive for delete to public using(public.is_admin());
-- Legacy resources can only be served as raw files if explicitly authorised. A raw PDF opened
-- in a browser is downloadable by nature. Use Lesson Library for protected display instead.
update storage.buckets set public=false where id='resources';
drop policy if exists elab_batch4_storage_select on storage.objects;
create policy elab_batch4_storage_select on storage.objects as restrictive for select to public using (
  case when bucket_id='resources' then public.elab_resource_storage_read(name)
       when bucket_id in ('learn-media','question-media') then public.is_admin()
       else true end);
drop policy if exists elab_batch4_resource_storage_allow on storage.objects;
create policy elab_batch4_resource_storage_allow on storage.objects for select to authenticated using(bucket_id='resources' and public.elab_resource_storage_read(name));
drop policy if exists elab_batch4_storage_insert on storage.objects;
create policy elab_batch4_storage_insert on storage.objects as restrictive for insert to public with check(bucket_id not in ('resources','learn-media','question-media') or public.is_admin());
drop policy if exists elab_batch4_storage_update on storage.objects;
create policy elab_batch4_storage_update on storage.objects as restrictive for update to public using(bucket_id not in ('resources','learn-media','question-media') or public.is_admin()) with check(bucket_id not in ('resources','learn-media','question-media') or public.is_admin());
drop policy if exists elab_batch4_storage_delete on storage.objects;
create policy elab_batch4_storage_delete on storage.objects as restrictive for delete to public using(bucket_id not in ('resources','learn-media','question-media') or public.is_admin());
-- Existing Learn/question image URLs continue working in their current PUBLIC buckets.
-- Their object listing/signing is admin-only, but moving those bytes behind authenticated delivery
-- requires the separate content-aware migration described in SECURITY_BATCH4.md.

-- Add guards without deleting the existing policies; older permissive policies cannot OR around them.
-- Optional features may not have been installed; only guard tables that actually exist.
do $$ declare t text; begin
 foreach t in array array['class_plans','teacher_classes','question_papers'] loop
  if to_regclass('public.'||t) is not null then
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists elab_batch4_owner on public.%I',t);
    execute format('create policy elab_batch4_owner on public.%I as restrictive for all to public using (public.is_teacher_or_admin() and user_id=auth.uid()) with check (public.is_teacher_or_admin() and user_id=auth.uid())',t);
  end if;
 end loop;
 if to_regclass('public.teaching_decks') is not null then
   drop policy if exists elab_batch4_deck_read on public.teaching_decks;
   create policy elab_batch4_deck_read on public.teaching_decks as restrictive for select to public
    using(public.is_admin() or (public.is_teacher_or_admin() and (owner_id=auth.uid() or (owner_id is null and status='published'))));
   drop policy if exists elab_batch4_deck_insert on public.teaching_decks;
   create policy elab_batch4_deck_insert on public.teaching_decks as restrictive for insert to public with check(public.is_teacher_or_admin() and (owner_id=auth.uid() or (owner_id is null and public.is_admin())));
   drop policy if exists elab_batch4_deck_update on public.teaching_decks;
   create policy elab_batch4_deck_update on public.teaching_decks as restrictive for update to public using(public.is_teacher_or_admin() and (owner_id=auth.uid() or (owner_id is null and public.is_admin()))) with check(public.is_teacher_or_admin() and (owner_id=auth.uid() or (owner_id is null and public.is_admin())));
   drop policy if exists elab_batch4_deck_delete on public.teaching_decks;
   create policy elab_batch4_deck_delete on public.teaching_decks as restrictive for delete to public using(public.is_teacher_or_admin() and (owner_id=auth.uid() or (owner_id is null and public.is_admin())));
 end if;
 if to_regclass('public.lesson_blocks') is not null then
   drop policy if exists elab_batch4_owner on public.lesson_blocks;
   create policy elab_batch4_owner on public.lesson_blocks as restrictive for all to public
   using(public.is_teacher_or_admin() and user_id=auth.uid() and exists(select 1 from public.class_plans p where p.id=lesson_blocks.class_plan_id and p.user_id=auth.uid()))
   with check(public.is_teacher_or_admin() and user_id=auth.uid() and exists(select 1 from public.class_plans p where p.id=lesson_blocks.class_plan_id and p.user_id=auth.uid()));
 end if;
 if to_regclass('public.question_paper_items') is not null then
   drop policy if exists elab_batch4_owner on public.question_paper_items;
   create policy elab_batch4_owner on public.question_paper_items as restrictive for all to public
   using(public.is_teacher_or_admin() and exists(select 1 from public.question_papers p where p.id=question_paper_items.paper_id and p.user_id=auth.uid()))
   with check(public.is_teacher_or_admin() and exists(select 1 from public.question_papers p where p.id=question_paper_items.paper_id and p.user_id=auth.uid()));
 end if;
 foreach t in array array['learn_pages','learn_blocks','learn_check_questions','learn_manual_questions','questions','question_secrets','learn_manual_question_secrets'] loop
  if to_regclass('public.'||t) is not null then
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists elab_batch4_active on public.%I',t);
    execute format('create policy elab_batch4_active on public.%I as restrictive for all to public using(public.elab_active_account()) with check(public.elab_active_account())',t);
  end if;
 end loop;
end $$;
-- Preserve existing SL/HL enforcement and include status. This helper is called by the
-- latest Learn checking RPCs. Preflight must verify those RPCs use this helper.
create or replace function public.can_access_learn_page_for_current_user(p_page_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_active_account() and exists(
   select 1 from public.learn_pages lp join public.profiles p on p.id=auth.uid()
   where lp.id=p_page_id and lp.status='published'
     and (p.role in ('admin','teacher') or upper(coalesce(p.level,'SL'))='HL' or upper(coalesce(lp.level,'SL/HL'))<>'HL'))
$$;
revoke all on function public.can_access_learn_page_for_current_user(uuid) from public,anon,authenticated;
grant execute on function public.can_access_learn_page_for_current_user(uuid) to authenticated;
create or replace function public.can_access_learn_check_for_current_user(p_page_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.can_access_learn_page_for_current_user(p_page_id) and not exists(
   select 1 from public.learn_blocks b join public.profiles p on p.id=auth.uid()
   where b.page_id=p_page_id and b.block_type='check_understanding' and b.visible
   and p.role='student' and upper(coalesce(p.level,'SL'))<>'HL'
   and lower(coalesce(b.content->>'audience','both'))='hl')
$$;
revoke all on function public.can_access_learn_check_for_current_user(uuid) from public,anon,authenticated;
grant execute on function public.can_access_learn_check_for_current_user(uuid) to authenticated;
-- Admin-only writes for centrally authored content; direct answer-secret reads are
-- never needed by teachers/students (the existing checked RPCs supply authorised results).
do $$ declare t text; begin
 foreach t in array array['learn_pages','learn_blocks','learn_check_questions','learn_manual_questions','questions','question_versions','question_secrets','question_version_secrets','learn_manual_question_secrets'] loop
  if to_regclass('public.'||t) is null then continue; end if;
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists elab_batch4_admin_insert on public.%I',t);
  execute format('create policy elab_batch4_admin_insert on public.%I as restrictive for insert to public with check(public.is_admin())',t);
  execute format('drop policy if exists elab_batch4_admin_update on public.%I',t);
  execute format('create policy elab_batch4_admin_update on public.%I as restrictive for update to public using(public.is_admin()) with check(public.is_admin())',t);
  execute format('drop policy if exists elab_batch4_admin_delete on public.%I',t);
  execute format('create policy elab_batch4_admin_delete on public.%I as restrictive for delete to public using(public.is_admin())',t);
 end loop;
 foreach t in array array['question_secrets','question_version_secrets','learn_manual_question_secrets'] loop
  if to_regclass('public.'||t) is null then continue; end if;
  execute format('drop policy if exists elab_batch4_secret_select on public.%I',t);
  execute format('create policy elab_batch4_secret_select on public.%I as restrictive for select to public using(public.is_admin())',t);
 end loop;
 if to_regclass('public.question_versions') is not null then
   drop policy if exists elab_batch4_version_active on public.question_versions;
   create policy elab_batch4_version_active on public.question_versions as restrictive for select to public using(public.elab_active_account());
 end if;
end $$;
drop policy if exists elab_batch4_learn_select on public.learn_pages;
create policy elab_batch4_learn_select on public.learn_pages as restrictive for select to public
 using(public.is_admin() or public.can_access_learn_page_for_current_user(id));
drop policy if exists elab_batch4_learn_block_select on public.learn_blocks;
create policy elab_batch4_learn_block_select on public.learn_blocks as restrictive for select to public
 using(public.is_admin() or (visible and public.can_access_learn_page_for_current_user(page_id)
 and exists(select 1 from public.profiles p where p.id=auth.uid() and (p.role<>'student' or upper(coalesce(p.level,'SL'))='HL' or lower(coalesce(content->>'audience','both'))<>'hl'))));
do $$ declare t text; begin
 foreach t in array array['learn_check_questions','learn_manual_questions'] loop
   if to_regclass('public.'||t) is null then continue; end if;
   execute format('drop policy if exists elab_batch4_learn_check_select on public.%I',t);
   execute format('create policy elab_batch4_learn_check_select on public.%I as restrictive for select to public using(public.is_admin() or public.can_access_learn_check_for_current_user(page_id))',t);
 end loop;
 if to_regclass('public.questions') is not null then
   drop policy if exists elab_batch4_question_read on public.questions;
   create policy elab_batch4_question_read on public.questions as restrictive for select to public using(public.is_admin() or (public.elab_active_account() and status='published'));
 end if;
end $$;
notify pgrst,'reload schema';
commit;
