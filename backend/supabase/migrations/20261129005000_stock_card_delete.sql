-- Clinics can delete their own stock card scans (the page files are removed by the API route).
create policy "stock card scans: delete own" on public.stock_card_scans
  for delete to authenticated using (facility_id = (select auth.uid()));
