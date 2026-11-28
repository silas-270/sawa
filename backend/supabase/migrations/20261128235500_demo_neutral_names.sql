-- Demo data: neutral organisation names (no "Mission" / religious orders), so the demo clinics
-- clearly fit the challenge's eligibility rules (non-sectarian health care).
--   São Lucas Mission Hospital → São Lucas Community Hospital (org: São Lucas Health Trust)
--   Benfica Family Clinic org: Irmãs da Caridade → Benfica Community Health Association
-- Same function as 20261128233000_demo_login.sql otherwise; the update below renames the live rows.

create or replace function public.load_demo_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  fac_ids uuid[];
  missing text;
  n_offers int;
  n_demands int;
  bad text;
begin
  -- ─── Guard: EML products must exist ───────────────────────────────────
  if (select count(*) from public.products where source = 'eml') = 0 then
    raise exception 'No EML products found – run backend/scripts/import-products.ts eeml --apply first';
  end if;

  -- ─── Accounts (= facilities) ──────────────────────────────────────────
  drop table if exists pg_temp._demo_accounts, pg_temp._demo_products, pg_temp._demo_offers,
                       pg_temp._demo_demands, pg_temp._demo_matches, pg_temp._demo_routes;

  create temp table _demo_accounts (n int primary key, email text, photo text, meta jsonb);
  insert into pg_temp._demo_accounts values
    (1, 'demo@sawa.com',           '/clinics/posto-medico.jpg',
        '{"name":"Talatona Health Post","lat":-8.9170,"lng":13.1830,"owner_type":"public","organisation_name":"Luanda Provincial Health"}'),
    (2, 'saolucas@demo.sawa.app',   '/clinics/mission-gate.jpg',
        '{"name":"São Lucas Community Hospital","lat":-8.7930,"lng":13.2240,"owner_type":"private_non_profit","organisation_name":"São Lucas Health Trust"}'),
    (3, 'cazenga@demo.sawa.app',    '/clinics/consultation.jpg',
        '{"name":"Cazenga Community Clinic","lat":-8.8180,"lng":13.2870,"owner_type":"ngo","organisation_name":"Saúde Sem Fronteiras"}'),
    (4, 'viana@demo.sawa.app',      '/clinics/red-block.jpg',
        '{"name":"Viana Health Centre","lat":-8.9035,"lng":13.3740,"owner_type":"public","organisation_name":"Luanda Provincial Health"}'),
    (5, 'kilamba@demo.sawa.app',    '/clinics/avenue.jpg',
        '{"name":"Kilamba Maternity Centre","lat":-8.9980,"lng":13.2700,"owner_type":"public","organisation_name":"Luanda Provincial Health"}'),
    (6, 'benfica@demo.sawa.app',    '/clinics/courtyard.jpg',
        '{"name":"Benfica Family Clinic","lat":-8.9620,"lng":13.1610,"owner_type":"private_non_profit","organisation_name":"Benfica Community Health Association"}'),
    (7, 'cacuaco@demo.sawa.app',    null,
        '{"name":"Cacuaco Municipal Health Centre","lat":-8.7790,"lng":13.3700,"owner_type":"public","organisation_name":"Cacuaco Municipal Administration"}'),
    (8, 'sambizanga@demo.sawa.app', null,
        '{"name":"Sambizanga Children''s Clinic","lat":-8.8040,"lng":13.2560,"owner_type":"ngo","organisation_name":"Kandengue Health Initiative"}');

  select array_agg(('d0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid order by n)
    into fac_ids from pg_temp._demo_accounts;

  -- keep cached road distances between demo clinics (ids are fixed, coordinates too)
  create temp table _demo_routes as
    select * from public.facility_routes where from_id = any(fac_ids) and to_id = any(fac_ids);

  -- ─── Reset: only demo accounts (cascades to facilities, listings, matches, seen) ──
  delete from auth.users where email like '%@demo.sawa.app' or email = 'demo@sawa.com' or id = any(fac_ids);

  -- facilities + contacts are created by the handle_new_user trigger
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', fac_ids[a.n], 'authenticated', 'authenticated',
         a.email, extensions.crypt(case when a.n = 1 then 'demo' else 'sawa-demo-1234' end, extensions.gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, a.meta,
         now() - interval '60 days', now(), '', '', '', ''
  from pg_temp._demo_accounts a;

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), fac_ids[a.n], fac_ids[a.n]::text, 'email',
         jsonb_build_object('sub', fac_ids[a.n]::text, 'email', a.email, 'email_verified', true),
         now(), now(), now()
  from pg_temp._demo_accounts a;

  update public.facilities f
     set photo_url = a.photo, created_at = now() - interval '60 days'
    from pg_temp._demo_accounts a
   where f.id = fac_ids[a.n];

  insert into public.facility_routes select * from pg_temp._demo_routes;

  -- ─── Products (keys from the eEML import) ─────────────────────────────
  create temp table _demo_products (alias text primary key, eml text, id uuid);
  insert into pg_temp._demo_products (alias, eml) values
    ('amox500',  '299:oral-solid-dosage-form:500-mg'),
    ('amoxdt',   '299:oral-solid-dispersible-tablet:250-mg'),
    ('para500',  '15:oral-solid-tablet:500-mg'),
    ('parasyr',  '15:oral-liquid:120-mg-per-5-ml'),
    ('al',       '373:oral-solid-tablet:20-mg-120-mg'),
    ('aldt',     '373:oral-solid-dispersible-tablet:20-mg-120-mg'),
    ('artinj',   '374:parenteral-general-injections-iv:60-mg-in-vial-powder-for-injection'),
    ('metf',     '191:oral-solid:500-mg'),
    ('ins',      '196:parenteral-general-injections-sc:100-iu-per-ml-in-10-ml-vial-solution'),
    ('zinc',     '181:oral-solid-dispersible-tablet:20-mg'),
    ('orszinc',  '541:oral-other:ors-powder-for-dilution-and-zinc-sulfate-dispersible-tablet-20-mg'),
    ('oxy',      '241:parenteral-general-injections-unspecified:10-iu-per-ml'),
    ('mgso4',    '52:parenteral-general-injections-im:500-mg-per-ml-in-10-ml-ampoule-equivalent-to-5-g-in-10-ml'),
    ('ceft',     '314:parenteral-general-injections-unspecified:1-g-in-vial-powder-for-injection'),
    ('nacl',     '258:parenteral-general-injections-iv:0-9-isotonic'),
    ('cotri',    '334:oral-solid:400-mg-80-mg-tablet'),
    ('ferfol',   '394:oral-solid-tablet:60-mg-elemental-iron-400-g-tablet'),
    ('amlo',     '136:oral-solid:5-mg'),
    ('hctz',     '139:oral-solid:25-mg'),
    ('salbinh',  '254:respiratory-inhalation-solution:100-g-per-actuation-in-pressurized-metered-dose-inhaler'),
    ('salbneb',  '254:respiratory-inhalation-solution:2-5-mg-per-2-5-ml-in-2-5-ml-ampoule-for-use-in-nebulizers'),
    ('metro',    '313:oral-solid-tablet:400-mg'),
    ('ibu',      '14:oral-solid-tablet:400-mg'),
    ('albe',     '57:oral-solid-tablet:400-mg'),
    ('doxy',     '318:oral-solid-dosage-form:100-mg'),
    ('gent',     '229:parenteral-general-injections-unspecified:40-mg-per-ml-in-2-ml-vial'),
    ('miso',     '240:oral-solid-tablet:200-g'),
    ('retinol',  '266:oral-solid-capsule:200000-iu-soft-capsule'),
    ('fluc',     '359:oral-solid-capsule:50-mg'),
    ('benz',     '311:parenteral-general-injections-im:2-4-million-iu-in-vial-powder-for-injection'),
    ('mebend',   '60:oral-solid-tablet:500-mg'),
    ('cipro',    '271:oral-solid-dosage-form:500-mg'),
    ('lido',     '8:parenteral-locoregional-injections-other:1'),
    ('omep',     '178:oral-solid-dosage-form:20-mg'),
    ('pred',     '35:oral-solid-tablet:5-mg'),
    ('enal',     '137:oral-solid-tablet:5-mg'),
    ('chlorhex', '170:local-topical-gel:7-1-chlorhexidine-digluconate'),
    ('mpa',      '189:parenteral-general-injections-sc:104-mg-per-0-65-ml-in-pre-filled-syringe');

  update pg_temp._demo_products dp set id = p.id
    from public.products p where p.external_ids->>'eml' = dp.eml;
  select string_agg(eml, ', ') into missing from pg_temp._demo_products where id is null;
  if missing is not null then
    raise exception 'Demo products missing from the eEML import: %', missing;
  end if;

  -- ─── Offers (surplus) ─────────────────────────────────────────────────
  -- quantity/status = state AFTER the completed matches below
  -- facility: 1 Talatona · 2 São Lucas · 3 Cazenga · 4 Viana · 5 Kilamba · 6 Benfica · 7 Cacuaco · 8 Sambizanga
  create temp table _demo_offers (n int primary key, fac int, alias text, batch text, expiry_days int, qty int, closed boolean, age_days int);
  insert into pg_temp._demo_offers values
    ( 1, 1, 'para500',  'PCM-0099',  150,   600, false, 20),
    ( 2, 1, 'ceft',     'CTX-2207',   35,    40, false,  9),  -- fully reserved by Cacuaco (accepted)
    ( 3, 1, 'salbinh',  'SAL-3150',  400,    25, false, 15),
    ( 4, 1, 'oxy',      'OXY-1102',   70,     0, true,  30),  -- 100 mL handed over to Kilamba
    ( 5, 2, 'amox500',  'AMX-2311',   75,  1200, false,  6),  -- live demo story
    ( 6, 2, 'para500',  'PCM-8812',  250,  5000, false, 25),
    ( 7, 2, 'parasyr',  'PCS-4410',  130,  1500, false, 28),  -- was 3000 mL, 1500 to Talatona
    ( 8, 2, 'metro',    'MTZ-0815',   45,  1000, false,  4),
    ( 9, 2, 'cotri',    'COT-6630',  500,  2000, false, 40),
    (10, 3, 'orszinc',  'ORZ-0042',   50,   800, false, 10),
    (11, 3, 'ins',      'INS-7710',   95,   200, false,  8),
    (12, 3, 'zinc',     'ZNC-1290',  300,  1500, false, 18),
    (13, 3, 'albe',     'ALB-5501',  700,  3000, false, 35),
    (14, 3, 'cipro',    'CIP-2024',  170,   600, false, 12),
    (15, 4, 'al',       'ALU-5531',   25,   960, false, 14),  -- 480 reserved for Talatona
    (16, 4, 'metf',     'MET-1209',  200,  3000, false, 22),  -- 1500 reserved for Benfica
    (17, 4, 'amlo',     'AML-0450',  400,  1500, false, 30),
    (18, 4, 'nacl',     'NAC-9001',  600, 20000, false, 45),
    (19, 4, 'ibu',      'IBU-4002',  120,  2000, false, 11),
    (20, 4, 'lido',     'LID-1010',  380,   500, false, 16),
    (21, 4, 'aldt',     'ALD-3302',   60,     0, true,  40),  -- 600 handed over to Cazenga
    (22, 5, 'mgso4',    'MGS-5020',  160,   400, false, 13),
    (23, 5, 'miso',     'MSP-2001',   80,   600, false,  7),
    (24, 5, 'ferfol',   'FEF-6060',  330,  6000, false, 26),
    (25, 5, 'mpa',      'DMP-1040',  240,   150, false, 19),
    (26, 5, 'chlorhex', 'CHX-0710',  500,  2000, false, 33),
    (27, 5, 'ceft',     'CTX-9914',   20,    30, false,  3),
    (28, 6, 'amox500',  'AMX-0716',   40,   200, false,  2),
    (29, 6, 'omep',     'OMP-2020',  365,  1000, false, 21),
    (30, 6, 'hctz',     'HCT-2510',   45,  1200, false, 17),
    (31, 6, 'enal',     'ENA-0505',  500,   900, false, 29),
    (32, 6, 'pred',     'PRD-0050',  210,   500, false, 23),
    (33, 7, 'amox500',  'AMX-6001',  300,   600, false,  5),
    (34, 7, 'doxy',     'DOX-1000',  150,   800, false, 12),
    (35, 7, 'gent',     'GEN-4002',  260,   400, false, 24),
    (36, 7, 'fluc',     'FLC-0500',   30,   300, false,  9),
    (37, 7, 'retinol',  'VTA-2000',  420,  1000, false, 31),
    (38, 8, 'amoxdt',   'AMD-2501',   55,  1500, false,  6),
    (39, 8, 'artinj',   'ART-0601',  110,    80, false, 15),
    (40, 8, 'benz',     'BPG-2400',  330,   120, false, 27),
    (41, 8, 'parasyr',  'PCS-1205',  190,  4000, false, 20),
    (42, 8, 'salbneb',  'SBN-2550',  280,   500, false, 34),
    (43, 8, 'mebend',   'MBZ-5000',  600,  2000, false, 38);

  insert into public.offers (id, facility_id, product_id, batch_no, expiry_date, quantity, status, created_at)
  select ('d1000000-0000-4000-8000-' || lpad(o.n::text, 12, '0'))::uuid, fac_ids[o.fac], dp.id, o.batch,
         current_date + o.expiry_days, o.qty,
         case when o.closed then 'closed' else 'active' end::public.listing_status,
         now() - make_interval(days => o.age_days, hours => o.n % 7)
  from pg_temp._demo_offers o join pg_temp._demo_products dp on dp.alias = o.alias;

  -- ─── Demands (needs) ──────────────────────────────────────────────────
  create temp table _demo_demands (n int primary key, fac int, alias text, qty int, urgency text, closed boolean, age_days int);
  insert into pg_temp._demo_demands values
    ( 1, 1, 'amox500',  500,  'high',   false,  1),  -- live demo story (no match yet!)
    ( 2, 1, 'orszinc',  300,  'high',   false,  2),
    ( 3, 1, 'al',       720,  'medium', false,  5),
    ( 4, 1, 'mgso4',    100,  'medium', false,  8),
    ( 5, 1, 'parasyr',    0,  'medium', true,  21),  -- was 1500 mL, received from São Lucas
    ( 6, 1, 'gent',     200,  'medium', true,  16),  -- closed by hand (stock arrived)
    ( 7, 2, 'ins',      100,  'high',   false,  3),
    ( 8, 2, 'benz',      50,  'medium', false, 10),
    ( 9, 3, 'amox500', 2000,  'medium', false,  7),
    (10, 3, 'al',       480,  'medium', false,  9),
    (11, 3, 'aldt',       0,  'high',   true,  12),  -- was 600, received from Viana
    (12, 4, 'para500', 2000,  'low',    false,  4),
    (13, 4, 'artinj',   120,  'high',   false,  6),
    (14, 4, 'salbinh',   10,  'medium', false, 11),
    (15, 5, 'oxy',      200,  'high',   false, 14),  -- was 300, 100 received from Talatona
    (16, 5, 'para500',  300,  'medium', false,  1),
    (17, 5, 'amoxdt',   400,  'high',   false,  3),
    (18, 6, 'metf',    1500,  'high',   false,  6),
    (19, 7, 'ceft',      60,  'high',   false,  4),
    (20, 7, 'hctz',     600,  'low',    false, 13),
    (21, 8, 'zinc',    1000,  'high',   false,  2),
    (22, 8, 'cotri',   1000,  'medium', false,  9),
    (23, 8, 'orszinc',  500,  'high',   false,  5);

  insert into public.demands (id, facility_id, product_id, quantity, urgency, status, created_at)
  select ('d2000000-0000-4000-8000-' || lpad(d.n::text, 12, '0'))::uuid, fac_ids[d.fac], dp.id, d.qty,
         d.urgency::public.urgency,
         case when d.closed then 'closed' else 'active' end::public.listing_status,
         now() - make_interval(days => d.age_days, hours => d.n % 5)
  from pg_temp._demo_demands d join pg_temp._demo_products dp on dp.alias = d.alias;

  -- ─── Matches ──────────────────────────────────────────────────────────
  -- proposer: facility number; age/updated in hours
  create temp table _demo_matches (offer_n int, demand_n int, qty int, status text, proposer int, age_h int, updated_h int, message text);
  insert into pg_temp._demo_matches values
    -- proposed: waiting for an answer
    ( 1, 16,  300, 'proposed',  5,   3,   3, 'Hello Talatona team, our maternity ward will run out of paracetamol before the next central delivery. Could we collect 300 tablets on Thursday? We come with our own driver.'),
    (10,  2,  300, 'proposed',  1,  20,  20, 'Hi, we are seeing more diarrhoea cases in under-fives this week. Could you spare 300 ORS/zinc kits? We can pick them up tomorrow morning.'),
    (11,  7,  100, 'proposed',  2,  44,  44, 'Good morning, we have two new type 1 patients and our insulin order is delayed by three weeks. Could we take 100 mL (10 vials)? Cold box is ready.'),
    ( 6, 12, 2000, 'proposed',  4,   5,   5, 'Hello, could you share 2,000 paracetamol tablets? Our stock covers only two more weeks. Our pickup can come on Monday.'),
    (38, 17,  400, 'proposed',  8,  26,  26, 'We have dispersible amoxicillin expiring in about 8 weeks that we will not use in time. Happy to send you 400 tablets – which day suits you?'),
    -- accepted: contact visible, recipient confirms receipt
    (15,  3,  480, 'accepted',  1,  98,  50, 'Malaria cases are up after the rains. Could we take 480 tablets of AL? We can collect this week.'),
    ( 2, 19,   40, 'accepted',  7,  72,  22, 'We need ceftriaxone for suspected meningitis cases. Could you send all 40 vials? Our ambulance passes Talatona on Wednesday.'),
    (16, 18, 1500, 'accepted',  6, 120,  70, 'Our diabetes clinic restarts next week and metformin is out of stock. Could we take 1,500 tablets?'),
    -- completed: quantities already deducted above
    ( 4, 15,  100, 'completed', 5, 290, 218, 'Oxytocin is critical for postpartum haemorrhage here. Could you send what you have? It goes straight into our fridge.'),
    ( 7,  5, 1500, 'completed', 1, 434, 338, 'We need paediatric paracetamol syrup for the vaccination campaign. Could you spare 1,500 mL?'),
    (21, 11,  600, 'completed', 3, 266, 194, 'Could we take your dispersible AL for the children''s ward? We will pick it up on Friday.'),
    -- rejected / cancelled
    ( 9, 22, 1000, 'rejected',  8, 146, 122, 'Could we take 1,000 co-trimoxazole tablets for prophylaxis in our HIV clinic?'),
    (35,  6,  200, 'cancelled', 1, 362, 314, 'Could you share 200 mL of gentamicin? Our order is stuck at the port.'),
    (30, 20,  600, 'cancelled', 7, 242, 218, 'Could we take 600 hydrochlorothiazide tablets for our hypertension patients?');

  insert into public.matches (offer_id, demand_id, quantity, status, proposed_by, message, created_at, updated_at)
  select ('d1000000-0000-4000-8000-' || lpad(m.offer_n::text, 12, '0'))::uuid,
         ('d2000000-0000-4000-8000-' || lpad(m.demand_n::text, 12, '0'))::uuid,
         m.qty, m.status::public.match_status, fac_ids[m.proposer], m.message,
         now() - make_interval(hours => m.age_h), now() - make_interval(hours => m.updated_h)
  from pg_temp._demo_matches m;

  -- ─── Sanity checks (same rules as propose_match / transition_match) ───
  select count(*) into n_offers  from public.offers  where facility_id = any(fac_ids);
  select count(*) into n_demands from public.demands where facility_id = any(fac_ids);
  if n_offers <> (select count(*) from pg_temp._demo_offers) or n_demands <> (select count(*) from pg_temp._demo_demands) then
    raise exception 'Some demo listings were not created (% offers, % demands)', n_offers, n_demands;
  end if;

  select string_agg(format('match %s→%s', m.offer_n, m.demand_n), ', ') into bad
  from pg_temp._demo_matches m
  join pg_temp._demo_offers  o on o.n = m.offer_n
  join pg_temp._demo_demands d on d.n = m.demand_n
  where o.alias <> d.alias or o.fac = d.fac
     or m.proposer not in (o.fac, d.fac)
     or (m.status in ('proposed', 'accepted') and (o.closed or d.closed));
  if bad is not null then raise exception 'Inconsistent demo matches: %', bad; end if;

  select string_agg(format('offer %s', o.batch_no), ', ') into bad
  from public.offers o
  where o.facility_id = any(fac_ids)
    and coalesce((select sum(quantity) from public.matches where offer_id = o.id and status = 'accepted'), 0) > o.quantity;
  if bad is not null then raise exception 'Over-reserved demo offers: %', bad; end if;

  select string_agg(d.id::text, ', ') into bad
  from public.demands d
  where d.facility_id = any(fac_ids)
    and coalesce((select sum(quantity) from public.matches where demand_id = d.id and status = 'accepted'), 0) > d.quantity;
  if bad is not null then raise exception 'Over-covered demo demands: %', bad; end if;

  select string_agg(m.id::text, ', ') into bad
  from public.matches m
  join public.offers  o on o.id = m.offer_id
  join public.demands d on d.id = m.demand_id
  where m.status = 'proposed' and o.facility_id = any(fac_ids)
    and m.quantity > least(public.offer_available(o.id), d.quantity);
  if bad is not null then raise exception 'Proposed demo matches exceed the available quantity: %', bad; end if;

  drop table pg_temp._demo_accounts, pg_temp._demo_products, pg_temp._demo_offers,
             pg_temp._demo_demands, pg_temp._demo_matches, pg_temp._demo_routes;

  return jsonb_build_object(
    'facilities', array_length(fac_ids, 1),
    'offers',  jsonb_build_object('active', (select count(*) from public.offers  where facility_id = any(fac_ids) and status = 'active'),
                                  'closed', (select count(*) from public.offers  where facility_id = any(fac_ids) and status = 'closed')),
    'demands', jsonb_build_object('active', (select count(*) from public.demands where facility_id = any(fac_ids) and status = 'active'),
                                  'closed', (select count(*) from public.demands where facility_id = any(fac_ids) and status = 'closed')),
    'matches', (select jsonb_object_agg(status, c) from (
                  select m.status, count(*) c from public.matches m
                  join public.offers o on o.id = m.offer_id
                  where o.facility_id = any(fac_ids) group by m.status) s),
    'routes_kept', (select count(*) from public.facility_routes where from_id = any(fac_ids) and to_id = any(fac_ids))
  );
end;
$$;

-- Never callable from the app: only SQL editor / MCP / service role.
revoke execute on function public.load_demo_state() from public, anon, authenticated;

update public.facilities set name = 'São Lucas Community Hospital', organisation_name = 'São Lucas Health Trust'
 where id = 'd0000000-0000-4000-8000-000000000002';
update public.facilities set organisation_name = 'Benfica Community Health Association'
 where id = 'd0000000-0000-4000-8000-000000000006';
update auth.users set raw_user_meta_data = raw_user_meta_data
       || '{"name":"São Lucas Community Hospital","organisation_name":"São Lucas Health Trust"}'
 where id = 'd0000000-0000-4000-8000-000000000002';
update auth.users set raw_user_meta_data = raw_user_meta_data
       || '{"organisation_name":"Benfica Community Health Association"}'
 where id = 'd0000000-0000-4000-8000-000000000006';
