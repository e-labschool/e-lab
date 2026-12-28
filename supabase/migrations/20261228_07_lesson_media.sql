-- Additive: lesson audio/video catalogue. Existing lessons, questions and attempts are untouched.
begin;
create table if not exists public.learn_lesson_media (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.learn_pages(id) on delete cascade,
  kind text not null check (kind in ('audio','video')),
  title text not null check (length(btrim(title)) between 1 and 180),
  description text not null default '',
  audience text not null default 'both' check (audience in ('both','hl')),
  position integer not null default 0 check (position>=0),
  published boolean not null default false,
  audio_path text,
  youtube_id text,
  transcript text not null default '',
  chapters jsonb not null default '[]'::jsonb check(jsonb_typeof(chapters)='array'),
  source_revision text,
  updated_at timestamptz not null default now(),
  check ((kind='audio' and youtube_id is null and audio_path is not null and
          audio_path ~ ('^' || id::text || '/[a-zA-Z0-9_-]+[.](mp3|m4a|ogg|wav|webm)$'))
      or (kind='video' and audio_path is null and youtube_id is not null and youtube_id ~ '^[A-Za-z0-9_-]{11}$'))
);
create index if not exists learn_lesson_media_page_idx on public.learn_lesson_media(page_id, kind, position,id);
alter table public.learn_lesson_media enable row level security;
revoke all on public.learn_lesson_media from public,anon,authenticated;
grant select,insert,update,delete on public.learn_lesson_media to authenticated;
drop policy if exists lesson_media_select on public.learn_lesson_media;
create policy lesson_media_select on public.learn_lesson_media for select to authenticated using (
  (public.is_admin() and public.elab_active_account()) or
  (published and public.can_access_learn_page_for_current_user(page_id) and
    (audience='both' or exists(select 1 from public.profiles p where p.id=auth.uid() and (p.role='teacher' or upper(coalesce(p.level,'SL'))='HL'))))
);
drop policy if exists lesson_media_admin_write on public.learn_lesson_media;
create policy lesson_media_admin_write on public.learn_lesson_media for all to authenticated
  using(public.is_admin() and public.elab_active_account()) with check(public.is_admin() and public.elab_active_account());
-- Content fingerprint changes when visible instructional material changes (including deleted/reordered blocks).
-- Only the administrator can request a fingerprint; no answer data is returned.
create or replace function public.elab_lesson_narration_revision(p_page_id uuid) returns text
language sql stable security definer set search_path='' as $$
  select case when public.is_admin() and public.elab_active_account() then
    (select md5(concat(p.title,'|',p.lesson_code,'|',p.level,'|',
      coalesce((select jsonb_agg(jsonb_build_array(b.id,b.block_type,b.position,b.content) order by b.position,b.id)::text
        from public.learn_blocks b where b.page_id=p.id and b.visible and b.block_type<>'check_understanding'),'[]')))
      from public.learn_pages p where p.id=p_page_id)
    else null end
$$;
revoke all on function public.elab_lesson_narration_revision(uuid) from public,anon,authenticated;
grant execute on function public.elab_lesson_narration_revision(uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('lesson-audio','lesson-audio',false,26214400,array['audio/mpeg','audio/mp4','audio/x-m4a','audio/ogg','audio/wav','audio/x-wav','audio/webm'])
on conflict(id) do update set public=false;
drop policy if exists lesson_audio_read on storage.objects;
create policy lesson_audio_read on storage.objects for select to authenticated using (
 bucket_id='lesson-audio' and public.is_admin() and public.elab_active_account()
);
drop policy if exists lesson_audio_admin_insert on storage.objects;
create policy lesson_audio_admin_insert on storage.objects for insert to authenticated with check (
 bucket_id='lesson-audio' and public.is_admin() and public.elab_active_account()
);
drop policy if exists lesson_audio_admin_delete on storage.objects;
create policy lesson_audio_admin_delete on storage.objects for delete to authenticated using (
 bucket_id='lesson-audio' and public.is_admin() and public.elab_active_account()
);
-- A narrowly scoped permission function avoids requiring anon to have table grants
-- merely to evaluate the restrictive policy for unrelated public buckets.
create or replace function public.elab_can_read_lesson_audio(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.elab_active_account() and
   (public.is_admin() or exists (
     select 1 from public.learn_lesson_media m where m.audio_path=p_name and m.kind='audio'
       and m.published and public.can_access_learn_page_for_current_user(m.page_id)
       and (m.audience='both' or exists(select 1 from public.profiles p where p.id=auth.uid()
             and (p.role='teacher' or upper(coalesce(p.level,'SL'))='HL')))
   ))
$$;
revoke all on function public.elab_can_read_lesson_audio(text) from public,anon,authenticated;
grant execute on function public.elab_can_read_lesson_audio(text) to anon,authenticated;
create table if not exists public.elab_lesson_audio_rate(
 user_id uuid primary key, window_start timestamptz not null, requests integer not null
);
alter table public.elab_lesson_audio_rate enable row level security;
revoke all on public.elab_lesson_audio_rate from public,anon,authenticated;
create or replace function public.elab_lesson_audio_request(p_name text) returns text
language plpgsql security definer set search_path='' as $$
declare hit integer;
begin
 if auth.uid() is null or not public.elab_active_account() then return 'denied'; end if;
 insert into public.elab_lesson_audio_rate as lim values(auth.uid(),clock_timestamp(),1)
 on conflict(user_id) do update set
  requests=case when lim.window_start<clock_timestamp()-interval '1 minute' then 1 else least(lim.requests+1,10000) end,
  window_start=case when lim.window_start<clock_timestamp()-interval '1 minute' then clock_timestamp() else lim.window_start end
 returning requests into hit;
 if hit>12 then return 'rate_limited'; end if;
 return case when public.elab_can_read_lesson_audio(p_name) then 'allowed' else 'denied' end;
end $$;
revoke all on function public.elab_lesson_audio_request(text) from public,anon,authenticated;
grant execute on function public.elab_lesson_audio_request(text) to authenticated;
-- Restrictive policies prevent an older broad storage policy from bypassing the new bucket.
drop policy if exists lesson_audio_select_guard on storage.objects;
create policy lesson_audio_select_guard on storage.objects as restrictive for select to public using (
 bucket_id<>'lesson-audio' or (public.is_admin() and public.elab_can_read_lesson_audio(name))
);
drop policy if exists lesson_audio_insert_guard on storage.objects;
create policy lesson_audio_insert_guard on storage.objects as restrictive for insert to public with check (
 bucket_id<>'lesson-audio' or (public.is_admin() and public.elab_can_read_lesson_audio(name))
);
drop policy if exists lesson_audio_update_guard on storage.objects;
create policy lesson_audio_update_guard on storage.objects as restrictive for update to public using (
 bucket_id<>'lesson-audio' or (public.is_admin() and public.elab_can_read_lesson_audio(name))
) with check(bucket_id<>'lesson-audio' or (public.is_admin() and public.elab_can_read_lesson_audio(name)));
drop policy if exists lesson_audio_delete_guard on storage.objects;
create policy lesson_audio_delete_guard on storage.objects as restrictive for delete to public using (
 bucket_id<>'lesson-audio' or (public.is_admin() and public.elab_can_read_lesson_audio(name))
);
-- Counts only, derived from the existing access-checked public question RPC.
create or replace function public.elab_practise_catalogue(p_parent_topic text)
returns table(page_id uuid,check_count bigint)
language sql stable security invoker set search_path='' as $$
 with eligible as materialized (
   select p.id from public.learn_pages p where p.parent_topic=p_parent_topic and p.status='published'
     and public.can_access_learn_check_for_current_user(p.id)
     and exists(select 1 from public.learn_blocks b where b.page_id=p.id and b.visible and b.block_type='check_understanding')
 )
 select e.id,(select count(*) from public.get_learn_check_items(e.id)) from eligible e
$$;
revoke all on function public.elab_practise_catalogue(text) from public,anon,authenticated;
grant execute on function public.elab_practise_catalogue(text) to authenticated;
notify pgrst,'reload schema';
commit;
