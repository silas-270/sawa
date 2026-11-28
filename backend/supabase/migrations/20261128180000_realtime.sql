-- Live updates: the browser subscribes to changes on these tables (Supabase Realtime,
-- postgres_changes). RLS applies: a client only receives rows it may select
-- (matches → only the two facilities involved). The client only uses the event as a
-- "something changed" signal and reloads via the normal API.
alter publication supabase_realtime add table public.matches, public.offers, public.demands;
