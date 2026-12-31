-- Explicitly exclude Supabase anonymous Auth users from every public table policy.
-- Anonymous users share the authenticated Postgres role; this restrictive guard
-- is ANDed with all table-specific permissions. The private invite table remains
-- inaccessible to direct API roles; SECURITY DEFINER invite RPCs bypass its RLS.

do $block$
declare t text;
begin
  foreach t in array array[
    'households',
    'household_members',
    'family_profiles',
    'family_profile_permissions',
    'family_care_audit',
    'care_tasks',
    'care_task_logs',
    'appointments',
    'appointment_preparations',
    'medications',
    'medication_logs'
  ] loop
    execute format('drop policy if exists "permanent accounts only" on public.%I',t);
    execute format(
      'create policy "permanent accounts only" on public.%I as restrictive for all to authenticated using (((select auth.jwt()->>''is_anonymous'')::boolean) is false) with check (((select auth.jwt()->>''is_anonymous'')::boolean) is false)',
      t
    );
  end loop;
end
$block$;

drop policy if exists "deny direct invite table access" on private.family_invites;
create policy "deny direct invite table access"
on private.family_invites for all to anon, authenticated
using (false) with check (false);
