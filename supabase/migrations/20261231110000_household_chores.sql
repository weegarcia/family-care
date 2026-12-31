-- Shared household chores are separate from person-specific care tasks.
create table public.household_chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  details text,
  assigned_profile_id uuid references public.family_profiles(id) on delete set null,
  due_at timestamptz,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'done')),
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint household_chores_details_length check (details is null or char_length(details) <= 2000)
);

create index household_chores_household_due_idx
  on public.household_chores (household_id, due_at asc nulls last, created_at desc);
create index household_chores_assignee_idx
  on public.household_chores (assigned_profile_id);

alter table public.household_chores enable row level security;

grant select, insert, update on public.household_chores to authenticated;
revoke all on public.household_chores from anon;

create policy "household members can view chores"
  on public.household_chores for select to authenticated
  using (private.is_household_member(household_id));

create policy "household members can add chores"
  on public.household_chores for insert to authenticated
  with check (
    private.is_household_member(household_id)
    and (assigned_profile_id is null or exists (
      select 1 from public.family_profiles fp
      where fp.id = assigned_profile_id and fp.household_id = household_id
    ))
  );

create policy "household members can update chores"
  on public.household_chores for update to authenticated
  using (private.is_household_member(household_id))
  with check (
    private.is_household_member(household_id)
    and (assigned_profile_id is null or exists (
      select 1 from public.family_profiles fp
      where fp.id = assigned_profile_id and fp.household_id = household_id
    ))
  );

create policy "permanent accounts only"
  on public.household_chores as restrictive for all to authenticated
  using (private.is_real_family_user())
  with check (private.is_real_family_user());

create or replace function private.stamp_household_chore_actor()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
  end if;
  new.updated_by := (select auth.uid());
  new.updated_at := now();
  return new;
end;
$function$;

create trigger household_chores_stamp_actor
  before insert or update on public.household_chores
  for each row execute function private.stamp_household_chore_actor();
