drop policy if exists "authorized members can view care tasks" on public.care_tasks;
create policy "authorized members and creators can view care tasks" on public.care_tasks for select to authenticated
using (
 private.is_household_member(household_id)
 and (
   created_by=(select auth.uid())
   or (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
   or subject_profile_id is null
 )
);

drop policy if exists "authorized members can view appointments" on public.appointments;
create policy "authorized members and creators can view appointments" on public.appointments for select to authenticated
using (
 private.is_household_member(household_id)
 and (
   created_by=(select auth.uid())
   or (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
   or subject_profile_id is null
 )
);

drop policy if exists "authorized members can view medications" on public.medications;
create policy "authorized members and creators can view medications" on public.medications for select to authenticated
using (
 private.is_household_member(household_id)
 and (
   created_by=(select auth.uid())
   or (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
   or subject_profile_id is null
 )
);