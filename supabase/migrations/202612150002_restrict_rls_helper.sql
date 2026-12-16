-- The event trigger does not need to be callable by application roles.
-- Local installations may not have the Supabase-managed function.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
