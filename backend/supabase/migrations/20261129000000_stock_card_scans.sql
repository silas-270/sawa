create table public.stock_card_scans (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null default auth.uid() references public.facilities(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  source text not null check (source in ('camera', 'upload')),
  transcription jsonb not null,
  adjustments jsonb not null default '{}'::jsonb
);

create index stock_card_scans_facility_scanned_at_idx
  on public.stock_card_scans (facility_id, scanned_at desc);

alter table public.stock_card_scans enable row level security;

create policy "stock card scans: read own" on public.stock_card_scans
  for select to authenticated using (facility_id = (select auth.uid()));
create policy "stock card scans: insert own" on public.stock_card_scans
  for insert to authenticated with check (facility_id = (select auth.uid()));
create policy "stock card scans: update own" on public.stock_card_scans
  for update to authenticated
  using (facility_id = (select auth.uid()))
  with check (facility_id = (select auth.uid()));
