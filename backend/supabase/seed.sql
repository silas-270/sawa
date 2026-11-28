-- Sawa – demo seed data (fictional facilities, placeholder EML codes in products.external_ids)
-- Re-runnable. Creates demo LOGINS (password for all: sawa-demo-1234).
-- Facilities are created by the signup trigger from raw_user_meta_data.

-- ─── Reset demo data ────────────────────────────────────────────────────
delete from auth.users where email like '%@demo.sawa.app';    -- cascades to facilities/offers/demands
delete from public.products where external_ids->>'eml' like 'DEMO-%';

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

-- ─── Products ───────────────────────────────────────────────────────────
insert into public.products (name, external_ids, base_unit, attributes, source)
select v.name, jsonb_build_object('eml', v.code), v.base_unit, v.attributes::jsonb, 'manual'
from (values
  ('Amoxicillin 500 mg',                 'DEMO-AMOX-500',  'capsule', '{"form":"capsule","strength":"500 mg"}'),
  ('Paracetamol 500 mg',                 'DEMO-PARA-500',  'tablet',  '{"form":"tablet","strength":"500 mg"}'),
  ('Oral Rehydration Salts',             'DEMO-ORS',       'sachet',  '{"form":"powder"}'),
  ('Artemether/Lumefantrine 20/120 mg',  'DEMO-AL-20-120', 'tablet',  '{"form":"tablet","strength":"20/120 mg"}'),
  ('Metformin 500 mg',                   'DEMO-METF-500',  'tablet',  '{"form":"tablet","strength":"500 mg"}'),
  ('Insulin (human, soluble) 100 IU/ml', 'DEMO-INS-100',   'ml',      '{"form":"injection","strength":"100 IU/ml","cold_chain":true}')
) as v(name, code, base_unit, attributes);

-- ─── Offers (surplus) ───────────────────────────────────────────────────
insert into public.offers (facility_id, product_id, batch_no, expiry_date, quantity)
select f.id, p.id, v.batch_no, v.expiry_date::date, v.quantity
from (values
  ('stmarys@demo.sawa.app',    'DEMO-AMOX-500',  'AMX-2311', '2027-02-15', 1200),
  ('stmarys@demo.sawa.app',    'DEMO-PARA-500',  'PCM-8812', '2027-08-01', 5000),
  ('kibera@demo.sawa.app',     'DEMO-ORS',       'ORS-0042', '2027-01-10', 800),
  ('mathare@demo.sawa.app',    'DEMO-AL-20-120', 'ALU-5531', '2026-12-31', 960),
  ('mathare@demo.sawa.app',    'DEMO-METF-500',  'MET-1209', '2027-05-20', 3000),
  ('kibera@demo.sawa.app',     'DEMO-INS-100',   'INS-7710', '2027-03-01', 200),
  ('kawangware@demo.sawa.app', 'DEMO-PARA-500',  'PCM-0099', '2027-04-30', 600)
) as v(email, eml, batch_no, expiry_date, quantity)
join auth.users u on u.email = v.email
join public.facilities f on f.id = u.id
join public.products p on p.external_ids->>'eml' = v.eml;

-- ─── Demands (active searches) ──────────────────────────────────────────
insert into public.demands (facility_id, product_id, quantity, urgency)
select f.id, p.id, v.quantity, v.urgency::public.urgency
from (values
  ('kawangware@demo.sawa.app', 'DEMO-AMOX-500',  500,  'high'),
  ('kawangware@demo.sawa.app', 'DEMO-ORS',       300,  'high'),
  ('kibera@demo.sawa.app',     'DEMO-AL-20-120', 480,  'medium'),
  ('mathare@demo.sawa.app',    'DEMO-PARA-500',  2000, 'low'),
  ('stmarys@demo.sawa.app',    'DEMO-INS-100',   50,   'high'),
  ('kibera@demo.sawa.app',     'DEMO-AMOX-500',  2000, 'medium')
) as v(email, eml, quantity, urgency)
join auth.users u on u.email = v.email
join public.facilities f on f.id = u.id
join public.products p on p.external_ids->>'eml' = v.eml;
