-- Sawa – initial schema (Hackathon MVP)
-- Medical facilities share surplus medication (stock_lots) with facilities
-- that have a shortage (requests). transfers link a lot to a request.

-- ─── Enums ──────────────────────────────────────────────────────────────
create type public.owner_type as enum ('public', 'ngo', 'private_non_profit');
create type public.request_status as enum ('open', 'matched', 'fulfilled', 'cancelled');
create type public.request_urgency as enum ('low', 'medium', 'high');
create type public.transfer_status as enum ('proposed', 'accepted', 'shipped', 'received', 'cancelled');

-- ─── Tables ─────────────────────────────────────────────────────────────
create table public.facilities (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  lat               double precision,
  lng               double precision,
  contact_mail      text,
  owner_type        public.owner_type not null,
  organisation_name text,
  created_at        timestamptz not null default now()
);

create table public.products (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  eml_code   text unique,
  base_unit  text not null,            -- e.g. 'tablet', 'capsule', 'ml', 'sachet'
  created_at timestamptz not null default now()
);

-- Links a Supabase auth user to their facility
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  facility_id uuid references public.facilities (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Surplus offered by a facility (not the full inventory)
create table public.stock_lots (
  id          uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete restrict,
  batch_no    text,
  expiry_date date,
  quantity    integer not null check (quantity >= 0),   -- in product.base_unit
  created_at  timestamptz not null default now()
);

-- Demand posted by a facility
create table public.requests (
  id          uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete restrict,
  quantity    integer not null check (quantity > 0),    -- in product.base_unit
  status      public.request_status not null default 'open',
  urgency     public.request_urgency not null default 'medium',
  created_at  timestamptz not null default now()
);

-- A lot (donor) allocated to a request (recipient)
create table public.transfers (
  id           uuid primary key default gen_random_uuid(),
  stock_lot_id uuid not null references public.stock_lots (id) on delete cascade,
  request_id   uuid not null references public.requests (id) on delete cascade,
  quantity     integer not null check (quantity > 0),   -- in product.base_unit
  status       public.transfer_status not null default 'proposed',
  created_at   timestamptz not null default now()
);

-- ─── Indexes (FKs + common filters) ─────────────────────────────────────
create index on public.profiles   (facility_id);
create index on public.stock_lots (facility_id);
create index on public.stock_lots (product_id);
create index on public.stock_lots (expiry_date);
create index on public.requests   (facility_id);
create index on public.requests   (product_id);
create index on public.requests   (status);
create index on public.transfers  (stock_lot_id);
create index on public.transfers  (request_id);

-- ─── Helper: facility of the logged-in user ─────────────────────────────
create or replace function public.my_facility_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select facility_id from public.profiles where id = auth.uid()
$$;

-- ─── Row Level Security ─────────────────────────────────────────────────
-- Rule of thumb: every logged-in user can READ everything,
-- but can only WRITE data belonging to their own facility.
alter table public.facilities enable row level security;
alter table public.products   enable row level security;
alter table public.profiles   enable row level security;
alter table public.stock_lots enable row level security;
alter table public.requests   enable row level security;
alter table public.transfers  enable row level security;

-- facilities
create policy "facilities: read" on public.facilities
  for select to authenticated using (true);
create policy "facilities: create" on public.facilities
  for insert to authenticated with check (true);
create policy "facilities: update own" on public.facilities
  for update to authenticated
  using (id = (select public.my_facility_id()))
  with check (id = (select public.my_facility_id()));

-- products (shared catalogue, anyone logged in may add)
create policy "products: read" on public.products
  for select to authenticated using (true);
create policy "products: create" on public.products
  for insert to authenticated with check (true);

-- profiles (own row only)
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: create own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- stock_lots
create policy "stock_lots: read" on public.stock_lots
  for select to authenticated using (true);
create policy "stock_lots: write own" on public.stock_lots
  for all to authenticated
  using (facility_id = (select public.my_facility_id()))
  with check (facility_id = (select public.my_facility_id()));

-- requests
create policy "requests: read" on public.requests
  for select to authenticated using (true);
create policy "requests: write own" on public.requests
  for all to authenticated
  using (facility_id = (select public.my_facility_id()))
  with check (facility_id = (select public.my_facility_id()));

-- transfers: donor (owns the lot) or recipient (owns the request) may create/update
create policy "transfers: read" on public.transfers
  for select to authenticated using (true);
create policy "transfers: create by party" on public.transfers
  for insert to authenticated with check (
    exists (select 1 from public.stock_lots l
            where l.id = stock_lot_id and l.facility_id = (select public.my_facility_id()))
    or exists (select 1 from public.requests r
               where r.id = request_id and r.facility_id = (select public.my_facility_id()))
  );
create policy "transfers: update by party" on public.transfers
  for update to authenticated using (
    exists (select 1 from public.stock_lots l
            where l.id = stock_lot_id and l.facility_id = (select public.my_facility_id()))
    or exists (select 1 from public.requests r
               where r.id = request_id and r.facility_id = (select public.my_facility_id()))
  );
