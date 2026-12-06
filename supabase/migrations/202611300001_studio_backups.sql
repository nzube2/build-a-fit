create table public.studio_backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot @> '{"version":1}'::jsonb
    and octet_length(snapshot::text) <= 8192
  ),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

alter table public.studio_backups enable row level security;
revoke all on public.studio_backups from public, anon, authenticated;
grant select, insert, update on public.studio_backups to authenticated;

create policy "read own studio backup"
on public.studio_backups for select to authenticated
using ((select auth.uid()) = user_id);

create policy "create own studio backup"
on public.studio_backups for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "update own studio backup"
on public.studio_backups for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
