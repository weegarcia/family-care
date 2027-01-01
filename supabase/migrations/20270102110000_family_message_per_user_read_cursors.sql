-- Per-user read cursor for each family post.
create table public.family_message_reads (
 message_id uuid not null references public.family_messages(id) on delete cascade,
 household_id uuid not null references public.households(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 last_read_at timestamptz not null default now(),
 primary key(message_id,user_id)
);
create index family_message_reads_user_idx on public.family_message_reads(user_id,household_id);
alter table public.family_message_reads enable row level security;
revoke all on public.family_message_reads from anon,authenticated;
grant select,insert,update on public.family_message_reads to authenticated;
create policy "users read own family message cursors" on public.family_message_reads for select to authenticated
 using(user_id=(select auth.uid()) and private.is_household_member(household_id) and private.is_real_family_user());
create policy "users create own family message cursors" on public.family_message_reads for insert to authenticated
 with check(user_id=(select auth.uid()) and private.is_household_member(household_id) and private.is_real_family_user()
 and exists(select 1 from public.family_messages m where m.id=message_id and m.household_id=family_message_reads.household_id));
create policy "users update own family message cursors" on public.family_message_reads for update to authenticated
 using(user_id=(select auth.uid()) and private.is_household_member(household_id) and private.is_real_family_user())
 with check(user_id=(select auth.uid()) and private.is_household_member(household_id) and private.is_real_family_user()
 and exists(select 1 from public.family_messages m where m.id=message_id and m.household_id=family_message_reads.household_id));
