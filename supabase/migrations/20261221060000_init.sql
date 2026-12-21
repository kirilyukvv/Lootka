-- Lootka first release: family, members, accounts, transactions.
-- Every table has row-level security: a signed-in user sees only their own family.

create schema if not exists private;

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'KZT',
  country text not null default 'KZ',
  lifestyle text[] not null default '{}',
  concern text,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  user_id uuid references auth.users on delete set null,
  name text not null,
  birth_year int check (birth_year between 1900 and 2100),
  role text not null check (role in ('self', 'partner', 'child', 'parent')),
  character text not null check (character in ('man', 'woman', 'boy', 'girl', 'grandpa', 'grandma')),
  color text not null default 'sky' check (color in ('sky', 'coral', 'mint', 'lilac', 'sand')),
  invite_code text unique,
  created_at timestamptz not null default clock_timestamp(), -- keeps the order members were added in
  unique (user_id)
);
create index members_family_idx on public.members (family_id);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  member_id uuid references public.members on delete set null,
  name text not null,
  bank text not null default 'other',
  type text not null default 'card' check (type in ('card', 'deposit', 'loan', 'cash')),
  currency text not null default 'KZT',
  last4 text check (last4 is null or length(last4) <= 4),
  balance numeric(14, 2),
  balance_date date,
  created_at timestamptz not null default now()
);
create index accounts_family_idx on public.accounts (family_id);

create table public.imports (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  account_id uuid not null references public.accounts on delete cascade,
  bank text not null,
  period_start date,
  period_end date,
  new_count int not null default 0,
  skipped_count int not null default 0,
  imported_by uuid references public.members on delete set null,
  imported_at timestamptz not null default now()
);
create index imports_family_idx on public.imports (family_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  account_id uuid not null references public.accounts on delete cascade,
  import_id uuid references public.imports on delete set null,
  date date not null,
  amount numeric(14, 2) not null,           -- signed, in the account's currency
  currency text not null,
  orig_amount numeric(14, 2),               -- what the merchant charged, if in another currency
  orig_currency text,
  description text not null default '',
  merchant text not null default '',        -- normalised name the rules match on
  op_type text not null default 'purchase'
    check (op_type in ('purchase', 'transfer', 'topup', 'withdrawal', 'fee', 'other')),
  category text,                            -- null = still in "sort your loot"
  kind text not null default 'regular' check (kind in ('regular', 'internal')),
  pair_id uuid references public.transactions on delete set null,
  source text not null default 'manual' check (source in ('import', 'manual', 'feed')),
  fingerprint text not null,
  created_at timestamptz not null default now(),
  unique (account_id, fingerprint)
);
create index transactions_family_date_idx on public.transactions (family_id, date desc);

-- What the family taught the app: merchant or person -> category, or "inside the family".
create table public.rules (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  merchant text not null,
  category text,
  kind text not null default 'regular' check (kind in ('regular', 'internal')),
  unique (family_id, merchant)
);

create table public.quest_log (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  member_id uuid references public.members on delete set null,
  quest text not null,
  done_at timestamptz not null default now(),
  unique (family_id, quest)
);

-- Membership check used by every policy. Security definer so it can read members
-- without recursing into the members policy; kept out of the API in schema private.
create function private.is_family_member(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.family_id = fid and m.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_family_member(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_family_member(uuid) to authenticated;

alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.accounts enable row level security;
alter table public.imports enable row level security;
alter table public.transactions enable row level security;
alter table public.rules enable row level security;
alter table public.quest_log enable row level security;

-- Families are created and joined only through the functions below.
create policy families_select on public.families for select to authenticated
  using ((select private.is_family_member(id)));
create policy families_update on public.families for update to authenticated
  using ((select private.is_family_member(id))) with check ((select private.is_family_member(id)));

create policy members_select on public.members for select to authenticated
  using ((select private.is_family_member(family_id)));
create policy members_insert on public.members for insert to authenticated
  with check ((select private.is_family_member(family_id)) and user_id is null and invite_code is null);
create policy members_update on public.members for update to authenticated
  using ((select private.is_family_member(family_id)))
  with check ((select private.is_family_member(family_id)));
create policy members_delete on public.members for delete to authenticated
  using ((select private.is_family_member(family_id)) and user_id is null);

-- Family members may edit a member's profile, but not who is signed in as them or their invite.
revoke update on public.members from authenticated;
grant update (name, birth_year, role, character, color) on public.members to authenticated;

do $$
declare t text;
begin
  foreach t in array array['accounts', 'imports', 'transactions', 'rules', 'quest_log'] loop
    execute format(
      'create policy %1$s_all on public.%1$s for all to authenticated
         using ((select private.is_family_member(family_id)))
         with check ((select private.is_family_member(family_id)))', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon;

-- Create a family together with its members. The caller becomes the first member.
-- p_members: [{name, birth_year, role, character, color}], first one is the caller.
create function public.create_family(p_name text, p_currency text, p_lifestyle text[], p_concern text, p_members jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  fid uuid;
  m jsonb;
  first boolean := true;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.members where user_id = uid) then
    raise exception 'already in a family';
  end if;
  if jsonb_array_length(p_members) < 1 or jsonb_array_length(p_members) > 12 then
    raise exception 'a family needs 1 to 12 members';
  end if;
  insert into public.families (name, currency, lifestyle, concern)
    values (p_name, coalesce(p_currency, 'KZT'), coalesce(p_lifestyle, '{}'), p_concern)
    returning id into fid;
  for m in select * from jsonb_array_elements(p_members) loop
    insert into public.members (family_id, user_id, name, birth_year, role, character, color)
    values (fid, case when first then uid end, m->>'name', (m->>'birth_year')::int,
            case when first then 'self' else m->>'role' end, m->>'character', coalesce(m->>'color', 'sky'));
    first := false;
  end loop;
  return fid;
end $$;

-- Make a one-time code another adult can use to sign in as this member.
create function public.create_invite(p_member uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  if not exists (
    select 1 from public.members m
    where m.id = p_member and m.user_id is null and private.is_family_member(m.family_id)
  ) then
    raise exception 'member not found';
  end if;
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  update public.members set invite_code = code where id = p_member;
  return code;
end $$;

create function public.join_family(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  fid uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.members where user_id = uid) then
    raise exception 'already in a family';
  end if;
  update public.members set user_id = uid, invite_code = null
    where invite_code = upper(trim(p_code)) and user_id is null
    returning family_id into fid;
  if fid is null then raise exception 'invite not found'; end if;
  return fid;
end $$;

-- Pair an outgoing transfer on one family account with the same amount arriving on
-- another within 3 days, and mark both as internal (not income, not spending).
create function public.match_internal_transfers(p_family uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not private.is_family_member(p_family) then raise exception 'not your family'; end if;
  with c as (
    select o.id as out_id, i.id as in_id,
      row_number() over (partition by o.id order by abs(i.date - o.date), i.id) as r1,
      row_number() over (partition by i.id order by abs(i.date - o.date), o.id) as r2
    from public.transactions o
    join public.transactions i
      on i.family_id = o.family_id and i.account_id <> o.account_id
     and i.currency = o.currency and i.amount = -o.amount
     and i.date between o.date - 3 and o.date + 3
    where o.family_id = p_family and o.amount < 0 and o.pair_id is null and i.pair_id is null
      and o.op_type = 'transfer' and i.op_type in ('transfer', 'topup')
  ), p as (select out_id, in_id from c where r1 = 1 and r2 = 1),
  u as (
    update public.transactions t
      set kind = 'internal', category = null,
          pair_id = case when t.id = p.out_id then p.in_id else p.out_id end
    from p where t.id in (p.out_id, p.in_id)
    returning 1
  )
  select count(*) / 2 into n from u;
  return n;
end $$;

revoke all on function public.create_family(text, text, text[], text, jsonb) from public, anon;
revoke all on function public.create_invite(uuid) from public, anon;
revoke all on function public.join_family(text) from public, anon;
revoke all on function public.match_internal_transfers(uuid) from public, anon;
grant execute on function public.create_family(text, text, text[], text, jsonb) to authenticated;
grant execute on function public.create_invite(uuid) to authenticated;
grant execute on function public.join_family(text) to authenticated;
grant execute on function public.match_internal_transfers(uuid) to authenticated;
