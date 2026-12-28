-- v9.6 additive: persistent folders, IB-only topic and download controls.
-- Requires v9.5 migrations 10 and 11. Existing documents and file IDs are untouched.
begin;
alter table public.lesson_library_files add column if not exists preview_origin text;
alter table public.elab_topic_access_settings add column if not exists ib_downloads_enabled boolean not null default false;
create table if not exists public.lesson_library_folders(
 id uuid primary key default gen_random_uuid(),
 curriculum text not null, subject text not null, folder_path text not null,
 path_key text generated always as (lower(folder_path)) stored,
 created_by uuid not null, created_at timestamptz not null default now(),
 trash_id uuid references public.lesson_library_trash(id) on delete cascade,
 unique(curriculum,subject,path_key)
);
alter table public.lesson_library_folders enable row level security;
revoke all on public.lesson_library_folders from public,anon,authenticated;
create or replace function public.elab_library_folder_path_valid(p_path text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(length(p_path) between 1 and 1000 and cardinality(string_to_array(p_path,'/'))<=20 and p_path !~ '(^/|/$|//|(^|/)[.][.]?(/|$)|^[A-Za-z]:|[[:cntrl:]])' and strpos(p_path,chr(92))=0 and not exists(select 1 from unnest(string_to_array(p_path,'/')) s where trim(s)<>s or length(s)>200),false)
$$;
create or replace function public.elab_library_list_folders(p_curriculum text,p_subject text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'folder_path',folder_path) order by folder_path) from public.lesson_library_folders where curriculum=p_curriculum and subject=p_subject and trash_id is null),'[]'::jsonb);
end $$;
create or replace function public.elab_library_create_folder(p_curriculum text,p_subject text,p_path text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if not public.elab_library_folder_path_valid(p_path) or nullif(trim(p_curriculum),'') is null or nullif(trim(p_subject),'') is null then raise exception 'Invalid folder'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 if exists(select 1 from public.lesson_library_folders where curriculum=p_curriculum and subject=p_subject and lower(folder_path)=lower(p_path) and (trash_id is not null or folder_path<>p_path)) then raise exception 'Folder name is reserved or conflicts with an existing folder'; end if;
 insert into public.lesson_library_folders(curriculum,subject,folder_path,created_by) values(p_curriculum,p_subject,p_path,auth.uid()) on conflict(curriculum,subject,path_key) do nothing returning id into v;
 return coalesce(v,(select id from public.lesson_library_folders where curriculum=p_curriculum and subject=p_subject and folder_path=p_path));
end $$;
create or replace function public.elab_library_folder_plan(p_curriculum text,p_subject text,p_path text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v uuid[]; f uuid[]; plan jsonb;
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if not public.elab_library_folder_path_valid(p_path) then raise exception 'Invalid folder'; end if;
 select coalesce(array_agg(id order by id),'{}'::uuid[]) into v from public.lesson_library_files where curriculum=p_curriculum and subject=p_subject and trash_id is null and (folder_path=p_path or strpos(folder_path,p_path||'/')=1);
 select coalesce(array_agg(id order by id),'{}'::uuid[]) into f from public.lesson_library_folders where curriculum=p_curriculum and subject=p_subject and trash_id is null and (folder_path=p_path or strpos(folder_path,p_path||'/')=1);
 if cardinality(v)=0 and cardinality(f)=0 then raise exception 'Folder no longer exists'; end if;
 if cardinality(v)>0 then plan:=public.elab_library_delete_plan(v); else plan:=jsonb_build_object('ids','[]'::jsonb,'files',0,'previews',0,'preview_files',0,'sessions',0,'scheduled','[]'::jsonb); end if;
 return plan||jsonb_build_object('folder_ids',to_jsonb(f),'folders',cardinality(f));
end $$;
create or replace function public.elab_library_trash_folder(p_curriculum text,p_subject text,p_path text,p_expected uuid[],p_folders uuid[],p_label text) returns uuid
language plpgsql security definer set search_path='' as $$
declare plan jsonb; v uuid[]; f uuid[]; op uuid;
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 plan:=public.elab_library_folder_plan(p_curriculum,p_subject,p_path);
 select coalesce(array_agg(x::uuid order by x::uuid),'{}'::uuid[]) into v from jsonb_array_elements_text(plan->'ids') x;
 select coalesce(array_agg(x::uuid order by x::uuid),'{}'::uuid[]) into f from jsonb_array_elements_text(plan->'folder_ids') x;
 if v is distinct from p_expected or f is distinct from p_folders then raise exception 'Folder contents changed. Review again.'; end if;
 if cardinality(v)>0 then op:=public.elab_library_trash_files(v,v,p_label); else insert into public.lesson_library_trash(label,deleted_by) values(left(p_label,200),auth.uid()) returning id into op; end if;
 update public.lesson_library_folders set trash_id=op where id=any(f);
 return op;
end $$;
create or replace function public.elab_library_move_folder(p_curriculum text,p_subject text,p_path text,p_destination text,p_moves jsonb,p_folders uuid[]) returns void
language plpgsql security definer set search_path='' as $$
declare plan jsonb; f uuid[]; v uuid[]; m uuid[];
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if not public.elab_library_folder_path_valid(p_destination) or p_destination=p_path or strpos(p_destination,p_path||'/')=1 then raise exception 'Invalid destination'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 plan:=public.elab_library_folder_plan(p_curriculum,p_subject,p_path);
 select coalesce(array_agg(x::uuid order by x::uuid),'{}'::uuid[]) into f from jsonb_array_elements_text(plan->'folder_ids') x;
 select coalesce(array_agg(x::uuid order by x::uuid),'{}'::uuid[]) into v from jsonb_array_elements_text(plan->'ids') x;
 select coalesce(array_agg((x->>'id')::uuid order by (x->>'id')::uuid),'{}'::uuid[]) into m from jsonb_array_elements(p_moves) x;
 if f is distinct from p_folders or v is distinct from m then raise exception 'Folder contents changed. Review again.'; end if;
 if exists(select 1 from public.lesson_library_files where id=any(v) and not(folder_path=p_path or strpos(folder_path,p_path||'/')=1)) then raise exception 'Companion outside this folder; move from its common parent'; end if;
 if exists(select 1 from public.lesson_library_files where curriculum=p_curriculum and subject=p_subject and trash_id is not null and (folder_path=p_path or strpos(folder_path,p_path||'/')=1)) or exists(select 1 from public.lesson_library_folders where curriculum=p_curriculum and subject=p_subject and trash_id is not null and (folder_path=p_path or strpos(folder_path,p_path||'/')=1)) then raise exception 'Restore or empty related Trash items before moving this folder'; end if;
 if cardinality(v)>0 then perform public.elab_library_move_paths(p_moves); end if;
 update public.lesson_library_folders set folder_path=p_destination||substring(folder_path from length(p_path)+1) where id=any(f);
end $$;
create or replace function public.elab_library_restore_trash(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 if not exists(select 1 from public.lesson_library_trash where id=p_id and state='trashed') then raise exception 'Item cannot be restored'; end if;
 update public.lesson_library_files set trash_id=null where trash_id=p_id;
 update public.lesson_library_folders set trash_id=null where trash_id=p_id;
 delete from public.lesson_library_trash where id=p_id;
end $$;
create or replace function public.elab_ib_set_topics(p_codes text[],p_free boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if p_free is null or coalesce(cardinality(p_codes),0)=0 or exists(select 1 from unnest(p_codes) c where c is null or not exists(select 1 from public.elab_topic_access t where t.curriculum='ib-dp' and t.subject='Chemistry' and t.code=c)) then raise exception 'Unknown IB Chemistry topic'; end if;
 update public.elab_topic_access set is_free=p_free where curriculum='ib-dp' and subject='Chemistry' and code=any(p_codes);
end $$;
create or replace function public.elab_ib_set_downloads(p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 update public.elab_topic_access_settings set ib_downloads_enabled=p_enabled where id=1;
end $$;
create or replace function public.elab_topic_access_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.elab_active_account() then jsonb_build_object(
 'library_enabled',public.elab_library_topics_enabled(),
 'ib_downloads_enabled',coalesce((select ib_downloads_enabled from public.elab_topic_access_settings where id=1),false),
 'premium',public.has_entitlement('premium'),
 'topics',coalesce((select jsonb_agg(to_jsonb(t) order by curriculum,subject,code) from public.elab_topic_access t),'[]'::jsonb))
 else null end
$$;
create or replace function public.elab_ib_downloads_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select ib_downloads_enabled from public.elab_topic_access_settings where id=1),false)
$$;
create or replace function public.elab_library_import_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.lesson_library_imports i where i.id=p_id
 and (not exists(select 1 from public.lesson_library_files f where f.import_id=i.id)
 or exists(select 1 from public.lesson_library_files f where f.import_id=i.id and f.trash_id is null))
 and (public.elab_library_admin() or (public.elab_library_teacher() and i.status='published' and ((i.curriculum='ib-dp' and i.subject='Chemistry' and public.elab_library_topics_enabled()) or public.elab_library_tier(i.access_tier)))))
$$;
create or replace function public.elab_library_file_visible(p_id uuid,p_download boolean default false) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare f record;
begin
 select * into f from public.lesson_library_files where id=p_id and trash_id is null;
 if not found then return false; end if;
 if public.elab_library_admin() then return true; end if;
 if not public.elab_library_teacher() or f.role='index' or not f.source_ready or not public.elab_library_import_visible(f.import_id) then return false; end if;
 if p_download then return f.download_allowed and not public.elab_library_topic_locked(p_id) and public.resource_downloads_enabled() and (f.curriculum<>'ib-dp' or f.subject<>'Chemistry' or public.elab_ib_downloads_enabled()); end if;
 return true;
end $$;
create or replace function public.elab_library_topic_locked(p_file uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.lesson_library_files z where z.id=p_file and z.curriculum='ib-dp' and z.subject='Chemistry' and z.trash_id is null) and public.elab_library_topics_enabled() and not public.elab_library_admin() and not public.has_entitlement('premium') and
 not exists(select 1 from public.lesson_library_files f where f.id=p_file and f.trash_id is null and public.elab_topic_free(f.curriculum,f.subject,f.syllabus_code)
   and not exists(select 1 from public.lesson_library_files g
     where g.trash_id is null and g.curriculum=f.curriculum and g.subject=f.subject
     and (coalesce(nullif(g.session_path,''),g.folder_path)=coalesce(nullif(f.session_path,''),f.folder_path) or g.preview_owner_id=f.id or f.preview_owner_id=g.id)
     and g.role<>'index' and not public.elab_topic_free(g.curriculum,g.subject,g.syllabus_code)))
$$;

revoke all on function public.elab_library_folder_path_valid(text),public.elab_ib_downloads_enabled(),public.elab_library_list_folders(text,text),public.elab_library_create_folder(text,text,text),public.elab_library_folder_plan(text,text,text),public.elab_library_trash_folder(text,text,text,uuid[],uuid[],text),public.elab_library_move_folder(text,text,text,text,jsonb,uuid[]),public.elab_ib_set_topics(text[],boolean),public.elab_ib_set_downloads(boolean) from public,anon,authenticated;
grant execute on function public.elab_library_list_folders(text,text),public.elab_library_create_folder(text,text,text),public.elab_library_folder_plan(text,text,text),public.elab_library_trash_folder(text,text,text,uuid[],uuid[],text),public.elab_library_move_folder(text,text,text,text,jsonb,uuid[]),public.elab_ib_set_topics(text[],boolean),public.elab_ib_set_downloads(boolean) to authenticated;
notify pgrst,'reload schema';
commit;
