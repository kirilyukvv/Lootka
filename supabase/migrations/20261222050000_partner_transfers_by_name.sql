-- Recognise transfers between family members by the name the bank prints, not only by amount and date.
alter table public.accounts add column holder text;

create or replace function public.match_internal_transfers(p_family uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; m int;
begin
  if not private.is_family_member(p_family) then raise exception 'not your family'; end if;

  -- Undo earlier pairs that the names now show to be a coincidence of amounts.
  with bad as (
    select o.id as out_id, i.id as in_id
    from public.transactions o
    join public.transactions i on i.id = o.pair_id
    join public.accounts ao on ao.id = o.account_id
    join public.accounts ai on ai.id = i.account_id
    where o.family_id = p_family and o.amount < 0
      and ((ai.holder is not null and lower(o.description) <> lower(ai.holder))
        or (ao.holder is not null and lower(i.description) <> lower(ao.holder)))
  )
  update public.transactions t set kind = 'regular', pair_id = null
  from bad where t.id in (bad.out_id, bad.in_id);

  -- Pair an outgoing transfer with the same amount arriving on another family account within 3 days.
  -- Where the bank names the other side, the name must be that account's owner.
  with c as (
    select o.id as out_id, i.id as in_id,
      row_number() over (partition by o.id order by abs(i.date - o.date), i.id) as r1,
      row_number() over (partition by i.id order by abs(i.date - o.date), o.id) as r2
    from public.transactions o
    join public.transactions i
      on i.family_id = o.family_id and i.account_id <> o.account_id
     and i.currency = o.currency and i.amount = -o.amount
     and i.date between o.date - 3 and o.date + 3
    join public.accounts ao on ao.id = o.account_id
    join public.accounts ai on ai.id = i.account_id
    where o.family_id = p_family and o.amount < 0 and o.pair_id is null and i.pair_id is null
      and o.op_type = 'transfer' and i.op_type in ('transfer', 'topup')
      and (ai.holder is null or lower(o.description) = lower(ai.holder))
      and (ao.holder is null or lower(i.description) = lower(ao.holder))
  ), p as (select out_id, in_id from c where r1 = 1 and r2 = 1),
  u as (
    update public.transactions t
      set kind = 'internal', category = null,
          pair_id = case when t.id = p.out_id then p.in_id else p.out_id end
    from p where t.id in (p.out_id, p.in_id)
    returning 1
  )
  select count(*) / 2 into n from u;

  -- A transfer that names a family member is inside the family even when the other statement is not in yet.
  with u as (
    update public.transactions t set kind = 'internal', category = null
    from public.accounts a
    where t.family_id = p_family and t.kind = 'regular' and t.pair_id is null
      and t.op_type in ('transfer', 'topup')
      and a.family_id = p_family and a.id <> t.account_id
      and a.holder is not null and lower(t.description) = lower(a.holder)
    returning 1
  )
  select count(*) into m from u;
  return n + m;
end $$;

revoke all on function public.match_internal_transfers(uuid) from public, anon;
grant execute on function public.match_internal_transfers(uuid) to authenticated;
