create table if not exists private.family_profile_credentials (
  profile_id uuid primary key references public.family_profiles(id) on delete cascade,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  pin_hash text not null,
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 10),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
revoke all on table private.family_profile_credentials from public, anon, authenticated;
create or replace function private.set_my_family_pin(p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_profile_id uuid; v_existing boolean;
begin
  if auth.uid() is null or coalesce((select is_anonymous from auth.users where id=auth.uid()),false)=false then raise exception 'This action is only for an invited family profile' using errcode='42501'; end if;
  if p_pin !~ '^[0-9]{6}$' then raise exception 'PIN must be six digits' using errcode='22023'; end if;
  select id into v_profile_id from public.family_profiles where auth_user_id=auth.uid() limit 1;
  if v_profile_id is null then raise exception 'Family profile not found' using errcode='42501'; end if;
  select exists(select 1 from private.family_profile_credentials where profile_id=v_profile_id) into v_existing;
  if v_existing then raise exception 'PIN already set' using errcode='23505'; end if;
  insert into private.family_profile_credentials(profile_id,auth_user_id,pin_hash) values(v_profile_id,auth.uid(),extensions.crypt(p_pin,extensions.gen_salt('bf',10)));
  return jsonb_build_object('ok',true);
end;$function$;
create or replace function private.verify_my_family_pin(p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_row private.family_profile_credentials%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_row from private.family_profile_credentials where auth_user_id=auth.uid() for update;
  if not found then return jsonb_build_object('ok',false,'needs_setup',true); end if;
  if v_row.locked_until is not null and v_row.locked_until>now() then return jsonb_build_object('ok',false,'locked_until',v_row.locked_until); end if;
  if p_pin is null or p_pin !~ '^[0-9]{6}$' or extensions.crypt(p_pin,v_row.pin_hash)<>v_row.pin_hash then
    update private.family_profile_credentials set failed_attempts=least(failed_attempts+1,10),locked_until=case when failed_attempts+1>=5 then now()+interval '15 minutes' else null end,updated_at=now() where profile_id=v_row.profile_id;
    return jsonb_build_object('ok',false,'remaining_attempts',greatest(0,4-v_row.failed_attempts));
  end if;
  update private.family_profile_credentials set failed_attempts=0,locked_until=null,updated_at=now() where profile_id=v_row.profile_id;
  return jsonb_build_object('ok',true);
end;$function$;
revoke all on function private.set_my_family_pin(text) from public,anon;
revoke all on function private.verify_my_family_pin(text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.set_my_family_pin(text) to authenticated;
grant execute on function private.verify_my_family_pin(text) to authenticated;
create or replace function public.set_my_family_pin(p_pin text) returns jsonb language sql security invoker set search_path='' as $function$ select private.set_my_family_pin(p_pin); $function$;
create or replace function public.verify_my_family_pin(p_pin text) returns jsonb language sql security invoker set search_path='' as $function$ select private.verify_my_family_pin(p_pin); $function$;
revoke all on function public.set_my_family_pin(text) from public,anon;
revoke all on function public.verify_my_family_pin(text) from public,anon;
grant execute on function public.set_my_family_pin(text) to authenticated;
grant execute on function public.verify_my_family_pin(text) to authenticated;