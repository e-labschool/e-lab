-- Reversible admin deletion. Private originals and previews remain in Storage until explicit purge.
-- Apply after 20261228_10_topic_access_decks.sql.
begin;
create table if not exists public.lesson_library_trash (
 id uuid primary key default gen_random_uuid(), label text not null,
 deleted_by uuid not null, deleted_at timestamptz not null default now(),
 state text not null default 'trashed' check(state in ('trashed','purging'))
);
alter table public.lesson_library_trash enable row level security;
revoke all on public.lesson_library_trash from public,anon,authenticated;
alter table public.lesson_library_files add column if not exists trash_id uuid references public.lesson_library_trash(id);
alter table public.lesson_library_files add column if not exists uploaded_by uuid;
alter table public.lesson_library_files alter column uploaded_by set default auth.uid();
create index if not exists lesson_library_file_trash_idx on public.lesson_library_files(trash_id) where trash_id is not null;
-- Keep original paths reserved until permanent deletion; restoring cannot overwrite a new file.
-- Library uploads remain admin-only. Existing rows have no trustworthy historical uploader.
create or replace function public.elab_library_import_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.lesson_library_imports i where i.id=p_id
 and (not exists(select 1 from public.lesson_library_files f where f.import_id=i.id)
 or exists(select 1 from public.lesson_library_files f where f.import_id=i.id and f.trash_id is null))
 and (public.elab_library_admin() or (public.elab_library_teacher() and i.status='published' and (public.elab_library_topics_enabled() or public.elab_library_tier(i.access_tier)))))
$$;
create or replace function public.elab_library_file_visible(p_id uuid,p_download boolean default false) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare f record;
begin
 select * into f from public.lesson_library_files where id=p_id and trash_id is null;
 if not found then return false; end if;
 if public.elab_library_admin() then return true; end if;
 if not public.elab_library_teacher() or f.role='index' or not f.source_ready or not public.elab_library_import_visible(f.import_id) then return false; end if;
 if p_download then return f.download_allowed and not public.elab_library_topic_locked(p_id) and public.resource_downloads_enabled(); end if;
 return true;
end $$;
-- Prevent broad legacy admin update policies from mutating trashed rows.
drop policy if exists library_file_trash_guard on public.lesson_library_files;
create policy library_file_trash_guard on public.lesson_library_files as restrictive for all to authenticated using (trash_id is null) with check (trash_id is null);
-- Exclude trashed rows from lock decisions; companion rows are always trashed together.
create or replace function public.elab_library_topic_locked(p_file uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_library_topics_enabled() and not public.has_entitlement('premium') and
 not exists(select 1 from public.lesson_library_files f where f.id=p_file and f.trash_id is null and public.elab_topic_free(f.curriculum,f.subject,f.syllabus_code)
   and not exists(select 1 from public.lesson_library_files g
     where g.trash_id is null and g.curriculum=f.curriculum and g.subject=f.subject
     and (coalesce(nullif(g.session_path,''),g.folder_path)=coalesce(nullif(f.session_path,''),f.folder_path) or g.preview_owner_id=f.id or f.preview_owner_id=g.id)
     and g.role<>'index' and not public.elab_topic_free(g.curriculum,g.subject,g.syllabus_code)))
$$;
create or replace function public.elab_library_live_import_counts(p_ids uuid[]) returns table(import_id uuid,expected integer)
language sql stable security definer set search_path='' as $$
 select i.id,i.expected_files-(select count(*)::int from public.lesson_library_files f where f.import_id=i.id and f.trash_id is not null)
 from public.lesson_library_imports i where i.id=any(p_ids) and cardinality(p_ids)<=1000 and public.elab_library_admin() and public.elab_library_import_visible(i.id)
$$;
-- Preview-owner links must never dangle. Same-stem files are one logical resource.
create or replace function public.elab_library_expand_selection(p_ids uuid[]) returns uuid[]
language plpgsql stable security definer set search_path='' as $$
declare v uuid[];
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if coalesce(cardinality(p_ids),0)=0 or cardinality(p_ids)>10000 or exists(select 1 from unnest(p_ids) x where x is null or not exists(select 1 from public.lesson_library_files f where f.id=x and f.trash_id is null)) then raise exception 'Selection changed. Refresh and try again.'; end if;
 select array_agg(distinct f.id order by f.id) into v from public.lesson_library_files f
 where f.trash_id is null and exists(select 1 from public.lesson_library_files q where q.id=any(p_ids) and q.trash_id is null and (
 f.id=q.id or (f.curriculum=q.curriculum and f.subject=q.subject and regexp_replace(f.path_key,'\.[^./]+$','')=regexp_replace(q.path_key,'\.[^./]+$',''))
 or f.preview_owner_id=q.id or q.preview_owner_id=f.id or (f.preview_owner_id is not null and f.preview_owner_id=q.preview_owner_id)));
 return v;
end $$;
create or replace function public.elab_library_delete_plan(p_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v uuid[]; result jsonb;
begin
 v:=public.elab_library_expand_selection(p_ids);
 select jsonb_build_object('ids',to_jsonb(v),'files',count(*),'previews',coalesce(sum(preview_count),0),
 'preview_files',count(*) filter(where preview_count>0),
 'sessions',count(distinct (curriculum,subject,coalesce(nullif(session_path,''),folder_path))))
 into result from public.lesson_library_files where id=any(v);
 return result||jsonb_build_object('scheduled',coalesce((
 select jsonb_agg(to_jsonb(s)) from (
 select distinct p.id,p.planned_date,p.class_group from public.class_plans p join public.lesson_blocks b on b.class_plan_id=p.id
 where p.status<>'archived' and b.content->'open'->>'type'='lesson-library'
 and b.content->'open'->>'id' in (select x::text from unnest(v) x) order by p.planned_date,p.id
 ) s),'[]'::jsonb));
end $$;
create or replace function public.elab_library_trash_files(p_ids uuid[],p_expected uuid[],p_label text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v uuid[]; op uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 v:=public.elab_library_expand_selection(p_ids);
 if v is distinct from (select array_agg(distinct x order by x) from unnest(p_expected) x) then raise exception 'Selection changed. Review the counts again.'; end if;
 insert into public.lesson_library_trash(label,deleted_by) values(left(coalesce(nullif(trim(p_label),''),'Selected files'),200),auth.uid()) returning id into op;
 update public.lesson_library_files set trash_id=op where id=any(v) and trash_id is null;
 return op;
end $$;
create or replace function public.elab_library_trash_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('files',(select count(*) from public.lesson_library_files f where f.trash_id=t.id),'paths',(select jsonb_agg(f.relative_path order by f.relative_path) from public.lesson_library_files f where f.trash_id=t.id),'deleted_by_name',(select p.full_name from public.profiles p where p.id=t.deleted_by),'expires_at',t.deleted_at+interval '30 days') order by t.deleted_at desc) from public.lesson_library_trash t),'[]'::jsonb);
end $$;
create or replace function public.elab_library_restore_trash(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 if not exists(select 1 from public.lesson_library_trash where id=p_id and state='trashed') then raise exception 'Item cannot be restored'; end if;
 update public.lesson_library_files set trash_id=null where trash_id=p_id;
 delete from public.lesson_library_trash where id=p_id;
end $$;
-- Two-phase purge. The caller deletes through the Storage API, then finalizes
-- only when there are no remaining physical object records for these IDs.
create or replace function public.elab_library_begin_purge(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 update public.lesson_library_trash set state='purging' where id=p_id;
 if not found then raise exception 'Trash item not found'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'extension',f.extension)) from public.lesson_library_files f where f.trash_id=p_id),'[]'::jsonb);
end $$;
create or replace function public.elab_library_finish_purge(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ids uuid[]; r record;
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 if not exists(select 1 from public.lesson_library_trash where id=p_id and state='purging') then raise exception 'Purge not started'; end if;
 if exists(select 1 from storage.objects o join public.lesson_library_files f on split_part(o.name,'/',1)=f.id::text
 where f.trash_id=p_id and o.bucket_id in ('lesson-library-originals','lesson-library-previews')) then raise exception 'Storage cleanup incomplete. Retry purge.'; end if;
 select array_agg(distinct import_id) into ids from public.lesson_library_files where trash_id=p_id;
 for r in select import_id,count(*)::int n from public.lesson_library_files where trash_id=p_id group by import_id loop
 update public.lesson_library_imports set expected_files=greatest(1,expected_files-r.n) where id=r.import_id;
 end loop;
 delete from public.lesson_library_files where trash_id=p_id;
 delete from public.lesson_library_imports i where i.id=any(ids) and not exists(select 1 from public.lesson_library_files f where f.import_id=i.id);
 delete from public.lesson_library_trash where id=p_id;
end $$;
-- Do not allow the old irreversible draft-discard path to cascade over Trash.
create or replace function public.elab_library_begin_discard(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 raise exception 'Use the reversible Move to Trash action instead.';
end $$;
drop policy if exists library_file_delete on public.lesson_library_files;
create policy library_file_delete on public.lesson_library_files for delete to authenticated using (false);
drop policy if exists library_import_delete on public.lesson_library_imports;
create policy library_import_delete on public.lesson_library_imports for delete to authenticated using (false);
create or replace function public.elab_library_set_publication(p_id uuid,p_publish boolean) returns void
language plpgsql security definer set search_path='' as $$
declare b record; f record; owner_row record; page_total int;
begin
  if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
  select * into b from public.lesson_library_imports where id=p_id for update;
  if not found then raise exception 'Import not found'; end if;
  if b.status='discarding' then raise exception 'Import is being discarded'; end if;
  if not p_publish then
    update public.lesson_library_imports set status='draft' where id=p_id;
    return;
  end if;
  if (select count(*) from public.lesson_library_files where import_id=p_id and trash_id is null) <> b.expected_files-(select count(*) from public.lesson_library_files where import_id=p_id and trash_id is not null) then raise exception 'Import incomplete: missing source files'; end if;
  if not exists(select 1 from public.lesson_library_files where import_id=p_id and trash_id is null and role<>'index') then raise exception 'No teaching files'; end if;
  for f in select * from public.lesson_library_files where import_id=p_id and trash_id is null loop
    if not f.source_ready or not exists(select 1 from storage.objects o where o.bucket_id='lesson-library-originals' and o.name=f.id::text||'/source.'||f.extension) then
      raise exception 'Original missing: %',f.filename;
    end if;
    if f.role='index' then continue; end if;
    -- A standalone Office file with no preview can be published as pending.
    if f.extension in ('docx','pptx','xlsx') and f.preview_count=0 and f.preview_owner_id is null then continue; end if;
    select * into owner_row from public.lesson_library_files where id=coalesce(f.preview_owner_id,f.id) and import_id=p_id and trash_id is null;
    if not found or owner_row.preview_owner_id is not null or owner_row.role='index' or not owner_row.source_ready or owner_row.preview_count<1 then raise exception 'Preview missing: %',f.filename; end if;
    if f.preview_owner_id is not null and (owner_row.extension<>'pdf' or lower(regexp_replace(f.relative_path,'\.[^.]+$',''))<>lower(regexp_replace(owner_row.relative_path,'\.[^.]+$',''))) then raise exception 'Preview companion mismatch: %',f.filename; end if;
    select count(*) into page_total from public.lesson_library_pages p join storage.objects o on o.bucket_id='lesson-library-previews' and o.name=p.file_id::text||'/'||p.page_no::text||'.png'
      where p.file_id=owner_row.id and p.page_no between 1 and owner_row.preview_count;
    if page_total<>owner_row.preview_count then raise exception 'Incomplete preview: %',f.filename; end if;
  end loop;
  update public.lesson_library_imports set status='published' where id=p_id;
end $$;
revoke all on function public.elab_library_set_publication(uuid,boolean) from public,anon,authenticated;
grant execute on function public.elab_library_set_publication(uuid,boolean) to authenticated;


revoke all on function public.elab_library_live_import_counts(uuid[]),public.elab_library_expand_selection(uuid[]),public.elab_library_delete_plan(uuid[]),public.elab_library_trash_files(uuid[],uuid[],text),public.elab_library_trash_list(),public.elab_library_restore_trash(uuid),public.elab_library_begin_purge(uuid),public.elab_library_finish_purge(uuid) from public,anon,authenticated;
grant execute on function public.elab_library_live_import_counts(uuid[]),public.elab_library_delete_plan(uuid[]),public.elab_library_trash_files(uuid[],uuid[],text),public.elab_library_trash_list(),public.elab_library_restore_trash(uuid),public.elab_library_begin_purge(uuid),public.elab_library_finish_purge(uuid) to authenticated;

-- Atomic path-only edits: IDs, Storage objects, previews and existing planner references remain unchanged.
create or replace function public.elab_library_move_paths(p_moves jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare ids uuid[]; expanded uuid[]; n int;
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if jsonb_typeof(p_moves)<>'array' or jsonb_array_length(p_moves) not between 1 and 10000 then raise exception 'Invalid move'; end if;
 perform pg_advisory_xact_lock(hashtextextended('elab-library-trash',0));
 select array_agg(distinct m.id order by m.id),count(*) into ids,n from jsonb_to_recordset(p_moves) as m(id uuid,old_path text,new_path text,session_path text);
 expanded:=public.elab_library_expand_selection(ids);
 if ids is distinct from expanded or cardinality(ids)<>n then raise exception 'Select all companion files together'; end if;
 if exists(select 1 from jsonb_to_recordset(p_moves) as m(id uuid,old_path text,new_path text,session_path text)
 join public.lesson_library_files f on f.id=m.id
 where f.relative_path is distinct from m.old_path or m.new_path is null or m.session_path is null or m.new_path='' or m.new_path~'(^/|/$|//|(^|/)\.\.?(/|$)|^[A-Za-z]:|[[:cntrl:]])' or strpos(m.new_path,chr(92))>0
 or lower(right(m.new_path,length(f.extension)+1))<>'.'||f.extension) then raise exception 'Folder changed or invalid destination'; end if;
 -- Companions must retain the same base filename and folder.
 if exists(select 1 from public.lesson_library_files f
 join jsonb_to_recordset(p_moves) as a(id uuid,new_path text) on a.id=f.id
 join jsonb_to_recordset(p_moves) as b(id uuid,new_path text) on b.id=f.preview_owner_id
 where lower(regexp_replace(a.new_path,'\.[^./]+$',''))<>lower(regexp_replace(b.new_path,'\.[^./]+$',''))) then raise exception 'Move PDF companions together'; end if;
 update public.lesson_library_files f set relative_path=m.new_path, filename=regexp_replace(m.new_path,'^.*/',''),
 folder_path=case when strpos(m.new_path,'/')>0 then regexp_replace(m.new_path,'/[^/]+$','') else '' end,
 session_path=m.session_path
 from jsonb_to_recordset(p_moves) as m(id uuid,old_path text,new_path text,session_path text) where f.id=m.id and f.trash_id is null;
 -- Update schedule locator only where the stored block references a moved file.
 -- The scheduled date, class, IDs and all other lesson-block data stay intact.
 update public.lesson_blocks b set content=jsonb_set(b.content,'{library_session,path}',to_jsonb(coalesce(nullif(f.session_path,''),f.folder_path)),false)
 from public.lesson_library_files f where f.id=any(ids) and b.content->'open'->>'type'='lesson-library'
 and b.content->'open'->>'id'=f.id::text and jsonb_typeof(b.content->'library_session')='object';
end $$;
revoke all on function public.elab_library_move_paths(jsonb) from public,anon,authenticated;
grant execute on function public.elab_library_move_paths(jsonb) to authenticated;

notify pgrst,'reload schema';
commit;
