-- Index foreign-key columns used by inventory RLS checks and joins.
create index if not exists household_inventory_items_subject_profile_idx on public.household_inventory_items(subject_profile_id);
create index if not exists household_inventory_items_created_by_idx on public.household_inventory_items(created_by);
create index if not exists household_inventory_items_updated_by_idx on public.household_inventory_items(updated_by);
create index if not exists household_inventory_events_household_idx on public.household_inventory_events(household_id);
create index if not exists household_inventory_events_subject_profile_idx on public.household_inventory_events(subject_profile_id);
create index if not exists household_inventory_events_created_by_idx on public.household_inventory_events(created_by);
