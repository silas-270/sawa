-- Sawa – demo seed data (fictional facilities, demo EML codes)
-- Re-runnable: wipes demo tables first.
truncate public.transfers, public.requests, public.stock_lots, public.products, public.facilities cascade;

insert into public.facilities (name, lat, lng, contact_mail, owner_type, organisation_name) values
  ('Kibera Community Clinic',   -1.3133, 36.7876, 'kibera@example.org',  'ngo',                'Health Without Borders'),
  ('Mathare Health Centre',     -1.2610, 36.8580, 'mathare@example.org', 'public',             'Nairobi County Health'),
  ('St. Mary''s Mission Hospital', -1.2195, 36.8869, 'stmarys@example.org', 'private_non_profit', 'St. Mary''s Mission'),
  ('Kawangware Dispensary',     -1.2840, 36.7480, 'kawangware@example.org', 'public',          'Nairobi County Health');

insert into public.products (name, eml_code, base_unit) values
  ('Amoxicillin 500 mg',             'DEMO-AMOX-500',  'capsule'),
  ('Paracetamol 500 mg',             'DEMO-PARA-500',  'tablet'),
  ('Oral Rehydration Salts',         'DEMO-ORS',       'sachet'),
  ('Artemether/Lumefantrine 20/120 mg', 'DEMO-AL-20-120', 'tablet'),
  ('Metformin 500 mg',               'DEMO-METF-500',  'tablet'),
  ('Insulin (human, soluble) 100 IU/ml', 'DEMO-INS-100', 'ml');

-- Surplus lots
insert into public.stock_lots (facility_id, product_id, batch_no, expiry_date, quantity)
select f.id, p.id, v.batch_no, v.expiry_date::date, v.quantity
from (values
  ('St. Mary''s Mission Hospital', 'DEMO-AMOX-500',  'AMX-2311', '2027-02-15', 1200),
  ('St. Mary''s Mission Hospital', 'DEMO-PARA-500',  'PCM-8812', '2027-08-01', 5000),
  ('Kibera Community Clinic',      'DEMO-ORS',       'ORS-0042', '2027-01-10', 800),
  ('Mathare Health Centre',        'DEMO-AL-20-120', 'ALU-5531', '2026-12-31', 960),
  ('Mathare Health Centre',        'DEMO-METF-500',  'MET-1209', '2027-05-20', 3000),
  ('Kibera Community Clinic',      'DEMO-INS-100',   'INS-7710', '2027-03-01', 200)
) as v(facility, eml, batch_no, expiry_date, quantity)
join public.facilities f on f.name = v.facility
join public.products   p on p.eml_code = v.eml;

-- Open demand
insert into public.requests (facility_id, product_id, quantity, status, urgency)
select f.id, p.id, v.quantity, v.status::public.request_status, v.urgency::public.request_urgency
from (values
  ('Kawangware Dispensary',   'DEMO-AMOX-500',  500,  'matched', 'high'),
  ('Kawangware Dispensary',   'DEMO-ORS',       300,  'open',    'high'),
  ('Kibera Community Clinic', 'DEMO-AL-20-120', 480,  'open',    'medium'),
  ('Mathare Health Centre',   'DEMO-PARA-500',  2000, 'open',    'low'),
  ('St. Mary''s Mission Hospital', 'DEMO-INS-100', 50, 'open',   'high')
) as v(facility, eml, quantity, status, urgency)
join public.facilities f on f.name = v.facility
join public.products   p on p.eml_code = v.eml;

-- One example transfer: St. Mary's → Kawangware, Amoxicillin
insert into public.transfers (stock_lot_id, request_id, quantity, status)
select l.id, r.id, 500, 'accepted'
from public.stock_lots l
join public.products p on p.id = l.product_id and p.eml_code = 'DEMO-AMOX-500'
join public.requests r on r.product_id = p.id
join public.facilities rf on rf.id = r.facility_id and rf.name = 'Kawangware Dispensary';
