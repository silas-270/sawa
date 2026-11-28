-- Stock card scans keep their page images / PDF in a PRIVATE Storage bucket.
-- Cards carry signatures and handwriting, so files are only reachable via short-lived signed URLs.
-- Path: `<facility_id>/<scan_id>/<page>.<ext>`; a clinic reads and writes only its own folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stock-cards', 'stock-cards', false, 10 * 1024 * 1024,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "stock-cards: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'stock-cards' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "stock-cards: insert own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'stock-cards' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "stock-cards: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'stock-cards' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "stock-cards: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'stock-cards' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Ordered list of the stored pages: [{ "path": "<facility>/<scan>/1.jpg", "type": "image/jpeg" }, …]
alter table public.stock_card_scans
  add column pages jsonb not null default '[]'::jsonb;
