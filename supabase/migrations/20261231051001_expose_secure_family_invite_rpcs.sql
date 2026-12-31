create or replace function public.create_family_invite(p_household_id uuid,p_display_name text,p_avatar_key text default 'heart') returns jsonb language sql security invoker set search_path='' as $function$ select private.create_family_invite(p_household_id,p_display_name,p_avatar_key); $function$;
create or replace function public.claim_family_invite(p_token text) returns jsonb language sql security invoker set search_path='' as $function$ select private.claim_family_invite(p_token); $function$;
revoke all on function public.create_family_invite(uuid,text,text) from public,anon;
revoke all on function public.claim_family_invite(text) from public,anon;
grant execute on function public.create_family_invite(uuid,text,text) to authenticated;
grant execute on function public.claim_family_invite(text) to authenticated;