# Family Care Push Notifications

## Behavior

- Each signed-in family user opts in separately on each device.
- A new post-it sends a generic push notification to selected recipients.
- Text mentions written as `@ชื่อสมาชิก` also notify the matching signed-in family member.
- Changes to care tasks and their logs, appointments and preparations, medication records and logs, household chores, family profiles, post-it edits, and post-it replies send generic notifications to relevant household members.
- Profile-scoped events are limited to household members who currently have view/manage permission, the profile's linked account, the record creator when they are still a household member, and household owners.
- Household membership and profile permissions are rechecked before delayed notifications are delivered. Recipients who have left the household or lost access do not receive queued profile notifications.
- Notification text stays generic and does not expose care details, medication names, post-it titles, or message text on lock screens.
- Opening or reading a post, viewing a record, and read-cursor updates do not send notifications.
- Notifications are held during quiet hours (22:00–07:00 Asia/Bangkok) and delivered after 07:00 by the existing 15-minute scheduler. Post-it reminders continue every two hours from 07:00 to 22:00 until the recipient replies.
- Signing out removes that device's push subscription to prevent notifications being delivered to a shared device after logout.

## Device setup

1. Sign in on the device.
2. Select **เปิดแจ้งเตือน** in the top bar and allow browser notifications.
3. Each family member repeats this on each device they want to receive notifications on.
4. Select **ปิดแจ้งเตือน** to disable notifications on this device.

On iPhone/iPad, Web Push requires iOS/iPadOS 16.4 or later and the website added to the Home Screen and opened as a web app. Android Chrome supports Web Push when notifications are allowed. Browser/device behavior still needs real-device testing.

## Supabase secrets

The VAPID key pair, VAPID subject, and cron secret are stored in Supabase Vault using these names:

- `family_push_vapid_public_key`
- `family_push_vapid_private_key`
- `family_push_vapid_subject`
- `family_push_cron_secret`

The Edge Function reads these through `public.get_family_push_secrets()`. Execute permission is revoked from `PUBLIC`, `anon`, and `authenticated`; only the Supabase `service_role` can call it. Secret values are not stored in source control or Edge Function environment variables.

## Scheduler and database events

- The existing `family-push-reminders` job runs every 15 minutes.
- Database triggers call the `family-push` Edge Function through `pg_net` using the secret from Vault.
- Delayed notifications are stored in a private queue with row-level security enabled and no access granted to client roles.
- The Edge Function enforces quiet hours and checks current membership and profile access again before delivering queued notifications.
