-- New Supabase projects do not open new tables to signed-in users by default, so grant it here.
-- Row-level security still limits every row to its own family.
grant usage on schema public to authenticated;
grant select, update on public.families to authenticated;
grant select, insert, delete on public.members to authenticated;
grant update (name, birth_year, role, character, color) on public.members to authenticated;
grant select, insert, update, delete on public.accounts, public.imports, public.transactions, public.rules, public.quest_log to authenticated;
