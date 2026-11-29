-- Stock cards can also come from an inventory system import (demo: mock data, no page images).
alter table public.stock_card_scans drop constraint stock_card_scans_source_check;
alter table public.stock_card_scans
  add constraint stock_card_scans_source_check check (source in ('camera', 'upload', 'import'));
