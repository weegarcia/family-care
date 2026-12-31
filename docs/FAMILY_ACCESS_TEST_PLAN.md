# Family access release test plan

## Authentication
- [ ] Sign up with a new email and password; verify email confirmation is required.
- [ ] Sign in and sign out on a personal device.
- [ ] Sign in on a second device/browser with the same account.
- [ ] Request password reset and set a new password from the email link.
- [ ] Verify no frontend code calls anonymous sign-in or exposes privileged keys.
- [ ] Open an invitation while signed out; sign up or sign in; confirm the token survives email confirmation and is claimed once.

## Family profiles
- [ ] Create a profile for a person who will not use the app and has no login.
- [ ] Rename the profile.
- [ ] Create an invite for that existing profile; verify a second real account can claim it.
- [ ] Confirm the linked account uses the same profile ID and existing history.
- [ ] Confirm an already-linked account cannot claim a second profile invite.

## Permissions
- [ ] Profile creator starts with view + manage permission.
- [ ] Grant a second household account view-only; verify it can read care data but cannot write.
- [ ] Grant manage permission; verify it can read and write.
- [ ] Use the everyone option; verify every household account receives the selected access.
- [ ] Revoke one person's access; verify REST reads and writes are denied.
- [ ] Attempt to remove the last manager; verify the database rejects it.
- [ ] Verify the linked profile account retains access to its own profile.
- [ ] Verify household creator does not gain access to unrelated profiles automatically.

## Care data and audit
- [ ] Create tasks, medication records, and appointments for different profiles.
- [ ] Confirm each record stores the selected subject profile.
- [ ] Confirm task logs, medication logs, and appointment preparation rows inherit the parent's subject.
- [ ] Verify creator/recorder IDs are stamped by the database rather than trusted from the browser.
- [ ] Update and delete records; confirm audit rows include actor, subject, action, and timestamps.
- [ ] Verify a user with no access cannot read records or audit history through direct REST requests.
- [ ] Verify cross-household requests fail.
- [ ] Verify legacy records remain unassigned and are not automatically attributed to a person.

## Release gate
Do not mark the release production-ready until the tests above pass using at least two separate real accounts. Do not enter real care/medication data before the permission tests pass.
