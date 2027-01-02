# Family Care Push Notifications

## Behavior

- Each signed-in family user opts in separately on each device.
- A new post-it sends a generic push notification to selected recipients who enabled notifications.
- Notification content is generic and does not expose post-it titles or message text on lock screens.
- Reading a post-it does not send a push. It resets the reminder timer.
- If a recipient has not replied, reminders are scheduled every two hours, only between 07:00 and 22:00 Asia/Bangkok. A reply stops further reminders.
- Opening or replying to a post does not itself send a push.
- Signing out removes that device's push subscription to prevent notifications being delivered to a shared device after logout.

## Device setup

1. Sign in on the device.
2. Select **เปิดแจ้งเตือน** in the top bar and allow browser notifications.
3. Each family member repeats this on each device they want to receive notifications on.
4. Select **ปิดแจ้งเตือน** to disable notifications on that device.

On iPhone/iPad, Web Push requires iOS/iPadOS 16.4 or later and the website added to the Home Screen and opened as a web app. Android Chrome supports Web Push when notifications are allowed. Browser/device behavior still needs real-device testing.

## Supabase secrets

The VAPID key pair, VAPID subject, and cron secret are stored in Supabase Vault using these names:

- `family_push_vapid_public_key`
- `family_push_vapid_private_key`
- `family_push_vapid_subject`
- `family_push_cron_secret`

The Edge Function reads these through `public.get_family_push_secrets()`. Execute permission is revoked from `PUBLIC`, `anon`, and `authenticated`; only the Supabase `service_role` can call it. Secret values are not stored in source control or Edge Function environment variables.

## Scheduler

The migration enables `pg_cron` and `pg_net`, creates the restricted secret accessor, and schedules `family-push-reminders` every 15 minutes. The Edge Function itself enforces the 07:00–22:00 Asia/Bangkok quiet hours and only sends a reminder when its two-hour due time has arrived.
