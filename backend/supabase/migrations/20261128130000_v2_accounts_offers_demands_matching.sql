-- Sawa v2: one account = one facility, offers/demands, matching feed.
-- Replaces the v1 schema (no production data yet).

-- ─── Drop v1 ────────────────────────────────────────────────────────────
drop table if exists public.transfers, public.requests, public.stock_lots,
                     public.profiles, public.facilities, public.products cascade;
drop function if exists private.my_facility_id();
drop schema if exists private;
drop type if exists public.request_status, public.request_urgency, public.transfer_status;
-- public.owner_type is kept

-- ─── Enums ──────────────────────────────────────────────────────────────
create type public.listing_status as enum ('active', 'closed');
create type public.urgency as enum ('low', 'medium', 'high');

-- ─── Tables ─────────────────────────────────────────────────────────────
-- The facility IS the account: facilities.id = auth.users.id
create table public.facilities (
  id                uuid primary key references auth.users (id) on delete cascade,
  name              text not null,
  lat               double precision,
  lng               double precision,
  contact_mail      text,
  owner_type        public.owner_type not null,
  organisation_name text,
  created_at        timestamptz not null default now()
);

-- Shared medication catalogue. Medication properties live here;
-- `attributes` holds not-yet-standardised properties (form, strength, …).
create table public.products (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  eml_code   text unique,
  base_unit  text not null,                     -- 'tablet', 'capsule', 'ml', 'sachet', …
  attributes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Surplus a facility offers
create table public.offers (
  id          uuid primary key default gen_random_uuid(),
  facility_id uuid not null default auth.uid() references public.facilities (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete restrict,
  batch_no    text,
  expiry_date date,
  quantity    integer not null check (quantity > 0),   -- in products.base_unit
  status      public.listing_status not null default 'active',
  created_at  timestamptz not null default now()
);

-- Active search of a facility
create table public.demands (
  id          uuid primary key default gen_random_uuid(),
  facility_id uuid not null default auth.uid() references public.facilities (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete restrict,
  quantity    integer not null check (quantity > 0),   -- in products.base_unit
  urgency     public.urgency not null default 'medium',
  status      public.listing_status not null default 'active',
  created_at  timestamptz not null default now()
);

create index on public.offers  (facility_id);
create index on public.offers  (product_id) where status = 'active';
create index on public.demands (facility_id);
create index on public.demands (product_id) where status = 'active';
create index on public.products (lower(name));

-- ─── Account lifecycle ──────────────────────────────────────────────────
-- Signup creates the facility from user metadata (works with email confirmation).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.facilities (id, name, lat, lng, contact_mail, owner_type, organisation_name)
  values (
    new.id,
    coalesce(nullif(m->>'name', ''), new.email),
    (m->>'lat')::double precision,
    (m->>'lng')::double precision,
    coalesce(nullif(m->>'contact_mail', ''), new.email),
    coalesce((m->>'owner_type')::public.owner_type, 'public'),
    m->>'organisation_name'
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Deletes the calling user's account; facility, offers, demands cascade.
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ─── Matching ───────────────────────────────────────────────────────────
-- Ranking lives ONLY here. Range 0..1. Later: distance, expiry, …
create or replace function public.match_score(o public.offers, d public.demands)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select round(
      0.7 * (least(o.quantity, d.quantity)::numeric / d.quantity)        -- how much of the demand is covered
    + 0.3 * (case d.urgency when 'high' then 1 when 'medium' then 0.5 else 0 end)
  , 3)
$$;

-- Top-n matches for the calling facility, in both directions:
--   incoming = my demand  ↔ someone else's offer
--   outgoing = my offer   ↔ someone else's demand
create or replace function public.get_feed(n integer default 20)
returns table (
  direction text,
  score     numeric,
  offer     jsonb,
  demand    jsonb,
  product   jsonb,
  partner   jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  with pairs as (
    select o, d
    from public.offers o
    join public.demands d
      on d.product_id = o.product_id
     and d.facility_id <> o.facility_id
    where o.status = 'active'
      and d.status = 'active'
      and (o.expiry_date is null or o.expiry_date >= current_date)
      and (o.facility_id = auth.uid() or d.facility_id = auth.uid())
  )
  select
    case when (p.d).facility_id = auth.uid() then 'incoming' else 'outgoing' end,
    public.match_score(p.o, p.d),
    to_jsonb(p.o),
    to_jsonb(p.d),
    to_jsonb(pr),
    to_jsonb(f)
  from pairs p
  join public.products pr on pr.id = (p.o).product_id
  join public.facilities f
    on f.id = case when (p.d).facility_id = auth.uid() then (p.o).facility_id else (p.d).facility_id end
  order by 2 desc, (p.o).expiry_date asc nulls last
  limit greatest(n, 0)
$$;
revoke execute on function public.get_feed(integer) from public, anon;
grant execute on function public.get_feed(integer) to authenticated;

-- ─── Row Level Security ─────────────────────────────────────────────────
-- Logged-in users read everything; write only their own facility's data.
alter table public.facilities enable row level security;
alter table public.products   enable row level security;
alter table public.offers     enable row level security;
alter table public.demands    enable row level security;

create policy "facilities: read" on public.facilities
  for select to authenticated using (true);
create policy "facilities: update own" on public.facilities
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- insert via signup trigger, delete via delete_my_account()

create policy "products: read" on public.products
  for select to authenticated using (true);
create policy "products: create" on public.products
  for insert to authenticated with check (true);

create policy "offers: read" on public.offers
  for select to authenticated using (true);
create policy "offers: insert own" on public.offers
  for insert to authenticated with check (facility_id = (select auth.uid()));
create policy "offers: update own" on public.offers
  for update to authenticated
  using (facility_id = (select auth.uid())) with check (facility_id = (select auth.uid()));
create policy "offers: delete own" on public.offers
  for delete to authenticated using (facility_id = (select auth.uid()));

create policy "demands: read" on public.demands
  for select to authenticated using (true);
create policy "demands: insert own" on public.demands
  for insert to authenticated with check (facility_id = (select auth.uid()));
create policy "demands: update own" on public.demands
  for update to authenticated
  using (facility_id = (select auth.uid())) with check (facility_id = (select auth.uid()));
create policy "demands: delete own" on public.demands
  for delete to authenticated using (facility_id = (select auth.uid()));
