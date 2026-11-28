-- rls_auto_enable() is the event-trigger function behind `ensure_rls` (Supabase default).
-- It must not be callable via the API (Security Advisor 0028/0029); the event trigger keeps working.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
