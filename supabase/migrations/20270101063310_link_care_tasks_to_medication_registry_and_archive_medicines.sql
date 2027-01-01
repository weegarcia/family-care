alter table public.medications
  add column if not exists status text not null default 'active',
  add column if not exists stopped_at timestamptz,
  add column if not exists stop_reason text;

alter table public.medications
  drop constraint if exists medications_status_check;
alter table public.medications
  add constraint medications_status_check
  check (status in ('active','stopped'));

alter table public.medications
  add constraint medications_stop_metadata_check
  check (
    (status = 'active' and stopped_at is null)
    or (status = 'stopped' and stopped_at is not null)
  );

alter table public.care_tasks
  add column if not exists medication_id uuid;

alter table public.care_tasks
  drop constraint if exists care_tasks_medication_subject_fk;
alter table public.care_tasks
  add constraint care_tasks_medication_subject_fk
  foreign key (household_id, medication_id, subject_profile_id)
  references public.medications (household_id, id, subject_profile_id)
  on delete restrict;

create index if not exists care_tasks_medication_id_idx
  on public.care_tasks (household_id, medication_id)
  where medication_id is not null;

comment on column public.care_tasks.medication_id is
  'Optional link to the exact medication registry entry used by this care task. Keeps task and medication history aligned.';
comment on column public.medications.status is
  'active = current medication record; stopped = retained historical record, no longer offered for new care tasks.';
