-- Product import support.
-- Products are per medicine + dosage form + strength (what facilities actually stock),
-- so several products share one ATC code → ATC is no longer unique.
drop index if exists public.products_external_atc_key;
create index products_external_atc_idx on public.products ((external_ids->>'atc'));

-- Bulk upsert used by backend/scripts/import-products.ts.
-- Identity = external_ids->>'eml' (unique index products_external_eml_key).
-- Only callable with the service role (or SQL), never from the app.
create or replace function public.import_products(items jsonb)
returns integer
language sql
security invoker
set search_path = ''
as $$
  with upserted as (
    insert into public.products (name, base_unit, attributes, external_ids, source)
    select x->>'name',
           x->>'base_unit',
           coalesce(x->'attributes', '{}'::jsonb),
           coalesce(x->'external_ids', '{}'::jsonb),
           coalesce(x->>'source', 'import')
    from jsonb_array_elements(items) as x
    on conflict ((external_ids->>'eml')) do update
      set name       = excluded.name,
          base_unit  = excluded.base_unit,
          attributes = excluded.attributes,
          external_ids = public.products.external_ids || excluded.external_ids,
          source     = excluded.source
    returning 1
  )
  select count(*)::integer from upserted
$$;
revoke execute on function public.import_products(jsonb) from public, anon, authenticated;
grant execute on function public.import_products(jsonb) to service_role;
