-- Household inventory: stock ledger, estimated depletion, RLS, and scheduled status alerts.
-- The medication registry remains separate and unchanged.

create table if not exists public.household_inventory_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  subject_profile_id uuid references public.family_profiles(id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 160),
  category text not null default 'อื่น ๆ' check (length(btrim(category)) between 1 and 60),
  details text,
  stock_quantity numeric(14,3) not null default 0 check (stock_quantity >= 0),
  stock_unit text not null check (length(btrim(stock_unit)) between 1 and 30),
  package_quantity numeric(14,3) check (package_quantity is null or package_quantity > 0),
  package_unit text,
  daily_usage_quantity numeric(14,3) check (daily_usage_quantity is null or daily_usage_quantity >= 0),
  warning_threshold_quantity numeric(14,3) check (warning_threshold_quantity is null or warning_threshold_quantity >= 0),
  critical_threshold_quantity numeric(14,3) not null default 0 check (critical_threshold_quantity >= 0),
  stock_checked_at timestamptz not null default now(),
  alert_status text not null default 'ok' check (alert_status in ('ok','low','critical')),
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (package_quantity is null or nullif(btrim(package_unit),'') is not null)
);
create table if not exists public.household_inventory_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  item_id uuid not null references public.household_inventory_items(id) on delete restrict,
  subject_profile_id uuid references public.family_profiles(id) on delete set null,
  title text not null,
  event_type text not null check (event_type in ('consume','restock','adjustment')),
  quantity numeric(14,3) not null check (quantity >= 0),
  unit text not null,
  note text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check ((event_type = 'adjustment' and quantity >= 0) or (event_type <> 'adjustment' and quantity > 0))
);
create index if not exists household_inventory_items_household_active_idx on public.household_inventory_items(household_id, is_active, title);
create index if not exists household_inventory_events_item_created_idx on public.household_inventory_events(item_id, created_at desc);
alter table public.household_inventory_items enable row level security;
alter table public.household_inventory_events enable row level security;

drop policy if exists "inventory members can view items" on public.household_inventory_items;
create policy "inventory members can view items" on public.household_inventory_items for select to authenticated
using (private.is_household_member(household_id) and (subject_profile_id is null or private.can_view_family_profile(subject_profile_id) or private.can_manage_family_profile(subject_profile_id) or created_by=(select auth.uid()) or exists(select 1 from public.family_profiles fp where fp.id=subject_profile_id and fp.auth_user_id=(select auth.uid()))));
drop policy if exists "inventory members can create items" on public.household_inventory_items;
create policy "inventory members can create items" on public.household_inventory_items for insert to authenticated
with check (private.is_household_member(household_id) and created_by=(select auth.uid()) and (subject_profile_id is null or private.can_manage_family_profile(subject_profile_id) or exists(select 1 from public.family_profiles fp where fp.id=subject_profile_id and fp.household_id=household_inventory_items.household_id and fp.auth_user_id=(select auth.uid()))));
drop policy if exists "inventory creators and managers can update items" on public.household_inventory_items;
create policy "inventory creators and managers can update items" on public.household_inventory_items for update to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or exists(select 1 from public.family_profiles fp where fp.id=subject_profile_id and fp.auth_user_id=(select auth.uid()))))
with check (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or exists(select 1 from public.family_profiles fp where fp.id=subject_profile_id and fp.auth_user_id=(select auth.uid()))));
drop policy if exists "inventory creators and managers can delete items" on public.household_inventory_items;
create policy "inventory creators and managers can delete items" on public.household_inventory_items for delete to authenticated
using (private.is_household_member(household_id) and (created_by=(select auth.uid()) or private.can_manage_household_records(household_id) or (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)) or exists(select 1 from public.family_profiles fp where fp.id=subject_profile_id and fp.auth_user_id=(select auth.uid()))));
drop policy if exists "inventory members can view events" on public.household_inventory_events;
create policy "inventory members can view events" on public.household_inventory_events for select to authenticated
using (private.is_household_member(household_id) and (subject_profile_id is null or private.can_view_family_profile(subject_profile_id) or private.can_manage_family_profile(subject_profile_id) or created_by=(select auth.uid()) or exists(select 1 from public.family_profiles fp where fp.id=subject_profile_id and fp.auth_user_id=(select auth.uid()))));
drop policy if exists "inventory authorized members can add events" on public.household_inventory_events;
create policy "inventory authorized members can add events" on public.household_inventory_events for insert to authenticated
with check (private.is_household_member(household_id) and created_by=(select auth.uid()) and exists(select 1 from public.household_inventory_items i where i.id=item_id and i.household_id=household_inventory_events.household_id and (i.created_by=(select auth.uid()) or private.can_manage_household_records(i.household_id) or (i.subject_profile_id is not null and private.can_manage_family_profile(i.subject_profile_id)) or exists(select 1 from public.family_profiles fp where fp.id=i.subject_profile_id and fp.auth_user_id=(select auth.uid())))));
grant select, insert, update, delete on public.household_inventory_items to authenticated;
grant select, insert on public.household_inventory_events to authenticated;

create or replace function private.prepare_household_inventory_item() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' and new.daily_usage_quantity is distinct from old.daily_usage_quantity then
    new.stock_quantity:=greatest(0,old.stock_quantity-coalesce(old.daily_usage_quantity,0)*greatest(0,extract(epoch from(clock_timestamp()-old.stock_checked_at))/86400.0));
    new.stock_checked_at:=clock_timestamp();
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;
drop trigger if exists household_inventory_item_prepare on public.household_inventory_items;
create trigger household_inventory_item_prepare before update on public.household_inventory_items for each row execute function private.prepare_household_inventory_item();

create or replace function private.apply_household_inventory_event() returns trigger language plpgsql set search_path='' as $$
declare v_item public.household_inventory_items%rowtype; v_estimated numeric(14,3);
begin
  select * into v_item from public.household_inventory_items where id=new.item_id and household_id=new.household_id for update;
  if not found then raise exception 'ไม่พบรายการของใช้ในบ้าน'; end if;
  if new.unit<>v_item.stock_unit then raise exception 'หน่วยที่บันทึกต้องตรงกับหน่วยคงเหลือของรายการ'; end if;
  new.subject_profile_id:=v_item.subject_profile_id;
  new.title:=v_item.title;
  v_estimated:=greatest(0,v_item.stock_quantity-coalesce(v_item.daily_usage_quantity,0)*greatest(0,extract(epoch from(clock_timestamp()-v_item.stock_checked_at))/86400.0));
  update public.household_inventory_items set stock_quantity=case when new.event_type='adjustment' then new.quantity when new.event_type='restock' then v_estimated+new.quantity else greatest(0,v_estimated-new.quantity) end,stock_checked_at=clock_timestamp(),updated_by=new.created_by,updated_at=clock_timestamp() where id=v_item.id;
  return new;
end;
$$;
drop trigger if exists household_inventory_event_apply on public.household_inventory_events;
create trigger household_inventory_event_apply before insert on public.household_inventory_events for each row execute function private.apply_household_inventory_event();

create or replace function private.refresh_household_inventory_alerts() returns void language plpgsql security definer set search_path='' as $$
begin
  update public.household_inventory_items i
  set alert_status=case
    when greatest(0,i.stock_quantity-coalesce(i.daily_usage_quantity,0)*greatest(0,extract(epoch from(clock_timestamp()-i.stock_checked_at))/86400.0))<=i.critical_threshold_quantity then 'critical'
    when i.warning_threshold_quantity is not null and greatest(0,i.stock_quantity-coalesce(i.daily_usage_quantity,0)*greatest(0,extract(epoch from(clock_timestamp()-i.stock_checked_at))/86400.0))<=i.warning_threshold_quantity then 'low'
    else 'ok' end,
    updated_by=i.created_by,updated_at=clock_timestamp()
  where i.is_active and i.alert_status is distinct from case
    when greatest(0,i.stock_quantity-coalesce(i.daily_usage_quantity,0)*greatest(0,extract(epoch from(clock_timestamp()-i.stock_checked_at))/86400.0))<=i.critical_threshold_quantity then 'critical'
    when i.warning_threshold_quantity is not null and greatest(0,i.stock_quantity-coalesce(i.daily_usage_quantity,0)*greatest(0,extract(epoch from(clock_timestamp()-i.stock_checked_at))/86400.0))<=i.warning_threshold_quantity then 'low'
    else 'ok' end;
end;
$$;
revoke all on function private.refresh_household_inventory_alerts() from public,anon,authenticated;

drop trigger if exists household_inventory_item_push on public.household_inventory_items;
create trigger household_inventory_item_push after insert or update of title,details,subject_profile_id,daily_usage_quantity,warning_threshold_quantity,critical_threshold_quantity,is_active,alert_status on public.household_inventory_items for each row execute function private.queue_family_record_push();
drop trigger if exists household_inventory_event_push on public.household_inventory_events;
create trigger household_inventory_event_push after insert on public.household_inventory_events for each row execute function private.queue_family_record_push();
do $$ begin
  if not exists(select 1 from cron.job where jobname='family-inventory-alerts') then
    perform cron.schedule('family-inventory-alerts','*/15 * * * *','select private.refresh_household_inventory_alerts();');
  end if;
end; $$;
select private.refresh_household_inventory_alerts();
