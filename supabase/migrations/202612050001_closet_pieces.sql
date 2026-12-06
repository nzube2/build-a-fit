create table public.closet_pieces (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  url text not null check (char_length(url) <= 4096 and url ~* '^https?://[^/[:space:]]+'),
  category text not null check (category in ('tops', 'bottoms', 'one-pieces', 'outerwear', 'shoes', 'bags', 'accessories')),
  price text not null default '' check (char_length(price) <= 100),
  retailer text not null default '' check (char_length(retailer) <= 160),
  primary key (user_id, id)
);

alter table public.closet_pieces enable row level security;
revoke all on public.closet_pieces from anon, authenticated;
grant select, insert on public.closet_pieces to authenticated;
grant update (category) on public.closet_pieces to authenticated;

create policy "Owners can read closet pieces" on public.closet_pieces
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners can add closet pieces" on public.closet_pieces
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners can move closet pieces" on public.closet_pieces
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
