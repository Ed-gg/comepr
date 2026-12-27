-- ============================================================
-- Cache for Google Places API (New) reviews to stay within
-- the free tier (1,000 Enterprise requests/month).
-- Reads are public; writes are performed server-side via service_role.
-- ============================================================

create table if not exists public.google_reviews_cache (
  place_id text primary key,
  reviews jsonb not null default '[]'::jsonb,
  fetched_at timestamptz not null default now()
);

alter table public.google_reviews_cache enable row level security;

drop policy if exists "Public read google reviews cache" on public.google_reviews_cache;
create policy "Public read google reviews cache"
  on public.google_reviews_cache
  for select
  to anon, authenticated
  using (true);

grant select on public.google_reviews_cache to anon, authenticated;
