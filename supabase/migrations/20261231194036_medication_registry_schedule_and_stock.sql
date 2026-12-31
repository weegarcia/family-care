alter table public.medications
  add column if not exists schedule jsonb not null default '[]'::jsonb,
  add column if not exists stock_quantity numeric(12,3),
  add column if not exists stock_unit text,
  add column if not exists low_stock_threshold numeric(12,3),
  add column if not exists expiry_date date,
  add constraint medications_schedule_valid check (jsonb_typeof(schedule) = 'array'),
  add constraint medications_stock_quantity_nonnegative check (stock_quantity is null or stock_quantity >= 0),
  add constraint medications_low_stock_nonnegative check (low_stock_threshold is null or low_stock_threshold >= 0);

alter table public.medication_logs
  add column if not exists dose_amount numeric(12,3),
  add column if not exists dose_unit text,
  add column if not exists stock_adjusted boolean not null default false,
  add constraint medication_logs_dose_amount_positive check (dose_amount is null or dose_amount > 0),
  add constraint medication_logs_dose_unit_nonempty check (dose_unit is null or length(btrim(dose_unit)) > 0);

create index if not exists medication_logs_medication_event_idx
  on public.medication_logs (household_id, medication_id, event_at desc);

create or replace function private.sync_medication_stock_from_log()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_stock numeric(12,3);
  v_unit text;
begin
  if tg_op = 'UPDATE' and old.stock_adjusted then
    update public.medications
       set stock_quantity = stock_quantity + old.dose_amount,
           updated_at = now()
     where id = old.medication_id
       and household_id = old.household_id
       and stock_quantity is not null;
  end if;

  new.stock_adjusted := false;

  if new.status = 'taken' and new.dose_amount is not null and new.dose_amount > 0 then
    select stock_quantity, stock_unit
      into v_stock, v_unit
      from public.medications
     where id = new.medication_id
       and household_id = new.household_id
     for update;

    if v_stock is not null then
      if v_unit is distinct from new.dose_unit then
        raise exception 'หน่วยยาที่บันทึกไม่ตรงกับหน่วยสต็อก กรุณาตรวจสอบก่อนบันทึก';
      end if;
      if v_stock < new.dose_amount then
        raise exception 'จำนวนยาคงเหลือไม่พอ กรุณาตรวจนับสต็อกก่อนบันทึก';
      end if;
      update public.medications
         set stock_quantity = stock_quantity - new.dose_amount,
             updated_at = now()
       where id = new.medication_id
         and household_id = new.household_id;
      new.stock_adjusted := true;
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists medication_logs_sync_stock on public.medication_logs;
create trigger medication_logs_sync_stock
before insert or update of status, dose_amount, dose_unit, medication_id, household_id
on public.medication_logs
for each row execute function private.sync_medication_stock_from_log();

comment on column public.medications.schedule is
  'User-confirmed daily administration schedule; never inferred from medicine name.';
comment on column public.medications.stock_quantity is
  'Remaining physical quantity in stock_unit; decremented only for confirmed taken logs.';
comment on column public.medication_logs.stock_adjusted is
  'True when this confirmed taken log has decremented tracked stock.';
