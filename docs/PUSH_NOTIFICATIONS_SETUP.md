# Family Care Push Notifications

## Behavior

- Each signed-in family user opts in separately on each device.
- A new post-it sends a generic push notification to selected recipients who enabled notifications.
- The push does not expose post-it titles or message text on the lock screen.
- Reading a post-it does not send a push. Reading resets the reminder timer.
- If a recipient has not replied, reminders are scheduled every two hours, only between 07:00 and 22:00 Asia/Bangkok. A reply stops further reminders.
- Opening or replying to a post does not itself send a push.

## Edge Function secrets

Set these in Supabase Dashboard → Edge Functions → Secrets (do not commit them to Git):

- `VAPID_PUBLIC_KEY`: the public key embedded in `app.js`.
- `VAPID_PRIVATE_KEY`: the matching private key supplied separately to the project owner.
- `VAPID_SUBJECT`: a valid contact URI such as `mailto:admin@family-care.app`.
- `FAMILY_PUSH_CRON_SECRET`: a long random secret, also stored in Supabase Vault as `family_push_cron_secret`.

Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.

## Reminder scheduler

Enable `pg_cron` and `pg_net` in the Supabase project. Store the same value used for `FAMILY_PUSH_CRON_SECRET` in Vault:

```sql
select vault.create_secret('PASTE_THE_SAME_CRON_SECRET_HERE', 'family_push_cron_secret');
```

Then schedule the worker (every 15 minutes; the function itself enforces the 07:00–22:00 quiet hours):

```sql
select cron.schedule(
  'family-push-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://ytwaaghayvitoaxurkmu.supabase.co/functions/v1/family-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'family_push_cron_secret')
    ),
    body := '{"mode":"reminders"}'::jsonb
  );
  $$
);
```

To inspect or remove the job:
```sql
select jobid, jobname, schedule, active from cron.job where jobname = 'family-push-reminders';
select cron.unschedule(jobid) from cron.job where jobname = 'family-push-reminders';
```

Do not schedule the job until the Edge Function secrets are saved. Keep the cron secret out of source control and chat logs.
