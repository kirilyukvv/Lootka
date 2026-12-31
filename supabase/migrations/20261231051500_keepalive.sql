-- Supabase pauses a free project when the database gets too few requests in a week.
-- The "Keep Supabase awake" workflow calls keepalive() every day so that never happens.
create table private.heartbeat (
  id boolean primary key default true check (id),
  last_ping timestamptz not null default now(),
  pings bigint not null default 0
);
insert into private.heartbeat default values;

create function public.keepalive() returns timestamptz
language sql security definer set search_path = '' as $$
  update private.heartbeat set last_ping = now(), pings = pings + 1 returning last_ping;
$$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
