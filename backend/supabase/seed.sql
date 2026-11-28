-- Sawa – demo seed data (fictional facilities in Luanda, REAL products from the WHO eEML import)
-- Prerequisite: run the product importer first:
--   node --env-file=.env backend/scripts/import-products.ts eeml --apply
-- Re-runnable. The whole dataset lives in public.load_demo_state()
-- (migration 20261128230000_demo_state.sql) – one source of truth.
-- It deletes all @demo.sawa.app accounts and recreates them (password: sawa-demo-1234).

select public.load_demo_state();
