-- "Reach out": matches carry a message (from the proposer) and a reply (on accept/decline).
-- Contact emails move to facility_contacts and are only visible to match partners:
--   • the facility that reached out to me      (I can answer by mail)
--   • partners of accepted/completed matches   (both sides)

-- ─── Messages on matches ────────────────────────────────────────────────
alter table public.matches
  add column message text check (char_length(message) <= 1000),
  add column reply   text check (char_length(reply)   <= 1000);

-- ─── Contacts (private) ─────────────────────────────────────────────────
create table public.facility_contacts (
  facility_id  uuid primary key references public.facilities (id) on delete cascade,
  contact_mail text
);
insert into public.facility_contacts (facility_id, contact_mail)
select id, contact_mail from public.facilities;
alter table public.facilities drop column contact_mail;

alter table public.facility_contacts enable row level security;
create policy "facility_contacts: own or match partner" on public.facility_contacts
  for select to authenticated using (
    facility_id = (select auth.uid())
    or exists (
      select 1
      from public.matches m
      join public.offers  o on o.id = m.offer_id
      join public.demands d on d.id = m.demand_id
      where ((o.facility_id = facility_contacts.facility_id and d.facility_id = (select auth.uid()))
          or (d.facility_id = facility_contacts.facility_id and o.facility_id = (select auth.uid())))
        and (m.status in ('accepted', 'completed') or m.proposed_by = facility_contacts.facility_id)
    )
  );
create policy "facility_contacts: insert own" on public.facility_contacts
  for insert to authenticated with check (facility_id = (select auth.uid()));
create policy "facility_contacts: update own" on public.facility_contacts
  for update to authenticated
  using (facility_id = (select auth.uid())) with check (facility_id = (select auth.uid()));

-- Signup trigger: facility + contact
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.facilities (id, name, lat, lng, owner_type, organisation_name)
  values (
    new.id,
    coalesce(nullif(m->>'name', ''), new.email),
    (m->>'lat')::double precision,
    (m->>'lng')::double precision,
    coalesce((m->>'owner_type')::public.owner_type, 'public'),
    m->>'organisation_name'
  );
  insert into public.facility_contacts (facility_id, contact_mail)
  values (new.id, coalesce(nullif(m->>'contact_mail', ''), new.email));
  return new;
end;
$$;

-- ─── RPCs with message / reply ──────────────────────────────────────────
drop function if exists public.request_offer(uuid, integer);
drop function if exists public.propose_match(uuid, uuid, integer);
drop function if exists public.transition_match(uuid, public.match_status);

create function public.propose_match(p_offer_id uuid, p_demand_id uuid, p_quantity integer default null, p_message text default null)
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

  insert into public.matches (offer_id, demand_id, quantity, proposed_by, message)
  values (o.id, d.id, q, uid, nullif(trim(p_message), ''))
  returning * into m;
  return m;
exception when unique_violation then
  raise exception 'you are already in contact about this offer';
end;
$$;

create function public.request_offer(p_offer_id uuid, p_quantity integer default null, p_message text default null)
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

  return public.propose_match(o.id, d.id, q, p_message);
end;
$$;

create function public.transition_match(p_match_id uuid, p_status public.match_status, p_reply text default null)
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

  update public.matches
     set status = p_status,
         reply = coalesce(nullif(trim(p_reply), ''), reply),
         updated_at = now()
   where id = m.id
  returning * into m;
  return m;
end;
$$;

revoke execute on function public.propose_match(uuid, uuid, integer, text) from public, anon;
revoke execute on function public.request_offer(uuid, integer, text) from public, anon;
revoke execute on function public.transition_match(uuid, public.match_status, text) from public, anon;
grant execute on function public.propose_match(uuid, uuid, integer, text) to authenticated;
grant execute on function public.request_offer(uuid, integer, text) to authenticated;
grant execute on function public.transition_match(uuid, public.match_status, text) to authenticated;
