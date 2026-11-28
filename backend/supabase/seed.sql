-- Sawa – demo seed data (fictional facilities, REAL products from the WHO eEML import)
-- Prerequisite: run the product importer first:
--   node --env-file=.env backend/scripts/import-products.ts eeml --apply
-- Re-runnable. Creates demo LOGINS (password for all: sawa-demo-1234).
-- Facilities are created by the signup trigger from raw_user_meta_data.

-- ─── Guard: EML products must exist ─────────────────────────────────────
do $$
begin
  if (select count(*) from public.products where source = 'eml') = 0 then
    raise exception 'No EML products found – run backend/scripts/import-products.ts eeml --apply first';
  end if;
end $$;

-- ─── Reset demo data ────────────────────────────────────────────────────
delete from auth.users where email like '%@demo.sawa.app';           -- cascades to facilities/offers/demands/matches
delete from public.products where external_ids->>'eml' like 'DEMO-%'; -- old placeholder products

-- ─── Demo accounts (= facilities) ───────────────────────────────────────
with accounts(email, meta) as (values
  ('kibera@demo.sawa.app',     '{"name":"Kibera Community Clinic","lat":-1.3133,"lng":36.7876,"owner_type":"ngo","organisation_name":"Health Without Borders"}'),
  ('mathare@demo.sawa.app',    '{"name":"Mathare Health Centre","lat":-1.2610,"lng":36.8580,"owner_type":"public","organisation_name":"Nairobi County Health"}'),
  ('stmarys@demo.sawa.app',    '{"name":"St. Mary''s Mission Hospital","lat":-1.2195,"lng":36.8869,"owner_type":"private_non_profit","organisation_name":"St. Mary''s Mission"}'),
  ('kawangware@demo.sawa.app', '{"name":"Kawangware Dispensary","lat":-1.2840,"lng":36.7480,"owner_type":"public","organisation_name":"Nairobi County Health"}')
), new_users as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
         a.email, extensions.crypt('sawa-demo-1234', extensions.gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, a.meta::jsonb, now(), now(),
         '', '', '', ''
  from accounts a
  returning id, email
)
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from new_users u;

-- ─── Products used by the demo (keys from the eEML import) ──────────────
-- (keys are defined in the demo_products CTE of each insert below)

-- ─── Offers (surplus) ───────────────────────────────────────────────────
with demo_products(alias, eml) as (values
  ('amox',  '299:oral-solid-dosage-form:500-mg'),                              -- Amoxicillin 500 mg
  ('para',  '15:oral-solid-tablet:500-mg'),                                     -- Paracetamol 500 mg tablet
  ('zinc',  '181:oral-solid-dispersible-tablet:20-mg'),                         -- Zinc sulfate 20 mg dispersible tablet
  ('al',    '373:oral-solid-tablet:20-mg-120-mg'),                              -- Artemether + lumefantrine 20/120 mg tablet
  ('metf',  '191:oral-solid:500-mg'),                                           -- Metformin 500 mg
  ('ins',   '196:parenteral-general-injections-sc:100-iu-per-ml-in-10-ml-vial-solution')  -- Insulin short-acting 100 IU/mL
)
insert into public.offers (facility_id, product_id, batch_no, expiry_date, quantity)
select f.id, p.id, v.batch_no, v.expiry_date::date, v.quantity
from (values
  ('stmarys@demo.sawa.app',    'amox', 'AMX-2311', '2027-02-15', 1200),
  ('stmarys@demo.sawa.app',    'para', 'PCM-8812', '2027-08-01', 5000),
  ('kibera@demo.sawa.app',     'zinc', 'ZNC-0042', '2027-01-10', 800),
  ('mathare@demo.sawa.app',    'al',   'ALU-5531', '2026-12-31', 960),
  ('mathare@demo.sawa.app',    'metf', 'MET-1209', '2027-05-20', 3000),
  ('kibera@demo.sawa.app',     'ins',  'INS-7710', '2027-03-01', 200),
  ('kawangware@demo.sawa.app', 'para', 'PCM-0099', '2027-04-30', 600)
) as v(email, alias, batch_no, expiry_date, quantity)
join auth.users u on u.email = v.email
join public.facilities f on f.id = u.id
join demo_products dp on dp.alias = v.alias
join public.products p on p.external_ids->>'eml' = dp.eml;

-- ─── Demands (active searches) ──────────────────────────────────────────
with demo_products(alias, eml) as (values
  ('amox',  '299:oral-solid-dosage-form:500-mg'),                              -- Amoxicillin 500 mg
  ('para',  '15:oral-solid-tablet:500-mg'),                                     -- Paracetamol 500 mg tablet
  ('zinc',  '181:oral-solid-dispersible-tablet:20-mg'),                         -- Zinc sulfate 20 mg dispersible tablet
  ('al',    '373:oral-solid-tablet:20-mg-120-mg'),                              -- Artemether + lumefantrine 20/120 mg tablet
  ('metf',  '191:oral-solid:500-mg'),                                           -- Metformin 500 mg
  ('ins',   '196:parenteral-general-injections-sc:100-iu-per-ml-in-10-ml-vial-solution')  -- Insulin short-acting 100 IU/mL
)
insert into public.demands (facility_id, product_id, quantity, urgency)
select f.id, p.id, v.quantity, v.urgency::public.urgency
from (values
  ('kawangware@demo.sawa.app', 'amox', 500,  'high'),
  ('kawangware@demo.sawa.app', 'zinc', 300,  'high'),
  ('kibera@demo.sawa.app',     'al',   480,  'medium'),
  ('mathare@demo.sawa.app',    'para', 2000, 'low'),
  ('stmarys@demo.sawa.app',    'ins',  50,   'high'),
  ('kibera@demo.sawa.app',     'amox', 2000, 'medium')
) as v(email, alias, quantity, urgency)
join auth.users u on u.email = v.email
join public.facilities f on f.id = u.id
join demo_products dp on dp.alias = v.alias
join public.products p on p.external_ids->>'eml' = dp.eml;

-- ─── Sanity check: every demo listing found its product ─────────────────
do $$
begin
  if (select count(*) from public.offers o join public.facilities f on f.id = o.facility_id
        join auth.users u on u.id = f.id where u.email like '%@demo.sawa.app') <> 7
  or (select count(*) from public.demands d join public.facilities f on f.id = d.facility_id
        join auth.users u on u.id = f.id where u.email like '%@demo.sawa.app') <> 6 then
    raise exception 'Some demo products were not found – check demo_products keys against the eEML import';
  end if;
end $$;
