create table if not exists public.email_waitlist (
  email text primary key,
  joined_at timestamptz not null default now()
);

alter table public.email_waitlist
  add column if not exists signup_id uuid not null unique default gen_random_uuid(),
  add column if not exists confirmation_sent_at timestamptz;

alter table public.email_waitlist enable row level security;
revoke all on public.email_waitlist from public, anon, authenticated;
grant select, insert, update on public.email_waitlist to service_role;

drop function if exists public.join_email_waitlist(text);
