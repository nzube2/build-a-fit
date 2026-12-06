create or replace function public.delete_my_account(p_confirmation text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or p_confirmation is distinct from 'DELETE' then
    raise exception 'Account deletion requires confirmation' using errcode = '42501';
  end if;

  if not exists (
    select 1 from auth.sessions
    where id::text = (auth.jwt() ->> 'session_id')
      and user_id = caller
      and created_at >= now() - interval '10 minutes'
  ) then
    raise exception 'Recent sign-in required' using errcode = '42501';
  end if;

  delete from auth.users where id = caller;
  if not found then
    raise exception 'Account no longer exists' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon, authenticated;
grant execute on function public.delete_my_account(text) to authenticated;
