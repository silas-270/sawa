-- Matches: accept a feed match and complete the hand-over.
--   proposed ──accept──▶ accepted ──complete──▶ completed   (quantities are deducted)
--      │                    │
--      ├─reject─▶ rejected  └─cancel─▶ cancelled
--      └─cancel─▶ cancelled
-- Extension point: allowed transitions live in ONE table inside transition_match().

-- Allow quantity 0 once a listing is used up (it must then be closed)
alter table public.offers  drop constraint offers_quantity_check,
  add constraint offers_quantity_check  check (quantity >= 0 and (quantity > 0 or status = 'closed'));
alter table public.demands drop constraint demands_quantity_check,
  add constraint demands_quantity_check check (quantity >= 0 and (quantity > 0 or status = 'closed'));

create type public.match_status as enum ('proposed', 'accepted', 'completed', 'rejected', 'cancelled');

create table public.matches (
  id          uuid primary key default gen_random_uuid(),
  offer_id    uuid not null references public.offers (id) on delete cascade,
  demand_id   uuid not null references public.demands (id) on delete cascade,
  quantity    integer not null check (quantity > 0),          -- in products.base_unit
  status      public.match_status not null default 'proposed',
  proposed_by uuid not null references public.facilities (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index matches_one_open_per_pair on public.matches (offer_id, demand_id)
  where status in ('proposed', 'accepted');
create index on public.matches (demand_id);
create index on public.matches (proposed_by);

-- Read: only the two involved facilities. Writes only via the RPCs below.
alter table public.matches enable row level security;
create policy "matches: read as party" on public.matches
  for select to authenticated using (
    exists (select 1 from public.offers  o where o.id = offer_id  and o.facility_id = (select auth.uid()))
    or exists (select 1 from public.demands d where d.id = demand_id and d.facility_id = (select auth.uid()))
  );

-- ─── propose_match ──────────────────────────────────────────────────────
create or replace function public.propose_match(p_offer_id uuid, p_demand_id uuid, p_quantity integer default null)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  o public.offers;
  d public.demands;
  q integer;
  m public.matches;
begin
  select * into o from public.offers  where id = p_offer_id;
  select * into d from public.demands where id = p_demand_id;
  if o.id is null or d.id is null then raise exception 'offer or demand not found'; end if;
  if uid is null or uid not in (o.facility_id, d.facility_id) then raise exception 'not a party of this match'; end if;
  if o.facility_id = d.facility_id then raise exception 'offer and demand belong to the same facility'; end if;
  if o.product_id <> d.product_id then raise exception 'offer and demand are for different products'; end if;
  if o.status <> 'active' or d.status <> 'active' then raise exception 'offer or demand is not active'; end if;

  q := coalesce(p_quantity, least(o.quantity, d.quantity));
  if q <= 0 or q > least(o.quantity, d.quantity) then
    raise exception 'quantity must be between 1 and %', least(o.quantity, d.quantity);
  end if;

  insert into public.matches (offer_id, demand_id, quantity, proposed_by)
  values (o.id, d.id, q, uid)
  returning * into m;
  return m;
exception when unique_violation then
  raise exception 'there is already an open match for this offer and demand';
end;
$$;

-- ─── transition_match ───────────────────────────────────────────────────
create or replace function public.transition_match(p_match_id uuid, p_status public.match_status)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  m public.matches;
  donor uuid;
  recipient uuid;
  allowed boolean;
begin
  select * into m from public.matches where id = p_match_id for update;
  if m.id is null then raise exception 'match not found'; end if;
  select facility_id into donor     from public.offers  where id = m.offer_id;
  select facility_id into recipient from public.demands where id = m.demand_id;
  if uid is null or uid not in (donor, recipient) then raise exception 'not a party of this match'; end if;

  -- Allowed transitions: (from, to, who may do it)
  select exists (
    select 1 from (values
      ('proposed', 'accepted',  'counterparty'),
      ('proposed', 'rejected',  'counterparty'),
      ('proposed', 'cancelled', 'any_party'),
      ('accepted', 'cancelled', 'any_party'),
      ('accepted', 'completed', 'recipient')
    ) as t(from_status, to_status, actor)
    where t.from_status = m.status::text
      and t.to_status   = p_status::text
      and case t.actor
            when 'counterparty' then uid <> m.proposed_by
            when 'recipient'    then uid = recipient
            else true
          end
  ) into allowed;
  if not allowed then
    raise exception 'transition % → % not allowed for this facility', m.status, p_status;
  end if;

  if p_status = 'completed' then
    update public.offers
       set quantity = greatest(quantity - m.quantity, 0),
           status   = case when quantity - m.quantity <= 0 then 'closed'::public.listing_status else status end
     where id = m.offer_id;
    update public.demands
       set quantity = greatest(quantity - m.quantity, 0),
           status   = case when quantity - m.quantity <= 0 then 'closed'::public.listing_status else status end
     where id = m.demand_id;
  end if;

  update public.matches set status = p_status, updated_at = now()
   where id = m.id
  returning * into m;
  return m;
end;
$$;

revoke execute on function public.propose_match(uuid, uuid, integer) from public, anon;
revoke execute on function public.transition_match(uuid, public.match_status) from public, anon;
grant execute on function public.propose_match(uuid, uuid, integer) to authenticated;
grant execute on function public.transition_match(uuid, public.match_status) to authenticated;

-- ─── Feed: include the open match of each pair (or null) ────────────────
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
  partner     jsonb,
  match       jsonb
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
    to_jsonb(fa),
    (select to_jsonb(m) from public.matches m
      where m.offer_id = (p.o).id and m.demand_id = (p.d).id and m.status in ('proposed', 'accepted')
      limit 1)
  from pairs p
  join public.products pr on pr.id = (p.o).product_id
  join public.facilities fa
    on fa.id = case when (p.d).facility_id = auth.uid() then (p.o).facility_id else (p.d).facility_id end
  order by 2 desc, (p.o).expiry_date asc nulls last
  limit greatest(n, 0)
$$;
revoke execute on function public.get_feed(integer) from public, anon;
grant execute on function public.get_feed(integer) to authenticated;
