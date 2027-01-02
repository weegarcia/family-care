-- Schedule the family post-it reminder worker using pg_cron + pg_net.
-- Before applying: save FAMILY_PUSH_CRON_SECRET as a Supabase Edge Function secret
-- and store the same value in Vault under family_push_cron_secret.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets
    where name = 'family_push_cron_secret'
  ) then
    raise exception 'Missing Vault secret: family_push_cron_secret';
  end if;
end
$$;

do $$
declare
  existing_job record;
begin
  for existing_job in
    select jobid from cron.job where jobname = 'family-push-reminders'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;
end
$$;

select cron.schedule(
  'family-push-reminders',
  '*/15 * * * *',
  $job$
  select net.http_post(
    url := 'https://ytwaaghayvitoaxurkmu.supabase.co/functions/v1/family-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'family_push_cron_secret'
        limit 1
      )
    ),
    body := '{"mode":"reminders"}'::jsonb
  );
  $job$
);
