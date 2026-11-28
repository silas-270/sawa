-- Move RLS helper out of the API-exposed public schema (not callable via /rpc).
-- Policies reference the function by OID, so they keep working.
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.my_facility_id() set schema private;

revoke execute on function private.my_facility_id() from public, anon;
grant execute on function private.my_facility_id() to authenticated;
