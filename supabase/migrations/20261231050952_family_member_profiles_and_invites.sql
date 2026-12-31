create extension if not exists pgcrypto with schema extensions;

create table if not exists public.family_profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null check (length(trim(display_name)) between 1 and 80),
  avatar_key text not null default 'heart',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id)
);
create index if not exists family_profiles_household_idx on public.family_profiles(household_id, created_at);
alter table public.family_profiles enable row level security;
insert into public.family_profiles (household_id, auth_user_id, display_name, avatar_key, created_by)
select hm.household_id, hm.user_id, 'สมาชิก', 'heart', hm.user_id
from public.household_members hm on conflict (auth_user_id) do nothing;
create policy "household members can view family profiles" on public.family_profiles for select to authenticated using (private.is_household_member(household_id));
create policy "members can update their own family profile" on public.family_profiles for update to authenticated using (auth_user_id = (select auth.uid()) and private.is_household_member(household_id)) with check (auth_user_id = (select auth.uid()) and private.is_household_member(household_id));
create policy "household managers can create family profiles" on public.family_profiles for insert to authenticated with check (private.is_household_owner(household_id));

create table if not exists private.family_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  profile_id uuid not null references public.family_profiles(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists family_invites_household_idx on private.family_invites(household_id, created_at desc);
revoke all on table private.family_invites from anon, authenticated, public;

create or replace function private.create_family_invite(p_household_id uuid,p_display_name text,p_avatar_key text default 'heart')
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_profile_id uuid; v_token text; v_invite_id uuid; v_expires_at timestamptz := now()+interval '7 days';
begin
 if auth.uid() is null or not private.is_household_owner(p_household_id) then raise exception 'Not allowed' using errcode='42501'; end if;
 if p_display_name is null or length(trim(p_display_name)) not between 1 and 80 then raise exception 'Display name must be between 1 and 80 characters'; end if;
 if p_avatar_key is null or length(trim(p_avatar_key)) not between 1 and 40 then raise exception 'Avatar is required'; end if;
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.family_profiles(household_id,display_name,avatar_key,created_by) values(p_household_id,trim(p_display_name),trim(p_avatar_key),auth.uid()) returning id into v_profile_id;
 insert into private.family_invites(household_id,profile_id,token_hash,created_by,expires_at) values(p_household_id,v_profile_id,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),auth.uid(),v_expires_at) returning id into v_invite_id;
 return jsonb_build_object('invite_id',v_invite_id,'profile_id',v_profile_id,'display_name',trim(p_display_name),'avatar_key',trim(p_avatar_key),'token',v_token,'expires_at',v_expires_at);
end;$function$;

create or replace function private.claim_family_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_invite private.family_invites%rowtype; v_profile public.family_profiles%rowtype; v_user_id uuid:=auth.uid();
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_token is null or length(p_token)<40 or length(p_token)>100 then raise exception 'Invitation is invalid or expired' using errcode='22023'; end if;
 select * into v_invite from private.family_invites where token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex') and claimed_at is null and revoked_at is null and expires_at>now() for update;
 if not found then raise exception 'Invitation is invalid or expired' using errcode='22023'; end if;
 select * into v_profile from public.family_profiles where id=v_invite.profile_id for update;
 if v_profile.auth_user_id is not null then raise exception 'This profile has already been connected' using errcode='23505'; end if;
 update public.family_profiles set auth_user_id=v_user_id,updated_at=now() where id=v_profile.id;
 insert into public.household_members(household_id,user_id,role) values(v_invite.household_id,v_user_id,'viewer') on conflict(household_id,user_id) do nothing;
 update private.family_invites set claimed_at=now() where id=v_invite.id;
 return jsonb_build_object('profile_id',v_profile.id,'household_id',v_invite.household_id,'display_name',v_profile.display_name,'avatar_key',v_profile.avatar_key);
end;$function$;
revoke all on function private.create_family_invite(uuid,text,text) from public,anon;
revoke all on function private.claim_family_invite(text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.create_family_invite(uuid,text,text) to authenticated;
grant execute on function private.claim_family_invite(text) to authenticated;