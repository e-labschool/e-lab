-- e-Lab v9.5: private Teaching Decks topic access, Trash, and pending Office scheduling.
-- Review prerequisites in docs/V9_5_TEACHING_DECKS_UPGRADE.md. Run once, not in addition to the three separate migrations.
begin;

-- === 20261228_10_topic_access_decks.sql ===
-- v9.5: Topic access for private Teaching Decks and linked teaching resources.
-- Apply after lesson_library_batch1, security_batch4 and 20261228_08.
-- Existing access stays unchanged until the administrator explicitly activates this scope.
create table if not exists public.elab_topic_access_settings (
 id integer primary key check(id=1), library_enabled boolean not null default false
);
insert into public.elab_topic_access_settings(id) values(1) on conflict do nothing;
create table if not exists public.elab_topic_access (
 curriculum text not null, subject text not null, code text not null,
 group_code text not null, group_title text not null, title text not null,
 is_free boolean not null default false,
 primary key(curriculum,subject,code)
);
alter table public.elab_topic_access_settings enable row level security;
alter table public.elab_topic_access enable row level security;
revoke all on public.elab_topic_access_settings,public.elab_topic_access from public,anon,authenticated;
insert into public.elab_topic_access(curriculum,subject,code,group_code,group_title,title) values
 ('ib-dp','Chemistry','S1.1','S1','Models of the particulate nature of matter','Introduction to the particulate nature of matter'),
 ('ib-dp','Chemistry','S1.2','S1','Models of the particulate nature of matter','The nuclear atom'),
 ('ib-dp','Chemistry','S1.3','S1','Models of the particulate nature of matter','Electron configurations'),
 ('ib-dp','Chemistry','S1.4','S1','Models of the particulate nature of matter','Counting particles by mass: The mole'),
 ('ib-dp','Chemistry','S1.5','S1','Models of the particulate nature of matter','Ideal gases'),
 ('ib-dp','Chemistry','S2.1','S2','Models of bonding and structure','The ionic model'),
 ('ib-dp','Chemistry','S2.2','S2','Models of bonding and structure','The covalent model'),
 ('ib-dp','Chemistry','S2.3','S2','Models of bonding and structure','The metallic model'),
 ('ib-dp','Chemistry','S2.4','S2','Models of bonding and structure','From models to materials'),
 ('ib-dp','Chemistry','S3.1','S3','Classification of matter','The periodic table: Classification of elements'),
 ('ib-dp','Chemistry','S3.2','S3','Classification of matter','Functional groups: Classification of organic compounds'),
 ('ib-dp','Chemistry','R1.1','R1','What drives chemical reactions?','Measuring enthalpy changes'),
 ('ib-dp','Chemistry','R1.2','R1','What drives chemical reactions?','Energy cycles in reactions'),
 ('ib-dp','Chemistry','R1.3','R1','What drives chemical reactions?','Energy from fuels'),
 ('ib-dp','Chemistry','R1.4','R1','What drives chemical reactions?','Entropy and spontaneity (Additional higher level)'),
 ('ib-dp','Chemistry','R2.1','R2','How much, how fast and how far?','How much? The amount of chemical change'),
 ('ib-dp','Chemistry','R2.2','R2','How much, how fast and how far?','How fast? The rate of chemical change'),
 ('ib-dp','Chemistry','R2.3','R2','How much, how fast and how far?','How far? The extent of chemical change'),
 ('ib-dp','Chemistry','R3.1','R3','What are the mechanisms of chemical change?','Proton transfer reactions'),
 ('ib-dp','Chemistry','R3.2','R3','What are the mechanisms of chemical change?','Electron transfer reactions'),
 ('ib-dp','Chemistry','R3.3','R3','What are the mechanisms of chemical change?','Electron sharing reactions'),
 ('ib-dp','Chemistry','R3.4','R3','What are the mechanisms of chemical change?','Electron-pair sharing reactions'),
 ('cambridge-9701','Chemistry','C1.1','C1','Atomic structure','Particles in the atom and atomic radius'),
 ('cambridge-9701','Chemistry','C1.2','C1','Atomic structure','Isotopes'),
 ('cambridge-9701','Chemistry','C1.3','C1','Atomic structure','Electrons, energy levels and atomic orbitals'),
 ('cambridge-9701','Chemistry','C1.4','C1','Atomic structure','Ionisation energy'),
 ('cambridge-9701','Chemistry','C2.1','C2','Atoms, molecules and stoichiometry','Relative masses of atoms and molecules'),
 ('cambridge-9701','Chemistry','C2.2','C2','Atoms, molecules and stoichiometry','The mole and the Avogadro constant'),
 ('cambridge-9701','Chemistry','C2.3','C2','Atoms, molecules and stoichiometry','Formulas'),
 ('cambridge-9701','Chemistry','C2.4','C2','Atoms, molecules and stoichiometry','Reacting masses and volumes (of solutions and gases)'),
 ('cambridge-9701','Chemistry','C3.1','C3','Chemical bonding','Electronegativity and bonding'),
 ('cambridge-9701','Chemistry','C3.2','C3','Chemical bonding','Ionic bonding'),
 ('cambridge-9701','Chemistry','C3.3','C3','Chemical bonding','Metallic bonding'),
 ('cambridge-9701','Chemistry','C3.4','C3','Chemical bonding','Covalent bonding and coordinate (dative covalent) bonding'),
 ('cambridge-9701','Chemistry','C3.5','C3','Chemical bonding','Shapes of molecules'),
 ('cambridge-9701','Chemistry','C3.6','C3','Chemical bonding','Intermolecular forces, electronegativity and bond properties'),
 ('cambridge-9701','Chemistry','C3.7','C3','Chemical bonding','Dot-and-cross diagrams'),
 ('cambridge-9701','Chemistry','C4.1','C4','States of matter','The gaseous state: ideal and real gases and pV = nRT'),
 ('cambridge-9701','Chemistry','C4.2','C4','States of matter','Bonding and structure'),
 ('cambridge-9701','Chemistry','C5.1','C5','Chemical energetics','Enthalpy change, ΔH'),
 ('cambridge-9701','Chemistry','C5.2','C5','Chemical energetics','Hess’s law'),
 ('cambridge-9701','Chemistry','C6.1','C6','Electrochemistry','Redox processes: electron transfer and changes in oxidation number (oxidation state)'),
 ('cambridge-9701','Chemistry','C7.1','C7','Equilibria','Chemical equilibria: reversible reactions, dynamic equilibrium'),
 ('cambridge-9701','Chemistry','C7.2','C7','Equilibria','Brønsted–Lowry theory of acids and bases'),
 ('cambridge-9701','Chemistry','C8.1','C8','Reaction kinetics','Rate of reaction'),
 ('cambridge-9701','Chemistry','C8.2','C8','Reaction kinetics','Effect of temperature on reaction rates and the concept of activation energy'),
 ('cambridge-9701','Chemistry','C8.3','C8','Reaction kinetics','Homogeneous and heterogeneous catalysts'),
 ('cambridge-9701','Chemistry','C9.1','C9','The Periodic Table: chemical periodicity','Periodicity of physical properties of the elements in Period 3'),
 ('cambridge-9701','Chemistry','C9.2','C9','The Periodic Table: chemical periodicity','Periodicity of chemical properties of the elements in Period 3'),
 ('cambridge-9701','Chemistry','C9.3','C9','The Periodic Table: chemical periodicity','Chemical periodicity of other elements'),
 ('cambridge-9701','Chemistry','C10.1','C10','Group 2','Similarities and trends in the properties of the Group 2 metals, magnesium to barium, and their compounds'),
 ('cambridge-9701','Chemistry','C11.1','C11','Group 17','Physical properties of the Group 17 elements'),
 ('cambridge-9701','Chemistry','C11.2','C11','Group 17','The chemical properties of the halogen elements and the hydrogen halides'),
 ('cambridge-9701','Chemistry','C11.3','C11','Group 17','Some reactions of the halide ions'),
 ('cambridge-9701','Chemistry','C11.4','C11','Group 17','The reactions of chlorine'),
 ('cambridge-9701','Chemistry','C12.1','C12','Nitrogen and sulfur','Nitrogen and sulfur'),
 ('cambridge-9701','Chemistry','C13.1','C13','An introduction to AS Level organic chemistry','Formulas, functional groups and the naming of organic compounds'),
 ('cambridge-9701','Chemistry','C13.2','C13','An introduction to AS Level organic chemistry','Characteristic organic reactions'),
 ('cambridge-9701','Chemistry','C13.3','C13','An introduction to AS Level organic chemistry','Shapes of organic molecules; σ and π bonds'),
 ('cambridge-9701','Chemistry','C13.4','C13','An introduction to AS Level organic chemistry','Isomerism: structural isomerism and stereoisomerism'),
 ('cambridge-9701','Chemistry','C14.1','C14','Hydrocarbons','Alkanes'),
 ('cambridge-9701','Chemistry','C14.2','C14','Hydrocarbons','Alkenes'),
 ('cambridge-9701','Chemistry','C15.1','C15','Halogen compounds','Halogenoalkanes'),
 ('cambridge-9701','Chemistry','C16.1','C16','Hydroxy compounds','Alcohols'),
 ('cambridge-9701','Chemistry','C17.1','C17','Carbonyl compounds','Aldehydes and ketones'),
 ('cambridge-9701','Chemistry','C18.1','C18','Carboxylic acids and derivatives','Carboxylic acids'),
 ('cambridge-9701','Chemistry','C18.2','C18','Carboxylic acids and derivatives','Esters'),
 ('cambridge-9701','Chemistry','C19.1','C19','Nitrogen compounds','Primary amines'),
 ('cambridge-9701','Chemistry','C19.2','C19','Nitrogen compounds','Nitriles and hydroxynitriles'),
 ('cambridge-9701','Chemistry','C20.1','C20','Polymerisation','Addition polymerisation'),
 ('cambridge-9701','Chemistry','C21.1','C21','Organic synthesis','Organic synthesis'),
 ('cambridge-9701','Chemistry','C22.1','C22','Analytical techniques','Infrared spectroscopy'),
 ('cambridge-9701','Chemistry','C22.2','C22','Analytical techniques','Mass spectrometry'),
 ('cambridge-9701','Chemistry','C23.1','C23','Chemical energetics','Lattice energy and Born-Haber cycles'),
 ('cambridge-9701','Chemistry','C23.2','C23','Chemical energetics','Enthalpies of solution and hydration'),
 ('cambridge-9701','Chemistry','C23.3','C23','Chemical energetics','Entropy change, ΔS'),
 ('cambridge-9701','Chemistry','C23.4','C23','Chemical energetics','Gibbs free energy change, ΔG'),
 ('cambridge-9701','Chemistry','C24.1','C24','Electrochemistry','Electrolysis'),
 ('cambridge-9701','Chemistry','C24.2','C24','Electrochemistry','Standard electrode potentials E'),
 ('cambridge-9701','Chemistry','C25.1','C25','Equilibria','Acids and bases'),
 ('cambridge-9701','Chemistry','C25.2','C25','Equilibria','Partition coefficients'),
 ('cambridge-9701','Chemistry','C26.1','C26','Reaction kinetics','Simple rate equations, orders of reaction and rate constants'),
 ('cambridge-9701','Chemistry','C26.2','C26','Reaction kinetics','Homogeneous and heterogeneous catalysts'),
 ('cambridge-9701','Chemistry','C27.1','C27','Group 2','Similarities and trends in the properties of the Group 2 metals, magnesium to barium, and their compounds'),
 ('cambridge-9701','Chemistry','C28.1','C28','Chemistry of transition elements','General physical and chemical properties of the first row of transition elements, titanium to copper'),
 ('cambridge-9701','Chemistry','C28.2','C28','Chemistry of transition elements','General characteristic chemical properties of the first set of transition elements, titanium to copper'),
 ('cambridge-9701','Chemistry','C28.3','C28','Chemistry of transition elements','Colour of complexes'),
 ('cambridge-9701','Chemistry','C28.4','C28','Chemistry of transition elements','Stereoisomerism in transition element complexes'),
 ('cambridge-9701','Chemistry','C28.5','C28','Chemistry of transition elements','Stability constants, Kstab'),
 ('cambridge-9701','Chemistry','C29.1','C29','An introduction to A Level organic chemistry','Formulas, functional groups and the naming of organic compounds'),
 ('cambridge-9701','Chemistry','C29.2','C29','An introduction to A Level organic chemistry','Characteristic organic reactions'),
 ('cambridge-9701','Chemistry','C29.3','C29','An introduction to A Level organic chemistry','Shapes of aromatic organic molecules; σ and π bonds'),
 ('cambridge-9701','Chemistry','C29.4','C29','An introduction to A Level organic chemistry','Isomerism: optical'),
 ('cambridge-9701','Chemistry','C30.1','C30','Hydrocarbons','Arenes'),
 ('cambridge-9701','Chemistry','C31.1','C31','Halogen compounds','Halogen compounds'),
 ('cambridge-9701','Chemistry','C32.1','C32','Hydroxy compounds','Alcohols'),
 ('cambridge-9701','Chemistry','C32.2','C32','Hydroxy compounds','Phenol'),
 ('cambridge-9701','Chemistry','C33.1','C33','Carboxylic acids and derivatives','Carboxylic acids'),
 ('cambridge-9701','Chemistry','C33.2','C33','Carboxylic acids and derivatives','Esters'),
 ('cambridge-9701','Chemistry','C33.3','C33','Carboxylic acids and derivatives','Acyl chlorides'),
 ('cambridge-9701','Chemistry','C34.1','C34','Nitrogen compounds','Primary and secondary amines'),
 ('cambridge-9701','Chemistry','C34.2','C34','Nitrogen compounds','Phenylamine and azo compounds'),
 ('cambridge-9701','Chemistry','C34.3','C34','Nitrogen compounds','Amides'),
 ('cambridge-9701','Chemistry','C34.4','C34','Nitrogen compounds','Amino acids'),
 ('cambridge-9701','Chemistry','C35.1','C35','Polymerisation','Condensation polymerisation'),
 ('cambridge-9701','Chemistry','C35.2','C35','Polymerisation','Predicting the type of polymerisation'),
 ('cambridge-9701','Chemistry','C35.3','C35','Polymerisation','Degradable polymers'),
 ('cambridge-9701','Chemistry','C36.1','C36','Organic synthesis','Organic synthesis'),
 ('cambridge-9701','Chemistry','C37.1','C37','Analytical techniques','Thin-layer chromatography'),
 ('cambridge-9701','Chemistry','C37.2','C37','Analytical techniques','Gas/liquid chromatography'),
 ('cambridge-9701','Chemistry','C37.3','C37','Analytical techniques','Carbon-13 NMR spectroscopy'),
 ('cambridge-9701','Chemistry','C37.4','C37','Analytical techniques','Proton (1')
on conflict(curriculum,subject,code) do nothing;
create or replace function public.elab_library_topics_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select library_enabled from public.elab_topic_access_settings where id=1),false)
$$;
create or replace function public.elab_topic_access_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.elab_active_account() then jsonb_build_object(
 'library_enabled',public.elab_library_topics_enabled(),
 'premium',public.has_entitlement('premium'),
 'topics',coalesce((select jsonb_agg(to_jsonb(t) order by curriculum,subject,code) from public.elab_topic_access t),'[]'::jsonb))
 else null end
$$;
create or replace function public.elab_set_topic_access(p_curriculum text,p_subject text,p_code text,p_free boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 if p_free is null then raise exception 'Access value required'; end if;
 update public.elab_topic_access set is_free=p_free where curriculum=p_curriculum and subject=p_subject and (code=p_code or group_code=p_code);
 if not found then raise exception 'Unknown syllabus topic'; end if;
end $$;
create or replace function public.elab_set_library_topic_policy(p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.elab_library_admin() then raise exception 'Not authorised' using errcode='42501'; end if;
 update public.elab_topic_access_settings set library_enabled=p_enabled where id=1;
end $$;
-- Only an exact, administrator-managed syllabus mapping unlocks a file.
-- Unknown/unmapped rows are locked; never infer permissions from display aliases.
create or replace function public.elab_topic_free(p_curriculum text,p_subject text,p_code text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select is_free from public.elab_topic_access where curriculum=p_curriculum and subject=p_subject and code=upper(trim(p_code))),false)
$$;
-- Use the entire mapped session, including both members of an Office/PDF pair.
-- Mixed or incomplete mappings fail closed. Premium and admin bypass topic locks, not role restrictions.
create or replace function public.elab_library_topic_locked(p_file uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_library_topics_enabled() and not public.has_entitlement('premium') and
 not exists(select 1 from public.lesson_library_files f where f.id=p_file and public.elab_topic_free(f.curriculum,f.subject,f.syllabus_code)
   and not exists(select 1 from public.lesson_library_files g
     where g.curriculum=f.curriculum and g.subject=f.subject
     and (coalesce(nullif(g.session_path,''),g.folder_path)=coalesce(nullif(f.session_path,''),f.folder_path) or g.preview_owner_id=f.id or f.preview_owner_id=g.id)
     and g.role<>'index' and not public.elab_topic_free(g.curriculum,g.subject,g.syllabus_code)))
$$;
create or replace function public.elab_library_import_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_library_admin() or (public.elab_library_teacher() and exists(
 select 1 from public.lesson_library_imports i where i.id=p_id and i.status='published'
 and (public.elab_library_topics_enabled() or public.elab_library_tier(i.access_tier))))
$$;
create or replace function public.elab_library_file_visible(p_id uuid,p_download boolean default false) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare f record;
begin
 select * into f from public.lesson_library_files where id=p_id;
 if not found then return false; end if;
 if public.elab_library_admin() then return true; end if;
 if not public.elab_library_teacher() or f.role='index' or not f.source_ready or not public.elab_library_import_visible(f.import_id) then return false; end if;
 if p_download then return f.download_allowed and not public.elab_library_topic_locked(p_id) and public.resource_downloads_enabled(); end if;
 return true;
end $$;
create or replace function public.elab_library_can_read_page(p_file uuid,p_page int) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_library_file_visible(p_file,false) and p_page>=1 and (not public.elab_library_topic_locked(p_file) or p_page<=2)
 and exists(select 1 from public.lesson_library_files f where f.id=p_file and f.preview_owner_id is null and p_page<=f.preview_count)
$$;
drop policy if exists library_page_read on public.lesson_library_pages;
create policy library_page_read on public.lesson_library_pages for select to authenticated using (public.elab_library_can_read_page(file_id,page_no));
-- Batch response carries only permitted preview counts and download permissions, never page content or storage URLs.
create or replace function public.elab_library_access_info(p_ids uuid[]) returns table(file_id uuid,locked boolean,allowed_pages integer,total_pages integer,can_download boolean)
language sql stable security definer set search_path='' as $$
 select f.id,public.elab_library_topic_locked(f.id),
 case when public.elab_library_topic_locked(f.id) then least(f.preview_count,2) else f.preview_count end,
 f.preview_count, public.elab_library_file_visible(f.id,true) and f.download_allowed
 from public.lesson_library_files f where f.id=any(p_ids) and cardinality(p_ids)<=1000 and public.elab_library_file_visible(f.id,false)
$$;
create or replace function public.elab_library_request_page(p_file uuid,p_page int) returns text
language plpgsql security definer set search_path='' as $$
declare v_minute timestamptz := date_trunc('minute',now()); v_count int;
begin
  if auth.uid() is null or not public.elab_library_can_read_page(p_file,p_page) or not exists(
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
    -- A standalone Office file with no preview can be published as pending.
    if f.extension in ('docx','pptx','xlsx') and f.preview_count=0 and f.preview_owner_id is null then continue; end if;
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

create or replace function public.elab_library_file_draft(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.elab_library_admin() and exists(select 1 from public.lesson_library_files f join public.lesson_library_imports i on i.id=f.import_id
 where f.id=p_id and (i.status='draft' or (i.status='published' and f.extension in ('docx','pptx','xlsx') and f.preview_count=0 and f.preview_owner_id is null)))
$$;
-- Do not allow public helper calls exposing a topic of an arbitrary file ID.
revoke all on function public.elab_library_topics_enabled(),public.elab_topic_free(text,text,text),public.elab_library_topic_locked(uuid),public.elab_topic_access_state(),public.elab_set_topic_access(text,text,text,boolean),public.elab_set_library_topic_policy(boolean),public.elab_library_access_info(uuid[]),public.elab_library_can_read_page(uuid,int) from public,anon,authenticated;
grant execute on function public.elab_topic_access_state(),public.elab_set_topic_access(text,text,text,boolean),public.elab_set_library_topic_policy(boolean),public.elab_library_access_info(uuid[]),public.elab_library_can_read_page(uuid,int) to authenticated;

-- === 20261228_11_library_trash.sql ===
-- Reversible admin deletion. Private originals and previews remain in Storage until explicit purge.
-- Apply after 20261228_10_topic_access_decks.sql.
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


-- === 20261228_12_library_schedule_pending.sql ===
-- Permit scheduling ready resources from a published session with pending standalone Office files.
create or replace function public.elab_schedule_library_session(
 p_curriculum text,p_subject text,p_session_path text,p_class_id uuid,p_date date,p_duration int default 40
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 v_user uuid := auth.uid();
 v_class record;
 v_label text;
 v_scope jsonb;
 v_plan uuid;
 v_title text;
 v_codes text[];
 v_level text;
 v_rows jsonb;
 v_count int;
 v_group_count int;
 v_has_timed boolean := false;
 v_position int := 0;
 r record;
begin
 if v_user is null or not public.elab_library_teacher() then
   raise exception 'An active teacher account is required.' using errcode='42501';
 end if;
 if p_curriculum is null or p_subject is null or p_session_path is null or p_class_id is null
    or char_length(p_curriculum) not between 1 and 80 or char_length(p_subject) not between 1 and 80
    or char_length(p_session_path)>1000 or p_date is null or p_date<date '1900-01-01' or p_date>date '2199-12-31'
    or p_duration is null or p_duration not between 5 and 240 then
   raise exception 'Choose a valid session, class, date and duration.' using errcode='22023';
 end if;
 select * into v_class from public.teacher_classes c where c.id=p_class_id and c.user_id=v_user;
 if not found then raise exception 'Choose one of your own classes.' using errcode='42501'; end if;
 if (case when v_class.curriculum_id='cambridge-as-a-level' then 'cambridge-9701' when v_class.curriculum_id='cambridge-igcse' then 'cambridge-0620' else v_class.curriculum_id end) <> p_curriculum then
   raise exception 'The class and lesson must use the same curriculum.' using errcode='22023';
 end if;
 v_label := concat_ws(' · ',v_class.name,nullif(v_class.section,''));
 v_scope := jsonb_build_object('curriculum',p_curriculum,'subject',p_subject,'path',p_session_path);
 -- Serialize retries for this teacher/class/date/session. No blanket constraint on legacy copies.
 perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(v_user,v_label,p_date,v_scope)::text,0));
 -- Use current visibility, same scope and exact folder path. Group companions once;
 -- prefer the Office original as the source reference, then PDF, then other formats.
 -- Store IDs and labels only, never a blob, original path, source URL or signed URL.
 with visible as (
   select f.*, regexp_replace(f.path_key,'\.[^./]+$','') as stem
   from public.lesson_library_files f
   where f.curriculum=p_curriculum and f.subject=p_subject
     and coalesce(nullif(f.session_path,''),f.folder_path)=p_session_path
     and f.role<>'index' and public.elab_library_file_visible(f.id,false)
 ), group_rows as (
   select distinct on (stem) visible.* from visible
   order by stem,case when extension in ('pptx','docx','xlsx') then 0 when extension='pdf' then 1 else 2 end,filename,id
 ), previews as (
   select g.id,g.filename,g.role,g.syllabus_code,g.level,
      (g.role in ('teacher-guide','answers','prep','index') or p.role in ('teacher-guide','answers','prep','index')
       or coalesce(g.teacher_only,g.role='notes') or coalesce(p.teacher_only,p.role='notes')) as private,
      coalesce(g.presentation_order,p.presentation_order,2147483647) as presentation_order,
      case when public.elab_library_can_read_page(p.id,p.preview_count) then p.preview_count else least(p.preview_count,2) end as page_count
   from group_rows g
   join visible p on p.id=coalesce(g.preview_owner_id,g.id)
   where p.preview_count>0 and p.preview_owner_id is null
 )
 select coalesce(jsonb_agg(to_jsonb(p) order by p.presentation_order,
    case p.role when 'slides' then 0 when 'worksheet' then 1 when 'lab' then 2 when 'tok' then 3 when 'notes' then 4 when 'quiz' then 5 when 'test' then 6 when 'exit-ticket' then 7 else 8 end,
    lower(p.filename),p.id),'[]'::jsonb)
 , (select count(*) from group_rows where not (extension in ('docx','pptx','xlsx') and preview_count=0 and preview_owner_id is null)) into v_rows,v_group_count from previews p;
 v_count := jsonb_array_length(v_rows);
 if v_count=0 or v_count<>v_group_count then raise exception 'No complete presentation is available yet. Check pending previews and refresh the library.' using errcode='42501'; end if;
 -- Validate access before returning an existing plan; revoked content never becomes accessible by scheduling.
 select p.id into v_plan from public.class_plans p
 where p.user_id=v_user and p.status<>'archived' and p.class_group=v_label and p.planned_date=p_date
   and exists(select 1 from public.lesson_blocks b where b.class_plan_id=p.id and b.user_id=v_user and b.content->'library_session'=v_scope)
 order by p.created_at,p.id limit 1;
 if found then return jsonb_build_object('id',v_plan,'existing',true,'count',v_count); end if;
 v_title := case when p_session_path='' then 'General resources' else regexp_replace(p_session_path,'^.*/','') end;
 select coalesce(array_agg(distinct nullif(x->>'syllabus_code','')) filter(where coalesce(x->>'syllabus_code','')<>''),'{}'::text[]),
   case when bool_and(x->>'level'='HL') then 'HL' when bool_and(x->>'level'='SL') then 'SL' else null end
 into v_codes,v_level from jsonb_array_elements(v_rows) x;
 insert into public.class_plans(user_id,title,class_group,topic_code,topic_codes,level,duration_minutes,planned_date,status)
 values(v_user,v_title,v_label,v_codes[1],v_codes,v_level,p_duration,p_date,'saved') returning id into v_plan;
 for r in select * from jsonb_to_recordset(v_rows) as x(id uuid,filename text,role text,syllabus_code text,level text,private boolean,page_count int) loop
   insert into public.lesson_blocks(class_plan_id,user_id,position,block_type,title,content,duration_minutes,source_type,source_ref,student_facing)
   values(v_plan,v_user,v_position,
      case r.role when 'slides' then 'Slides' when 'worksheet' then 'Worksheet' when 'lab' then 'Lab' when 'notes' then 'Notes' when 'exit-ticket' then 'Exit ticket' when 'teacher-guide' then 'Teacher guide' when 'answers' then 'Answer key' when 'prep' then 'Preparation' when 'tok' then 'TOK activity' when 'quiz' then 'Quiz' when 'test' then 'Test' else 'Resource' end,
      r.filename,
      jsonb_build_object('open',jsonb_build_object('type','lesson-library','id',r.id),
        'library_session',v_scope,'sub','Lesson Library','library_role',r.role),
      case when not r.private and not v_has_timed then p_duration else 0 end,
      'resource',r.id::text,not r.private);
   if not r.private then v_has_timed:=true; end if;
   v_position:=v_position+1;
 end loop;
 return jsonb_build_object('id',v_plan,'existing',false,'count',v_count);
end $$;
revoke all on function public.elab_schedule_library_session(text,text,text,uuid,date,int) from public,anon,authenticated;
grant execute on function public.elab_schedule_library_session(text,text,text,uuid,date,int) to authenticated;
notify pgrst,'reload schema';
commit;
