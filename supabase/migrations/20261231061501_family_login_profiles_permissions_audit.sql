-- Durable family identities, per-profile permissions, and subject-scoped care data.
-- Existing rows are retained as legacy household records (subject_profile_id IS NULL).
-- No historical record is assigned to a person automatically.

create or replace function private.is_real_family_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid())
      and coalesce(u.is_anonymous, false) = false
  );
$function$;
revoke all on function private.is_real_family_user() from public, anon;
grant execute on function private.is_real_family_user() to authenticated;

create or replace function private.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_real_family_user() and exists (
    select 1 from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
  );
$function$;

create or replace function private.is_household_owner(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_real_family_user() and exists (
    select 1 from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
      and hm.role = 'owner'
  );
$function$;
revoke all on function private.is_household_member(uuid) from public, anon;
revoke all on function private.is_household_owner(uuid) from public, anon;
grant execute on function private.is_household_member(uuid) to authenticated;
grant execute on function private.is_household_owner(uuid) to authenticated;

create table if not exists public.family_profile_permissions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  profile_id uuid not null,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  can_view boolean not null default false,
  can_manage boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint family_profile_permissions_scope_fk
    foreign key (household_id, profile_id)
    references public.family_profiles(household_id, id) on delete cascade,
  constraint family_profile_permissions_unique unique(profile_id, member_user_id),
  constraint family_profile_permissions_manage_implies_view
    check (not can_manage or can_view)
);
create index if not exists family_profile_permissions_member_idx
  on public.family_profile_permissions(member_user_id, profile_id);
alter table public.family_profile_permissions enable row level security;

insert into public.family_profile_permissions
  (household_id, profile_id, member_user_id, can_view, can_manage, created_by)
select fp.household_id, fp.id, hm.user_id, true, true, coalesce(fp.created_by, hm.user_id)
from public.family_profiles fp
join public.household_members hm
  on hm.household_id = fp.household_id
 and (hm.user_id = fp.auth_user_id or hm.user_id = fp.created_by)
where fp.auth_user_id is not null or fp.created_by is not null
on conflict (profile_id, member_user_id) do nothing;

create or replace function private.can_view_family_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_real_family_user() and exists (
    select 1
    from public.family_profiles fp
    join public.household_members hm
      on hm.household_id = fp.household_id
     and hm.user_id = (select auth.uid())
    where fp.id = p_profile_id
      and (
        fp.auth_user_id = (select auth.uid())
        or exists (
          select 1 from public.family_profile_permissions perm
          where perm.profile_id = fp.id
            and perm.member_user_id = (select auth.uid())
            and perm.can_view
        )
      )
  );
$function$;

create or replace function private.can_manage_family_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_real_family_user() and exists (
    select 1
    from public.family_profiles fp
    join public.household_members hm
      on hm.household_id = fp.household_id
     and hm.user_id = (select auth.uid())
    where fp.id = p_profile_id
      and (
        fp.auth_user_id = (select auth.uid())
        or exists (
          select 1 from public.family_profile_permissions perm
          where perm.profile_id = fp.id
            and perm.member_user_id = (select auth.uid())
            and perm.can_manage
        )
      )
  );
$function$;
revoke all on function private.can_view_family_profile(uuid) from public, anon;
revoke all on function private.can_manage_family_profile(uuid) from public, anon;
grant execute on function private.can_view_family_profile(uuid) to authenticated;
grant execute on function private.can_manage_family_profile(uuid) to authenticated;

drop policy if exists "members can view profile permissions" on public.family_profile_permissions;
create policy "members can view own or managed profile permissions"
on public.family_profile_permissions for select to authenticated
using (
  member_user_id = (select auth.uid())
  or private.can_manage_family_profile(profile_id)
);

create or replace function private.create_family_profile(
  p_household_id uuid, p_display_name text, p_avatar_key text default 'heart'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare v_profile_id uuid;
begin
  if not private.is_household_member(p_household_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_display_name is null or length(trim(p_display_name)) not between 1 and 80 then
    raise exception 'Display name must be between 1 and 80 characters' using errcode = '22023';
  end if;
  insert into public.family_profiles(household_id, display_name, avatar_key, created_by)
  values (p_household_id, trim(p_display_name), coalesce(nullif(trim(p_avatar_key), ''), 'heart'), auth.uid())
  returning id into v_profile_id;

  insert into public.family_profile_permissions
    (household_id, profile_id, member_user_id, can_view, can_manage, created_by)
  values (p_household_id, v_profile_id, auth.uid(), true, true, auth.uid());
  return v_profile_id;
end;
$function$;
revoke all on function private.create_family_profile(uuid,text,text) from public, anon;
grant execute on function private.create_family_profile(uuid,text,text) to authenticated;

create or replace function public.create_family_profile(
  p_household_id uuid, p_display_name text, p_avatar_key text default 'heart'
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.create_family_profile(p_household_id, p_display_name, p_avatar_key);
$function$;
revoke all on function public.create_family_profile(uuid,text,text) from public, anon;
grant execute on function public.create_family_profile(uuid,text,text) to authenticated;

create or replace function private.set_family_profile_permission(
  p_profile_id uuid, p_member_user_id uuid, p_can_view boolean, p_can_manage boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_household_id uuid; v_manage_count integer; v_profile_user_id uuid;
begin
  if not private.can_manage_family_profile(p_profile_id) then
    raise exception 'Not allowed to manage this profile' using errcode = '42501';
  end if;
  select household_id, auth_user_id into v_household_id, v_profile_user_id
  from public.family_profiles where id = p_profile_id;
  if not exists (
    select 1 from public.household_members
    where household_id = v_household_id and user_id = p_member_user_id
  ) then
    raise exception 'The selected person is not an app member of this household' using errcode = '22023';
  end if;

  p_can_manage := coalesce(p_can_manage,false);
  p_can_view := coalesce(p_can_view,false);
  if p_can_manage then p_can_view := true; end if;
  if not p_can_view then p_can_manage := false; end if;

  if not p_can_view then
    select count(*) into v_manage_count
    from public.family_profile_permissions
    where profile_id = p_profile_id and can_manage
      and member_user_id <> p_member_user_id;
    if v_manage_count = 0 and v_profile_user_id is null then
      raise exception 'A profile must keep at least one person who can manage it' using errcode = '23514';
    end if;
    delete from public.family_profile_permissions
    where profile_id = p_profile_id and member_user_id = p_member_user_id;
  else
    insert into public.family_profile_permissions
      (household_id, profile_id, member_user_id, can_view, can_manage, created_by, updated_at)
    values (v_household_id, p_profile_id, p_member_user_id, true, p_can_manage, auth.uid(), now())
    on conflict (profile_id, member_user_id) do update
      set can_view = excluded.can_view,
          can_manage = excluded.can_manage,
          updated_at = now();
    if not p_can_manage then
      select count(*) into v_manage_count
      from public.family_profile_permissions
      where profile_id = p_profile_id and can_manage;
      if v_manage_count = 0 and v_profile_user_id is null then
        raise exception 'A profile must keep at least one person who can manage it' using errcode = '23514';
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function private.set_family_profile_permission(uuid,uuid,boolean,boolean) from public, anon;
grant execute on function private.set_family_profile_permission(uuid,uuid,boolean,boolean) to authenticated;

create or replace function public.set_family_profile_permission(
  p_profile_id uuid, p_member_user_id uuid, p_can_view boolean, p_can_manage boolean
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.set_family_profile_permission(p_profile_id, p_member_user_id, p_can_view, p_can_manage);
$function$;
revoke all on function public.set_family_profile_permission(uuid,uuid,boolean,boolean) from public, anon;
grant execute on function public.set_family_profile_permission(uuid,uuid,boolean,boolean) to authenticated;

-- Invite claiming now requires a durable, non-anonymous account and grants that account
-- access to its own existing profile without replacing the profile or its history.
create or replace function private.create_family_invite(
  p_household_id uuid, p_display_name text, p_avatar_key text default 'heart'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_profile_id uuid; v_token text; v_invite_id uuid; v_expires_at timestamptz := now()+interval '7 days';
begin
  if not private.is_real_family_user() or not private.is_household_owner(p_household_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_display_name is null or length(trim(p_display_name)) not between 1 and 80 then
    raise exception 'Display name must be between 1 and 80 characters';
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.family_profiles(household_id,display_name,avatar_key,created_by)
  values(p_household_id,trim(p_display_name),coalesce(nullif(trim(p_avatar_key),''),'heart'),auth.uid())
  returning id into v_profile_id;
  insert into public.family_profile_permissions
    (household_id,profile_id,member_user_id,can_view,can_manage,created_by)
  values(p_household_id,v_profile_id,auth.uid(),true,true,auth.uid());
  insert into private.family_invites(household_id,profile_id,token_hash,created_by,expires_at)
  values(p_household_id,v_profile_id,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),auth.uid(),v_expires_at)
  returning id into v_invite_id;
  return jsonb_build_object('invite_id',v_invite_id,'profile_id',v_profile_id,'display_name',trim(p_display_name),
    'avatar_key',coalesce(nullif(trim(p_avatar_key),''),'heart'),'token',v_token,'expires_at',v_expires_at);
end;
$function$;

create or replace function private.claim_family_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_invite private.family_invites%rowtype; v_profile public.family_profiles%rowtype; v_user_id uuid := auth.uid();
begin
  if not private.is_real_family_user() then
    raise exception 'Please sign in with your own email account before accepting this invitation' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) < 40 or length(p_token) > 100 then
    raise exception 'Invitation is invalid or expired' using errcode = '22023';
  end if;
  if exists(select 1 from public.family_profiles where auth_user_id = v_user_id) then
    raise exception 'This account is already connected to a family profile' using errcode = '23505';
  end if;
  select * into v_invite from private.family_invites
  where token_hash = encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
    and claimed_at is null and revoked_at is null and expires_at > now()
  for update;
  if not found then raise exception 'Invitation is invalid or expired' using errcode = '22023'; end if;
  select * into v_profile from public.family_profiles where id = v_invite.profile_id for update;
  if v_profile.household_id is distinct from v_invite.household_id then
    raise exception 'Invitation profile does not match its household' using errcode = '23514';
  end if;
  if v_profile.auth_user_id is not null then
    raise exception 'This profile has already been connected' using errcode = '23505';
  end if;
  update public.family_profiles set auth_user_id = v_user_id, updated_at = now() where id = v_profile.id;
  insert into public.household_members(household_id,user_id,role)
  values(v_invite.household_id,v_user_id,'viewer')
  on conflict(household_id,user_id) do nothing;
  insert into public.family_profile_permissions
    (household_id,profile_id,member_user_id,can_view,can_manage,created_by)
  values(v_invite.household_id,v_profile.id,v_user_id,true,true,v_user_id)
  on conflict(profile_id,member_user_id) do update set can_view=true,can_manage=true,updated_at=now();
  update private.family_invites set claimed_at = now() where id = v_invite.id;
  return jsonb_build_object('profile_id',v_profile.id,'household_id',v_invite.household_id,
    'display_name',v_profile.display_name,'avatar_key',v_profile.avatar_key);
end;
$function$;

-- Move the privileged household creation implementation out of the exposed schema.
create or replace function private.create_household(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare v_household_id uuid; v_user_id uuid := auth.uid(); v_profile_id uuid;
begin
  if not private.is_real_family_user() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 1 or length(trim(p_name)) > 100 then
    raise exception 'Household name must be between 1 and 100 characters';
  end if;
  insert into public.households(name,created_by) values(trim(p_name),v_user_id)
  returning id into v_household_id;
  insert into public.household_members(household_id,user_id,role)
  values(v_household_id,v_user_id,'owner');
  insert into public.family_profiles(household_id,auth_user_id,display_name,avatar_key,created_by)
  values(v_household_id,v_user_id,'สมาชิก','heart',v_user_id)
  returning id into v_profile_id;
  insert into public.family_profile_permissions
    (household_id,profile_id,member_user_id,can_view,can_manage,created_by)
  values(v_household_id,v_profile_id,v_user_id,true,true,v_user_id);
  return v_household_id;
end;
$function$;
revoke all on function private.create_household(text) from public, anon;
grant execute on function private.create_household(text) to authenticated;
create or replace function public.create_household(p_name text)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.create_household(p_name);
$function$;
revoke all on function public.create_household(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;

-- Subject identity is explicit on every care record; old rows remain unassigned.
alter table public.care_tasks add column if not exists subject_profile_id uuid;
alter table public.care_task_logs add column if not exists subject_profile_id uuid;
alter table public.appointments add column if not exists subject_profile_id uuid;
alter table public.appointment_preparations add column if not exists subject_profile_id uuid;
alter table public.medications add column if not exists subject_profile_id uuid;
alter table public.medication_logs add column if not exists subject_profile_id uuid;

alter table public.care_tasks add constraint care_tasks_subject_profile_fk
  foreign key (household_id,subject_profile_id) references public.family_profiles(household_id,id);
alter table public.care_task_logs add constraint care_task_logs_subject_profile_fk
  foreign key (household_id,subject_profile_id) references public.family_profiles(household_id,id);
alter table public.appointments add constraint appointments_subject_profile_fk
  foreign key (household_id,subject_profile_id) references public.family_profiles(household_id,id);
alter table public.appointment_preparations add constraint appointment_preparations_subject_profile_fk
  foreign key (household_id,subject_profile_id) references public.family_profiles(household_id,id);
alter table public.medications add constraint medications_subject_profile_fk
  foreign key (household_id,subject_profile_id) references public.family_profiles(household_id,id);
alter table public.medication_logs add constraint medication_logs_subject_profile_fk
  foreign key (household_id,subject_profile_id) references public.family_profiles(household_id,id);

-- Keep every child log/preparation tied to the exact subject of its parent.
alter table public.care_tasks add constraint care_tasks_household_id_id_subject_key
  unique (household_id,id,subject_profile_id);
alter table public.appointments add constraint appointments_household_id_id_subject_key
  unique (household_id,id,subject_profile_id);
alter table public.medications add constraint medications_household_id_id_subject_key
  unique (household_id,id,subject_profile_id);
alter table public.care_task_logs add constraint care_task_logs_parent_subject_fk
  foreign key (household_id,task_id,subject_profile_id)
  references public.care_tasks(household_id,id,subject_profile_id);
alter table public.appointment_preparations add constraint appointment_preparations_parent_subject_fk
  foreign key (household_id,appointment_id,subject_profile_id)
  references public.appointments(household_id,id,subject_profile_id);
alter table public.medication_logs add constraint medication_logs_parent_subject_fk
  foreign key (household_id,medication_id,subject_profile_id)
  references public.medications(household_id,id,subject_profile_id);

create or replace function private.sync_task_log_subject_profile()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  select t.subject_profile_id into new.subject_profile_id
  from public.care_tasks t where t.id = new.task_id and t.household_id = new.household_id;
  if not found then raise exception 'Task not found in this household' using errcode='23503'; end if;
  return new;
end;
$function$;
create or replace function private.sync_appointment_preparation_subject_profile()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  select a.subject_profile_id into new.subject_profile_id
  from public.appointments a where a.id = new.appointment_id and a.household_id = new.household_id;
  if not found then raise exception 'Appointment not found in this household' using errcode='23503'; end if;
  return new;
end;
$function$;
create or replace function private.sync_medication_log_subject_profile()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  select m.subject_profile_id into new.subject_profile_id
  from public.medications m where m.id = new.medication_id and m.household_id = new.household_id;
  if not found then raise exception 'Medication not found in this household' using errcode='23503'; end if;
  return new;
end;
$function$;
drop trigger if exists care_task_logs_sync_subject_profile on public.care_task_logs;
create trigger care_task_logs_sync_subject_profile before insert or update of task_id,household_id
on public.care_task_logs for each row execute function private.sync_task_log_subject_profile();
drop trigger if exists appointment_preparations_sync_subject_profile on public.appointment_preparations;
create trigger appointment_preparations_sync_subject_profile before insert or update of appointment_id,household_id
on public.appointment_preparations for each row execute function private.sync_appointment_preparation_subject_profile();
drop trigger if exists medication_logs_sync_subject_profile on public.medication_logs;
create trigger medication_logs_sync_subject_profile before insert or update of medication_id,household_id
on public.medication_logs for each row execute function private.sync_medication_log_subject_profile();

-- Replace broad household-wide care access with explicit profile permissions.
drop policy if exists "members can manage care tasks" on public.care_tasks;
drop policy if exists "members can manage task logs" on public.care_task_logs;
drop policy if exists "members can manage appointments" on public.appointments;
drop policy if exists "members can manage appointment preparations" on public.appointment_preparations;
drop policy if exists "members can manage medications" on public.medications;
drop policy if exists "members can manage medication logs" on public.medication_logs;

create policy "authorized members can view care tasks" on public.care_tasks
for select to authenticated using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);
create policy "authorized members can create care tasks" on public.care_tasks
for insert to authenticated with check (
  subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)
);
create policy "authorized members can update care tasks" on public.care_tasks
for update to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
) with check (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);
create policy "authorized members can delete care tasks" on public.care_tasks
for delete to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);

create policy "authorized members can view task logs" on public.care_task_logs
for select to authenticated using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);
create policy "authorized members can create task logs" on public.care_task_logs
for insert to authenticated with check (
  subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)
);
create policy "authorized members can update task logs" on public.care_task_logs
for update to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (recorded_by=(select auth.uid()) or private.is_household_owner(household_id)))
) with check (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (recorded_by=(select auth.uid()) or private.is_household_owner(household_id)))
);
create policy "authorized members can delete task logs" on public.care_task_logs
for delete to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (recorded_by=(select auth.uid()) or private.is_household_owner(household_id)))
);

create policy "authorized members can view appointments" on public.appointments
for select to authenticated using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);
create policy "authorized members can create appointments" on public.appointments
for insert to authenticated with check (
  subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)
);
create policy "authorized members can update appointments" on public.appointments
for update to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
) with check (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);
create policy "authorized members can delete appointments" on public.appointments
for delete to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);

create policy "authorized members can view appointment preparations" on public.appointment_preparations
for select to authenticated using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);
create policy "authorized members can create appointment preparations" on public.appointment_preparations
for insert to authenticated with check (
  subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)
);
create policy "authorized members can update appointment preparations" on public.appointment_preparations
for update to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
) with check (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);
create policy "authorized members can delete appointment preparations" on public.appointment_preparations
for delete to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);

create policy "authorized members can view medications" on public.medications
for select to authenticated using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);
create policy "authorized members can create medications" on public.medications
for insert to authenticated with check (
  subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)
);
create policy "authorized members can update medications" on public.medications
for update to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
) with check (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);
create policy "authorized members can delete medications" on public.medications
for delete to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (created_by=(select auth.uid()) or private.is_household_owner(household_id)))
);

create policy "authorized members can view medication logs" on public.medication_logs
for select to authenticated using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);
create policy "authorized members can create medication logs" on public.medication_logs
for insert to authenticated with check (
  subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id)
);
create policy "authorized members can update medication logs" on public.medication_logs
for update to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (recorded_by=(select auth.uid()) or private.is_household_owner(household_id)))
) with check (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (recorded_by=(select auth.uid()) or private.is_household_owner(household_id)))
);
create policy "authorized members can delete medication logs" on public.medication_logs
for delete to authenticated using (
  (subject_profile_id is not null and private.can_manage_family_profile(subject_profile_id))
  or (subject_profile_id is null and (recorded_by=(select auth.uid()) or private.is_household_owner(household_id)))
);

-- Profiles themselves are visible/editable only to people with profile access.
drop policy if exists "household members can view family profiles" on public.family_profiles;
drop policy if exists "members can update their own family profile" on public.family_profiles;
drop policy if exists "household managers can create family profiles" on public.family_profiles;
create policy "household members can view basic family profiles" on public.family_profiles
for select to authenticated using (private.is_household_member(household_id));
create policy "authorized members can update family profiles" on public.family_profiles
for update to authenticated using (private.can_manage_family_profile(id))
with check (private.can_manage_family_profile(id));

-- Private implementation tables stay inaccessible through the Data API.
alter table private.family_invites enable row level security;
alter table private.family_profile_credentials enable row level security;


-- Direct table writes to household onboarding must also reject anonymous Auth sessions.
drop policy if exists "creator can create household" on public.households;
create policy "verified accounts can create household"
on public.households for insert to authenticated
with check (private.is_real_family_user() and created_by = (select auth.uid()));

drop policy if exists "authorized household member inserts" on public.household_members;
create policy "verified accounts can join household"
on public.household_members for insert to authenticated
with check (
  private.is_real_family_user()
  and (
    private.is_household_owner(household_id)
    or (
      user_id = (select auth.uid())
      and role = 'owner'
      and exists (
        select 1 from public.households h
        where h.id = household_members.household_id
          and h.created_by = (select auth.uid())
      )
    )
  )
);

-- Stamp the real actor and retain a protected history for care-record changes.
alter table public.care_tasks add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.care_tasks add column if not exists updated_at timestamptz not null default now();
alter table public.care_task_logs add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.care_task_logs add column if not exists updated_at timestamptz not null default now();
alter table public.appointments add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.appointments add column if not exists updated_at timestamptz not null default now();
alter table public.appointment_preparations add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.appointment_preparations add column if not exists updated_at timestamptz not null default now();
alter table public.medications add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.medication_logs add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.medication_logs add column if not exists updated_at timestamptz not null default now();

create table if not exists public.family_care_audit (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  subject_profile_id uuid,
  table_name text not null,
  record_id uuid not null,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  actor_user_id uuid references auth.users(id) on delete set null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now(),
  foreign key (household_id, subject_profile_id)
    references public.family_profiles(household_id,id)
);
create index if not exists family_care_audit_profile_idx
  on public.family_care_audit(subject_profile_id,created_at desc);
alter table public.family_care_audit enable row level security;
revoke all on public.family_care_audit from public, anon, authenticated;
grant select on public.family_care_audit to authenticated;
create policy "authorized members can view care audit"
on public.family_care_audit for select to authenticated
using (
  (subject_profile_id is not null and private.can_view_family_profile(subject_profile_id))
  or (subject_profile_id is null and private.is_household_member(household_id))
);

create or replace function private.stamp_care_actor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if tg_argv[0] = 'created_by' then
      new.created_by := auth.uid();
    elsif tg_argv[0] = 'recorded_by' then
      new.recorded_by := auth.uid();
    end if;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$function$;

create or replace function private.audit_care_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare v_row jsonb; v_old jsonb; v_new jsonb;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_old := v_row;
  elsif tg_op = 'UPDATE' then
    v_row := to_jsonb(new);
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
  else
    v_row := to_jsonb(new);
    v_new := to_jsonb(new);
  end if;

  insert into public.family_care_audit
    (household_id,subject_profile_id,table_name,record_id,action,actor_user_id,old_data,new_data)
  values (
    (v_row->>'household_id')::uuid,
    nullif(v_row->>'subject_profile_id','')::uuid,
    tg_table_name,
    (v_row->>'id')::uuid,
    tg_op,
    auth.uid(),
    v_old,
    v_new
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

drop trigger if exists care_tasks_stamp_actor on public.care_tasks;
create trigger care_tasks_stamp_actor before insert or update on public.care_tasks
for each row execute function private.stamp_care_actor('created_by');
drop trigger if exists care_task_logs_stamp_actor on public.care_task_logs;
create trigger care_task_logs_stamp_actor before insert or update on public.care_task_logs
for each row execute function private.stamp_care_actor('recorded_by');
drop trigger if exists appointments_stamp_actor on public.appointments;
create trigger appointments_stamp_actor before insert or update on public.appointments
for each row execute function private.stamp_care_actor('created_by');
drop trigger if exists appointment_preparations_stamp_actor on public.appointment_preparations;
create trigger appointment_preparations_stamp_actor before insert or update on public.appointment_preparations
for each row execute function private.stamp_care_actor('created_by');
drop trigger if exists medications_stamp_actor on public.medications;
create trigger medications_stamp_actor before insert or update on public.medications
for each row execute function private.stamp_care_actor('created_by');
drop trigger if exists medication_logs_stamp_actor on public.medication_logs;
create trigger medication_logs_stamp_actor before insert or update on public.medication_logs
for each row execute function private.stamp_care_actor('recorded_by');

drop trigger if exists care_tasks_audit on public.care_tasks;
create trigger care_tasks_audit after insert or update or delete on public.care_tasks
for each row execute function private.audit_care_record();
drop trigger if exists care_task_logs_audit on public.care_task_logs;
create trigger care_task_logs_audit after insert or update or delete on public.care_task_logs
for each row execute function private.audit_care_record();
drop trigger if exists appointments_audit on public.appointments;
create trigger appointments_audit after insert or update or delete on public.appointments
for each row execute function private.audit_care_record();
drop trigger if exists appointment_preparations_audit on public.appointment_preparations;
create trigger appointment_preparations_audit after insert or update or delete on public.appointment_preparations
for each row execute function private.audit_care_record();
drop trigger if exists medications_audit on public.medications;
create trigger medications_audit after insert or update or delete on public.medications
for each row execute function private.audit_care_record();
drop trigger if exists medication_logs_audit on public.medication_logs;
create trigger medication_logs_audit after insert or update or delete on public.medication_logs
for each row execute function private.audit_care_record();

revoke all on public.family_profile_permissions from public, anon, authenticated;
grant select on public.family_profile_permissions to authenticated;


-- Profile identity fields are writable only through the profile manager policy;
-- auth_user_id, household_id, creator, and timestamps cannot be reassigned by clients.
revoke all on public.family_profiles from public, anon, authenticated;
grant select on public.family_profiles to authenticated;
grant update(display_name, avatar_key) on public.family_profiles to authenticated;


-- Invite an existing profile to connect its own durable login later (no duplicate profile).
drop function if exists public.create_family_invite(uuid,text,text);
drop function if exists private.create_family_invite(uuid,text,text);

create or replace function private.create_family_profile_invite(p_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_profile public.family_profiles%rowtype; v_token text; v_expires_at timestamptz := now()+interval '7 days';
begin
  if not private.can_manage_family_profile(p_profile_id) then
    raise exception 'Not allowed to invite someone to this profile' using errcode='42501';
  end if;
  select * into v_profile from public.family_profiles where id=p_profile_id for update;
  if not found then raise exception 'Family profile not found' using errcode='P0002'; end if;
  if v_profile.auth_user_id is not null then
    raise exception 'This profile already has its own login' using errcode='23505';
  end if;
  update private.family_invites
  set revoked_at=now()
  where profile_id=p_profile_id and claimed_at is null and revoked_at is null;
  v_token:=encode(extensions.gen_random_bytes(32),'hex');
  insert into private.family_invites(household_id,profile_id,token_hash,created_by,expires_at)
  values(v_profile.household_id,v_profile.id,
    encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),auth.uid(),v_expires_at);
  return jsonb_build_object('profile_id',v_profile.id,'display_name',v_profile.display_name,
    'token',v_token,'expires_at',v_expires_at);
end;
$function$;
revoke all on function private.create_family_profile_invite(uuid) from public,anon;
grant execute on function private.create_family_profile_invite(uuid) to authenticated;

create or replace function public.create_family_profile_invite(p_profile_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.create_family_profile_invite(p_profile_id);
$function$;
revoke all on function public.create_family_profile_invite(uuid) from public,anon;
grant execute on function public.create_family_profile_invite(uuid) to authenticated;

-- Remove the abandoned PIN-only identity path; all app access now requires a real login.
drop function if exists public.set_my_family_pin(text);
drop function if exists public.verify_my_family_pin(text);
drop function if exists public.get_my_family_pin_state();
drop function if exists private.set_my_family_pin(text);
drop function if exists private.verify_my_family_pin(text);
drop function if exists private.get_my_family_pin_state();
drop table if exists private.family_profile_credentials;
