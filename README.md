# Family Care

Responsive web app MVP for a family care workspace.

## Current foundation
- Static responsive web app, suitable for GitHub Pages.
- Supabase Auth and Postgres.
- Supabase JavaScript client pinned to `2.89.0`.
- Browser uses only the Supabase publishable key; no service-role or secret key is included.
- RLS is enabled on all current family data tables.
- Supports sign-in/sign-up, create a household, add care tasks, record completion, add medication reference details, and add hospital appointments.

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
- Medication package photo upload and on-device OCR are not implemented yet.
- Do not enter sensitive real-world care information until the release test plan has passed with separate household accounts and direct-API permission checks.

## Project documentation
- [Architecture baseline](docs/ARCHITECTURE.md)
- [Database baseline and data plan](docs/DATABASE.md)
- [Security baseline](docs/SECURITY.md)
- [Verification and test plan](docs/TESTING.md)
- [Master project brief](docs/MASTER_PROJECT_BRIEF.md)
- [Family access model](docs/FAMILY_MEMBER_ACCESS.md)
- [Family access release test plan](docs/FAMILY_ACCESS_TEST_PLAN.md)
