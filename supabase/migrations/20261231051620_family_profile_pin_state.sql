create or replace function private.get_my_family_pin_state()
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_profile public.family_profiles%rowtype; v_has_pin boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into v_profile from public.family_profiles where auth_user_id=auth.uid() limit 1;
 if not found then return jsonb_build_object('has_profile',false); end if;
 select exists(select 1 from private.family_profile_credentials where profile_id=v_profile.id) into v_has_pin;
 return jsonb_build_object('has_profile',true,'has_pin',v_has_pin,'display_name',v_profile.display_name,'avatar_key',v_profile.avatar_key);
end;$function$;
revoke all on function private.get_my_family_pin_state() from public,anon;
grant execute on function private.get_my_family_pin_state() to authenticated;
create or replace function public.get_my_family_pin_state()
returns jsonb language sql security invoker set search_path='' as $function$ select private.get_my_family_pin_state(); $function$;
revoke all on function public.get_my_family_pin_state() from public,anon;
grant execute on function public.get_my_family_pin_state() to authenticated;