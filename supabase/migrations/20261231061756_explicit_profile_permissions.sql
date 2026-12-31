-- Profile access is always explicit, including for the account linked to the profile.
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
    join public.family_profile_permissions perm
      on perm.profile_id = fp.id
     and perm.member_user_id = (select auth.uid())
     and perm.can_view
    where fp.id = p_profile_id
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
    join public.family_profile_permissions perm
      on perm.profile_id = fp.id
     and perm.member_user_id = (select auth.uid())
     and perm.can_manage
    where fp.id = p_profile_id
  );
$function$;

create or replace function private.set_family_profile_permission(
  p_profile_id uuid, p_member_user_id uuid, p_can_view boolean, p_can_manage boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_household_id uuid; v_manage_count integer;
begin
  if not private.can_manage_family_profile(p_profile_id) then
    raise exception 'Not allowed to manage this profile' using errcode = '42501';
  end if;
  select household_id into v_household_id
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
    if v_manage_count = 0 then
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
      if v_manage_count = 0 then
        raise exception 'A profile must keep at least one person who can manage it' using errcode = '23514';
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end;
$function$;
