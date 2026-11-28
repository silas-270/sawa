-- Reserve quantities on accept + cancel open matches when a listing is closed.
--
-- Reserved = sum of `accepted` matches. Available = quantity − reserved.
-- * accept fails if the offer (or the demand's remaining need) can't cover the match anymore
-- * new requests/proposals are capped at the available offer quantity
-- * browse shows the available quantity and hides fully reserved offers
-- * closing an offer/demand cancels its proposed/accepted matches

create or replace function public.offer_available(p_offer_id uuid)
returns integer
language sql stable security definer set search_path to ''
as $$
  select greatest(o.quantity - coalesce((
    select sum(m.quantity) from public.matches m
     where m.offer_id = o.id and m.status = 'accepted'
  ), 0), 0)::integer
  from public.offers o where o.id = p_offer_id
$$;

create or replace function public.demand_open(p_demand_id uuid)
returns integer
language sql stable security definer set search_path to ''
as $$
  select greatest(d.quantity - coalesce((
    select sum(m.quantity) from public.matches m
     where m.demand_id = d.id and m.status = 'accepted'
  ), 0), 0)::integer
  from public.demands d where d.id = p_demand_id
$$;

revoke execute on function public.offer_available(uuid), public.demand_open(uuid) from public, anon;
-- internal helpers: only called from the security-definer RPCs above, not via the API

-- ─── propose_match: cap at available offer quantity ─────────────────────

create or replace function public.propose_match(p_offer_id uuid, p_demand_id uuid, p_quantity integer default null, p_message text default null)
returns public.matches
language plpgsql security definer set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  o public.offers;
  d public.demands;
  avail integer;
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

  avail := least(public.offer_available(o.id), d.quantity);
  if avail <= 0 then raise exception 'this offer is fully reserved by other agreements'; end if;
  q := coalesce(p_quantity, avail);
  if q <= 0 or q > avail then
    raise exception 'quantity must be between 1 and %', avail;
  end if;

  insert into public.matches (offer_id, demand_id, quantity, proposed_by, message)
  values (o.id, d.id, q, uid, nullif(trim(p_message), ''))
  returning * into m;
  return m;
exception when unique_violation then
  raise exception 'you are already in contact about this offer';
end;
$$;

-- ─── request_offer: same cap ─────────────────────────────────────────────

create or replace function public.request_offer(p_offer_id uuid, p_quantity integer default null, p_message text default null)
returns public.matches
language plpgsql security definer set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  o public.offers;
  d public.demands;
  avail integer;
  q integer;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into o from public.offers where id = p_offer_id;
  if o.id is null or o.status <> 'active' then raise exception 'offer not available'; end if;
  if o.facility_id = uid then raise exception 'you cannot request your own offer'; end if;

  avail := public.offer_available(o.id);
  if avail <= 0 then raise exception 'this offer is fully reserved by other agreements'; end if;
  q := coalesce(p_quantity, avail);
  if q <= 0 or q > avail then
    raise exception 'quantity must be between 1 and %', avail;
  end if;

  select * into d from public.demands
   where facility_id = uid and product_id = o.product_id and status = 'active'
   order by created_at desc limit 1;
  if d.id is null then
    insert into public.demands (facility_id, product_id, quantity)
    values (uid, o.product_id, q)
    returning * into d;
  elsif d.quantity < q then
    update public.demands set quantity = q where id = d.id returning * into d;
  end if;

  return public.propose_match(o.id, d.id, q, p_message);
end;
$$;

-- ─── transition_match: check + reserve on accept ─────────────────────────

create or replace function public.transition_match(p_match_id uuid, p_status public.match_status, p_reply text default null)
returns public.matches
language plpgsql security definer set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  m public.matches;
  o public.offers;
  d public.demands;
  allowed boolean;
  avail integer;
begin
  select * into m from public.matches where id = p_match_id for update;
  if m.id is null then raise exception 'match not found'; end if;
  -- lock both listings so two concurrent accepts can't over-reserve
  select * into o from public.offers  where id = m.offer_id  for update;
  select * into d from public.demands where id = m.demand_id for update;
  if uid is null or uid not in (o.facility_id, d.facility_id) then raise exception 'not a party of this match'; end if;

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
            when 'recipient'    then uid = d.facility_id
            else true
          end
  ) into allowed;
  if not allowed then
    raise exception 'transition % → % not allowed for this facility', m.status, p_status;
  end if;

  if p_status = 'accepted' then
    if o.status <> 'active' or d.status <> 'active' then
      raise exception 'this listing is no longer active';
    end if;
    avail := public.offer_available(o.id);
    if avail < m.quantity then
      raise exception 'only % % left – the rest is reserved for other agreements', avail,
        (select base_unit from public.products where id = o.product_id);
    end if;
    avail := public.demand_open(d.id);
    if avail < m.quantity then
      raise exception 'this need is already covered by other agreements (% still open)', avail;
    end if;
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

  update public.matches
     set status = p_status,
         reply = coalesce(nullif(trim(p_reply), ''), reply),
         updated_at = now()
   where id = m.id
  returning * into m;
  return m;
end;
$$;

-- ─── Closing a listing cancels its open matches ──────────────────────────
-- (On `completed` the listing may close too: the trigger cancels the match being
-- completed, but transition_match sets it to `completed` right afterwards.)

create or replace function public.cancel_matches_on_close()
returns trigger
language plpgsql security definer set search_path to ''
as $$
begin
  if new.status = 'closed' and old.status <> 'closed' then
    update public.matches
       set status = 'cancelled', updated_at = now()
     where status in ('proposed', 'accepted')
       and (case when tg_table_name = 'offers' then offer_id else demand_id end) = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function public.cancel_matches_on_close() from public, anon, authenticated;

drop trigger if exists offers_cancel_matches_on_close on public.offers;
create trigger offers_cancel_matches_on_close
  after update of status on public.offers
  for each row execute function public.cancel_matches_on_close();

drop trigger if exists demands_cancel_matches_on_close on public.demands;
create trigger demands_cancel_matches_on_close
  after update of status on public.demands
  for each row execute function public.cancel_matches_on_close();

-- ─── browse_offers: show available quantity, hide fully reserved offers ──

create or replace function public.browse_offers(p_query text default null, p_unit text default null, p_expires_after date default null, p_max_km numeric default null, p_sort text default 'expiry', p_limit integer default 20, p_offset integer default 0)
returns table(offer jsonb, product jsonb, facility jsonb, distance_km numeric, total_count bigint)
language sql stable security definer set search_path to ''
as $$
  with base as (
    select o, p, f, public.offer_available(o.id) as avail,
           case when auth.uid() is not null then public.facility_distance(auth.uid(), o.facility_id) end as km
    from public.offers o
    join public.products   p on p.id = o.product_id
    join public.facilities f on f.id = o.facility_id
    where o.status = 'active'
      and (o.expiry_date is null or o.expiry_date >= current_date)
      and (auth.uid() is null or o.facility_id <> auth.uid())
      and (p_query is null or p.name ilike '%' || p_query || '%')
      and (p_unit is null or p.base_unit = p_unit)
      and (p_expires_after is null or o.expiry_date >= p_expires_after)
  ), filtered as (
    select * from base
     where avail > 0
       and (p_max_km is null or (km is not null and km <= p_max_km))
  )
  select
    jsonb_build_object('id', (o).id, 'quantity', avail, 'expiry_date', (o).expiry_date,
                       'batch_no', (o).batch_no, 'created_at', (o).created_at),
    jsonb_build_object('id', (p).id, 'name', (p).name, 'base_unit', (p).base_unit, 'attributes', (p).attributes),
    jsonb_build_object('id', (f).id, 'name', (f).name, 'owner_type', (f).owner_type,
                       'organisation_name', (f).organisation_name),
    km,
    count(*) over ()
  from filtered
  order by
    case when p_sort = 'distance' then km end asc nulls last,
    case when p_sort = 'quantity' then avail end desc nulls last,
    (o).expiry_date asc nulls last,
    (o).id
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0)
$$;
