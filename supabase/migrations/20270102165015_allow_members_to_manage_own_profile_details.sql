drop policy if exists "profile creators and managers can add family profile details" on public.family_profile_details;
create policy "profile creators and managers can add family profile details"
on public.family_profile_details for insert to authenticated
with check (
  created_by=(select auth.uid())
  and (
    private.can_manage_family_profile(profile_id)
    or exists (select 1 from public.family_profiles fp where fp.id=family_profile_details.profile_id and (fp.created_by=(select auth.uid()) or fp.auth_user_id=(select auth.uid())))
  )
);
drop policy if exists "record creators and profile managers can update family profile details" on public.family_profile_details;
create policy "record creators and profile managers can update family profile details"
on public.family_profile_details for update to authenticated
using (
  created_by=(select auth.uid())
  or private.can_manage_family_profile(profile_id)
  or exists (select 1 from public.family_profiles fp where fp.id=family_profile_details.profile_id and fp.auth_user_id=(select auth.uid()))
)
with check (
  created_by=(select auth.uid())
  or private.can_manage_family_profile(profile_id)
  or exists (select 1 from public.family_profiles fp where fp.id=family_profile_details.profile_id and fp.auth_user_id=(select auth.uid()))
);
