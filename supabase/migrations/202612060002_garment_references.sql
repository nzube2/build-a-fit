begin;
alter table public.closet_pieces
  add column garment jsonb,
  drop constraint if exists closet_pieces_url_check;
alter table public.closet_pieces
  add constraint closet_pieces_garment_check check (
    garment is null or coalesce(
      jsonb_typeof(garment) = 'object'
      and garment->>'assetId' ~ '^[0-9a-f]{64}$'
      and garment->>'status' in ('template-ready', 'needs-review')
      and (garment->'subcategory' = 'null'::jsonb or char_length(garment->>'subcategory') between 1 and 80),
      false
    )
  ),
  add constraint closet_pieces_url_check check (
    char_length(url) <= 4096 and (url ~* '^https?://[^/[:space:]]+' or (url = '' and garment is not null))
  );
commit;
