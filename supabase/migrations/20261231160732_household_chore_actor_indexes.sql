-- Keep actor foreign-key lookups efficient for account maintenance.
create index household_chores_created_by_idx on public.household_chores (created_by);
create index household_chores_updated_by_idx on public.household_chores (updated_by);
