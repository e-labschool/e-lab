-- e-Lab Lesson Library / Batch 1. Additive, no existing resource or planner tables changed.
-- Apply in staging first. Requires public.profiles(id, role, status), auth and Storage.
begin;
create table if not exists public.lesson_library_imports (
  id uuid primary key default gen_random_uuid(),
  curriculum text not null check (char_length(curriculum) between 1 and 80),
  subject text not null check (char_length(subject) between 1 and 80),
  label text not null check (char_length(label) between 1 and 200),
  status text not null default 'draft' check (status in ('draft','published','archived','discarding')),
  access_tier text not null default 'free' check (access_tier in ('free','premium')),
  expected_files int not null check (expected_files between 1 and 600),
  created_at timestamptz not null default now(),
  unique (id,curriculum,subject)
);
create table if not exists public.lesson_library_files (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null,
  curriculum text not null,
  subject text not null,
  relative_path text not null check (
    char_length(relative_path) between 1 and 1000
    and relative_path !~ '(^/|/$|//|(^|/)\.\.?(/|$)|^[A-Za-z]:|[[:cntrl:]])'
    and strpos(relative_path,chr(92)) = 0
  ),
  path_key text generated always as (lower(normalize(relative_path,NFC))) stored,
  filename text not null check (char_length(filename) between 1 and 200 and strpos(filename,'/')=0),
  extension text not null check (extension in ('pdf','pptx','docx','xlsx','png','jpg','jpeg','webp','txt','csv')),
  folder_path text not null default '',
  session_path text not null default '',
  role text not null check (role in ('slides','worksheet','exit-ticket','notes','teacher-guide','answers','tok','lab','prep','quiz','test','index','other')),
  level text not null default '',
  syllabus_code text not null default '',
  file_size bigint not null check (file_size between 1 and 26214400),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  source_ready boolean not null default false,
  download_allowed boolean not null default false,
  preview_count int not null default 0 check (preview_count between 0 and 120),
  preview_owner_id uuid,
  created_at timestamptz not null default now(),
  unique (id,import_id),
  unique (curriculum,subject,path_key),
  foreign key (import_id,curriculum,subject) references public.lesson_library_imports(id,curriculum,subject) on delete cascade,
  foreign key (preview_owner_id,import_id) references public.lesson_library_files(id,import_id) deferrable initially deferred,
  check (relative_path = case when folder_path='' then filename else folder_path||'/'||filename end),
  check (session_path='' or session_path=folder_path or left(folder_path,char_length(session_path)+1)=session_path||'/'),
  check (lower(right(filename,char_length(extension)+1))='.'||extension),
  check (preview_owner_id is null or preview_owner_id<>id),
  check (role <> 'index' or download_allowed=false)
);
create index if not exists lesson_library_files_import_idx on public.lesson_library_files(import_id);
create index if not exists lesson_library_files_scope_idx on public.lesson_library_files(curriculum,subject);
create table if not exists public.lesson_library_pages (
  file_id uuid not null references public.lesson_library_files(id) on delete cascade,
  page_no int not null check (page_no between 1 and 120),
  width int not null check (width between 1 and 2500),
  height int not null check (height between 1 and 2500),
  primary key(file_id,page_no)
);
alter table public.lesson_library_imports enable row level security;
alter table public.lesson_library_files enable row level security;
alter table public.lesson_library_pages enable row level security;
revoke all on public.lesson_library_imports,public.lesson_library_files,public.lesson_library_pages from public,anon,authenticated;
grant select,insert on public.lesson_library_imports to authenticated;
grant update(label,access_tier) on public.lesson_library_imports to authenticated;
grant delete on public.lesson_library_imports to authenticated;
grant select,insert,delete on public.lesson_library_files to authenticated;
grant update(source_ready,download_allowed,preview_count,preview_owner_id) on public.lesson_library_files to authenticated;
grant select,insert,update,delete on public.lesson_library_pages to authenticated;

create or replace function public.elab_library_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.status='active')
$$;
create or replace function public.elab_library_teacher() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='teacher' and p.status='active')
$$;
-- Premium rows are fail-closed before the separate existing entitlement migration is applied.
create or replace function public.elab_library_tier(p_tier text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare allowed boolean := false;
begin
  if p_tier='free' then return true; end if;
  if p_tier='premium' and pg_catalog.to_regprocedure('public.has_entitlement(text)') is not null then
    execute 'select public.has_entitlement($1)' into allowed using 'premium';
  end if;
  return coalesce(allowed,false);
end $$;
create or replace function public.elab_library_import_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.elab_library_admin() or (public.elab_library_teacher() and exists(
    select 1 from public.lesson_library_imports i where i.id=p_id and i.status='published' and public.elab_library_tier(i.access_tier)))
$$;
create or replace function public.elab_library_import_draft(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.elab_library_admin() and exists(select 1 from public.lesson_library_imports i where i.id=p_id and i.status='draft')
$$;
create or replace function public.elab_library_file_visible(p_id uuid, p_download boolean default false) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare f record; global_download boolean := true;
begin
  if public.elab_library_admin() then return true; end if;
  if not public.elab_library_teacher() then return false; end if;
  select import_id,role,source_ready,download_allowed into f from public.lesson_library_files where id=p_id;
  if not found or f.role='index' or not f.source_ready or not public.elab_library_import_visible(f.import_id) then return false; end if;
  if p_download then
    if pg_catalog.to_regprocedure('public.resource_downloads_enabled()') is not null then
      execute 'select public.resource_downloads_enabled()' into global_download;
    end if;
    return f.download_allowed and coalesce(global_download,false);
  end if;
  return true;
end $$;
create or replace function public.elab_library_file_draft(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.elab_library_admin() and exists(select 1 from public.lesson_library_files f where f.id=p_id and public.elab_library_import_draft(f.import_id))
$$;
create or replace function public.elab_library_storage_read(p_bucket text,p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select case
    when p_bucket not in ('lesson-library-originals','lesson-library-previews') then true
    when public.elab_library_admin() then true
    when p_bucket='lesson-library-originals' then exists(select 1 from public.lesson_library_files f where p_name=f.id::text||'/source.'||f.extension and public.elab_library_file_visible(f.id,true))
    -- Teachers must use the authenticated page endpoint; direct SELECT would allow signed URL creation.
    when p_bucket='lesson-library-previews' then false
    else false end
$$;
-- The helpers are callable by policy evaluation, but reveal no other user's access.
revoke all on function public.elab_library_admin(),public.elab_library_teacher(),public.elab_library_tier(text),public.elab_library_import_visible(uuid),public.elab_library_import_draft(uuid),public.elab_library_file_visible(uuid,boolean),public.elab_library_file_draft(uuid),public.elab_library_storage_read(text,text) from public,anon,authenticated;
grant execute on function public.elab_library_admin(),public.elab_library_teacher(),public.elab_library_import_visible(uuid),public.elab_library_import_draft(uuid),public.elab_library_file_visible(uuid,boolean),public.elab_library_file_draft(uuid),public.elab_library_storage_read(text,text) to anon,authenticated;

drop policy if exists library_import_read on public.lesson_library_imports;
create policy library_import_read on public.lesson_library_imports for select to authenticated using (public.elab_library_import_visible(id));
drop policy if exists library_import_insert on public.lesson_library_imports;
create policy library_import_insert on public.lesson_library_imports for insert to authenticated with check (public.elab_library_admin() and status='draft');
drop policy if exists library_import_update on public.lesson_library_imports;
create policy library_import_update on public.lesson_library_imports for update to authenticated using (public.elab_library_admin()) with check (public.elab_library_admin());
drop policy if exists library_import_delete on public.lesson_library_imports;
create policy library_import_delete on public.lesson_library_imports for delete to authenticated using (public.elab_library_admin() and status='discarding');
drop policy if exists library_file_read on public.lesson_library_files;
create policy library_file_read on public.lesson_library_files for select to authenticated using (public.elab_library_file_visible(id,false));
drop policy if exists library_file_insert on public.lesson_library_files;
create policy library_file_insert on public.lesson_library_files for insert to authenticated with check (public.elab_library_import_draft(import_id));
drop policy if exists library_file_update on public.lesson_library_files;
create policy library_file_update on public.lesson_library_files for update to authenticated using (public.elab_library_admin()) with check (public.elab_library_admin());
drop policy if exists library_file_delete on public.lesson_library_files;
create policy library_file_delete on public.lesson_library_files for delete to authenticated using (public.elab_library_import_draft(import_id));
drop policy if exists library_page_read on public.lesson_library_pages;
create policy library_page_read on public.lesson_library_pages for select to authenticated using (public.elab_library_file_visible(file_id,false));
drop policy if exists library_page_write on public.lesson_library_pages;
create policy library_page_write on public.lesson_library_pages for all to authenticated using (public.elab_library_file_draft(file_id)) with check (public.elab_library_file_draft(file_id));

-- New private buckets only. No raw lesson asset placed in the old resources bucket.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
 ('lesson-library-originals','lesson-library-originals',false,26214400,array['application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','image/png','image/jpeg','image/webp','text/plain','text/csv']),
 ('lesson-library-previews','lesson-library-previews',false,12582912,array['image/png'])
on conflict(id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

-- Restrictive policies defend against unrelated permissive policies on storage.objects.
-- The other buckets are unaffected by these conditions.
drop policy if exists lesson_library_storage_select_guard on storage.objects;
create policy lesson_library_storage_select_guard on storage.objects as restrictive for select to public using (public.elab_library_storage_read(bucket_id,name));
drop policy if exists lesson_library_storage_insert_guard on storage.objects;
create policy lesson_library_storage_insert_guard on storage.objects as restrictive for insert to public with check (bucket_id not in ('lesson-library-originals','lesson-library-previews') or public.elab_library_admin());
drop policy if exists lesson_library_storage_update_guard on storage.objects;
create policy lesson_library_storage_update_guard on storage.objects as restrictive for update to public using (bucket_id not in ('lesson-library-originals','lesson-library-previews') or public.elab_library_admin()) with check (bucket_id not in ('lesson-library-originals','lesson-library-previews') or public.elab_library_admin());
drop policy if exists lesson_library_storage_delete_guard on storage.objects;
create policy lesson_library_storage_delete_guard on storage.objects as restrictive for delete to public using (bucket_id not in ('lesson-library-originals','lesson-library-previews') or public.elab_library_admin());
drop policy if exists lesson_library_storage_read on storage.objects;
create policy lesson_library_storage_read on storage.objects for select to authenticated using (bucket_id in ('lesson-library-originals','lesson-library-previews') and public.elab_library_storage_read(bucket_id,name));
drop policy if exists lesson_library_storage_admin on storage.objects;
create policy lesson_library_storage_admin on storage.objects for all to authenticated using (bucket_id in ('lesson-library-originals','lesson-library-previews') and public.elab_library_admin()) with check (bucket_id in ('lesson-library-originals','lesson-library-previews') and public.elab_library_admin());

-- No teacher-visible partial imports. Status can only be changed by this admin-only RPC.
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
  if (select count(*) from public.lesson_library_files where import_id=p_id) <> b.expected_files then raise exception 'Import incomplete: missing source files'; end if;
  if not exists(select 1 from public.lesson_library_files where import_id=p_id and role<>'index') then raise exception 'No teaching files'; end if;
  for f in select * from public.lesson_library_files where import_id=p_id loop
    if not f.source_ready or not exists(select 1 from storage.objects o where o.bucket_id='lesson-library-originals' and o.name=f.id::text||'/source.'||f.extension) then
      raise exception 'Original missing: %',f.filename;
    end if;
    if f.role='index' then continue; end if;
    select * into owner_row from public.lesson_library_files where id=coalesce(f.preview_owner_id,f.id) and import_id=p_id;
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
-- Lock a draft before destructive storage cleanup, preventing publication by another admin tab.
create or replace function public.elab_library_begin_discard(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare st text;
begin
  if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
  select status into st from public.lesson_library_imports where id=p_id for update;
  if not found or st not in ('draft','discarding') then raise exception 'Only a draft can be discarded'; end if;
  update public.lesson_library_imports set status='discarding' where id=p_id;
end $$;
revoke all on function public.elab_library_begin_discard(uuid) from public,anon,authenticated;
grant execute on function public.elab_library_begin_discard(uuid) to authenticated;

-- One authorised page at a time. Atomic per-account throttle limits bulk retrieval.
create table if not exists public.lesson_library_page_rate (
  user_id uuid not null references public.profiles(id) on delete cascade, minute_start timestamptz not null, requests int not null,
  primary key(user_id,minute_start)
);
alter table public.lesson_library_page_rate enable row level security;
revoke all on public.lesson_library_page_rate from public,anon,authenticated;
create or replace function public.elab_library_request_page(p_file uuid,p_page int) returns text
language plpgsql security definer set search_path='' as $$
declare v_minute timestamptz := date_trunc('minute',now()); v_count int;
begin
  if auth.uid() is null or not public.elab_library_file_visible(p_file,false) or not exists(
    select 1 from public.lesson_library_pages p join public.lesson_library_files f on f.id=p.file_id
    where p.file_id=p_file and p.page_no=p_page and f.preview_owner_id is null and p_page between 1 and f.preview_count
  ) then return 'denied'; end if;
  -- Retain only the current and previous minute for this caller. No content in the counter.
  delete from public.lesson_library_page_rate where user_id=auth.uid() and minute_start<v_minute-interval '1 minute';
  insert into public.lesson_library_page_rate(user_id,minute_start,requests) values(auth.uid(),v_minute,1)
    on conflict(user_id,minute_start) do update set requests=least(public.lesson_library_page_rate.requests+1,101)
    returning requests into v_count;
  return case when v_count>100 then 'rate_limited' else 'allowed' end;
end $$;
revoke all on function public.elab_library_request_page(uuid,int) from public,anon,authenticated;
grant execute on function public.elab_library_request_page(uuid,int) to authenticated;
notify pgrst,'reload schema';
commit;
