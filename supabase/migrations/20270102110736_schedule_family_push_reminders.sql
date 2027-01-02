-- Securely expose only the Family Care push secrets to the Edge Function service role.
-- Values are stored separately in Supabase Vault and never committed to Git.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.get_family_push_secrets()
returns jsonb
language sql
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'public_key', (select decrypted_secret from vault.decrypted_secrets where name = 'family_push_vapid_public_key' limit 1),
    'private_key', (select decrypted_secret from vault.decrypted_secrets where name = 'family_push_vapid_private_key' limit 1),
    'subject', (select decrypted_secret from vault.decrypted_secrets where name = 'family_push_vapid_subject' limit 1),
    'cron_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'family_push_cron_secret' limit 1)
  );
$function$;

revoke all on function public.get_family_push_secrets() from public, anon, authenticated;
grant execute on function public.get_family_push_secrets() to service_role;

do $$
begin
  if (
    select count(*) from vault.decrypted_secrets
    where name in (
      'family_push_vapid_public_key',
      'family_push_vapid_private_key',
      'family_push_vapid_subject',
      'family_push_cron_secret'
    )
  ) <> 4 then
    raise exception 'Missing one or more Family Care push secrets in Vault';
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
