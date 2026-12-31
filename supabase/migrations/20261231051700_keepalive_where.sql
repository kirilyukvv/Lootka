-- The API refuses an UPDATE without a WHERE clause, so name the single row.
create or replace function public.keepalive() returns timestamptz
language sql security definer set search_path = '' as $$
  update private.heartbeat set last_ping = now(), pings = pings + 1 where id returning last_ping;
$$;
