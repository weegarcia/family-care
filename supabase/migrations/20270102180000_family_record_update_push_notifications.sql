create table if not exists public.family_push_queue (
 id bigserial primary key,
 household_id uuid not null references public.households(id) on delete cascade,
 recipient_user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 body text not null,
 url text not null default './',
 tag text not null,
 available_at timestamptz not null,
 sent_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists family_push_queue_due_idx on public.family_push_queue(available_at) where sent_at is null;
alter table public.family_push_queue enable row level security;
revoke all on public.family_push_queue from anon, authenticated;

create or replace function private.queue_family_record_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_household uuid := (v_row->>'household_id')::uuid;
  v_profile uuid;
  v_actor uuid;
  v_text text;
  v_kind text;
  v_secret jsonb;
begin
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'updated_at') is not distinct from (to_jsonb(old) - 'updated_at') then
      return new;
    end if;
  end if;
  v_profile := coalesce(nullif(v_row->>'subject_profile_id','')::uuid,nullif(v_row->>'assigned_profile_id','')::uuid,nullif(v_row->>'profile_id','')::uuid);
  if v_actor is null then v_actor := coalesce(auth.uid(),nullif(v_row->>'updated_by','')::uuid,nullif(v_row->>'created_by','')::uuid,nullif(v_row->>'recorded_by','')::uuid,nullif(v_row->>'completed_by','')::uuid,nullif(v_row->>'sender_user_id','')::uuid); end if;
  v_text := concat_ws(' ',v_row->>'title',v_row->>'body',v_row->>'details',v_row->>'instruction',v_row->>'hospital_name',v_row->>'thai_name',v_row->>'english_name',v_row->>'note');
  v_kind := case tg_table_name
    when 'care_tasks' then 'มีการอัปเดตกิจวัตร'
    when 'appointments' then 'มีการอัปเดตนัดหมาย'
    when 'appointment_preparations' then 'มีการอัปเดตการเตรียมนัด'
    when 'medications' then 'มีการอัปเดตทะเบียนยา'
    when 'medication_logs' then 'มีการบันทึกประวัติยา'
    when 'household_chores' then 'มีการอัปเดตงานในบ้าน'
    else 'มีการอัปเดตใน Family Care'
  end;
  v_secret := public.get_family_push_secrets();
  perform net.http_post(url := 'https://ytwaaghayvitoaxurkmu.supabase.co/functions/v1/family-push',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',v_secret->>'cron_secret'),
    body := jsonb_build_object('mode','event','household_id',v_household,'profile_id',v_profile,'actor_user_id',coalesce(auth.uid(),v_actor),'mention_text',left(v_text,5000),'event_label',v_kind,'event_key',tg_table_name||':'||coalesce(v_row->>'id',gen_random_uuid()::text)||':'||tg_op||':'||floor(extract(epoch from clock_timestamp()))::text));
  return new;
exception when others then
  raise warning 'Family push enqueue failed for %.%: %',tg_table_name,coalesce(v_row->>'id','?'),sqlerrm;
  return new;
end;
$$;
revoke all on function private.queue_family_record_push() from public, anon, authenticated;
drop trigger if exists family_push_care_tasks on public.care_tasks;
create trigger family_push_care_tasks after insert or update on public.care_tasks for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_appointments on public.appointments;
create trigger family_push_appointments after insert or update on public.appointments for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_appointment_preparations on public.appointment_preparations;
create trigger family_push_appointment_preparations after insert or update on public.appointment_preparations for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_medications on public.medications;
create trigger family_push_medications after insert or update on public.medications for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_medication_logs on public.medication_logs;
create trigger family_push_medication_logs after insert or update on public.medication_logs for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_household_chores on public.household_chores;
create trigger family_push_household_chores after insert or update on public.household_chores for each row execute function private.queue_family_record_push();