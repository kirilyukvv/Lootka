-- Start over: delete the caller's whole family (members, accounts, statements, transactions, rules, quests).
-- Everything hangs off families with "on delete cascade". The sign-in accounts stay.
create function public.reset_family() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  fid uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select family_id into fid from public.members where user_id = uid;
  if fid is null then raise exception 'no family'; end if;
  delete from public.families where id = fid;
end $$;

revoke all on function public.reset_family() from public, anon;
grant execute on function public.reset_family() to authenticated;
