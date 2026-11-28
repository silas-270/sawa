-- Clinic photos (Storage), read state in the DB, route cache invalidation.

-- ─── 1. Clinic photos ───────────────────────────────────────────────────
-- photo_url: public URL (Storage bucket `clinic-photos`, path `<facility_id>/…`)
-- or a local path for the demo clinics (`/clinics/…` in frontend/public).
alter table public.facilities add column if not exists photo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clinic-photos', 'clinic-photos', true, 5 * 1024 * 1024,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public bucket → files are readable via their public URL without a select policy.
-- Writes: only into your own folder (`<auth.uid()>/…`).
create policy "clinic-photos: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'clinic-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "clinic-photos: insert own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'clinic-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "clinic-photos: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'clinic-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "clinic-photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'clinic-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- browse_offers: same as before, plus facility.photo_url (public field)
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
                       'organisation_name', (f).organisation_name, 'photo_url', (f).photo_url),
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

-- ─── 2. Read state ("seen") per facility ───────────────────────────────
-- store = { listingId: [signature, …] }, same shape as the former localStorage entry.
-- No row yet = facility never opened Listings (no baseline).
create table if not exists public.facility_seen (
  facility_id uuid primary key default auth.uid() references public.facilities (id) on delete cascade,
  store       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.facility_seen enable row level security;
create policy "facility_seen: read own" on public.facility_seen
  for select to authenticated using (facility_id = (select auth.uid()));
-- writes only via the RPCs below (merge per listing instead of overwriting everything)

-- First visit: store the baseline, unless one exists already. Returns the current store.
create or replace function public.ensure_seen_baseline(p_store jsonb)
returns jsonb
language plpgsql security definer set search_path to ''
as $$
declare s jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.facility_seen (facility_id, store) values (auth.uid(), coalesce(p_store, '{}'))
  on conflict (facility_id) do nothing;
  select store into s from public.facility_seen where facility_id = auth.uid();
  return s;
end;
$$;

-- Mark one listing as read (replaces only that listing's entry).
create or replace function public.mark_seen(p_listing_id uuid, p_signatures text[])
returns void
language plpgsql security definer set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.facility_seen (facility_id, store)
  values (auth.uid(), jsonb_build_object(p_listing_id::text, to_jsonb(coalesce(p_signatures, '{}'))))
  on conflict (facility_id) do update
    set store = public.facility_seen.store || excluded.store, updated_at = now();
end;
$$;

revoke execute on function public.ensure_seen_baseline(jsonb) from public, anon;
revoke execute on function public.mark_seen(uuid, text[]) from public, anon;
grant execute on function public.ensure_seen_baseline(jsonb) to authenticated;
grant execute on function public.mark_seen(uuid, text[]) to authenticated;

-- ─── 3. Routes: drop cached routes when a facility moves ───────────────
-- (facility_distance() falls back to the straight line until the Edge Function
--  `sync-routes` has fetched the new routes.)
create or replace function public.invalidate_routes_on_move()
returns trigger
language plpgsql security definer set search_path to ''
as $$
begin
  if new.lat is distinct from old.lat or new.lng is distinct from old.lng then
    delete from public.facility_routes where from_id = new.id or to_id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.invalidate_routes_on_move() from public, anon, authenticated;

drop trigger if exists facilities_invalidate_routes on public.facilities;
create trigger facilities_invalidate_routes
  after update of lat, lng on public.facilities
  for each row execute function public.invalidate_routes_on_move();
