drop policy if exists "creators and profile managers can update care tasks" on public.care_tasks;
create policy "creators and household managers can update care tasks" on public.care_tasks for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)));
drop policy if exists "creators and profile managers can delete care tasks" on public.care_tasks;
create policy "creators and household managers can delete care tasks" on public.care_tasks for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)));

drop policy if exists "creators and profile managers can update appointments" on public.appointments;
create policy "creators and household managers can update appointments" on public.appointments for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)));
drop policy if exists "creators and profile managers can delete appointments" on public.appointments;
create policy "creators and household managers can delete appointments" on public.appointments for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)));

drop policy if exists "creators and profile managers can update medications" on public.medications;
create policy "creators and household managers can update medications" on public.medications for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)));
drop policy if exists "creators and profile managers can delete medications" on public.medications;
create policy "creators and household managers can delete medications" on public.medications for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id)));