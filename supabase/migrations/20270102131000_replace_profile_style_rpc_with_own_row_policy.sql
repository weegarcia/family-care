drop function if exists public.update_own_family_profile_style(text,text);

revoke update on table public.family_profiles from authenticated;
grant update (display_name, avatar_key, theme_color)
  on table public.family_profiles to authenticated;

create policy "users can update own profile style"
  on public.family_profiles
  for update
  to authenticated
  using (
    auth_user_id = (select auth.uid())
    and private.is_household_member(household_id)
    and private.is_real_family_user()
  )
  with check (
    auth_user_id = (select auth.uid())
    and private.is_household_member(household_id)
    and private.is_real_family_user()
  );