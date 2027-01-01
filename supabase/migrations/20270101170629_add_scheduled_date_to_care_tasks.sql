alter table public.care_tasks add column if not exists scheduled_date date;
update public.care_tasks set scheduled_date = (created_at at time zone 'Asia/Bangkok')::date where scheduled_date is null;
create index if not exists care_tasks_household_scheduled_date_idx on public.care_tasks (household_id, scheduled_date) where is_active = true;
comment on column public.care_tasks.scheduled_date is 'Local calendar date when this care task begins; recurring tasks use this as their recurrence start date.';
