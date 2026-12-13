alter table public.user_deck
  add column if not exists article text,
  add column if not exists plural text,
  add column if not exists meaning text,
  add column if not exists part_of_speech text,
  add column if not exists is_separable boolean not null default false,
  add column if not exists is_irregular boolean not null default false,
  add column if not exists example_sentence text,
  add column if not exists example_translation text,
  add column if not exists video_url text,
  add column if not exists svg_markup text,
  add column if not exists audio_url text,
  add column if not exists conjugations jsonb not null default '{}'::jsonb,
  add column if not exists target_level text,
  add column if not exists next_review_at timestamptz not null default now(),
  add column if not exists interval_days integer not null default 0,
  add column if not exists review_count integer not null default 0;

alter table public.touched_items
  add column if not exists mastered boolean not null default false,
  add column if not exists pass_count integer not null default 0;

create table if not exists public.shared_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_level text not null,
  words jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.shared_packs
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists target_level text,
  add column if not exists words jsonb not null default '[]'::jsonb,
  add column if not exists created_at timestamptz not null default now();

alter table public.shared_packs enable row level security;
alter table public.touched_items enable row level security;

drop policy if exists "Users can read shared packs" on public.shared_packs;
create policy "Users can read shared packs"
  on public.shared_packs for select to authenticated
  using (true);

drop policy if exists "Users can create their own shared packs" on public.shared_packs;
create policy "Users can create their own shared packs"
  on public.shared_packs for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can read their own touched items" on public.touched_items;
create policy "Users can read their own touched items"
  on public.touched_items for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can add their own touched items" on public.touched_items;
create policy "Users can add their own touched items"
  on public.touched_items for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own touched items" on public.touched_items;
create policy "Users can update their own touched items"
  on public.touched_items for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
