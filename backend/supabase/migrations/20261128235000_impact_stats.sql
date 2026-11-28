-- Impact statistics: public.impact_stats()
--
-- Counts only, computed live from the existing tables (no new table, nothing to keep in sync).
-- A "handover" = a completed match (the receiver confirmed *Received*); its completion time is
-- matches.updated_at (set by transition_match).
--
--   network  – public, also for anon (landing page): no names, no ids, only totals
--   mine     – only when logged in: what my facility gave / received
--
-- "before expiry": the offer would have expired within 180 days of the handover – the same
-- window the `expiry` ranking factor uses. Quantities are in each product's base unit, so they
-- are only summed per handover count, never across products.

create or replace function public.impact_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with done as (
    select m.quantity,
           m.updated_at,
           o.facility_id as giver,
           d.facility_id as receiver,
           o.expiry_date <= (m.updated_at::date + 180) as near_expiry,
           public.facility_distance(o.facility_id, d.facility_id) as km
      from public.matches m
      join public.offers  o on o.id = m.offer_id
      join public.demands d on d.id = m.demand_id
     where m.status = 'completed'
  )
  select jsonb_build_object(
    'network', jsonb_build_object(
      'clinics',          (select count(*) from public.facilities),
      'offers_active',    (select count(*) from public.offers
                            where status = 'active' and quantity > 0 and expiry_date >= current_date),
      'demands_open',     (select count(*) from public.demands where status = 'active' and quantity > 0),
      'handovers',        (select count(*) from done),
      'handovers_near_expiry', (select count(*) from done where near_expiry),
      'clinics_connected', (select count(distinct f) from done, lateral (values (giver), (receiver)) v(f)),
      'km',               (select coalesce(round(sum(km))::int, 0) from done)
    ),
    'mine', case when auth.uid() is null then null else jsonb_build_object(
      'given',            (select count(*) from done where giver = auth.uid()),
      'given_near_expiry', (select count(*) from done where giver = auth.uid() and near_expiry),
      'received',         (select count(*) from done where receiver = auth.uid()),
      'partners',         (select count(distinct case when giver = auth.uid() then receiver else giver end)
                             from done where auth.uid() in (giver, receiver))
    ) end
  );
$$;

revoke execute on function public.impact_stats() from public;
grant execute on function public.impact_stats() to anon, authenticated;
