create or replace function private.queue_family_record_push()
returns trigger language plpgsql security definer set search_path = ''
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
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at') is not distinct from (to_jsonb(old) - 'updated_at') then return new; end if;
  v_profile := coalesce(nullif(v_row->>'subject_profile_id','')::uuid,nullif(v_row->>'assigned_profile_id','')::uuid,nullif(v_row->>'profile_id','')::uuid);
  if v_profile is null and tg_table_name='family_profiles' then v_profile := nullif(v_row->>'id','')::uuid; end if;
  v_actor := coalesce(auth.uid(),nullif(v_row->>'updated_by','')::uuid,nullif(v_row->>'recorded_by','')::uuid,nullif(v_row->>'completed_by','')::uuid,nullif(v_row->>'sender_user_id','')::uuid,nullif(v_row->>'author_user_id','')::uuid,nullif(v_row->>'created_by','')::uuid);
  v_text := concat_ws(' ',v_row->>'title',v_row->>'body',v_row->>'details',v_row->>'instruction',v_row->>'hospital_name',v_row->>'thai_name',v_row->>'english_name',v_row->>'note');
  v_kind := case tg_table_name when 'care_tasks' then 'มีการอัปเดตกิจวัตร' when 'appointments' then 'มีการอัปเดตนัดหมาย' when 'appointment_preparations' then 'มีการอัปเดตการเตรียมนัด' when 'medications' then 'มีการอัปเดตทะเบียนยา' when 'medication_logs' then 'มีการบันทึกประวัติยา' when 'household_chores' then 'มีการอัปเดตงานในบ้าน' when 'family_profiles' then 'มีการอัปเดตข้อมูลสมาชิก' when 'family_messages' then 'มีการแก้ไขโพสต์อิท' when 'family_message_replies' then 'มีข้อความตอบกลับโพสต์อิท' else 'มีการอัปเดตใน Family Care' end;
  v_secret := public.get_family_push_secrets();
  perform net.http_post(url := 'https://ytwaaghayvitoaxurkmu.supabase.co/functions/v1/family-push',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',v_secret->>'cron_secret'),
    body := jsonb_build_object('mode','event','household_id',v_household,'profile_id',v_profile,'actor_user_id',v_actor,'mention_text',left(v_text,5000),'event_label',v_kind,'event_key',tg_table_name||':'||coalesce(v_row->>'id',v_row->>'message_id',gen_random_uuid()::text)||':'||tg_op||':'||floor(extract(epoch from clock_timestamp()))::text));
  return new;
exception when others then raise warning 'Family push enqueue failed for %.%: %',tg_table_name,coalesce(v_row->>'id','?'),sqlerrm; return new;
end;
$$;
drop trigger if exists family_push_family_profiles on public.family_profiles;
create trigger family_push_family_profiles after insert or update on public.family_profiles for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_family_messages_update on public.family_messages;
create trigger family_push_family_messages_update after update on public.family_messages for each row execute function private.queue_family_record_push();
drop trigger if exists family_push_family_message_replies on public.family_message_replies;
create trigger family_push_family_message_replies after insert on public.family_message_replies for each row execute function private.queue_family_record_push();