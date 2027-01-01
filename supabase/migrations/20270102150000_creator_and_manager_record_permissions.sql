create or replace function private.can_manage_household_records(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_real_family_user()
     and exists (
       select 1 from public.household_members hm
       where hm.household_id = p_household_id
         and hm.user_id = (select auth.uid())
         and hm.role = 'owner'
     )
     or (
       private.is_real_family_user()
       and exists (
         select 1
         from public.family_profiles fp
         join public.family_profile_permissions perm on perm.profile_id = fp.id
         where fp.household_id = p_household_id
           and perm.member_user_id = (select auth.uid())
           and perm.can_manage = true
       )
     );
$$;

revoke all on function private.can_manage_household_records(uuid) from public, anon;
grant execute on function private.can_manage_household_records(uuid) to authenticated;

drop policy if exists "authorized members can update care tasks" on public.care_tasks;
drop policy if exists "creators and profile managers can update care tasks" on public.care_tasks;
create policy "creators and profile managers can update care tasks" on public.care_tasks for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))));
drop policy if exists "authorized members can delete care tasks" on public.care_tasks;
drop policy if exists "creators and profile managers can delete care tasks" on public.care_tasks;
create policy "creators and profile managers can delete care tasks" on public.care_tasks for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))));

drop policy if exists "authorized members can update appointments" on public.appointments;
drop policy if exists "creators and profile managers can update appointments" on public.appointments;
create policy "creators and profile managers can update appointments" on public.appointments for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))));
drop policy if exists "authorized members can delete appointments" on public.appointments;
drop policy if exists "creators and profile managers can delete appointments" on public.appointments;
create policy "creators and profile managers can delete appointments" on public.appointments for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))));

drop policy if exists "authorized members can update medications" on public.medications;
drop policy if exists "creators and profile managers can update medications" on public.medications;
create policy "creators and profile managers can update medications" on public.medications for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))));
drop policy if exists "authorized members can delete medications" on public.medications;
drop policy if exists "creators and profile managers can delete medications" on public.medications;
create policy "creators and profile managers can delete medications" on public.medications for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or (subject_profile_id is null and private.can_manage_household_records(household_id))));

drop policy if exists "household members can update chores" on public.household_chores;
drop policy if exists "creators and managers can update chores" on public.household_chores;
create policy "creators and managers can update chores" on public.household_chores for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (assigned_profile_id is not null and private.can_manage_family_profile(assigned_profile_id)) or private.can_manage_household_records(household_id)))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (assigned_profile_id is not null and private.can_manage_family_profile(assigned_profile_id)) or private.can_manage_household_records(household_id)) and (assigned_profile_id is null or exists(select 1 from public.family_profiles fp where fp.id=assigned_profile_id and fp.household_id=household_chores.household_id)));
drop policy if exists "household members can delete chores" on public.household_chores;
drop policy if exists "creators and managers can delete chores" on public.household_chores;
create policy "creators and managers can delete chores" on public.household_chores for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or (assigned_profile_id is not null and private.can_manage_family_profile(assigned_profile_id)) or private.can_manage_household_records(household_id)));

drop policy if exists "authors and managers can update family messages" on public.family_messages;
create policy "authors and managers can update family messages" on public.family_messages for update to authenticated
using (private.is_household_member(household_id) and (sender_user_id=(select auth.uid()) or private.can_manage_household_records(household_id)))
with check (private.is_household_member(household_id) and (sender_user_id=(select auth.uid()) or private.can_manage_household_records(household_id)));
drop policy if exists "authors and managers can delete family messages" on public.family_messages;
create policy "authors and managers can delete family messages" on public.family_messages for delete to authenticated
using (private.is_household_member(household_id) and (sender_user_id=(select auth.uid()) or private.can_manage_household_records(household_id)));
drop policy if exists "authors and managers can update family message replies" on public.family_message_replies;
create policy "authors and managers can update family message replies" on public.family_message_replies for update to authenticated
using (private.is_household_member(household_id) and (author_user_id=(select auth.uid()) or private.can_manage_household_records(household_id)))
with check (private.is_household_member(household_id) and (author_user_id=(select auth.uid()) or private.can_manage_household_records(household_id)));
drop policy if exists "authors and managers can delete family message replies" on public.family_message_replies;
create policy "authors and managers can delete family message replies" on public.family_message_replies for delete to authenticated
using (private.is_household_member(household_id) and (author_user_id=(select auth.uid()) or private.can_manage_household_records(household_id)));

grant update, delete on public.family_messages, public.family_message_replies, public.care_tasks, public.household_chores, public.appointments, public.medications to authenticated;
