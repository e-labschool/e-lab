-- v9.5: Topic access for private Teaching Decks and linked teaching resources.
-- Apply after lesson_library_batch1, security_batch4 and 20261228_08.
-- Existing access stays unchanged until the administrator explicitly activates this scope.
begin;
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
notify pgrst,'reload schema';
commit;
