create table if not exists public.vocab_cache (
  word text not null,
  target_level text not null,
  translation text,
  meaning text,
  entry jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (word, target_level)
);

alter table public.vocab_cache
  add column if not exists word text,
  add column if not exists target_level text,
  add column if not exists translation text,
  add column if not exists meaning text,
  add column if not exists entry jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists vocab_cache_word_level_idx
  on public.vocab_cache (word, target_level);

alter table public.vocab_cache enable row level security;

drop policy if exists "Authenticated users can read vocabulary cache" on public.vocab_cache;
create policy "Authenticated users can read vocabulary cache"
  on public.vocab_cache for select to authenticated
  using (true);

grant select on public.vocab_cache to authenticated;

notify pgrst, 'reload schema';
