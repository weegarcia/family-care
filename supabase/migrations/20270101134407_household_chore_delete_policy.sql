create policy "household members can delete chores"
on public.household_chores
for delete
to authenticated
using (private.is_household_member(household_id) and private.is_real_family_user());
