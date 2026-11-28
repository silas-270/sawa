-- Ranking v2: score = Σ weight × factor, factors are named and 0..1.
-- Extension points:
--   • new factor   → add a key in match_factors() + a row in ranking_weights
--   • tune ranking → update ranking_weights (no migration needed)
--   • real routes  → fill facility_routes (e.g. Edge Function + OpenRouteService);
--                    facility_distance() prefers it over haversine automatically
-- Also: products.eml_code → products.external_ids (jsonb) + source.

-- ─── Products: open up external identifiers ─────────────────────────────
alter table public.products
  add column external_ids jsonb not null default '{}'::jsonb,   -- {"eml":…, "atc":…, "rxcui":…, "msf":…}
  add column source text not null default 'manual';             -- 'manual' | 'eml' | 'wikidata' | …
update public.products set external_ids = jsonb_build_object('eml', eml_code) where eml_code is not null;
alter table public.products drop column eml_code;
create unique index products_external_eml_key on public.products ((external_ids->>'eml'));
create unique index products_external_atc_key on public.products ((external_ids->>'atc'));
drop index if exists public.products_lower_idx;   -- unused (browse uses ilike '%…%')

-- ─── Weights ────────────────────────────────────────────────────────────
create table public.ranking_weights (
  factor text primary key,
  weight numeric not null check (weight >= 0)
);
insert into public.ranking_weights (factor, weight) values
  ('coverage', 0.35),   -- how much of the demand the offer covers
  ('expiry',   0.30),   -- the closer the expiry date, the more urgent to redistribute
  ('distance', 0.20),   -- closer facilities first
  ('urgency',  0.15);   -- demand urgency
alter table public.ranking_weights enable row level security;
create policy "ranking_weights: read" on public.ranking_weights
  for select to authenticated using (true);

-- ─── Distance (route cache + haversine fallback) ────────────────────────
create table public.facility_routes (
  from_id      uuid not null references public.facilities (id) on delete cascade,
  to_id        uuid not null references public.facilities (id) on delete cascade,
  distance_km  numeric not null check (distance_km >= 0),
  duration_min numeric,
  source       text not null,                 -- e.g. 'ors', 'osrm'
  updated_at   timestamptz not null default now(),
  primary key (from_id, to_id)
);
create index on public.facility_routes (to_id);
alter table public.facility_routes enable row level security;
create policy "facility_routes: read" on public.facility_routes
  for select to authenticated using (true);
-- writes only via service role (route sync job)

create or replace function public.haversine_km(lat1 double precision, lng1 double precision,
                                               lat2 double precision, lng2 double precision)
returns double precision
language sql immutable
set search_path = ''
as $$
  select 2 * 6371 * asin(sqrt(
           power(sin(radians(lat2 - lat1) / 2), 2)
         + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- km between two facilities: cached route if available, else straight line, else null
create or replace function public.facility_distance(a uuid, b uuid)
returns numeric
language sql stable
set search_path = ''
as $$
  select round(coalesce(
    (select r.distance_km from public.facility_routes r
      where (r.from_id = a and r.to_id = b) or (r.from_id = b and r.to_id = a)
      order by r.updated_at desc limit 1),
    (select public.haversine_km(fa.lat, fa.lng, fb.lat, fb.lng)::numeric
       from public.facilities fa, public.facilities fb
      where fa.id = a and fb.id = b
        and fa.lat is not null and fa.lng is not null and fb.lat is not null and fb.lng is not null)
  ), 1)
$$;

-- ─── Factors & score ────────────────────────────────────────────────────
create or replace function public.match_factors(o public.offers, d public.demands)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'coverage', round(least(o.quantity, d.quantity)::numeric / nullif(d.quantity, 0), 3),
    'urgency',  case d.urgency when 'high' then 1 when 'medium' then 0.5 else 0 end,
    'expiry',   case when o.expiry_date is null then 0
                     else round(1 - least(greatest((o.expiry_date - current_date) / 180.0, 0), 1), 3) end,
    'distance', coalesce(round(1 / (1 + public.facility_distance(o.facility_id, d.facility_id) / 10), 3), 0.5)
  )
$$;

-- Σ weight × factor (unknown factors weigh 0)
create or replace function public.score_from_factors(factors jsonb)
returns numeric
language sql stable
set search_path = ''
as $$
  select round(coalesce(sum(w.weight * (f.value)::numeric), 0), 3)
  from jsonb_each_text(factors) f
  join public.ranking_weights w on w.factor = f.key
$$;

drop function if exists public.match_score(public.offers, public.demands);
create function public.match_score(o public.offers, d public.demands)
returns numeric
language sql stable
set search_path = ''
as $$
  select public.score_from_factors(public.match_factors(o, d))
$$;

-- ─── Feed (now with factors + distance) ─────────────────────────────────
drop function if exists public.get_feed(integer);
create function public.get_feed(n integer default 20)
returns table (
  direction   text,
  score       numeric,
  factors     jsonb,
  distance_km numeric,
  offer       jsonb,
  demand      jsonb,
  product     jsonb,
  partner     jsonb
)
language sql stable
security invoker
set search_path = ''
as $$
  with pairs as (
    select o, d, public.match_factors(o, d) as f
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
    public.score_from_factors(p.f),
    p.f,
    public.facility_distance((p.o).facility_id, (p.d).facility_id),
    to_jsonb(p.o),
    to_jsonb(p.d),
    to_jsonb(pr),
    to_jsonb(fa)
  from pairs p
  join public.products pr on pr.id = (p.o).product_id
  join public.facilities fa
    on fa.id = case when (p.d).facility_id = auth.uid() then (p.o).facility_id else (p.d).facility_id end
  order by 2 desc, (p.o).expiry_date asc nulls last
  limit greatest(n, 0)
$$;
revoke execute on function public.get_feed(integer) from public, anon;
grant execute on function public.get_feed(integer) to authenticated;
