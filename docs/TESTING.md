# Family Care — Verification Status and Release Plan

Last reviewed: 2026-12-31  
Use synthetic profiles and records only. Do not enter real medical information until the separate-account security tests pass.

## Checks already performed

- [x] Confirmed correct repository and Supabase project.
- [x] Applied the family profile, permission, subject, actor, audit, and RLS migrations to the existing project.
- [x] Confirmed the migration versions are recorded.
- [x] JavaScript parses successfully.
- [x] All static DOM IDs referenced by the app exist; no duplicate IDs.
- [x] Confirmed no frontend anonymous sign-in call or PIN screen/handler remains.
- [x] Confirmed public onboarding/profile/permission RPCs are executable by authenticated users and not anon.
- [x] Simulated a permanent account and verified explicit profile view/manage permission.
- [x] Simulated an anonymous JWT claim and verified profile/care table reads return zero rows.
- [x] Tested create-profile, care-task, task-log, actor stamping, subject inheritance, and audit rows in a rolled-back transaction.
- [x] Tested that the last manager cannot be removed.
- [x] Tested existing-profile invitation creation and token shape in a rolled-back transaction.
- [x] Removed all test records and confirmed care/audit tables remain empty.
- [ ] Merge and verify the live GitHub Pages deployment.
- [ ] Complete two-account tests on real devices.

## Authentication
- [ ] Sign up with a new email and password; verify email confirmation.
- [ ] Sign in/out and refresh on a personal device.
- [ ] Sign in on a second device/browser with the same account.
- [ ] Request password reset and set a new password from the email link.
- [ ] Open an invite while signed out; sign up/sign in; confirm invite survives email verification.
- [ ] Verify a single-use invite cannot be replayed and expires after seven days.

## Family profiles and permissions
- [ ] Create a profile for a person with no device and no Auth account.
- [ ] Rename the profile.
- [ ] Grant a second account view-only; verify it can read but cannot write.
- [ ] Grant manage access; verify it can read and write.
- [ ] Select everyone in the household; verify all app accounts receive the chosen access.
- [ ] Revoke one account's access; verify direct REST reads and writes are denied.
- [ ] Verify a profile's linked account is subject to the same explicit permissions.
- [ ] Verify the last manager cannot be removed.
- [ ] Link a new login to an existing profile; verify the profile ID and care history are preserved.
- [ ] Verify household creator does not automatically gain access to unrelated profiles.
- [ ] Verify cross-household access is rejected.

## Care data and audit
- [ ] Create tasks, medications, and appointments for different profiles.
- [ ] Confirm each record stores the correct subject.
- [ ] Confirm child logs/preparations inherit the parent's subject.
- [ ] Confirm creator/recorder/updater IDs are stamped by the database.
- [ ] Update/delete records and confirm audit entries include actor, subject, action, and snapshots.
- [ ] Verify a user without access cannot read care rows or audit history through direct API requests.
- [ ] Verify legacy records remain unassigned and are not attributed by inference.

## Mobile and usability
- [ ] Test on iPhone Safari and a desktop browser.
- [ ] Verify login, password reset, invite acceptance, and household refresh.
- [ ] Verify profile creation and permission controls fit the mobile viewport.
- [ ] Verify all buttons are readable, accessible, and large enough to tap.
- [ ] Verify Thai names and long text wrap without clipping.

## Release rule

The database schema and RLS are deployed, but the application is not yet fully production-validated until the live Pages deployment and two-account/mobile tests pass. Do not enter real care/medication data before that gate.
