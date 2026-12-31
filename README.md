# Family Care

Responsive web app MVP for a family care workspace.

## Current foundation
- Static responsive web app, suitable for GitHub Pages.
- Supabase Auth and Postgres.
- Supabase JavaScript client pinned to `2.89.0`.
- Browser uses only the Supabase publishable key; no service-role or secret key is included.
- RLS is enabled on all current family data tables.
- Supports sign-in/sign-up, create a household, add care tasks and recurring routines, record completion, register medications by family profile, track confirmed dose logs and remaining stock, and add appointments.

## Deployment setup
1. In GitHub, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch `main` and folder `/ (root)`, then Save.
4. Wait for GitHub Pages to publish the site. Its address should be `https://weegarcia.github.io/family-care/`.
5. In Supabase **Authentication → URL Configuration**, set the Site URL to that exact address and add it to Redirect URLs.
6. Keep email confirmation enabled for real family accounts. Register with an email address and confirm it before signing in.

If a Pages deployment stays queued, cancel that run from **Actions**, then push a new commit to `main` to trigger a fresh deployment. Check the new run before treating the site as published.

## Safety and known gaps
- Medication instructions must be copied from a current label/prescription or confirmed with a clinician/pharmacist. This app does not infer dosage or timing and is not medical advice.
- Family profiles, one-time invites for existing profiles, and per-profile view/manage permissions are implemented in the access-control release. Each person who uses the app must sign in with their own email/password account; people who do not use the app can remain profile-only.
- Appointment-specific preparation checklist UI is not implemented yet, although its database tables exist.
- Private medication package photo upload is implemented with per-profile Storage access rules. Automatic OCR/text extraction from medicine photos is not implemented yet; people must verify and enter the label details themselves.
- Do not enter sensitive real-world care information until the release test plan has passed with separate household accounts and direct-API permission checks.

## Project documentation
- [Architecture baseline](docs/ARCHITECTURE.md)
- [Database baseline and data plan](docs/DATABASE.md)
- [Security baseline](docs/SECURITY.md)
- [Verification and test plan](docs/TESTING.md)
- [Master project brief](docs/MASTER_PROJECT_BRIEF.md)
- [Family access model](docs/FAMILY_MEMBER_ACCESS.md)
- [Family access release test plan](docs/FAMILY_ACCESS_TEST_PLAN.md)

## Family post-it notifications (in progress)
- Family messages are readable by the household; only explicitly selected signed-in recipients can reply. The database enforces this with RLS.
- Web Push uses a service worker and VAPID. It needs a VAPID public key in `app.js` and the matching private key plus subject in Supabase Edge Function secrets (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). Never commit the private key.
- The `family-push` Edge Function also requires `FAMILY_PUSH_CRON_SECRET` and the project's server-side Supabase service-role key. Deploy it only after setting these secrets securely.
- Repeated reminders are scheduled every two hours while a recipient has not replied, with quiet hours 22:00–08:00 Asia/Bangkok. A Supabase Cron job still needs to invoke the function with `{ "mode": "reminders" }` and the configured `x-cron-secret`; this is not active until configured and verified.
- Push delivery and background reminders are not considered live until VAPID secrets, Edge Function deployment, Cron scheduling, and real Android/iPhone device tests pass.
