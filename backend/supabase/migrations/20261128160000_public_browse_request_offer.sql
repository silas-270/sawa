-- Public start page + "request this offer" without an existing demand.

-- ─── browse_offers: public list of available offers ─────────────────────
-- Works logged out (anon). Exposes only public fields: no contact_mail, no coordinates.
-- Logged in: own offers excluded, distance_km filled (if both facilities have coordinates).
create or replace function public.browse_offers(
  p_query         text    default null,   -- substring of product name
  p_unit          text    default null,   -- products.base_unit ('tablet', 'ml', 'vial', …)
  p_expires_after date    default null,
  p_max_km        numeric default null,   -- only meaningful when logged in
  p_sort          text    default 'expiry', -- 'expiry' | 'distance' | 'quantity'
  p_limit         integer default 20,
  p_offset        integer default 0
)
returns table (offer jsonb, product jsonb, facility jsonb, distance_km numeric, total_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select o, p, f,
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
    select * from base where p_max_km is null or (km is not null and km <= p_max_km)
  )
  select
    jsonb_build_object('id', (o).id, 'quantity', (o).quantity, 'expiry_date', (o).expiry_date,
                       'batch_no', (o).batch_no, 'created_at', (o).created_at),
    jsonb_build_object('id', (p).id, 'name', (p).name, 'base_unit', (p).base_unit, 'attributes', (p).attributes),
    jsonb_build_object('id', (f).id, 'name', (f).name, 'owner_type', (f).owner_type,
                       'organisation_name', (f).organisation_name),
    km,
    count(*) over ()
  from filtered
  order by
    case when p_sort = 'distance' then km end asc nulls last,
    case when p_sort = 'quantity' then (o).quantity end desc nulls last,
    (o).expiry_date asc nulls last,
    (o).id
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0)
$$;
revoke execute on function public.browse_offers(text, text, date, numeric, text, integer, integer) from public;
grant execute on function public.browse_offers(text, text, date, numeric, text, integer, integer) to anon, authenticated;

-- ─── request_offer: request an offer straight from the list ─────────────
-- Reuses the caller's active demand for the same product (raising its quantity if needed)
-- or creates one, then proposes the match.
create or replace function public.request_offer(p_offer_id uuid, p_quantity integer default null)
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
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into o from public.offers where id = p_offer_id;
  if o.id is null or o.status <> 'active' then raise exception 'offer not available'; end if;
  if o.facility_id = uid then raise exception 'you cannot request your own offer'; end if;

  q := coalesce(p_quantity, o.quantity);
  if q <= 0 or q > o.quantity then
    raise exception 'quantity must be between 1 and %', o.quantity;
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

  return public.propose_match(o.id, d.id, q);
end;
$$;
revoke execute on function public.request_offer(uuid, integer) from public, anon;
grant execute on function public.request_offer(uuid, integer) to authenticated;
