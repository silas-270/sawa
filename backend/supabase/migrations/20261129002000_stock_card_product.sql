-- Catalogue product matched to a scanned stock card (by the transcription route, editable by the clinic).
alter table public.stock_card_scans
  add column product_id uuid references public.products(id) on delete set null;

create index stock_card_scans_product_id_idx on public.stock_card_scans (product_id);
