-- Match Supabase's documented restrictive-policy form exactly so the
-- anonymous-access advisor can recognize the JWT claim guard.
do $block$
declare t text;
begin
  foreach t in array array[
    'households','household_members','family_profiles','family_profile_permissions',
    'family_care_audit','care_tasks','care_task_logs','appointments',
    'appointment_preparations','medications','medication_logs'
  ] loop
    execute format('drop policy if exists "permanent accounts only" on public.%I',t);
    execute format(
      'create policy "permanent accounts only" on public.%I as restrictive for all to authenticated using ((select (auth.jwt()->>''is_anonymous'')::boolean) is false) with check ((select (auth.jwt()->>''is_anonymous'')::boolean) is false)',
      t
    );
  end loop;
end
$block$;
