alter table public.medications
  add constraint medications_stock_unit_pair_valid
    check ((stock_quantity is null) = (stock_unit is null)),
  add constraint medications_low_stock_requires_quantity
    check (low_stock_threshold is null or stock_quantity is not null);