-- Batch 5 PREPARATION. Requires Batch 4. Does NOT make either bucket private yet.
-- Run the separate cutover in docs only after staging and inventory review.
begin;
create table if not exists public.elab_media_references (
 bucket_id text not null check(bucket_id in ('learn-media','question-media')),
 object_name text not null,
 source_table text not null,
 source_id text not null,
 primary key(bucket_id,object_name,source_table,source_id)
);
create index if not exists elab_media_reference_source_idx on public.elab_media_references(source_table,source_id);
alter table public.elab_media_references enable row level security;
revoke all on public.elab_media_references from public,anon,authenticated;

-- Decode percent escapes exactly once, as in the browser. Reject traversal and malformed names.
create or replace function public.elab_media_decode(p text) returns text
language plpgsql immutable set search_path='' as $$
declare i int:=1; b bytea:=''::bytea; c text; result text;
begin
 if p is null or length(p)>4096 then return null; end if;
 while i<=length(p) loop
  c:=substr(p,i,1);
  if c='%' then
   if substr(p,i+1,2)!~'^[0-9a-fA-F]{2}$' then return null; end if;
   b:=b||decode(substr(p,i+1,2),'hex'); i:=i+3;
  else b:=b||convert_to(c,'UTF8'); i:=i+1; end if;
 end loop;
 result:=convert_from(b,'UTF8');
 if octet_length(result)>1024 or result='' or result ~ '[[:cntrl:]]' or position(chr(92) in result)>0
  or result ~ '(^|/)([.]|[.][.]|)(/|$)' then return null; end if;
 return result;
exception when others then return null;
end $$;

create or replace function public.elab_media_extract(p jsonb)
returns table(bucket_id text,object_name text)
language sql immutable set search_path='' as $$
 select distinct m[1],public.elab_media_decode(m[2])
 from jsonb_path_query(p,'strict $.** ? (@.type() == "string")') s
 cross join lateral regexp_matches(s #>> '{}',
 '/storage/v1/(?:object|render/image)/(?:public|authenticated|sign)/(learn-media|question-media)/([^[:space:]"''<>?#),;]+)','g') m
 where public.elab_media_decode(m[2]) is not null
$$;

-- Only centrally authored rows can grant access. Never trust teacher/student
-- copies, custom question papers or challenge rows as independent grants.
-- Scan specific display fields, not answer material or private metadata.
create or replace function public.elab_media_display_fields(t text,r jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select case t
 when 'learn_blocks' then r->'content'
 when 'learn_manual_questions' then jsonb_build_array(r->'question_text',r->'stimulus',r->'options')
 when 'questions' then jsonb_build_array(r->'question_content',r->'visual_data',r->'parts',r->'options')
 when 'question_versions' then jsonb_build_array(r#>'{content_snapshot,question_content}',r#>'{content_snapshot,visual_data}',r#>'{content_snapshot,parts}',r#>'{content_snapshot,options}')
 when 'teaching_decks' then case when r->>'owner_id' is null then r->'slides' else null end
 else null end
$$;
create or replace function public.elab_media_index_row(t text,r jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if t not in ('learn_blocks','learn_manual_questions','questions','question_versions','teaching_decks') or r->>'id' is null then return; end if;
 delete from public.elab_media_references where source_table=t and source_id=r->>'id';
 insert into public.elab_media_references
 select e.bucket_id,e.object_name,t,r->>'id'
 from public.elab_media_extract(public.elab_media_display_fields(t,r)) e
 on conflict do nothing;
end $$;
create or replace function public.elab_media_index_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if TG_OP in ('DELETE','UPDATE') then
  delete from public.elab_media_references where source_table=TG_TABLE_NAME and source_id=to_jsonb(OLD)->>'id';
 end if;
 if TG_OP in ('INSERT','UPDATE') then perform public.elab_media_index_row(TG_TABLE_NAME,to_jsonb(NEW)); end if;
 return null;
end $$;

-- Rebuild under write locks to avoid dropping concurrent saves.
do $$ declare t text; begin
 foreach t in array array['learn_blocks','learn_manual_questions','questions','question_versions','teaching_decks'] loop
  if to_regclass('public.'||t) is null then continue; end if;
  execute format('lock table public.%I in share row exclusive mode',t);
  execute format('drop trigger if exists elab_media_index on public.%I',t);
  execute format('create trigger elab_media_index after insert or update or delete on public.%I for each row execute function public.elab_media_index_trigger()',t);
 end loop;
 delete from public.elab_media_references;
 foreach t in array array['learn_blocks','learn_manual_questions','questions','question_versions','teaching_decks'] loop
  if to_regclass('public.'||t) is not null then
   execute format('select public.elab_media_index_row(%L,to_jsonb(r)) from public.%I r',t,t);
  end if;
 end loop;
end $$;

-- Extra independent restrictive guard; old permissive policies cannot grant direct downloads.
drop policy if exists elab_batch5_media_direct_select on storage.objects;
create policy elab_batch5_media_direct_select on storage.objects as restrictive for select to public
using (bucket_id not in ('learn-media','question-media') or public.is_admin());

create table if not exists public.elab_media_rate (
 user_id uuid primary key, window_start timestamptz not null, requests int not null
);
alter table public.elab_media_rate enable row level security;
revoke all on public.elab_media_rate from public,anon,authenticated;

-- Authenticated permission RPC, invoked by the Edge Function using the caller JWT. Check exact indexed
-- references under the same Batch 4 lesson restrictions, then count successful
-- permissions. No user-created relation can self-authorize a guessed URL.
create or replace function public.elab_media_request(p_bucket text,p_name text)
returns text language plpgsql security definer set search_path='' as $$
declare r record; ok bool:=false; hit int; who uuid:=auth.uid();
begin
 if who is null or not public.elab_active_account() then return 'denied'; end if;
 if p_bucket is null or p_bucket not in ('learn-media','question-media') or p_name is null
  or public.elab_media_decode(replace(p_name,'%','%25')) is distinct from p_name then return 'denied'; end if;
 -- Count all authenticated attempts, including failed probes. Atomic per user.
 insert into public.elab_media_rate as lim values(who,clock_timestamp(),1)
 on conflict(user_id) do update set
 requests=case when lim.window_start<clock_timestamp()-interval '1 minute' then 1 else least(lim.requests+1,10000) end,
 window_start=case when lim.window_start<clock_timestamp()-interval '1 minute' then clock_timestamp() else lim.window_start end
 returning requests into hit;
 if hit>180 then return 'rate_limited'; end if;
 if public.is_admin() then return 'allowed'; end if;
 for r in select source_table,source_id from public.elab_media_references
  where bucket_id=p_bucket and object_name=p_name loop
  case r.source_table
  when 'learn_blocks' then
   select exists(select 1 from public.learn_blocks b join public.profiles p on p.id=who
    where b.id::text=r.source_id and b.visible and public.can_access_learn_page_for_current_user(b.page_id)
    and (p.role<>'student' or upper(coalesce(p.level,'SL'))='HL' or lower(coalesce(b.content->>'audience','both'))<>'hl')) into ok;
  when 'learn_manual_questions' then
   select exists(select 1 from public.learn_manual_questions m where m.id::text=r.source_id
    and public.can_access_learn_check_for_current_user(m.page_id)) into ok;
  when 'questions' then
   execute 'select exists(select 1 from public.questions q where q.id::text=$1 and q.status=''published'')' into ok using r.source_id;
  when 'question_versions' then
   -- Pinned canonical Learn questions are admin-authored. Other version access is
   -- limited to a published parent AND an explicitly published snapshot; old
   -- snapshots with unknown status are fail-closed unless used in published Learn.
   if to_regclass('public.learn_check_questions') is not null then
    execute 'select exists(select 1 from public.learn_check_questions c join public.question_versions v on v.id=c.question_version_id and v.question_id::text=c.question_id::text where v.id::text=$1 and public.can_access_learn_check_for_current_user(c.page_id))' into ok using r.source_id;
   end if;
   if not ok and to_regclass('public.questions') is not null then
    execute 'select exists(select 1 from public.question_versions v join public.questions q on q.id::text=v.question_id::text where v.id::text=$1 and q.status=''published'' and v.content_snapshot->>''status''=''published'')' into ok using r.source_id;
   end if;
  when 'teaching_decks' then
   execute 'select public.is_teacher_or_admin() and exists(select 1 from public.teaching_decks d where d.id::text=$1 and d.owner_id is null and d.status=''published'')' into ok using r.source_id;
  else ok:=false;
  end case;
  if ok then return 'allowed'; end if;
 end loop;
 return 'denied';
end $$;
revoke all on function public.elab_media_decode(text),public.elab_media_extract(jsonb),public.elab_media_display_fields(text,jsonb),public.elab_media_index_row(text,jsonb),public.elab_media_index_trigger() from public,anon,authenticated;
revoke all on function public.elab_media_request(text,text) from public,anon,authenticated;
grant execute on function public.elab_media_request(text,text) to authenticated;
notify pgrst,'reload schema';
commit;
