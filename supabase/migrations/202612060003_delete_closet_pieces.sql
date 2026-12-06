grant delete on public.closet_pieces to authenticated;

create policy "Owners can delete closet pieces" on public.closet_pieces
  for delete to authenticated using ((select auth.uid()) = user_id);
