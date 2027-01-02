-- Optional conversion from the inventory base unit to a useful serving count.
alter table public.household_inventory_items
  add column if not exists serving_quantity numeric(14,3),
  add column if not exists serving_unit text;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname='household_inventory_serving_pair_check'
      and conrelid='public.household_inventory_items'::regclass
  ) then
    alter table public.household_inventory_items
      add constraint household_inventory_serving_pair_check
      check (
        (serving_quantity is null and serving_unit is null)
        or (serving_quantity > 0 and nullif(btrim(serving_unit),'') is not null)
      );
  end if;
end;
$$;
