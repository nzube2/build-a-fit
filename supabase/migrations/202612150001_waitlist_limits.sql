-- Apply before deploying the email-waitlist function.
begin;
create table public.waitlist_limits (
  bucket text primary key,
  started_at timestamptz not null,
  hits integer not null check (hits > 0)
);
alter table public.waitlist_limits enable row level security;
revoke all on public.waitlist_limits from public, anon, authenticated, service_role;

create function public.submit_waitlist(p_email text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  stamp timestamptz;
  address_key text;
begin
  if p_email is null or length(p_email) not between 5 and 254 then
    raise exception 'Invalid signup';
  end if;
  -- Serialize this small shared quota across workers, including duplicate requests.
  perform pg_catalog.pg_advisory_xact_lock(613882490);
  stamp := clock_timestamp();
  delete from public.waitlist_limits where started_at <= stamp - interval '1 minute';
  address_key := encode(sha256(convert_to(lower(trim(p_email)), 'UTF8')), 'hex');
  if exists (select from public.waitlist_limits where
    (bucket = 'global' and hits >= 120) or (bucket = address_key and hits >= 5)) then
    return false;
  end if;
  insert into public.waitlist_limits as counters (bucket, started_at, hits)
    values ('global', stamp, 1), (address_key, stamp, 1)
    on conflict (bucket) do update set hits = counters.hits + 1;
  insert into public.email_waitlist (email) values (lower(trim(p_email)))
    on conflict (email) do nothing;
  return true;
end;
$$;
revoke all on function public.submit_waitlist(text) from public, anon, authenticated;
grant execute on function public.submit_waitlist(text) to service_role;
commit;
