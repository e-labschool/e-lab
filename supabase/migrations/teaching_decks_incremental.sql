-- e-Lab incremental: teaching decks (ready-made slide decks + teachers' own copies).
-- Masters (owner_id is null) are written by admins and read by everyone once published.
-- Copies (owner_id = a teacher) are private to that teacher. Placement on the syllabus is DATA
-- (the placements column), so a syllabus change (e.g. 2030) is a re-mapping, not a rewrite of decks.
create table if not exists public.teaching_decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,      -- null = master deck
  master_id text,                                                  -- copies: the master's id (uuid text, or a bundled deck key)
  master_version integer,                                          -- copies: master version at copy time
  seed_key text unique,                                            -- masters seeded from a bundled deck: its key (hides the bundled one)
  title text not null,
  summary text not null default '',
  topic_key text,                                                  -- stable concept key, independent of any syllabus numbering
  placements jsonb not null default '[]'::jsonb,                   -- [{"syllabus":"ib-dp","code":"R3.4"}]
  status text not null default 'draft' check (status in ('draft','published')),
  version integer not null default 1,
  slides jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists teaching_decks_owner_idx on public.teaching_decks(owner_id);
alter table public.teaching_decks enable row level security;

drop policy if exists teaching_decks_read on public.teaching_decks;
create policy teaching_decks_read on public.teaching_decks for select to authenticated
  using ( public.is_admin() or owner_id = auth.uid() or (owner_id is null and status = 'published') );

drop policy if exists teaching_decks_admin_write on public.teaching_decks;
create policy teaching_decks_admin_write on public.teaching_decks for all to authenticated
  using ( owner_id is null and public.is_admin() ) with check ( owner_id is null and public.is_admin() );

drop policy if exists teaching_decks_own_write on public.teaching_decks;
create policy teaching_decks_own_write on public.teaching_decks for all to authenticated
  using ( owner_id = auth.uid() ) with check ( owner_id = auth.uid() );

grant select, insert, update, delete on table public.teaching_decks to authenticated;
notify pgrst, 'reload schema';
