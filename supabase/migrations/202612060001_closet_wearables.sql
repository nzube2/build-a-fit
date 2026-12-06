alter table public.closet_pieces
  add column wearable jsonb
  check (
    wearable is null or coalesce(
      jsonb_typeof(wearable) = 'object'
      and wearable->'version' = '1'::jsonb
      and wearable->>'template' in ('mint-scoop-tank', 'dark-wash-jeans', 'suede-aviator-jacket', 'coffee-shoulder-bag')
      and (wearable->'colour' = 'null'::jsonb or wearable->>'colour' ~ '^#[0-9a-fA-F]{6}$'),
      false
    )
  );
