-- Keep member-specific inventory records and their history inside the same household.
drop policy if exists "inventory members can view items" on public.household_inventory_items;
create policy "inventory members can view items" on public.household_inventory_items for select to authenticated
using (
  private.is_household_member(household_id)
  and (
    subject_profile_id is null
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_items.subject_profile_id
        and fp.household_id=household_inventory_items.household_id
        and (
          private.can_view_family_profile(fp.id)
          or private.can_manage_family_profile(fp.id)
          or household_inventory_items.created_by=(select auth.uid())
          or fp.auth_user_id=(select auth.uid())
        )
    )
  )
);

drop policy if exists "inventory members can create items" on public.household_inventory_items;
create policy "inventory members can create items" on public.household_inventory_items for insert to authenticated
with check (
  private.is_household_member(household_id)
  and created_by=(select auth.uid())
  and (
    subject_profile_id is null
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_items.subject_profile_id
        and fp.household_id=household_inventory_items.household_id
        and (private.can_manage_family_profile(fp.id) or fp.auth_user_id=(select auth.uid()))
    )
  )
);

drop policy if exists "inventory creators and managers can update items" on public.household_inventory_items;
create policy "inventory creators and managers can update items" on public.household_inventory_items for update to authenticated
using (
  private.is_household_member(household_id)
  and (
    created_by=(select auth.uid())
    or private.can_manage_household_records(household_id)
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_items.subject_profile_id
        and fp.household_id=household_inventory_items.household_id
        and (private.can_manage_family_profile(fp.id) or fp.auth_user_id=(select auth.uid()))
    )
  )
)
with check (
  private.is_household_member(household_id)
  and (
    created_by=(select auth.uid())
    or private.can_manage_household_records(household_id)
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_items.subject_profile_id
        and fp.household_id=household_inventory_items.household_id
        and (private.can_manage_family_profile(fp.id) or fp.auth_user_id=(select auth.uid()))
    )
  )
);

drop policy if exists "inventory creators and managers can delete items" on public.household_inventory_items;
create policy "inventory creators and managers can delete items" on public.household_inventory_items for delete to authenticated
using (
  private.is_household_member(household_id)
  and (
    created_by=(select auth.uid())
    or private.can_manage_household_records(household_id)
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_items.subject_profile_id
        and fp.household_id=household_inventory_items.household_id
        and (private.can_manage_family_profile(fp.id) or fp.auth_user_id=(select auth.uid()))
    )
  )
);

drop policy if exists "inventory members can view events" on public.household_inventory_events;
create policy "inventory members can view events" on public.household_inventory_events for select to authenticated
using (
  private.is_household_member(household_id)
  and (
    subject_profile_id is null
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_events.subject_profile_id
        and fp.household_id=household_inventory_events.household_id
        and (
          private.can_view_family_profile(fp.id)
          or private.can_manage_family_profile(fp.id)
          or household_inventory_events.created_by=(select auth.uid())
          or fp.auth_user_id=(select auth.uid())
        )
    )
  )
);
