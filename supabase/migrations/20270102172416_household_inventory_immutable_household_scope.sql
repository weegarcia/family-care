-- Prevent inventory records from being moved across households or reassigned to an unauthorized profile.
create or replace function private.prepare_household_inventory_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.household_id is distinct from old.household_id
     or new.created_by is distinct from old.created_by then
    raise exception 'ไม่สามารถย้ายรายการคลังไปอีกบ้านหรือเปลี่ยนผู้สร้างรายการได้';
  end if;
  if tg_op = 'UPDATE'
     and new.daily_usage_quantity is distinct from old.daily_usage_quantity then
    new.stock_quantity := greatest(
      0,
      old.stock_quantity
      - coalesce(old.daily_usage_quantity, 0)
        * greatest(0, extract(epoch from (clock_timestamp() - old.stock_checked_at)) / 86400.0)
    );
    new.stock_checked_at := clock_timestamp();
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop policy if exists "inventory creators and managers can update items" on public.household_inventory_items;
create policy "inventory creators and managers can update items"
on public.household_inventory_items for update to authenticated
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
    subject_profile_id is null
    or exists (
      select 1 from public.family_profiles fp
      where fp.id=household_inventory_items.subject_profile_id
        and fp.household_id=household_inventory_items.household_id
        and (private.can_manage_family_profile(fp.id) or fp.auth_user_id=(select auth.uid()))
    )
  )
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
